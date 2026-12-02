// ---------- Position editor + analyzer (tab Pozicija) ----------
// Set up any position (from a replay turn, or by hand), change HP / boosts / who is on the field / field
// effects, then let the exact search find the best play for both sides, the win chance with best play,
// his best reply and the whole optimal line.
const PZ = { mons: [], field: null, seq: 0, label: '', running: false, res: null };
const PZ_VOL = ['taunt', 'encore', 'disabled', 'perish', 'sub', 'trap', 'seed', 'yawn', 'slpAttempts', 'conf', 'confN', 'toxN', 'lastMove', 'lastFailed', 'abOverride', 'imprison', 'unburdenOn'];
const PZ_STATUS = ['', 'par', 'brn', 'psn', 'tox', 'slp', 'frz'];
const PZ_BOOSTS = ['atk', 'def', 'spa', 'spd', 'spe'];
function pzEmptyField() { return { weather: '', weatherLeft: 5, terrain: '', terrainLeft: 5, trLeft: 0, sides: { me: { tailwind: 0, reflect: 0, ls: 0, veil: 0, canMega: true }, opp: { tailwind: 0, reflect: 0, ls: 0, veil: 0, canMega: true } } }; }
const PZ_NATURES = ['Hardy', 'Adamant', 'Jolly', 'Brave', 'Modest', 'Timid', 'Quiet', 'Bold', 'Impish', 'Calm', 'Careful', 'Relaxed', 'Sassy', 'Lonely', 'Naughty', 'Mild', 'Rash', 'Hasty', 'Naive', 'Lax', 'Gentle'];
function pzMainAttack(info) {
  let ph = 0, sp = 0;
  for (const m of info.moves || []) { const d = Dex.moves.get(m); if (!d || !d.exists || d.category === 'Status' || d.name === 'Fake Out') continue; if (d.category === 'Physical') ph++; else sp++; }
  if (ph !== sp) return ph > sp ? 'atk' : 'spa';
  return info.species.baseStats.atk >= info.species.baseStats.spa ? 'atk' : 'spa';
}
function pzSpFor(set, side, info) { return set.sp && L.spTotal(set.sp) > 0 ? { ...set.sp } : L.assumeSp(set, 'popular', info.cats); }
function pzEntry(set, side, pos, extra) {
  const info = infoFor(set, false);
  return { id: ++PZ.seq, side, set, sp: pzSpFor(set, side, info), megaNow: false, pos, hp: 100, boosts: {}, status: '', itemGone: false, protectedLast: false, fakeOutOK: pos !== 'bench', choiceLock: '', extra: {}, ...(extra || {}) };
}
// from a replay turn: reuse the solver's own reading of the position
function pzFromReplay(rp, N, pSide) {
  const b = buildSolverState(rp, N, pSide);
  if (b.error) return b.error;
  const { st, reg } = b;
  PZ.mons = []; PZ.res = null;
  for (const m of Object.values(st.mons)) {
    const r = reg[m.key];
    const pos = st.active[m.side][0] === m.key ? 'a' : st.active[m.side][1] === m.key ? 'b' : m.hp > 0 ? 'bench' : 'out';
    const extra = {}; for (const k of PZ_VOL) if (m[k] !== undefined) extra[k] = m[k];
    if (m.seed) extra.seed = m.seed;
    PZ.mons.push({ id: ++PZ.seq, side: m.side, set: r.set, sp: { ...r.sp }, megaNow: r.megaNow, pos, hp: m.hp, boosts: { ...m.boosts }, status: m.status || '', itemGone: !!m.itemGone, protectedLast: !!m.protectedLast, fakeOutOK: !!m.fakeOutOK, choiceLock: /^Choice /.test(r.set.item || '') && !m.itemGone ? m.choiceLock || '' : '', extra });
  }
  PZ.field = { weather: st.weather || '', weatherLeft: st.weatherLeft || 5, terrain: st.terrain || '', terrainLeft: st.terrainLeft || 5, trLeft: st.trLeft || 0, sides: JSON.parse(JSON.stringify(st.sides)) };
  PZ.label = `${rp.players.p1} vs ${rp.players.p2}${rp.game ? ' G' + rp.game : ''}, početak T${N}`;
  PZ.turn = N;
  return null;
}
// build the solver state + set registry from the editor
function pzBuild() {
  const st = { turn: PZ.turn || 1, weather: PZ.field.weather, terrain: PZ.field.terrain, trLeft: +PZ.field.trLeft || 0, sides: JSON.parse(JSON.stringify(PZ.field.sides)), mons: {}, active: { me: [null, null], opp: [null, null] }, bench: { me: [], opp: [] } };
  if (st.weather) st.weatherLeft = +PZ.field.weatherLeft || 5;
  if (st.terrain) st.terrainLeft = +PZ.field.terrainLeft || 5;
  const reg = {}, errors = [];
  for (const e of PZ.mons) {
    const info = infoFor(e.set, e.megaNow);
    if (!info.ok) { errors.push(`${e.set.species}: ${info.error || 'nepoznat'}`); continue; }
    const k = `${e.side}${e.id}`;
    const sp = e.sp;
    let megaForm = null, megaInfo = null;
    if (!e.megaNow) { const mi = infoFor(e.set, true); if (mi.ok && mi.mega) { megaInfo = mi; megaForm = { name: mi.species.name, types: [...mi.species.types], ability: mi.ability, speedBase: L.calcStat('spe', mi.species.baseStats.spe, sp.spe || 0, mi.nature) }; } }
    const infoNoItem = !e.megaNow && e.set.item ? infoFor({ ...e.set, item: '' }, false) : null;
    reg[k] = { set: e.set, sp, info, megaInfo, megaNow: e.megaNow, infoNoItem, source: 'editor' };
    const hp = e.pos === 'out' ? 0 : Math.max(0, Math.min(100, +e.hp || 0));
    st.mons[k] = {
      key: k, side: e.side, name: info.species.name, types: [...info.species.types], ability: info.ability, item: e.megaNow || e.itemGone ? '' : (info.item || ''),
      speedBase: L.calcStat('spe', info.species.baseStats.spe, sp.spe || 0, info.nature), maxHp: L.calcStat('hp', info.species.baseStats.hp, sp.hp || 0, info.nature),
      moves: solverMoves(info), hp, boosts: { ...e.boosts }, status: e.status || '', itemGone: !!e.itemGone, unburdenOn: !!e.itemGone, mega: false, megaForm,
      fakeOutOK: !!e.fakeOutOK, protectedLast: !!e.protectedLast, inPlay: true, choiceLock: e.choiceLock || null, slpAttempts: 0, yawn: 0, conf: 0, confN: 0, toxN: 0,
      atkStat: L.calcStat('atk', info.species.baseStats.atk, sp.atk || 0, info.nature), defStat: L.calcStat('def', info.species.baseStats.def, sp.def || 0, info.nature),
      lastMove: e.choiceLock || null, lastFailed: false, taunt: 0, encore: null, disabled: null, perish: 0, sub: 0, imprison: false, abOverride: null, trap: null,
      ...e.extra,
    };
    if (e.choiceLock) st.mons[k].lastMove = e.choiceLock;
    if (hp > 0 && (e.pos === 'a' || e.pos === 'b')) {
      const slot = e.pos === 'a' ? 0 : 1;
      if (st.active[e.side][slot]) errors.push(`${e.side === 'me' ? 'Tvoj' : 'Njegov'} slot ${e.pos.toUpperCase()} je zauzet dva puta.`);
      else st.active[e.side][slot] = k;
    }
  }
  for (const sd of ['me', 'opp']) st.bench[sd] = Object.values(st.mons).filter((m) => m.side === sd && m.hp > 0 && !st.active[sd].includes(m.key)).map((m) => m.key);
  if (!st.active.me.some(Boolean) || !st.active.opp.some(Boolean)) errors.push('Obe strane moraju imati bar jednog Pokemona na terenu (A ili B).');
  return { st, reg, errors };
}
function pzCandidates(side) {
  const out = [];
  if (side === 'me') for (const t of team) if (t.ok) out.push({ label: t.label + ' (tvoj tim)', set: t.set });
  if (side === 'opp' && lastReplay) {
    const oSide = lastReplay.me === 'p1' ? 'p2' : 'p1';
    for (const sh of lastReplay.rp.sheets[oSide] || []) { const s = packedToSet(sh); out.push({ label: `${s.species}${s.item ? ' @ ' + s.item : ''} (OTS iz replay-a)`, set: s }); }
  }
  for (const m of meta) if (m.ok) out.push({ label: m.label + (m.item ? ' @ ' + m.item : '') + ' (meta)', set: { ...m.set } });
  return out;
}
function pzMonCard(e) {
  const info = infoFor(e.set, e.megaNow);
  const mega = infoFor(e.set, true);
  const canMegaForm = mega.ok && mega.mega;
  const choice = /^Choice /.test(e.set.item || '');
  const moves = (info.ok ? info.moves : e.set.moves || []).filter(Boolean);
  const bInputs = PZ_BOOSTS.map((k) => `<label class="small">${k}<select data-f="boost" data-k="${k}" data-id="${e.id}">${[-6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6].map((v) => `<option${(e.boosts[k] || 0) === v ? ' selected' : ''}>${v}</option>`).join('')}</select></label>`).join(' ');
  return `<div class="card pz-mon${e.pos === 'a' || e.pos === 'b' ? ' pz-active' : ''}" style="${e.pos === 'out' ? 'opacity:.55' : ''}">
    <div class="row" style="justify-content:space-between"><span>${e.pos === 'a' || e.pos === 'b' ? `<span class="pz-slot">${e.pos.toUpperCase()}</span> ` : ''}<b>${esc(info.ok ? info.species.name : e.set.species)}</b> ${info.ok ? typeChips(info.species.types) : ''}</span><button class="ghost" data-del="${e.id}" title="Ukloni">×</button></div>
    <div class="small muted">${esc(e.set.item || 'bez itema')} · ${esc(info.ok ? info.ability : '')} · ${esc(spTxt(e.sp) || '')}${info.ok ? ` · brzina ${L.calcStat('spe', info.species.baseStats.spe, e.sp.spe || 0, info.nature)}` : ''}</div>
    ${info.ok && info.warnings.filter((w) => /Mega iz/.test(w)).length ? `<div class="small warn">${esc(info.warnings.find((w) => /Mega iz/.test(w)))}</div>` : ''}
    ${e.pos !== 'out' ? hpBar(e.hp) : ''}
    <div class="row small" style="margin-top:4px">
      <label>Mesto <select data-f="pos" data-id="${e.id}">${[['a', 'teren A'], ['b', 'teren B'], ['bench', 'pozadi'], ['out', 'pao']].map(([v, t]) => `<option value="${v}"${e.pos === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>HP % <input type="number" min="0" max="100" step="1" value="${Math.round(e.hp)}" data-f="hp" data-id="${e.id}" style="width:64px"></label>
      <label>Status <select data-f="status" data-id="${e.id}">${PZ_STATUS.map((s) => `<option value="${s}"${e.status === s ? ' selected' : ''}>${s || '—'}</option>`).join('')}</select></label>
    </div>
    <div class="row small" style="margin-top:4px">
      <label title="Stat Points: HP / Atk / Def / SpA / SpD / Spe (zbir do 66, po statu do 32)">Spread <input type="text" value="${['hp', 'atk', 'def', 'spa', 'spd', 'spe'].map((k) => e.sp[k] || 0).join('/')}" data-f="spread" data-id="${e.id}" style="width:120px"></label>
      <label>Natura <select data-f="nature" data-id="${e.id}">${PZ_NATURES.map((n) => `<option${(e.set.nature || 'Hardy') === n ? ' selected' : ''}>${n}</option>`).join('')}</select></label>
      ${e.side === 'opp' ? `<button class="ghost small" data-preset="max" data-id="${e.id}" title="32 u glavni napadni stat i u Speed, ostatak HP">max napad</button><button class="ghost small" data-preset="bulky" data-id="${e.id}" title="32 HP, 17 Def, 17 SpD">bulky</button>` : ''}
    </div>
    <div class="row small" style="margin-top:4px">${bInputs}</div>
    <div class="row small" style="margin-top:4px">
      ${e.megaNow ? `<button class="ghost small" data-unmega="${e.id}" title="Vrati u formu pre Mega Evolucije">vrati bez Mege</button>` : canMegaForm ? `<label><input type="checkbox" data-f="megaNow" data-id="${e.id}"> već megaovan</label>` : ''}
      ${e.set.item ? `<label><input type="checkbox" data-f="itemGone" data-id="${e.id}"${e.itemGone ? ' checked' : ''}> item potrošen</label>` : ''}
      <label><input type="checkbox" data-f="protectedLast" data-id="${e.id}"${e.protectedLast ? ' checked' : ''}> Protect prošli turn</label>
      ${moves.includes('Fake Out') ? `<label><input type="checkbox" data-f="fakeOutOK" data-id="${e.id}"${e.fakeOutOK ? ' checked' : ''}> Fake Out dostupan</label>` : ''}
      ${choice && !e.itemGone ? `<label title="Iz replay-a se čita samo; u pretrazi se Pokemon sa Choice itemom posle prvog napada sam zaključa (samo taj napad ili switch)">Choice lock <select data-f="choiceLock" data-id="${e.id}"><option value="">nije zaključan</option>${moves.map((mv) => `<option${e.choiceLock === mv ? ' selected' : ''}>${esc(mv)}</option>`).join('')}</select></label>` : ''}
    </div></div>`;
}
function pzSave() { try { store.set('pz', JSON.stringify({ mons: PZ.mons, field: PZ.field, label: PZ.label, turn: PZ.turn, seq: PZ.seq })); } catch { /* ignore */ } }
function pzRestore() { try { const o = JSON.parse(store.get('pz', 'null')); if (o && o.field) { PZ.mons = o.mons || []; PZ.field = o.field; PZ.label = o.label || ''; PZ.turn = o.turn || 1; PZ.seq = o.seq || 100; } } catch { /* ignore */ } }
// last result is kept in the browser after every depth, so a crash or reload does not lose a long analysis
function pzSaveRes(z) {
  try {
    const r = z.res;
    store.set('pz-res', JSON.stringify({ pos: z.posSnap, size: z.size, ms: z.ms, partial: !!z.partial, res: { d: r.d, rows: [...r.rows], cols: r.cols, eqY: r.eqY, eqX: r.eqX || null, value: r.value, solved: r.solved, full: r.full, sims: r.sims, line: r.line || null, lineFrom: r.lineFrom, maximin: r.maximin || null, plan: r.plan || null, par: r.par || 0 } }));
  } catch { /* storage full: keep going */ }
}
function pzLoadRes() {
  try {
    const o = JSON.parse(store.get('pz-res', 'null'));
    if (!o || !o.res) return false;
    const now = JSON.stringify({ mons: PZ.mons, field: PZ.field, label: PZ.label, turn: PZ.turn });
    if (JSON.stringify(o.pos) !== now) return false;
    const { st, reg, errors } = pzBuild(); if (errors.length) return false;
    const cfg = solverCfg(), dmg = makeDmg(reg);
    const mine = S.jointActions(st, 'me', { dmg, predictSwitch: false }), theirs = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
    const blend = cfg.P.blend != null ? cfg.P.blend : S.DEFAULT_P.blend;
    PZ.res = { st, reg, mine, theirs, blend, cfg, dmg, size: o.size, posSnap: o.pos, res: { ...o.res, rows: new Map(o.res.rows) }, partial: o.partial, ms: o.ms, restored: true };
    return true;
  } catch { return false; }
}
function renderPosition() {
  const out = $('pz-edit'); if (!out || !ready) return;
  if (!PZ.field && !PZ.restored) { PZ.restored = true; pzRestore(); try { PZ.mons.forEach((e) => infoFor(e.set, e.megaNow)); } catch { PZ.mons = []; PZ.field = null; } }
  if (PZ.field) pzSave();
  if (!PZ.res && !PZ.triedRes && PZ.field) { PZ.triedRes = true; if (pzLoadRes()) { setTimeout(() => { pzRender(); const stt = $('pz-status'); if (stt) stt.textContent = `Prikazan sačuvan rezultat (dubina ${PZ.res.res.d} turna${PZ.res.partial ? ', nije završeno' : ''}).`; }, 0); } }
  const rpOk = !!lastReplay;
  $('pz-fromturn').innerHTML = rpOk ? lastReplay.rp.turns.map((t, i) => (i > 0 && t.start ? `<option value="${i}">T${i}</option>` : '')).join('') : '';
  $('pz-load').disabled = !rpOk;
  $('pz-src').textContent = rpOk ? `${lastReplay.rp.players.p1} vs ${lastReplay.rp.players.p2}${lastReplay.rp.game ? ' G' + lastReplay.rp.game : ''}` : 'nema učitanog replay-a (tab Replay)';
  if (!PZ.field) { out.innerHTML = '<p class="small muted">Učitaj poziciju iz replay-a ili klikni "Prazna pozicija".</p>'; $('pz-out').innerHTML = ''; return; }
  const f = PZ.field;
  const sideHtml = (sd) => {
    const s = f.sides[sd];
    const cands = pzCandidates(sd);
    return `<div class="panel"><h2>${sd === 'me' ? 'Ti' : 'Protivnik'}</h2>
      <div class="row small"><label><input type="checkbox" data-sf="canMega" data-sd="${sd}"${s.canMega ? ' checked' : ''}> Mega još dostupna</label>
        <label>Tailwind <input type="number" min="0" max="4" value="${s.tailwind || 0}" data-sf="tailwind" data-sd="${sd}" style="width:52px"></label>
        <label>Reflect <input type="number" min="0" max="8" value="${s.reflect || 0}" data-sf="reflect" data-sd="${sd}" style="width:52px"></label>
        <label>Light Screen <input type="number" min="0" max="8" value="${s.ls || 0}" data-sf="ls" data-sd="${sd}" style="width:52px"></label>
        <label>Aurora Veil <input type="number" min="0" max="8" value="${s.veil || 0}" data-sf="veil" data-sd="${sd}" style="width:52px"></label></div>
      ${[['a', 'b'], ['bench'], ['out']].map((poss, gi) => { const list = PZ.mons.filter((e) => e.side === sd && poss.includes(e.pos)).sort((x, y) => (x.pos < y.pos ? -1 : 1)); const title = ['Na terenu na početku turna', 'Pozadi', 'Pali'][gi]; return list.length || gi === 0 ? `<div class="pz-group pz-${gi}"><div class="pz-gt">${title}${gi === 0 ? ` (${list.length}/2)` : ''}</div><div class="cards">${list.map(pzMonCard).join('') || '<p class="small muted">Niko.</p>'}</div></div>` : ''; }).join('')}
      <div class="row small" style="margin-top:8px">Dodaj: <select id="pz-add-${sd}">${(() => { const have = new Set(PZ.mons.filter((e) => e.side === sd).map((e) => L.toID(e.set.species))); const first = cands.findIndex((c) => !have.has(L.toID(c.set.species))); return cands.map((c, i) => `<option value="${i}"${i === first ? ' selected' : ''}>${esc(c.label)}</option>`).join(''); })()}</select><button data-add="${sd}">Dodaj</button></div></div>`;
  };
  out.innerHTML = `<div class="panel"><h2>Teren${PZ.label ? ` <span class="small muted">(${esc(PZ.label)})</span>` : ''}</h2>
      <div class="row small">
        <label>Vreme <select data-ff="weather">${['', 'Sand', 'Rain', 'Sun', 'Snow'].map((w) => `<option value="${w}"${f.weather === w ? ' selected' : ''}>${w || '—'}</option>`).join('')}</select></label>
        <label>još turnova <input type="number" min="1" max="8" value="${f.weatherLeft}" data-ff="weatherLeft" style="width:52px"></label>
        <label>Teren <select data-ff="terrain">${['', 'Psychic', 'Grassy', 'Electric', 'Misty'].map((w) => `<option value="${w}"${f.terrain === w ? ' selected' : ''}>${w || '—'}</option>`).join('')}</select></label>
        <label>još turnova <input type="number" min="1" max="8" value="${f.terrainLeft}" data-ff="terrainLeft" style="width:52px"></label>
        <label>Trick Room još <input type="number" min="0" max="5" value="${f.trLeft}" data-ff="trLeft" style="width:52px"></label>
      </div><p class="small muted" style="margin:6px 0 0">"Još turnova" uključuje turn koji se sada igra (1 = ističe na kraju ovog turna).</p></div>
    <div class="grid2">${sideHtml('me')}${sideHtml('opp')}</div>`;
}
function pzCtx(st, cfg, dmg, blend) { return { dmg, W: cfg.W, keys: cfg.keys, P: cfg.P, blend, K: 6, base: S.score(st, cfg.W, cfg.keys), nodes: 0, sims: 0, deadline: 0, Droot: 2, Dinner: 1, win: true, Eroot: cfg.W.sporedneDubina != null ? cfg.W.sporedneDubina : 1, Einner: 0 }; }
async function pzRun() {
  if (PZ.running) return;
  const { st, reg, errors } = pzBuild();
  const out = $('pz-out'), stat = $('pz-status');
  if (errors.length) { out.innerHTML = `<div class="panel"><p class="small bad">${errors.map(esc).join('<br>')}</p></div>`; return; }
  const cfg = solverCfg();
  const dmg = makeDmg(reg);
  const mine = S.jointActions(st, 'me', { dmg, predictSwitch: false }), theirs = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
  if (!mine.length || !theirs.length) { out.innerHTML = '<div class="panel"><p class="small bad">Nema legalnih poteza za jednu stranu.</p></div>'; return; }
  const blend = cfg.P.blend != null ? cfg.P.blend : S.DEFAULT_P.blend;
  const ctx = pzCtx(st, cfg, dmg, blend);
  PZ.running = true; PZ.stopped = false; $('pz-go').disabled = true; $('pz-stop').style.display = '';
  const t0 = performance.now();
  const alive = (sd) => Object.values(st.mons).filter((m) => m.side === sd && m.hp > 0).length;
  const size = `${alive('me')}v${alive('opp')}`;
  out.innerHTML = '';
  const base = { st, reg, mine, theirs, blend, cfg, dmg, size, posSnap: JSON.parse(JSON.stringify({ mons: PZ.mons, field: PZ.field, label: PZ.label, turn: PZ.turn })) };
  stat.textContent = `Računam ${size}: ${mine.length} × ${theirs.length} kombinacija ovog turna…`;
  let res = null;
  try {
    res = await endgameExact(st, mine, theirs, ctx, 7 * 24 * 3600000, (d, a, n, ph, cells) => {
      const what = ph === 'root' ? `rešavam ovaj turn: ${cells} kombinacija izračunato` : ph === 'maximin' ? `proveravam siguran potez protiv svakog njegovog odgovora ${Math.round((a / n) * 100)}%` : ph === 'depth' ? 'gotovo' : `ocenjujem tvoje opcije ${Math.round((a / n) * 100)}%`;
      stat.textContent = `Računam ${size} (sve opcije obe strane): dubina ${d} turna · ${what} · ${((performance.now() - t0) / 1000).toFixed(0)} s${PZ.res && PZ.res.partial ? ` · rezultat ispod je sa dubine ${PZ.res.res.d}` : ''}`;
    }, {}, reg, false, { maximin: true, untilFull: true, par: store.get('pz-par', '0') === '1', onDepth: (b) => { PZ.res = { ...base, res: b, partial: true, ms: Math.round(performance.now() - t0) }; pzSaveRes(PZ.res); pzRender(); } });
  } catch (e) { out.innerHTML = `<div class="panel"><p class="small bad">Greška: ${esc(String(e.message || e))}</p></div>`; }
  PZ.running = false; $('pz-go').disabled = false; $('pz-stop').style.display = 'none';
  if (res) { PZ.res = { ...base, res, partial: false, ms: Math.round(performance.now() - t0) }; pzSaveRes(PZ.res); stat.textContent = res.par ? `Računato na ${res.par} jezgara (${((performance.now() - t0) / 1000).toFixed(1)} s).` : ''; pzRender(); return; }
  if (PZ.res && PZ.res.partial) { stat.textContent = `Zaustavljeno. Prikazan je rezultat sa dubine ${PZ.res.res.d} turna.`; pzRender(); }
  else if (!out.querySelector('.bad')) stat.textContent = 'Zaustavljeno pre prve dubine.';
}
function pzVerdict(v, solved) {
  if (v >= 0.97) return solved ? 'Siguran put ka pobedi' : 'Skoro siguran put ka pobedi';
  if (v >= 0.8) return 'Vrlo verovatan put ka pobedi';
  if (v >= 0.6) return 'Prednost';
  if (v > 0.4) return 'Otvorena pozicija';
  if (v > 0.2) return 'Lošije za tebe';
  if (v > 0.03) return 'Teško: treba ti njegova greška';
  return solved ? 'Izgubljeno uz njegovu tačnu igru' : 'Skoro izgubljeno uz njegovu tačnu igru';
}
function pzRender() {
  const z = PZ.res; if (!z) return;
  const { st, mine, theirs, res } = z;
  const pri = S.priorWeights(st, 'opp', res.cols.map((j) => theirs[j]), z.cfg.P, z.dmg);
  const model = res.cols.map((_, k) => (1 - z.blend) * res.eqY[k] + z.blend * pri[k]);
  const mmOf = new Map((res.maximin || []).map((m) => [m.i, m]));
  const rows = [...res.rows.entries()].map(([i, v]) => ({ i, vsEq: v.reduce((a, x, k) => a + x * res.eqY[k], 0), exp: v.reduce((a, x, k) => a + x * model[k], 0), mm: mmOf.get(i) })).sort((a, b) => ((b.mm ? b.mm.worst : -1) - (a.mm ? a.mm.worst : -1)) || b.vsEq - a.vsEq);
  const eqRep = res.cols.map((j, k) => ({ j, w: res.eqY[k] })).filter((x) => x.w > 0.04).sort((a, b) => b.w - a.w);
  const eqMine = (res.eqX && res.eqX.length ? res.eqX : [[res.lineFrom != null ? res.lineFrom : rows[0].i, 1]]).filter(([, p]) => p > 0.04).sort((a, b) => b[1] - a[1]);
  const brTop = (() => { const i = eqMine[0][0], v = res.rows.get(i); if (!v) return null; let k = 0; v.forEach((x, n) => { if (x < v[k]) k = n; }); return { i, j: res.cols[k], v: v[k] }; })();
  const ps = res.plan && res.plan.safe;
  const safe = res.maximin && ((ps && res.maximin.find((m) => m.i === ps.i)) || res.maximin[0]);
  const tieLuck = ps && res.maximin[0] && res.maximin[0].i !== ps.i;
  const tr = res.plan && res.plan.tree;
  const picker = res.cols.map((j, k) => ({ j, p: model[k] })).sort((a, b) => b.p - a.p).slice(0, 10);
  const g = safe ? safe.worst : null, v = res.value;
  const verdict = g != null && g >= 0.97 ? 'Siguran put ka pobedi, šta god on odigrao' : g != null && g >= 0.8 ? 'Vrlo verovatna pobeda, šta god on odigrao' : v >= 0.8 ? 'Vrlo verovatan put ka pobedi uz najbolju igru' : v >= 0.6 ? 'Prednost' : v > 0.4 ? 'Otvorena pozicija' : v > 0.2 ? 'Lošije za tebe' : v > 0.03 ? 'Teško: treba ti njegova greška' : 'Izgubljeno uz njegovu tačnu igru';
  const depthTxt = res.full ? `rešeno do kraja (${res.d} turna)` : `dubina ${res.d} turna, dalje procena${z.partial && PZ.running ? '; računam dublje' : ''}`;
  const desc = (side, a) => esc(S.describe(st, side, a));
  const bestPractical = rows.slice().sort((a, b) => b.exp - a.exp)[0];
  $('pz-out').innerHTML = `<div class="panel" style="border-color:${(g != null ? g : v) >= 0.8 ? 'var(--ko1)' : v <= 0.2 ? 'var(--bad)' : 'var(--line)'}">
    <h2>${esc(verdict)}</h2>
    <p class="small" style="margin:0 0 4px">Protivnik u ovoj analizi (šteta zavisi od ovoga): ${(z.posSnap.mons || []).filter((e) => e.side === 'opp' && e.pos !== 'out').map((e) => `<b>${esc(e.set.species)}</b> ${esc(e.set.nature || '')} ${['hp', 'atk', 'def', 'spa', 'spd', 'spe'].map((k) => (e.sp || {})[k] || 0).join('/')}`).join(' · ')} <span class="muted">(HP/Atk/Def/SpA/SpD/Spe; menja se u kartici Pokemona)</span></p>
    <p class="small muted" style="margin:0 0 8px">${z.size} · ${depthTxt} · ${(z.ms / 1000).toFixed(0)} s · ${res.sims || 0} simulacija</p>
    ${safe ? `<div class="card"><b>1) Siguran potez: ${desc('me', mine[safe.i])}</b> <span class="small muted">(najbolji i kad on zna šta igraš)</span>${tieLuck ? '<div class="small muted">Više poteza garantuje isto; izabran je onaj kome treba manje sreće, pa onaj koji više napreduje ovaj turn.</div>' : ''}
      <div class="small">Garantuje najmanje <b>${pctTxt(safe.worst)}</b> šta god on odigrao ovaj turn (posle toga obe strane igraju najbolje). Najgori odgovor za tebe: ${desc('opp', theirs[safe.worstJ])}.</div>
      <details style="margin-top:6px"><summary class="small">Kako ovaj potez prolazi protiv njegovih opcija (od najgore za tebe)</summary>
        <table class="small"><thead><tr><th>Njegov potez</th><th>Tvoja šansa posle</th></tr></thead><tbody>${safe.per.map(([j, x]) => `<tr><td>${desc('opp', theirs[j])}</td><td class="num">${pctTxt(x)}</td></tr>`).join('')}</tbody></table>
        <p class="small muted">Prikazano 12 njegovih najboljih odgovora; svi ostali su za tebe bolji.</p></details></div>` : ''}
    <div class="card" style="margin-top:8px"><b>2) Uz najbolju igru obe strane: ${pctTxt(v)}</b>
      <div class="small muted">Vrednost kad oba igrača <b>mešaju</b> poteze tako da onaj drugi ne može da ih pročita (kao kamen-papir-makaze). Ovo nije odgovor na jedan određeni tvoj potez.</div>
      <div class="small" style="margin-top:4px"><b>Ti ovaj turn:</b> ${eqMine.map((x) => `${desc('me', mine[x[0]])}${eqMine.length > 1 ? ` <span class="muted">(${Math.round(x[1] * 100)}% puta)</span>` : ''}`).join(' · ')}</div>
      <div class="small"><b>On ovaj turn:</b> ${eqRep.map((x) => `${desc('opp', theirs[x.j])}${eqRep.length > 1 ? ` <span class="muted">(${Math.round(x.w * 100)}% puta)</span>` : ''}`).join(' · ')}</div>
      ${eqRep.length > 1 || eqMine.length > 1 ? '<div class="small muted">Više opcija = mešanje u istom turnu (procenti su koliko često), ne potezi u narednim turnovima.</div>' : ''}
      ${brTop ? `<div class="small" style="margin-top:4px">Ako sigurno igraš <b>${desc('me', mine[brTop.i])}</b>, njegov najbolji odgovor na to je <b>${desc('opp', theirs[brTop.j])}</b> → tvoja šansa ${pctTxt(brTop.v)}.</div>` : ''}
      <div class="small muted">Ravnoteža: kad on ne zna šta ćeš ti, ovo je njegova najbolja raspodela. Ako mora da pogađa (mešanje), tvoj ishod zavisi od njegovog izbora; zato gore stoji i siguran potez.</div></div>
    ${bestPractical && safe && bestPractical.i !== safe.i && bestPractical.exp > safe.worst + 0.05 ? `<div class="small" style="margin-top:6px">Ako ne igra savršeno (navike iz Podešavanja): <b>${desc('me', mine[bestPractical.i])}</b> → ${pctTxt(bestPractical.exp)}</div>` : ''}
    ${ps ? optimalLineHtml(ps.line, PZ.turn || 1, '3) Sigurna linija: svaki turn tvoj siguran potez, on najbolji odgovor na njega', 'garantovano = tvoja šansa i kad on svaki turn pogodi šta igraš; ↳ = sreća koja menja šansu za više od 15 poena') : ''}
    ${tr ? pzTreeHtml(z, tr, picker, desc) : ''}
    ${res.line ? `<details style="margin-top:6px"><summary class="small">5) Linija uz mešanje obe strane (svaki turn tvoj i njegov potez)</summary>${optimalLineHtml(res.line, PZ.turn || 1, 'Optimalna linija do kraja')}</details>` : ''}
    <table style="margin-top:10px"><thead><tr><th>#</th><th>Tvoja opcija</th><th title="Najgori slučaj protiv svakog njegovog poteza ovaj turn">Garantovano</th><th title="Protiv njegove ravnotežne igre">vs najbolja igra</th><th title="Sa njegovim navikama">sa navikama</th></tr></thead>
    <tbody>${rows.slice(0, 15).map((r, n) => `<tr><td>${n + 1}</td><td>${desc('me', mine[r.i])}</td><td class="dmg">${r.mm ? (r.mm.bound ? '≤ ' : '') + pctTxt(r.mm.worst) : '<span class="muted">–</span>'}</td><td class="small">${pctTxt(r.vsEq)}</td><td class="small">${pctTxt(r.exp)}</td></tr>`).join('')}</tbody></table>
    <p class="small muted">"Garantovano" je izračunato za najjače kandidate (do 8); "≤" znači da je provera stala čim je bilo jasno da taj potez ne može da bude sigurniji od najboljeg. Pretraga: sve opcije obe strane na svakom turnu.</p>
    <div class="row" style="margin-top:8px"><button id="pz-saveres">Sačuvaj analizu trajno</button><span class="small muted" id="pz-saveres-msg">u bazu aplikacije, da je posle zajedno pogledamo</span></div>
    ${dgHtml('dg-pz')}</div>`;
  pzTreeWire(z);
  $('pz-saveres').onclick = async () => {
    const msg = $('pz-saveres-msg');
    const lineTxt = (ls) => (ls || []).map((l) => (l.end ? { kraj: l.end } : l.cut ? { cut: true } : { ti: l.me, on: l.opp, sansa: l.value, garantovano: l.guar, log: l.log, mixTi: l.mixMe, mixOn: l.mixOpp, posle: l.after, sreca: l.luck }));
    const doc = { when: new Date().toISOString(), label: z.posSnap.label || 'ručna pozicija', turn: z.posSnap.turn || 1, size: z.size, d: res.d, full: !!res.full, partial: !!z.partial, value: res.value, sec: Math.round(z.ms / 1000), sims: res.sims || 0, par: res.par || 0,
      safe: safe ? { potez: S.describe(st, 'me', mine[safe.i]), garantovano: safe.worst, najgoriOdgovor: S.describe(st, 'opp', theirs[safe.worstJ]), protiv: safe.per.map(([j, x]) => [S.describe(st, 'opp', theirs[j]), x]) } : null,
      ravnotezaOn: eqRep.map((x) => [S.describe(st, 'opp', theirs[x.j]), x.w]),
      opcije: rows.slice(0, 15).map((r) => ({ potez: S.describe(st, 'me', mine[r.i]), garantovano: r.mm ? r.mm.worst : null, granica: !!(r.mm && r.mm.bound), vsRavnoteza: r.vsEq, saNavikama: r.exp })),
      linijaSigurna: lineTxt(ps && ps.line), linijaRavnoteza: lineTxt(res.line),
      stablo: tr ? { potez: S.describe(st, 'me', mine[tr.i]), ocekivano: tr.ev, odgovori: tr.replies.map((x) => ({ on: S.describe(st, 'opp', theirs[x.j]), verovatnoca: x.w, tvojIzbor: !!x.picked, sansa: x.v, linija: lineTxt(x.line) })) } : null, pozicija: z.posSnap };
    const id = doc.when.replace(/[^0-9]/g, '').slice(0, 14) + '-' + String(doc.label).toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 30) + '-t' + doc.turn;
    try { const loc = JSON.parse(store.get('pz-saved', '[]')) || []; loc.push(doc); store.set('pz-saved', JSON.stringify(loc.slice(-30))); } catch { /* full */ }
    const db = await dgDb();
    if (db) { try { await db.doc('analyses/' + id).set(doc); msg.textContent = 'Sačuvano. Reci mi "pogledaj sačuvane analize".'; } catch (e) { msg.textContent = 'Sačuvano samo u ovom browseru.'; } }
    else msg.textContent = 'Sačuvano samo u ovom browseru.';
  };
  dgWire('dg-pz', { where: 'pozicija', game: z.posSnap.label || 'ručna pozicija', turn: z.posSnap.turn || 1, side: 'me', solverBest: safe ? S.describe(st, 'me', mine[safe.i]) : S.describe(st, 'me', mine[rows[0].i]), solverVal: `${safe ? 'garantovano ' + pctTxt(safe.worst) + ' · ' : ''}ravnoteža ${pctTxt(v)} · dubina ${res.d}`, position: z.posSnap });
}
// Tree: my best move against his 2-3 likely replies; each reply followed for 3 turns. He can be "read" by hand.
function pzTreeHtml(z, tr, picker, desc) {
  const { mine, theirs } = z;
  const picked = tr.replies.some((x) => x.picked);
  const chosen = new Set(tr.replies.map((x) => x.j));
  return `<div class="card" style="margin-top:8px"><b>4) Stablo: ${desc('me', mine[tr.i])}</b> <span class="small muted">najbolji potez protiv ${picked ? 'odgovora koje si ti izabrao' : 'njegovih najverovatnijih odgovora'}; očekivano ${pctTxt(tr.ev)}</span>
    <table class="small"><thead><tr><th>Njegov odgovor</th><th>${picked ? 'Težina' : 'Verovatnoća'}</th><th>Tvoja šansa posle</th></tr></thead><tbody>${tr.replies.map((x) => `<tr><td>${desc('opp', theirs[x.j])}</td><td class="num">${Math.round(x.w * 100)}%</td><td class="num">${pctTxt(x.v)}</td></tr>`).join('')}</tbody></table>
    ${tr.replies.map((x, n) => `<details${n === 0 ? ' open' : ''} style="margin-top:4px"><summary class="small"><b>Ako on igra ${desc('opp', theirs[x.j])}</b> (${Math.round(x.w * 100)}%) → ${pctTxt(x.v)}</summary>${optimalLineHtml(x.line, PZ.turn || 1, 'Grana', 'T1 tvoj potez i ovaj njegov odgovor, dalje tvoj najbolji potez protiv njegovih verovatnih i njegov najverovatniji; ↳ = sreća koja menja šansu za više od 15 poena')}</details>`).join('')}
    <details style="margin-top:6px"><summary class="small">Izaberi sam njegove odgovore ("mislim da će ovo")</summary>
      <div class="small">${picker.map((x) => `<label style="display:block"><input type="checkbox" data-pzrep="${x.j}"${chosen.has(x.j) ? ' checked' : ''}> ${desc('opp', theirs[x.j])} <span class="muted">(model ${Math.round(x.p * 100)}%)</span></label>`).join('')}</div>
      <div class="row small" style="margin-top:4px"><button id="pz-tree-go">Preračunaj stablo</button><button id="pz-tree-reset">Vrati predlog engine-a</button><span class="muted" id="pz-tree-msg">1–3 odgovora; tvoj izbor ima jednaku težinu</span></div></details></div>`;
}
function pzTreeWire(z) {
  const go = $('pz-tree-go'); if (!go) return;
  const run = async (replies) => {
    const msg = $('pz-tree-msg');
    if (replies && (replies.length < 1 || replies.length > 3)) { msg.textContent = 'Izaberi 1–3 odgovora.'; return; }
    go.disabled = true; msg.textContent = 'Računam stablo…';
    const ctx = pzCtx(z.st, z.cfg, z.dmg, z.blend);
    try {
      const r = await planTreeRun(z.st, z.mine, z.theirs, ctx, z.res, replies, z.reg, 30000);
      if (r && r.tree) { z.res.plan = { ...(z.res.plan || {}), tree: r.tree }; pzSaveRes(z); pzRender(); return; }
      msg.textContent = 'Nije uspelo.';
    } catch (e) { msg.textContent = 'Greška: ' + (e.message || e); }
    go.disabled = false;
  };
  go.onclick = () => run([...document.querySelectorAll('[data-pzrep]')].filter((x) => x.checked).map((x) => +x.dataset.pzrep));
  $('pz-tree-reset').onclick = () => run(null);
}
function wirePosition() {
  const ed = $('pz-edit');
  const find = (id) => PZ.mons.find((e) => e.id === +id);
  ed.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.dataset.ff) { PZ.field[t.dataset.ff] = t.type === 'number' ? +t.value : t.value; renderPosition(); return; }
    if (t.dataset.sf) { const s = PZ.field.sides[t.dataset.sd]; s[t.dataset.sf] = t.type === 'checkbox' ? t.checked : +t.value; return; }
    const e = t.dataset.id && find(t.dataset.id); if (!e) return;
    const f = t.dataset.f;
    if (f === 'boost') { e.boosts[t.dataset.k] = +t.value; if (!e.boosts[t.dataset.k]) delete e.boosts[t.dataset.k]; return; }
    if (f === 'spread') {
      const v = t.value.split(/[^0-9]+/).filter((x) => x !== '').map(Number);
      if (v.length === 6) { const sp = {}; ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].forEach((k, n) => { const x = Math.max(0, Math.min(32, v[n] || 0)); if (x) sp[k] = x; }); if (L.spTotal(sp) <= 66) e.sp = sp; else alertSmall('Zbir SP je veći od 66.'); }
      else alertSmall('Upiši 6 brojeva: HP/Atk/Def/SpA/SpD/Spe.');
      renderPosition(); return;
    }
    if (f === 'nature') { e.set = { ...e.set, nature: t.value }; renderPosition(); return; }
    if (t.type === 'checkbox') e[f] = t.checked; else if (f === 'hp') e.hp = Math.max(0, Math.min(100, +t.value || 0)); else e[f] = t.value;
    if (f === 'pos' && t.value === 'out') e.hp = 0;
    if (f === 'pos' && t.value !== 'out' && !e.hp) e.hp = 100;
    if (f === 'megaNow' && t.checked) { const s = PZ.field.sides[e.side]; s.canMega = false; }
    renderPosition();
  });
  ed.addEventListener('click', (ev) => {
    const d = ev.target.closest('[data-del]'); if (d) { PZ.mons = PZ.mons.filter((e) => e.id !== +d.dataset.del); renderPosition(); return; }
    const pr = ev.target.closest('[data-preset]');
    if (pr) {
      const e = find(pr.dataset.id); if (!e) return;
      const info = infoFor(e.set, e.megaNow);
      if (pr.dataset.preset === 'bulky') e.sp = { hp: 32, def: 17, spd: 17 };
      else { const main = info.ok ? pzMainAttack(info) : 'atk'; e.sp = { [main]: 32, spe: 32, hp: 2 }; }
      renderPosition(); return;
    }
    const um = ev.target.closest('[data-unmega]'); if (um) { const e = find(um.dataset.unmega); if (e) { e.megaNow = false; PZ.field.sides[e.side].canMega = true; } renderPosition(); return; }
    const a = ev.target.closest('[data-add]');
    if (a) {
      const sd = a.dataset.add; const c = pzCandidates(sd)[+$('pz-add-' + sd).value]; if (!c) return;
      const n = PZ.mons.filter((e) => e.side === sd && e.pos !== 'out').length;
      const pos = !PZ.mons.some((e) => e.side === sd && e.pos === 'a') ? 'a' : !PZ.mons.some((e) => e.side === sd && e.pos === 'b') ? 'b' : 'bench';
      if (n >= 4) { alertSmall('Najviše 4 Pokemona po strani.'); return; }
      PZ.mons.push(pzEntry(c.set, sd, pos)); renderPosition();
    }
  });
  $('pz-load').addEventListener('click', () => {
    if (!lastReplay) return;
    const err = pzFromReplay(lastReplay.rp, +$('pz-fromturn').value, lastReplay.me);
    if (err) { $('pz-out').innerHTML = `<div class="panel"><p class="small bad">${esc(err)}</p></div>`; return; }
    $('pz-out').innerHTML = ''; renderPosition();
  });
  $('pz-blank').addEventListener('click', () => { PZ.mons = []; PZ.field = pzEmptyField(); PZ.label = ''; PZ.turn = 1; PZ.res = null; $('pz-out').innerHTML = ''; renderPosition(); });
  $('pz-go').addEventListener('click', pzRun);
  $('pz-stop').addEventListener('click', () => { PZ.stopped = true; solverWorkerStop(); });
  const par = $('pz-par'); if (par) { par.checked = store.get('pz-par', '0') === '1'; par.addEventListener('change', () => store.set('pz-par', par.checked ? '1' : '0')); }
}
function alertSmall(t) { $('pz-out').innerHTML = `<div class="panel"><p class="small warn">${esc(t)}</p></div>`; }
// open a replay position in the editor (from turn analysis / trainer)
function pzOpenFrom(rp, N, pSide) {
  const err = pzFromReplay(rp, N, pSide);
  location.hash = '#pozicija';
  if (err) alertSmall(err); else { $('pz-out').innerHTML = ''; renderPosition(); }
}
