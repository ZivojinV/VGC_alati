// ---------- Replay library + stats (tab Partije) ----------
// Every analyzed replay (with your side known) is saved as a short record in the artifact database
// (games/<id>), so the weekly check-in numbers and per-lead / per-opponent stats come for free.
const LB = { db: null, list: [], loaded: false, src: 'local', msg: '', filter: { reg: '', team: '', days: '0', q: '' } };
function lbLocalLoad() { try { LB.list = JSON.parse(store.get('games', '[]')) || []; } catch { LB.list = []; } }
function lbLocalSave() { store.set('games', JSON.stringify(LB.list.slice(-2000))); }
async function lbInit() {
  lbLocalLoad();
  let db = null;
  try { db = window.claude && window.claude.use ? await window.claude.use('db') : null; } catch { db = null; }
  if (!db) { LB.loaded = true; renderLibrary(); return; }
  LB.db = db;
  db.collection('games').onSnapshot((snap) => {
    const fromDb = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    // keep local-only records too (saved while the database was unreachable)
    const ids = new Set(fromDb.map((g) => g.id));
    LB.list = [...fromDb, ...LB.list.filter((g) => !ids.has(g.id) && g.localOnly)];
    LB.src = 'db'; LB.loaded = true; lbLocalSave();
    if ($('v-partije').classList.contains('on')) renderLibrary();
  }, () => { LB.src = 'local'; LB.loaded = true; LB.msg = 'Baza nije dostupna; partije se čuvaju samo u ovom browseru.'; renderLibrary(); });
}
const lbDateOf = (name) => { const m = String(name || '').match(/(\d{4}-\d{2}-\d{2})/); return m ? m[1] : new Date().toISOString().slice(0, 10); };
function lbRecord(rp, me, fileName) {
  const S0 = R.summary(rp, me);
  const opp = me === 'p1' ? 'p2' : 'p1';
  const fromName = String(fileName || '').match(/(\d{4}-\d{2}-\d{2})/);
  const date = fromName ? fromName[1] : rp.time ? new Date(rp.time * 1000).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10);
  // id from the game itself (not the day it was opened), so reopening a replay never makes a second record
  const id = L.toID(`${S0.me}-${S0.opp}-g${rp.game || 0}-${S0.turns}-${(S0.leads.opp || []).join('')}-${(S0.brought.opp || []).join('')}-${rp.time || date}`).slice(0, 110);
  return {
    id, date, me: S0.me, opp: S0.opp, game: rp.game || null, format: rp.format || '', won: S0.won, turns: S0.turns,
    leadMe: S0.leads.me, leadOpp: S0.leads.opp, broughtMe: S0.brought.me, broughtOpp: S0.brought.opp,
    previewMe: (rp.preview[me] || []).slice(0, 6), previewOpp: (rp.preview[opp] || []).slice(0, 6),
    koMe: S0.ko.me.length, koOpp: S0.ko.opp.length, reg: REG.cur, team: curTeam().name, file: fileName || '', saved: new Date().toISOString(),
  };
}
async function lbSave(rec) {
  const i = LB.list.findIndex((g) => g.id === rec.id);
  if (i >= 0) { LB.list[i] = { ...LB.list[i], ...rec, note: LB.list[i].note || rec.note || '' }; } else LB.list.push(rec);
  let ok = false;
  if (LB.db) { const { id, ...body } = LB.list.find((g) => g.id === rec.id); try { delete body.localOnly; await LB.db.doc('games/' + id).set(body); ok = true; } catch { ok = false; } }
  if (!ok) { const g = LB.list.find((x) => x.id === rec.id); g.localOnly = true; }
  lbLocalSave();
  return ok;
}
async function lbDelete(id) {
  LB.list = LB.list.filter((g) => g.id !== id); lbLocalSave();
  if (LB.db) { try { await LB.db.doc('games/' + id).delete(); } catch { /* ignore */ } }
}
// called from the Replay tab after rendering: saves the game when your side is known (nick or forced side)
async function lbAutoSave(rp, me, fileName) {
  const known = $('r-side').value || ($('r-nick').value && Object.values(rp.players).some((p) => L.toID(p) === L.toID($('r-nick').value)));
  if (!known || rp.winner === '' && rp.turns.length < 3) return '';
  const rec = lbRecord(rp, me, fileName);
  const isNew = !LB.list.some((g) => g.id === rec.id);
  const ok = await lbSave(rec);
  return isNew ? (ok ? 'Sačuvano u Partije.' : 'Sačuvano u Partije (samo u ovom browseru).') : 'Već je u Partije.';
}
async function lbImportAll() {
  const msg = $('pt-msg');
  if (!rFiles.length) { msg.textContent = 'Prvo učitaj replay fajlove u tabu Replay.'; return; }
  let n = 0, skipped = 0;
  for (const f of rFiles) {
    const rp = R.parse(R.extractLog(f.text));
    const nick = L.toID($('r-nick').value);
    const me = $('r-side').value || (nick ? ['p1', 'p2'].find((s) => L.toID(rp.players[s]) === nick) : null);
    if (!me) { skipped++; continue; }
    await lbSave(lbRecord(rp, me, f.name)); n++;
  }
  msg.textContent = `Dodato/ažurirano ${n}${skipped ? `, preskočeno ${skipped} (nick iz Replay taba nije u partiji)` : ''}.`;
  renderLibrary();
}
// ---------- stats ----------
const lbWeek = (d) => { const t = new Date(d + 'T12:00:00Z'); const day = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - day); return t.toISOString().slice(0, 10); };
function lbFiltered() {
  const f = LB.filter;
  const cut = +f.days ? new Date(Date.now() - +f.days * 86400000).toISOString().slice(0, 10) : '';
  const q = f.q.trim().toLowerCase();
  // older records could be saved twice (id used to include the day the replay was opened): keep one
  const seen = new Set();
  const uniq = LB.list.slice().sort((a, b) => String(a.saved || '').localeCompare(String(b.saved || ''))).filter((g) => { const k = [g.me, g.opp, g.game, g.turns, (g.leadMe || []).join(), (g.leadOpp || []).join(), (g.broughtOpp || []).join()].join('|'); if (seen.has(k)) return false; seen.add(k); return true; });
  return uniq.filter((g) => (!f.reg || g.reg === f.reg) && (!f.team || g.team === f.team) && (!cut || g.date >= cut)
    && (!q || [g.opp, ...(g.broughtOpp || []), ...(g.previewOpp || []), ...(g.broughtMe || [])].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => (b.date + (b.game || 0)).localeCompare(a.date + (a.game || 0)));
}
function lbSets(games) {
  const m = new Map();
  for (const g of games) { const k = `${g.date}|${g.opp}`; if (!m.has(k)) m.set(k, []); m.get(k).push(g); }
  return [...m.values()].map((gs) => { const w = gs.filter((g) => g.won === true).length, l = gs.filter((g) => g.won === false).length; return { date: gs[0].date, opp: gs[0].opp, w, l, won: w > l ? true : l > w ? false : null, games: gs }; });
}
const wl = (arr) => { const w = arr.filter((g) => g.won === true).length, l = arr.filter((g) => g.won === false).length; return { w, l, n: w + l, pct: w + l ? Math.round((100 * w) / (w + l)) : 0 }; };
function lbGroup(games, keyFn) {
  const m = new Map();
  for (const g of games) for (const k of keyFn(g)) { if (!k) continue; if (!m.has(k)) m.set(k, []); m.get(k).push(g); }
  return [...m.entries()].map(([k, gs]) => ({ k, ...wl(gs) })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n || b.pct - a.pct);
}
const lbBase = (x) => String(x || '').replace(/-Mega.*$/, '');
const lbPair = (arr) => (arr || []).map(lbBase).sort().join(' + ');
function lbBar(pct) { return `<span class="bar"><span style="width:${pct}%"></span></span>`; }
function lbTable(rows, head, limit = 12) {
  if (!rows.length) return '<p class="small muted">Nema podataka.</p>';
  return `<table class="stack"><thead><tr><th>${esc(head)}</th><th>Partije</th><th>W–L</th><th>Pobede</th></tr></thead><tbody>${rows.slice(0, limit).map((r) => `<tr><td>${esc(r.k)}</td><td class="num">${r.n}</td><td class="num">${r.w}–${r.l}</td><td>${lbBar(r.pct)} <span class="num">${r.pct}%</span></td></tr>`).join('')}</tbody></table>`;
}
function renderLibrary() {
  const out = $('pt-out'); if (!out) return;
  const regs = [...new Set(LB.list.map((g) => g.reg).filter(Boolean))], teams = [...new Set(LB.list.map((g) => g.team).filter(Boolean))];
  const fillSel = (id, vals, cur) => { const el = $(id); const v = cur; el.innerHTML = `<option value="">sve</option>${vals.map((x) => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('')}`; };
  fillSel('pt-reg', regs, LB.filter.reg); fillSel('pt-team', teams, LB.filter.team);
  const games = lbFiltered();
  if (!LB.list.length) { out.innerHTML = `<div class="panel"><p class="small muted">${LB.loaded ? 'Još nema sačuvanih partija. Svaki replay koji otvoriš u tabu Replay (sa tvojim nickom) se sam sačuva ovde; za stare replay-e učitaj ih u Replay pa klikni "Dodaj sve učitane".' : 'Učitavam…'}</p></div>`; return; }
  const sets = lbSets(games);
  const all = wl(games), setWl = wl(sets);
  // this week and last week (Monday start)
  const thisW = lbWeek(new Date().toISOString().slice(0, 10));
  const weeks = lbGroup(games, (g) => [lbWeek(g.date)]).sort((a, b) => b.k.localeCompare(a.k));
  const wkSets = (k) => lbSets(games.filter((g) => lbWeek(g.date) === k));
  const cur = games.filter((g) => lbWeek(g.date) === thisW), curSets = wkSets(thisW);
  const leadRows = lbGroup(games, (g) => [lbPair(g.leadMe)]);
  const broughtRows = lbGroup(games, (g) => [...new Set((g.broughtMe || []).map(lbBase))]);
  const oppRows = lbGroup(games, (g) => [...new Set((g.broughtOpp || []).map(lbBase))]);
  const oppLeadRows = lbGroup(games, (g) => [lbPair(g.leadOpp)]);
  const turnAvg = games.length ? (games.reduce((a, g) => a + (g.turns || 0), 0) / games.length).toFixed(1) : '–';
  out.innerHTML = `
    <div class="kpis">
      <div class="kpi"><div class="kpi-l">Partije</div><div class="kpi-v">${all.w}–${all.l}</div><div class="kpi-s">${all.pct}% pobeda · ${games.length} ukupno</div></div>
      <div class="kpi"><div class="kpi-l">Setovi (isti dan, isti protivnik)</div><div class="kpi-v">${setWl.w}–${setWl.l}</div><div class="kpi-s">${setWl.pct}% · ${sets.length} setova</div></div>
      <div class="kpi"><div class="kpi-l">Ova nedelja (od ${esc(thisW)})</div><div class="kpi-v">${wl(cur).w}–${wl(cur).l}</div><div class="kpi-s">${cur.length} partija · ${curSets.length} setova</div></div>
      <div class="kpi"><div class="kpi-l">Prosečna dužina</div><div class="kpi-v">${turnAvg}</div><div class="kpi-s">turnova po partiji</div></div>
    </div>
    <div class="panel"><h2>Po nedeljama <span class="small muted">(za nedeljni check-in)</span></h2>
      ${weeks.length ? `<table class="stack"><thead><tr><th>Nedelja od</th><th>Partije</th><th>W–L</th><th>Setovi</th><th>Pobede</th></tr></thead><tbody>${weeks.slice(0, 10).map((r) => { const s = wl(wkSets(r.k)); return `<tr><td>${esc(r.k)}</td><td class="num">${r.n}</td><td class="num">${r.w}–${r.l}</td><td class="num">${s.w}–${s.l}</td><td>${lbBar(r.pct)} <span class="num">${r.pct}%</span></td></tr>`; }).join('')}</tbody></table>` : ''}
      <div class="row" style="margin-top:6px"><button id="pt-copywk">Kopiraj brojeve ove nedelje</button><span class="small muted" id="pt-wkmsg"></span></div></div>
    <div class="grid2">
      <div class="panel"><h2>Tvoj lead</h2>${lbTable(leadRows, 'Lead')}</div>
      <div class="panel"><h2>Tvoji Pokemoni (doneti)</h2>${lbTable(broughtRows, 'Pokemon')}</div>
      <div class="panel"><h2>Protiv Pokemona (koje je doneo)</h2>${lbTable(oppRows, 'Protivnički Pokemon', 16)}<p class="small muted">Najslabiji rezultati dole u listi su kandidati za plan u tabu Planovi.</p></div>
      <div class="panel"><h2>Protivnički lead</h2>${lbTable(oppLeadRows, 'Njegov lead')}</div>
    </div>
    <div class="panel scroll"><h2>Partije (${games.length})</h2>
      <table class="stack"><thead><tr><th>Datum</th><th>Protivnik</th><th>Rezultat</th><th>Tvoj lead</th><th>Njegov lead</th><th>Njegova 4</th><th>Turnova</th><th></th></tr></thead><tbody>
      ${games.slice(0, 200).map((g) => `<tr><td class="num">${esc(g.date)}${g.game ? ` G${g.game}` : ''}</td><td>${esc(g.opp)}</td><td>${g.won === true ? '<span class="good">pobeda</span>' : g.won === false ? '<span class="bad">poraz</span>' : '–'}</td><td>${esc((g.leadMe || []).join(' + '))}</td><td>${esc((g.leadOpp || []).join(' + '))}</td><td class="small">${esc((g.broughtOpp || []).join(', '))}</td><td class="num">${g.turns || ''}</td><td><button class="ghost" data-del="${esc(g.id)}" title="Obriši iz biblioteke">×</button></td></tr>`).join('')}
      </tbody></table></div>`;
  out.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => { await lbDelete(b.dataset.del); renderLibrary(); }));
  $('pt-copywk').addEventListener('click', () => {
    const w = wl(cur), s = wl(curSets);
    const leadW = lbGroup(cur, (g) => [lbPair(g.leadMe)]).slice(0, 3).map((r) => `${r.k} ${r.w}–${r.l}`).join('; ');
    copy(`Nedelja od ${thisW}: ${cur.length} partija (${w.w}–${w.l}), ${curSets.length} setova (${s.w}–${s.l}). Leadovi: ${leadW || '–'}.`, $('pt-wkmsg'));
  });
}
function wireLibrary() {
  $('pt-import').addEventListener('click', lbImportAll);
  for (const [id, k] of [['pt-reg', 'reg'], ['pt-team', 'team'], ['pt-days', 'days']]) $(id).addEventListener('change', () => { LB.filter[k] = $(id).value; renderLibrary(); });
  $('pt-q').addEventListener('input', () => { LB.filter.q = $('pt-q').value; renderLibrary(); });
  lbInit();
}
