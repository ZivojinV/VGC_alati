// ---------- Endgame trainer ----------
const TR = { games: [], puzzles: [], idx: -1, cur: null };
function trStats() { try { return JSON.parse(store.get('trstats', '{}')) || {}; } catch (e) { return {}; } }
function trSaveStats(s) { store.set('trstats', JSON.stringify(s)); }

function trLoadTexts(list) {
  for (const { name, text } of list) {
    try {
      const rp = R.parse(text);
      if (rp.turns.length > 1 && !TR.games.some((g) => g.name === name)) TR.games.push({ name, rp });
    } catch (e) { /* skip */ }
  }
  trBuild();
}
function trSides(rp) {
  const mode = $('tr-side').value;
  const nick = L.toID($('r-nick').value || store.get('nick', ''));
  const mine = ['p1', 'p2'].find((s) => nick && L.toID(rp.players[s]) === nick);
  if (mode === 'mine') return mine ? [{ side: mine, own: true }] : [];
  return ['p1', 'p2'].map((s) => ({ side: s, own: s === mine }));
}
function trAliveAt(rp, t, ps) {
  return Object.values(rp.mons).filter((m) => m.side === ps && m.appeared != null && !(t.start.mons[m.key] && t.start.mons[m.key].fainted)).length;
}
function trBuild() {
  const max = +$('tr-size').value;
  const out = [];
  for (const g of TR.games) for (const { side, own } of trSides(g.rp)) {
    const os = side === 'p1' ? 'p2' : 'p1';
    for (const t of g.rp.turns) {
      if (!t.start || t.n < 1) continue;
      const a = trAliveAt(g.rp, t, side), b = trAliveAt(g.rp, t, os);
      if (a < 1 || b < 1 || a > max || b > max) continue;
      const act = (ps) => ['a', 'b'].some((l) => t.start.active[ps + l]);
      if (!act(side) || !act(os)) continue;
      out.push({ g, side, own, n: t.n, size: `${a}v${b}` });
    }
  }
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  TR.puzzles = out; TR.idx = -1;
  $('tr-count').textContent = `${TR.games.length} replay-a · ${out.length} pozicija${$('tr-side').value === 'mine' && !L.toID($('r-nick').value || store.get('nick', '')) ? ' (upiši nick u Replay tabu ili izaberi "obe strane")' : ''}`;
  $('tr-start').disabled = !out.length;
}

function trTags(st, bestDesc) {
  const tags = [];
  const n = (sd) => Object.values(st.mons).filter((m) => m.side === sd && m.inPlay && m.hp > 0).length;
  tags.push(`${n('me')}v${n('opp')}`);
  const timing = [st.sides.me.tailwind > 0 && st.sides.me.tailwind <= 2, st.sides.opp.tailwind > 0 && st.sides.opp.tailwind <= 2, st.trLeft > 0 && st.trLeft <= 2, st.terrain && st.terrainLeft > 0 && st.terrainLeft <= 2, st.weather && st.weatherLeft > 0 && st.weatherLeft <= 2];
  if (timing.some(Boolean)) tags.push('tajming (ističe Tailwind/TR/teren/vreme)');
  if (st.sides.me.tailwind > 0 || st.sides.opp.tailwind > 0 || st.trLeft > 0) tags.push('speed control');
  const act = (sd) => st.active[sd].filter(Boolean).map((k) => st.mons[k]);
  if ([...act('me'), ...act('opp')].some((m) => m.moves.some((mv) => mv.category !== 'Status' && mv.priority > 0))) tags.push('priority');
  if (Object.values(st.mons).some((m) => m.inPlay && m.hp >= 100 && m.item === 'Focus Sash' && !m.itemGone)) tags.push('Focus Sash');
  if (act('me').some((a) => act('opp').some((b) => S.speedOf(st, a) === S.speedOf(st, b)))) tags.push('speed tie');
  if (/Protect|Detect/.test(bestDesc || '')) tags.push('Protect je najbolji');
  return tags;
}

function trMonCard(st, m, active) {
  const b = Object.entries(m.boosts || {}).filter(([, v]) => v).map(([s, v]) => `${s}${v > 0 ? '+' : ''}${v}`).join(' ');
  const ab = m.mega && m.megaForm ? m.megaForm.ability : m.ability;
  const types = m.mega && m.megaForm ? m.megaForm.types : m.types;
  return `<div class="card" style="${active ? '' : 'opacity:.75'}"><b>${esc(m.name)}</b> ${typeChips(types)}${m.status ? ` <span class="pill">${esc(m.status)}</span>` : ''}${volTxt(m).map((v) => ` <span class="pill">${esc(v)}</span>`).join('')}${b ? ` <span class="pill">${esc(b)}</span>` : ''}${m.megaForm ? ' <span class="tag">može Mega</span>' : ''}
    ${hpBar(m.hp)}
    <div class="small muted">${esc(ab)}${m.item && !m.itemGone ? ' · ' + esc(m.item) : ''} · brzina ${S.speedOf(st, m)}</div>
    <div class="small">${esc(m.moves.map((x) => x.name).join(' · '))}</div></div>`;
}
function trPositionHtml(st, p) {
  const side = (sd) => {
    const act = st.active[sd].filter(Boolean).map((k) => trMonCard(st, st.mons[k], true)).join('');
    const bench = st.bench[sd].filter((k) => st.mons[k].hp > 0).map((k) => trMonCard(st, st.mons[k], false)).join('');
    return `<div class="cards">${act}</div>${bench ? `<div class="small muted" style="margin:4px 0">pozadi:</div><div class="cards">${bench}</div>` : ''}`;
  };
  const f = [st.weather && `${st.weather}${st.weatherLeft ? ' (' + st.weatherLeft + ')' : ''}`, st.terrain && `${st.terrain} Terrain${st.terrainLeft ? ' (' + st.terrainLeft + ')' : ''}`, st.trLeft && `Trick Room (${st.trLeft})`, st.sides.me.tailwind && `tvoj Tailwind (${st.sides.me.tailwind})`, st.sides.opp.tailwind && `njegov Tailwind (${st.sides.opp.tailwind})`, st.sides.me.reflect && 'tvoj Reflect', st.sides.me.ls && 'tvoj Light Screen', st.sides.opp.reflect && 'njegov Reflect', st.sides.opp.ls && 'njegov Light Screen', st.sides.opp.veil && 'njegov Aurora Veil'].filter(Boolean).join(', ') || 'ništa';
  return `<div class="small muted">${esc(p.g.name.replace(/\.html?$/i, ''))} · T${p.n} · igraš za ${esc(p.g.rp.players[p.side] || p.side)} · brojevi u zagradi = preostali turnovi</div>
    <div class="row" style="align-items:flex-start;gap:16px;margin-top:6px">
      <div style="flex:1;min-width:300px"><b>Ti</b>${side('me')}</div>
      <div style="flex:1;min-width:300px"><b>Protivnik</b>${side('opp')}</div>
    </div>
    <div class="small" style="margin-top:6px">Teren: ${esc(f)} · Mega: ti ${st.sides.me.canMega ? 'dostupna' : 'iskorišćena'}, on ${st.sides.opp.canMega ? 'dostupna' : 'iskorišćena'}</div>`;
}

async function trShow(i) {
  TR.idx = i;
  const p = TR.puzzles[i];
  const built = buildSolverState(p.g.rp, p.n, p.side, { noTeam: !p.own, inferred: null });
  if (built.error) { $('tr-puzzle').innerHTML = `<p class="bad">${esc(built.error)}</p>`; return; }
  const { st: st0, reg } = built;
  const ignoreLock = $('tr-nolock') && $('tr-nolock').checked;
  const st = ignoreLock ? { ...st0, mons: Object.fromEntries(Object.entries(st0.mons).map(([k, m]) => [k, { ...m, choiceLock: null }])) } : st0;
  const dmg = makeDmg(reg);
  const cfg = solverCfg();
  const opts = { dmg, predictSwitch: true };
  const slots = [0, 1].map((s) => (st.active.me[s] ? S.monActions(st, 'me', s, opts) : [null]));
  // all options as if not locked, to show locked ones greyed out
  const stFree = { ...st, mons: Object.fromEntries(Object.entries(st.mons).map(([k, m]) => [k, { ...m, choiceLock: null }])) };
  const allSlots = [0, 1].map((s) => (st.active.me[s] ? S.monActions(stFree, 'me', s, opts) : [null]));
  const sameAct = (a, b) => a && b && a.kind === b.kind && a.move === b.move && a.to === b.to && a.target === b.target && !!a.mega === !!b.mega;
  const lockInfo = [0, 1].map((s) => { const k = st.active.me[s]; const m = k && st.mons[k]; return m && m.choiceLock && slots[s].length < allSlots[s].length ? `${m.name} je zaključan u ${m.choiceLock} (${m.item})` : ''; }).filter(Boolean);
  const mine = S.jointActions(st, 'me', opts);
  const theirs = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
  const blend = cfg.P.blend != null ? cfg.P.blend : S.DEFAULT_P.blend;
  const depthSel = $('tr-depth').value;
  const depth = depthSel === 'end' ? 3 : +depthSel;
  const ctx = { dmg, W: cfg.W, keys: cfg.keys, P: cfg.P, blend, K: 4, base: S.score(st, cfg.W, cfg.keys), nodes: 0, sims: 0, deadline: 0, Droot: 2, Dinner: 1, win: depthSel === 'end', Eroot: cfg.W.sporedneDubina != null ? cfg.W.sporedneDubina : 1, Einner: 0 };
  const oi = S.topK(st, 'opp', theirs, ctx, 10, [matchJoint(theirs, actualJoint(p.g.rp, p.n, p.side === 'p1' ? 'p2' : 'p1', st, 'opp'))]);
  const cur = { p, st, reg, dmg, cfg, mine, theirs, oi, depth, ctx, win: depthSel === 'end', rows: new Map(), done: false, picked: null, token: {} };
  TR.cur = cur;
  const label = (a, slot) => (a ? S.describe(st, 'me', slot === 0 ? [a, null] : [null, a]) : '—');
  $('tr-puzzle').innerHTML = `${trPositionHtml(st, p)}
    ${checklistHtml(st, { hint: 'prvo prođi sam u glavi (Mega, Fake Out, ulasci, brzina, lockovi), pa otvori i proveri' })}
    <div class="panel" style="margin-top:8px"><b>Tvoj potez</b>
      ${slots.map((acts, s) => acts[0] === null && acts.length === 1 ? '' : `<div class="row" style="margin-top:6px"><label>${esc(st.mons[st.active.me[s]].name)}: <select class="tr-pick" data-s="${s}">${acts.map((a, k) => `<option value="${k}">${a && a.mega ? 'Mega + ' : ''}${esc(label(a, s).replace(/^[^:]+: /, ''))}</option>`).join('')}</select>${acts.length < allSlots[s].length ? ` <span class="pill">zaključan: ${esc(st.mons[st.active.me[s]].choiceLock)}</span>` : ''}</label></div>`).join('')}
      ${lockInfo.length ? `<p class="small muted" style="margin:6px 0 0">${esc(lockInfo.join('; '))}: dok ne izađe sa terena, u igri može samo taj move ili switch. Za "šta ako" uključi <b>Ignoriši Choice lock</b> gore.</p>` : ''}
      <div class="row" style="margin-top:8px"><button class="primary" id="tr-go">Potvrdi potez</button><button id="tr-skip">Preskoči</button><span class="small muted" id="tr-prog">Solver računa u pozadini…</span></div>
    </div>
    <div id="tr-result"></div>`;
  $('tr-go').addEventListener('click', () => trReveal(slots));
  $('tr-skip').addEventListener('click', () => trNext());
  // background search: quick 1-turn screen, then deep search on the best candidates
  const token = cur.token;
  const base = ctx.base;
  const quick = mine.map((mj) => { let v = 0, w = 0; for (const j of oi) { v += S.evalCell(st, mj, theirs[j], dmg, cfg.W, cfg.keys, base, 1); w++; } return v / (w || 1); });
  const order = mine.map((_, i) => i).sort((a, b) => quick[b] - quick[a]);
  const first = order.slice(0, 24);
  const t0 = performance.now();
  if (depthSel === 'end') {
    const actualOpp = matchJoint(theirs, actualJoint(p.g.rp, p.n, p.side === 'p1' ? 'p2' : 'p1', st, 'opp'));
    const actualMe = matchJoint(mine, actualJoint(p.g.rp, p.n, p.side, st, 'me'));
    const res = await endgameExact(st, mine, theirs, ctx, 60000, (d, a, n, ph, cells) => { if (TR.cur === cur && $('tr-prog')) $('tr-prog').textContent = `Solver računa tačno do kraja partije (sve opcije)… dubina ${d}, ${ph === 'root' ? cells + ' kombinacija' : Math.round((a / n) * 100) + '%'}`; }, { mine: [actualMe], opp: [actualOpp] }, reg, true);
    if (TR.cur !== cur || cur.token !== token) return;
    if (res) { cur.rows = res.rows; cur.oi = res.cols; cur.eqY = res.eqY; cur.eqValue = res.value; cur.line = res.line; cur.depth = res.d; cur.ctx = res.ctx; cur.solved = res.solved; }
    else { for (const i of first) trRow(cur, i); }
  } else {
    for (let k = 0; k < first.length; k++) {
      if (TR.cur !== cur || cur.token !== token) return;
      trRow(cur, first[k]);
      if ($('tr-prog')) $('tr-prog').textContent = `Solver računa u pozadini… ${Math.round(((k + 1) / first.length) * 100)}%`;
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  cur.done = true; cur.ms = Math.round(performance.now() - t0);
  if ($('tr-prog')) $('tr-prog').textContent = depthSel === 'end' ? `Solver gotov: ${cur.solved ? 'rešeno do kraja' : 'vreme isteklo'}, ${cur.depth} turna unapred.` : `Solver gotov (${cur.ctx.sims} simulacija).`;
  if (cur.waiting) trReveal(cur.waiting);
}
function trRow(cur, i) {
  if (cur.rows.has(i)) return cur.rows.get(i);
  const vals = cur.oi.map((j) => S.rootCell(cur.st, cur.mine[i], cur.theirs[j], cur.depth, cur.ctx));
  cur.rows.set(i, vals);
  return vals;
}
function trReveal(slots) {
  const cur = TR.cur; if (!cur) return;
  const picks = [...document.querySelectorAll('.tr-pick')].reduce((acc, el) => { acc[+el.dataset.s] = slots[+el.dataset.s][+el.value]; return acc; }, [null, null]);
  for (let s = 0; s < 2; s++) if (!cur.st.active.me[s]) picks[s] = null;
  if (picks[0] && picks[1] && picks[0].kind === 'switch' && picks[1].kind === 'switch' && picks[0].to === picks[1].to) { $('tr-result').innerHTML = '<p class="warn small">Ne možeš oba da switchuješ u istog Pokemona.</p>'; return; }
  if (picks[0] && picks[1] && picks[0].mega && picks[1].mega) { $('tr-result').innerHTML = '<p class="warn small">Samo jedna Mega po partiji.</p>'; return; }
  const pi = matchJoint(cur.mine, picks);
  if (pi < 0) { $('tr-result').innerHTML = '<p class="warn small">Ta kombinacija nije među opcijama.</p>'; return; }
  if (!cur.done) { cur.waiting = slots; $('tr-result').innerHTML = '<p class="small muted">Sačekaj da solver završi…</p>'; return; }
  cur.waiting = null;
  if (cur.picked != null) return;
  cur.picked = pi;
  trRow(cur, pi);
  const actual = matchJoint(cur.mine, actualJoint(cur.p.g.rp, cur.p.n, cur.p.side, cur.st, 'me'));
  if (actual >= 0) trRow(cur, actual);
  const idx = [...cur.rows.keys()];
  const D = idx.map((i) => cur.rows.get(i));
  const nash = cur.eqY ? { y: cur.eqY } : S.solveNash(D, 1500);
  const pri = S.priorWeights(cur.st, 'opp', cur.oi.map((j) => cur.theirs[j]), cur.cfg.P, cur.dmg);
  const model = cur.oi.map((_, k) => (1 - cur.ctx.blend) * nash.y[k] + cur.ctx.blend * pri[k]);
  const res = idx.map((i, a) => { let exp = 0, worst = Infinity, vsEq = 0; D[a].forEach((v, k) => { exp += v * model[k]; vsEq += v * nash.y[k]; if (v < worst) worst = v; }); return { i, exp, worst, vsEq }; }).sort((x, y) => y.exp - x.exp);
  const best = res[0], mine = res.find((r) => r.i === pi), rank = res.indexOf(mine) + 1;
  const lost = cur.win ? best.exp <= 0.03 : best.exp <= -(S.WIN - 0.5);
  const ok = cur.win ? mine.exp >= best.exp - 0.05 : mine.exp >= best.exp - 0.3;
  const tags = trTags(cur.st, S.describe(cur.st, 'me', cur.mine[best.i]));
  if (!lost) {
    const stats = trStats();
    for (const t of ['ukupno', ...tags]) { const x = (stats[t] = stats[t] || { n: 0, ok: 0 }); x.n++; if (ok) x.ok++; }
    trSaveStats(stats);
  }
  const f2 = (v) => (cur.win ? pctTxt(v) + ' pobede' : (v >= 0 ? '+' : '') + v.toFixed(2));
  const verdict = (v) => (cur.win ? (v >= 0.97 ? 'dobijeno' : v <= 0.03 ? 'izgubljeno' : v >= 0.6 ? 'dobro' : v <= 0.4 ? 'loše' : 'otvoreno') : (v >= 4 ? 'dobijeno' : v <= -4 ? 'izgubljeno' : v >= 1.5 ? 'dobra prednost' : v <= -1.5 ? 'loše' : 'otvoreno'));
  const replies = cur.oi.map((j, k) => ({ j, w: model[k] })).sort((a, b) => b.w - a.w).slice(0, 3);
  // the solved view: value with best play from both sides and his best reply (no habits)
  const eqReplies = cur.eqY ? cur.oi.map((j, k) => ({ j, w: cur.eqY[k] })).filter((x) => x.w > 0.04).sort((a, b) => b.w - a.w) : [];
  const eqHtml = cur.eqY ? `<div class="card" style="margin:8px 0"><b>Uz najbolju igru obe strane: ${pctTxt(cur.eqValue)} pobede</b> (${verdict(cur.eqValue)})
      <div class="small" style="margin-top:4px">Njegov najbolji odgovor: ${eqReplies.map((x) => `<b>${esc(S.describe(cur.st, 'opp', cur.theirs[x.j]))}</b>${eqReplies.length > 1 ? ` (${Math.round(x.w * 100)}%)` : ''}`).join(' · ') || '–'}</div>
      ${cur.eqValue <= 0.2 && best.exp > cur.eqValue + 0.1 ? `<div class="small warn" style="margin-top:4px">Protiv tačne igre pozicija je praktično izgubljena. Brojevi ispod računaju i šansu da protivnik ne odigra najbolje (navike iz Podešavanja); najbolja opcija je ona koja najviše kažnjava njegovu grešku.</div>` : ''}
      ${cur.eqValue >= 0.8 && best.vsEq >= 0.8 ? `<div class="small" style="margin-top:4px">Pozicija je dobijena uz tačnu igru: bitno je ne dati mu šansu.</div>` : ''}</div>` : '';
  const summary = cur.win ? summarizeWin(cur.st, cur.mine, cur.theirs, res, (i) => cur.rows.get(i), cur.oi, model) : '';
  const explainHtml = (i, title) => {
    if (!cur.win) return '';
    const parts = explainOption(cur.st, cur.mine, cur.theirs, i, replies, cur.dmg, cur.ctx, cur.depth);
    return `<div class="card" style="margin-top:6px"><b>${esc(title)}: ${esc(S.describe(cur.st, 'me', cur.mine[i]))}</b>${parts.map((x) => x.html).join('')}</div>`;
  };
  const lineHtml = (i) => { const wv = cur.eqY || model; const k = wv.indexOf(Math.max(...wv)); const ln = S.principalLine(cur.st, cur.mine[i], cur.theirs[cur.oi[k]], Math.min(cur.depth, 6), { ...cur.ctx, deadline: 0 }); return ln.map((l, t) => `<div class="small"><b>T${cur.p.n + t}:</b> ti ${esc(l.me)} · on ${esc(l.opp)}<div class="muted">${l.log.map(esc).join(' · ')}</div></div>`).join(''); };
  $('tr-result').innerHTML = `<div class="panel" style="border-color:${ok ? 'var(--ko1)' : 'var(--warn)'}">
    <h2>${lost ? 'Izgubljena pozicija' : ok ? '✓ Dobar potez' : '✗ Postoji bolji potez'} <span class="small muted">(${tags.map(esc).join(' · ')})</span></h2>
    ${eqHtml}
    ${cur.line ? optimalLineHtml(cur.line, cur.p.n, cur.eqValue >= 0.5 ? 'Tvoja optimalna linija do kraja' : 'Optimalna linija do kraja (njegova tačna igra)') : ''}
    ${summary ? `<p class="small">${summary}</p>` : ''}
    ${lost ? '<p class="small warn">Pozicija nije računata u statistiku; pogledaj raniji turn iste partije da nađeš gde je pobeda izgubljena.</p>' : ''}
    <p class="small">Tvoj izbor: <b>${esc(S.describe(cur.st, 'me', cur.mine[pi]))}</b> → ${f2(mine.exp)} (${verdict(mine.exp)}), ${rank}. od ${res.length} proverenih.<br>
    Najbolje (sa navikama): <b>${esc(S.describe(cur.st, 'me', cur.mine[best.i]))}</b> → ${f2(best.exp)} (${verdict(best.exp)}).
    ${actual >= 0 ? `<br>U partiji je odigrano: ${esc(S.describe(cur.st, 'me', cur.mine[actual]))} → ${f2(res.find((r) => r.i === actual).exp)}.` : ''}</p>
    <div class="small">${explainHtml(best.i, 'Najbolje')}${best.i !== pi ? explainHtml(pi, 'Tvoj izbor') : ''}</div>
    <table style="margin-top:8px"><thead><tr><th>#</th><th>Opcija</th><th>${cur.win ? 'Šansa za pobedu' : 'Ocena'}</th>${cur.eqY ? '<th title="Protiv njegove optimalne (ravnotežne) igre, bez navika">vs ravnoteža</th>' : ''}<th>Najgori slučaj</th></tr></thead><tbody>${res.slice(0, 6).concat(res.slice(6).filter((r) => r.i === pi)).map((r) => `<tr class="${r.i === pi ? 'mine' : ''}"><td>${res.indexOf(r) + 1}</td><td>${esc(S.describe(cur.st, 'me', cur.mine[r.i]))}</td><td class="dmg">${f2(r.exp)}</td>${cur.eqY ? `<td class="small">${f2(r.vsEq)}</td>` : ''}<td class="small">${f2(r.worst)}</td></tr>`).join('')}</tbody></table>
    ${cur.eqY ? `<p class="small muted">Tačno rešeno: sve opcije obe strane, na svakom sledećem turnu obe strane igraju optimalno (ravnoteža). Vrednost pozicije uz najbolju igru obe strane: <b>${pctTxt(cur.eqValue)}</b>. Kolona "Šansa za pobedu" dodaje i njegove navike (Podešavanja) na ovom turnu.</p>` : ''}
    <div class="row" style="margin-top:6px"><button id="tr-line-best">Tok partije: najbolji potez</button>${best.i !== pi ? '<button id="tr-line-mine">Tok partije: tvoj potez</button>' : ''}<button id="tr-edit">Uredi poziciju</button><button class="primary" id="tr-next">Sledeća pozicija</button></div>
    <div id="tr-line" style="margin-top:6px"></div>
    ${dgHtml('dg-tr')}
    <p class="small muted">${cur.win ? 'Šansa za pobedu' : `Ocena: ±${S.WIN} = sigurna pobeda/poraz`}, ${cur.solved ? 'rešeno do kraja partije (' + cur.depth + ' turna)' : cur.depth + ' turna unapred'}, protivnik = ravnoteža + navike. "Dobar potez" = ${cur.win ? 'najviše 5 procentnih poena' : 'najviše 0.3'} ispod najboljeg.${cur.win && !cur.solved ? ' Linije koje nisu završene procenjene su po poziciji.' : ''}</p></div>`;
  $('tr-line-best').addEventListener('click', () => { $('tr-line').innerHTML = lineHtml(best.i); });
  $('tr-edit').addEventListener('click', () => pzOpenFrom(cur.p.g.rp, cur.p.n, cur.p.side));
  if ($('tr-line-mine')) $('tr-line-mine').addEventListener('click', () => { $('tr-line').innerHTML = lineHtml(pi); });
  $('tr-next').addEventListener('click', trNext);
  dgWire('dg-tr', { where: 'endgame trening', rp: cur.p.g.rp, turn: cur.p.n, side: cur.p.side, solverBest: S.describe(cur.st, 'me', cur.mine[best.i]), solverVal: f2(best.exp) + (cur.eqY ? ' · uz najbolju igru ' + pctTxt(cur.eqValue) : ''), mine: S.describe(cur.st, 'me', cur.mine[pi]) });
  trRenderStats();
}
function trNext() {
  if (!TR.puzzles.length) return;
  trShow((TR.idx + 1) % TR.puzzles.length);
}
function trRenderStats() {
  const s = trStats();
  const keys = Object.keys(s).sort((a, b) => (a === 'ukupno' ? -1 : b === 'ukupno' ? 1 : s[b].n - s[a].n));
  $('tr-stats').innerHTML = keys.length ? `<table><thead><tr><th>Tip pozicije</th><th>Rešeno</th><th>Tačno</th></tr></thead><tbody>${keys.map((k) => `<tr><td>${esc(k)}</td><td>${s[k].n}</td><td class="dmg">${Math.round((s[k].ok / s[k].n) * 100)}%</td></tr>`).join('')}</tbody></table>` : '<p class="small muted">Još nema rešenih pozicija.</p>';
}
function wireTrainer() {
  $('tr-file').addEventListener('change', (e) => { const fs = [...e.target.files]; Promise.all(fs.map((f) => f.text().then((text) => ({ name: f.name, text })))).then(trLoadTexts); });
  $('tr-fromreplay').addEventListener('click', () => {
    const list = rFiles.length ? rFiles : ($('r-input').value.trim() ? [{ name: 'replay iz Replay taba', text: $('r-input').value }] : []);
    if (!list.length) { $('tr-count').textContent = 'U Replay tabu nema učitanih replay-a.'; return; }
    trLoadTexts(list);
  });
  $('tr-clear').addEventListener('click', () => { TR.games = []; trBuild(); $('tr-puzzle').innerHTML = ''; });
  ['tr-size', 'tr-side'].forEach((id) => $(id).addEventListener('change', trBuild));
  $('tr-start').addEventListener('click', () => trNext());
  $('tr-reset').addEventListener('click', () => { trSaveStats({}); trRenderStats(); });
  const dz = $('v-trening');
  dz.addEventListener('dragover', (e) => e.preventDefault());
  dz.addEventListener('drop', (e) => { e.preventDefault(); const fs = [...(e.dataTransfer ? e.dataTransfer.files : [])]; Promise.all(fs.map((f) => f.text().then((text) => ({ name: f.name, text })))).then(trLoadTexts); });
  trRenderStats();
}
