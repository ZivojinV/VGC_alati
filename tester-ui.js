// ---------- Team tester, spread optimizer, tournament-bulk spreads ----------
const SP_MAX = 32, SP_TOTAL = 66;
const AB_WEATHER = { 'Sand Stream': 'Sand', 'Drought': 'Sun', 'Drizzle': 'Rain', 'Snow Warning': 'Snow', 'Mega Sol': 'Sun' };
const AB_TERRAIN = { 'Grassy Surge': 'Grassy', 'Psychic Surge': 'Psychic', 'Electric Surge': 'Electric', 'Misty Surge': 'Misty' };
const DEF_SIDE_MOVES = ['Psyshock', 'Psystrike', 'Secret Sword'];
const zeroSp = () => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 });
const defStatOf = (move) => { const d = Dex.moves.get(move); return d.category === 'Physical' || DEF_SIDE_MOVES.includes(d.name) ? 'def' : 'spd'; };
// plain conditions for a benchmark hit: the attacker's own weather/terrain, optional Intimidate / Helping Hand / crit
function benchCond(att, o = {}) {
  return {
    weather: o.weather != null ? o.weather : (AB_WEATHER[att.ability] || ''), terrain: o.terrain != null ? o.terrain : (AB_TERRAIN[att.ability] || ''),
    hh: !!o.hh, intim: !!o.intim, burn: false, crit: !!o.crit, fainted: 0,
    stages: { me: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }, op: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 } },
    reflect: false, ls: false, veil: false, fg: false, single: false, assume: 'worst',
  };
}
// one benchmark = attacker set + move (+ conditions); attacker uses max attack (32 Atk / 32 SpA)
function mkBench(att, move, o = {}) {
  const cond = benchCond(att, o);
  return { att, move, o, cond, aSp: o.aSp || L.assumeSp(att.set, 'worst-off'), aBoosts: attackerBoosts(att, cond, 'op'), stat: defStatOf(move),
    label: `${att.label} ${move}${o.intim ? ' (-1 Intimidate)' : ''}${o.hh ? ' + Helping Hand' : ''}${o.crit ? ' (crit)' : ''}${(o.terrain != null ? o.terrain : AB_TERRAIN[att.ability]) ? ' u ' + (o.terrain != null ? o.terrain : AB_TERRAIN[att.ability]) + ' Terrainu' : ''}` };
}
function benchHit(b, def, dSp) { return calcWith({ atkInfo: b.att, aSp: b.aSp, aBoosts: b.aBoosts, defInfo: def, dSp, dBoosts: {}, moveName: b.move, cond: b.cond }); }
const survives = (r) => r && !r.error && r.max < r.hp;
// smallest value of `stat` (with this much HP) that survives b; null if even 32 is not enough
function minStatFor(def, b, hp, cap = SP_MAX) {
  const at = (x) => { const sp = zeroSp(); sp.hp = hp; sp[b.stat] = x; return survives(benchHit(b, def, sp)); };
  if (!at(cap)) return null;
  if (at(0)) return 0;
  let lo = 0, hi = cap;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (at(mid)) hi = mid; else lo = mid; }
  return hi;
}
// speed points needed to get above a final speed
function speFor(info, target) {
  if (!target) return 0;
  for (let s = 0; s <= SP_MAX; s++) {
    const st = L.calcStat('spe', info.species.baseStats.spe, s, info.nature);
    if (L.finalSpeed(st, info.ability, info.item, {}) > target) return s;
  }
  return null;
}
// Bulk to survive every benchmark with the fewest points; the rest goes to offense, then HP.
function optimizeSpread(def, benches, opts = {}) {
  const spe = opts.spe != null ? opts.spe : 0;
  if (spe == null) return { error: 'Brzina nedostižna ni sa 32 SP.' };
  const minOff = opts.minOff || {};
  const offNeed = (minOff.atk || 0) + (minOff.spa || 0);
  let best = null;
  for (let hp = 0; hp <= SP_MAX; hp++) {
    let d = 0, s = 0, ok = true;
    for (const b of benches) {
      const need = minStatFor(def, b, hp);
      if (need == null) { ok = false; break; }
      if (b.stat === 'def') d = Math.max(d, need); else s = Math.max(s, need);
    }
    if (!ok) continue;
    const total = hp + d + s + spe + offNeed;
    if (total > SP_TOTAL) continue;
    if (!best || total < best.total || (total === best.total && hp > best.hp)) best = { hp, def: d, spd: s, total };
  }
  if (!best) {
    if (offNeed + spe > SP_TOTAL) return { error: 'Napad + brzina sami prelaze 66 SP.' };
    const impossible = benches.filter((b) => { const sp = zeroSp(); sp.hp = 32; sp[b.stat] = 32; return !survives(benchHit(b, def, sp)); });
    return { error: impossible.length ? `Nemoguće preživeti ni sa max bulkom: ${impossible.map((b) => b.label).join('; ')}` : `Zajedno ne staju u 66 SP (brzina ${spe}${offNeed ? `, napad ${offNeed}` : ''} + bulk).` };
  }
  const sp = zeroSp(); sp.hp = best.hp; sp.def = best.def; sp.spd = best.spd; sp.spe = spe; sp.atk = minOff.atk || 0; sp.spa = minOff.spa || 0;
  let left = SP_TOTAL - L.spTotal(sp);
  // Fake Out is there for the flinch, not the damage: a set whose only physical move is Fake Out is special
  const phys = def.cats.physical && !def.cats.physOnlyFakeOut;
  const offense = opts.offense || (phys && !def.cats.special ? ['atk'] : def.cats.special && !phys ? ['spa'] : phys ? ['atk', 'spa'] : []);
  for (const k of offense) { const add = Math.min(SP_MAX - sp[k], Math.floor(left / (offense.length - offense.indexOf(k)))); sp[k] += add; left -= add; }
  for (const k of ['hp', 'def', 'spd', 'spe', 'atk', 'spa']) { const add = Math.min(SP_MAX - sp[k], left); sp[k] += add; left -= add; }
  return { sp, bulk: best.hp + best.def + best.spd };
}

// ---------- Offensive goals: OHKO / 2HKO / at least X% ----------
const GOAL_KINDS = { ohko: 'sigurni OHKO', '2hko': 'sigurni 2HKO', pct: 'najmanje %' };
const offStatOf = (move) => (Dex.moves.get(move).category === 'Physical' ? 'atk' : 'spa');
function mkGoal(me, tgt, move, kind, pct, tSpMode) {
  const tSp = tSpMode === 'max' ? L.assumeSp(tgt.set, Dex.moves.get(move).category === 'Physical' ? 'worst-def-phys' : 'worst-def-spec') : (tgt.set.sp && L.spTotal(tgt.set.sp) > 0 ? tgt.set.sp : L.assumeSp(tgt.set, 'popular', tgt.cats));
  const k = kind === 'pct' ? `najmanje ${pct}%` : GOAL_KINDS[kind];
  return { tgt, move, kind, pct: +pct || 0, tSp, stat: offStatOf(move), cond: benchCond(me), label: `${move} → ${tgt.label}${tgt.item ? ' @ ' + tgt.item : ''}: ${k}${tSpMode === 'max' ? ' (max bulk)' : ' (turnirski spread)'}` };
}
function goalHit(me, g, aSp, defInfo) { return calcWith({ atkInfo: me, aSp, aBoosts: {}, defInfo: defInfo || g.tgt, dSp: g.tSp, dBoosts: {}, moveName: g.move, cond: g.cond }); }
// returns { ok, text } for a given attacking spread
function goalCheck(me, g, aSp) {
  const r = goalHit(me, g, aSp);
  if (!r || r.error) return { ok: false, text: 'calc greška' };
  const rng = `${r.minPct.toFixed(1)}–${r.maxPct.toFixed(1)}%`;
  if (g.kind === 'ohko') return { ok: r.min >= r.hp, text: rng };
  if (g.kind === 'pct') return { ok: r.minPct >= g.pct, text: rng };
  // 2HKO: the item can change between hits (berry eaten, Knock Off removes it); Sitrus heals 25% once below half
  let rem = r.hp - r.min;
  if (rem <= 0) return { ok: true, text: rng + ' (već OHKO)' };
  const item = g.tgt.item || '';
  let note = '';
  if (item === 'Sitrus Berry' && rem <= r.hp / 2) { rem += Math.floor(r.hp / 4); note = ' + Sitrus'; }
  const gone = /Berry$/.test(item) || (g.move === 'Knock Off' && item && !/ite( [XYZ])?$/.test(item));
  const r2 = gone ? goalHit(me, g, aSp, { ...g.tgt, item: '' }) : r;
  if (!r2 || r2.error) return { ok: false, text: rng };
  return { ok: r2.min >= rem, text: `${rng}, pa ${r2.minPct.toFixed(1)}–${r2.maxPct.toFixed(1)}%${note}${gone && item ? ` (bez ${item})` : ''}` };
}
// smallest Atk/SpA that meets every goal (per stat); null if impossible
function minOffense(me, goals) {
  const need = { atk: 0, spa: 0 };
  for (const g of goals) {
    const at = (x) => { const sp = zeroSp(); sp[g.stat] = x; return goalCheck(me, g, sp).ok; };
    if (!at(SP_MAX)) return { error: `Nedostižno ni sa 32 ${g.stat === 'atk' ? 'Atk' : 'SpA'}: ${g.label}` };
    let lo = -1, hi = SP_MAX;
    if (at(0)) hi = 0; else { lo = 0; while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (at(mid)) hi = mid; else lo = mid; } }
    need[g.stat] = Math.max(need[g.stat], hi);
  }
  return need;
}

// ---------- Tournament-bulk spreads for meta sets without SP ----------
const TB = { map: new Map(), why: new Map(), running: false, done: false, gen: 0 };
const tbKey = (set) => `${L.toID(set.species)}|${set.nature || ''}|${L.toID(set.item || '')}`;
// sets outside the meta list (e.g. an opponent's OTS) get the same tournament estimate, computed on first use
L.setTbHook((set) => {
  const k = tbKey(set);
  if (TB.map.has(k)) return TB.map.get(k);
  if (!TB.done || TB.lazy === k || !ready) return null;
  TB.lazy = k;
  try {
    const info = infoFor(set, false);
    if (!info.ok) { TB.map.set(k, null); return null; }
    const casual = L.assumeSp(set, 'standard', info.cats);
    if (casual.hp === 32 && casual.def === 17 && casual.spd === 17) { TB.map.set(k, null); TB.why.set(k, 'support: bulky (32 HP / 17 Def / 17 SpD)'); return null; }
    const r = tbFor(info, meta.filter((i) => i.ok));
    TB.map.set(k, r ? r.sp : null); if (r) TB.why.set(k, r.why);
    return r ? r.sp : null;
  } catch (e) { TB.map.set(k, null); return null; } finally { TB.lazy = null; }
});
function tbSpeed(info) {
  const n = L.NATURES[info.nature] || [];
  if (n[0] === 'spe') return SP_MAX;
  if (n[1] === 'spe') return 0;
  return info.species.baseStats.spe >= 80 ? SP_MAX : 0;
}
function tbFor(m, pool) {
  if (!m.ok) return null;
  if ((m.item || '') === 'Focus Sash') { const sp = zeroSp(); sp.spe = SP_MAX; sp.hp = 2; if (m.cats.physical && !m.cats.physOnlyFakeOut) sp.atk = SP_MAX; else sp.spa = SP_MAX; return { sp, why: 'Focus Sash: max napad + max brzina' }; }
  const spe = tbSpeed(m);
  const budget = SP_TOTAL - spe;
  const zero = zeroSp(); zero.spe = spe;
  const cands = [];
  for (const a of pool) {
    if (!a.ok || a === m || L.toID(a.species.name) === L.toID(m.species.name)) continue;
    for (const mv of damaging(a)) {
      const b = mkBench(a, mv);
      const r = benchHit(b, m, zero);
      if (r && !r.error && r.max >= r.hp) cands.push({ b, pct: r.maxPct });
    }
  }
  cands.sort((x, y) => y.pct - x.pct);
  for (const c of cands) {
    // quick feasibility: any HP/stat split inside the budget that survives?
    let feasible = false;
    const hps = [Math.min(SP_MAX, budget), Math.max(0, budget - SP_MAX), Math.floor(budget / 2)];
    for (const hp of hps) { if (feasible) break; const sp = zeroSp(); sp.hp = hp; sp[c.b.stat] = Math.min(SP_MAX, budget - hp); if (survives(benchHit(c.b, m, sp))) feasible = true; }
    if (!feasible) continue;
    const res = optimizeSpread(m, [c.b], { spe });
    if (!res.error) return { sp: res.sp, why: `preživljava ${c.b.label}` };
  }
  const res = optimizeSpread(m, [], { spe });
  return { sp: res.sp, why: cands.length ? `najjače pretnje (${cands[0].b.label}) ne preživljava ni u budžetu → max napad` : 'nijedan meta napad ga ne OHKO-uje bez bulka → max napad' };
}
function computeTB(force) {
  if ((TB.done && !force) || !ready) return;
  const gen = ++TB.gen;
  TB.running = true; TB.map.clear(); TB.why.clear();
  const pool = meta.filter((i) => i.ok);
  const todo = pool.filter((m) => !(m.set.sp && L.spTotal(m.set.sp) > 0));
  let i = 0;
  const step = () => {
    if (gen !== TB.gen) return;
    const t0 = performance.now();
    while (i < todo.length && performance.now() - t0 < 30) {
      const m = todo[i++];
      // support / TR setters keep the bulky guess
      const fallback = L.assumeSp(m.set, 'popular', m.cats);
      const isSupport = fallback.hp === 32 && fallback.def === 17 && fallback.spd === 17;
      if (!isSupport) {
        let r = null; try { r = tbFor(m, pool); } catch (e) { r = null; }
        if (r) { TB.map.set(tbKey(m.set), r.sp); TB.why.set(tbKey(m.set), r.why); }
      } else TB.why.set(tbKey(m.set), 'support / TR setter: bulky (32 HP / 17 Def / 17 SpD)');
    }
    if (i < todo.length) setTimeout(step, 0);
    else { TB.running = false; TB.done = true; if (typeof renderAll === 'function') { renderBatch(); renderMeta(); if ($('v-tester').classList.contains('on')) renderTester(); } }
  };
  setTimeout(step, 0);
}

// ---------- Tester view ----------
const TT = { opt: null };
function bestHit(att, def, dSp, cond) {
  let best = null;
  for (const mv of damaging(att)) {
    const b = mkBench(att, mv, { intim: cond.intim, hh: cond.hh });
    b.cond.weather = cond.weather || b.cond.weather; b.cond.terrain = cond.terrain || b.cond.terrain;
    const r = benchHit(b, def, dSp);
    if (r && !r.error && (!best || r.maxPct > best.r.maxPct)) best = { b, r };
  }
  return best;
}
function finalSpe(i, sp) { return L.finalSpeed(L.calcStat('spe', i.species.baseStats.spe, sp.spe || 0, i.nature), i.ability, i.item, {}); }
function oppMaxSpe(o) { const sp = L.assumeSp(o.set, 'popular', o.cats); return L.finalSpeed(L.calcStat('spe', o.species.baseStats.spe, Math.max(sp.spe || 0, (L.NATURES[o.nature] || [])[1] === 'spe' ? 0 : SP_MAX), o.nature), o.ability, o.item, {}); }
function renderTester() {
  if (!ready) return;
  const out = $('tt-out');
  const mine = team.filter((i) => i.ok), pool = meta.filter((i) => i.ok);
  if (!mine.length) { out.innerHTML = '<div class="panel muted">Nema tima (tab Moj tim).</div>'; return; }
  const cond = readConds();
  const rows = mine.map((m, mi) => {
    const sp = m.set.sp && L.spTotal(m.set.sp) > 0 ? m.set.sp : L.assumeSp(m.set, 'popular', m.cats);
    const hits = pool.map((o) => ({ o, h: bestHit(o, m, sp, cond) })).filter((x) => x.h).sort((a, b) => b.h.r.maxPct - a.h.r.maxPct);
    const dies = hits.filter((x) => x.h.r.maxPct >= 100);
    const close = hits.filter((x) => x.h.r.maxPct < 100 && x.h.r.maxPct >= 80);
    const kos = pool.map((o) => {
      let best = null;
      for (const mv of damaging(m)) { const r = calcOne(m, m.set, o, o.set, mv, cond, 'def'); if (r && !r.error && (!best || r.minPct > best.minPct)) best = r; }
      return { o, r: best };
    }).filter((x) => x.r && x.r.maxPct >= 100).sort((a, b) => b.r.minPct - a.r.minPct);
    const sp0 = finalSpe(m, sp);
    const faster = pool.filter((o) => oppMaxSpe(o) < sp0).length;
    const hitLi = (x) => `<li>${esc(x.h.b.label)}: <b>${x.h.r.minPct.toFixed(0)}–${x.h.r.maxPct.toFixed(0)}%</b>${x.h.r.minPct >= 100 ? ' <span class="bad">sig. OHKO</span>' : ''}</li>`;
    return { m, mi, sp, dies, close, kos, sp0, faster, html: `<div class="card"><h3>${esc(m.label)} ${typeChips(m.species.types)}</h3>
      <div class="small muted">${esc(spTxt(sp) || '—')} · ${esc(m.nature)} · brzina ${sp0} (brži od ${faster}/${pool.length} meta setova na max brzini)</div>
      <div class="small" style="margin-top:6px"><b>Ne preživljava (${dies.length})</b> <span class="muted">— njihov max Atk/SpA</span><ul>${dies.slice(0, 6).map(hitLi).join('') || '<li class="muted">ništa iz meta liste</li>'}${dies.length > 6 ? `<li class="muted">+${dies.length - 6} još</li>` : ''}</ul></div>
      ${close.length ? `<div class="small"><b>Jedva preživljava</b><ul>${close.slice(0, 4).map(hitLi).join('')}</ul></div>` : ''}
      <div class="small"><b>Tvoji OHKO-ovi (${kos.length})</b>: ${kos.slice(0, 8).map((x) => `${esc(x.o.label)} (${esc(x.r.move)} ${x.r.minPct >= 100 ? 'sig.' : x.r.minPct.toFixed(0) + '–' + x.r.maxPct.toFixed(0) + '%'})`).join(', ') || '<span class="muted">nema</span>'}</div>
      <div class="row" style="margin-top:6px"><button data-opt="${mi}">Optimizuj spread</button></div></div>` };
  });
  // team view: threats that OHKO 2+ of yours, and walls nobody on your team dents
  const threat = pool.map((o) => ({ o, n: rows.filter((r) => r.dies.some((x) => x.o === o)).length })).filter((x) => x.n >= 2).sort((a, b) => b.n - a.n);
  const walls = pool.filter((o) => mine.every((m) => damaging(m).every((mv) => { const r = calcOne(m, m.set, o, o.set, mv, cond, 'def'); return !r || r.error || r.maxPct < 50; })));
  out.innerHTML = `${TT.opt ? optPanel() : ''}
    <div class="panel"><h2>Tim protiv meta liste (${pool.length} setova, Reg ${esc(REG.cur)})</h2>
      <div class="small"><b>Pretnje koje OHKO-uju 2+ tvojih:</b> ${threat.map((x) => `${esc(x.o.label)} (${x.n})`).join(', ') || '<span class="muted">nema</span>'}</div>
      <div class="small" style="margin-top:4px"><b>Zidovi</b> (niko iz tima ne skida više od 50%): ${walls.map((o) => esc(o.label)).join(', ') || '<span class="muted">nema</span>'}</div>
      <p class="small muted" style="margin:6px 0 0">Napadi protivnika: max Atk/SpA, njihovo vreme/teren po abilityju (Grassy Surge → Grassy itd.) i uslovi iz gornjeg panela (Intimidate, Helping Hand). Tvoji napadi: po izboru "Protivnički spread" gore.${TB.running ? ' Računam turnirske spreadove za meta setove…' : ''}</p></div>
    <div class="cards">${rows.map((r) => r.html).join('')}</div>`;
  TT.rows = rows;
}
function optPanel() {
  const o = TT.opt, m = o.m, pool = meta.filter((i) => i.ok);
  const speOpts = pool.map((x) => ({ x, s: oppMaxSpe(x) })).sort((a, b) => b.s - a.s);
  return `<div class="panel" id="tt-opt"><h2>Optimizuj spread: ${esc(m.label)} <span class="small muted">(${esc(m.nature)}, ${esc(m.item || 'bez itema')})</span></h2>
    <p class="small muted" style="margin:0 0 6px">Izaberi šta mora da preživi (njihov max napad), šta mora da uradi (OHKO, 2HKO, najmanje X%) i koga mora da prestigne. Napad i bulk dobijaju tačno koliko treba, ostatak ide u napad pa u HP. Mega Pokemon se računa u Mega formi.</p>
    <div class="small"><b>Mora da preživi:</b></div>
    <div id="tt-bl">${o.benches.map((b, i) => `<div class="row small"><label><input type="checkbox" data-bi="${i}" ${b.on ? 'checked' : ''}> ${esc(b.b.label)}</label><span class="muted">${b.now ? `sada ${b.now.minPct.toFixed(0)}–${b.now.maxPct.toFixed(0)}%` : ''}</span></div>`).join('') || '<div class="small muted">Ništa izabrano.</div>'}</div>
    <div class="row small" style="margin-top:6px">Dodaj: <select id="tt-att">${pool.map((x, i) => `<option value="${i}">${esc(x.label)}</option>`).join('')}</select><select id="tt-mv"></select>
      <label><input type="checkbox" id="tt-intim">posle Intimidate</label><label><input type="checkbox" id="tt-hh">Helping Hand</label><label><input type="checkbox" id="tt-crit">crit</label><button id="tt-add">Dodaj</button></div>
    <div class="small" style="margin-top:8px"><b>Mora da uradi (napad):</b></div>
    <div>${o.goals.map((g, i) => { const c = goalCheck(m, g, o.curSp); return `<div class="row small"><label><input type="checkbox" data-gi="${i}" ${g.on ? 'checked' : ''}> ${esc(g.label)}</label><span class="muted">sada ${esc(c.text)} ${c.ok ? '✓' : '✗'}</span></div>`; }).join('') || '<div class="small muted">Ništa izabrano (npr. Knock Off uvek OHKO-uje Sitrus Farigirafa).</div>'}</div>
    <div class="row small" style="margin-top:6px">Dodaj: <select id="tt-gmv">${damaging(m).map((mv) => `<option>${esc(mv)}</option>`).join('')}</select> → <select id="tt-gtgt">${pool.map((x, i) => `<option value="${i}">${esc(x.label)}${x.item ? ' @ ' + esc(x.item) : ''}</option>`).join('')}</select>
      <select id="tt-gkind"><option value="ohko">sigurni OHKO</option><option value="2hko">sigurni 2HKO</option><option value="pct">najmanje %</option></select><input type="number" id="tt-gpct" value="50" min="1" max="100" style="width:60px">
      <select id="tt-gsp"><option value="turn">njihov turnirski spread</option><option value="max">njihov max bulk</option></select><button id="tt-gadd">Dodaj</button></div>
    <div class="row small" style="margin-top:6px"><b>Brzina:</b><select id="tt-spe"><option value="">bez cilja (zadrži trenutnu: ${o.curSpe} SP)</option><option value="0">0 SP</option>${speOpts.map((y) => `<option value="${y.s}">prestigni ${esc(y.x.label)} (max ${y.s})</option>`).join('')}</select>
      <b>Napad u:</b><select id="tt-off"><option value="auto">automatski</option><option value="atk">Atk</option><option value="spa">SpA</option><option value="none">ništa (sve u bulk)</option></select>
      <button class="primary" id="tt-run">Izračunaj</button><button id="tt-close">Zatvori</button></div>
    <div id="tt-res" style="margin-top:8px">${o.res || ''}</div></div>`;
}
function openOpt(mi) {
  const r = TT.rows[mi], m = r.m;
  // suggestions: hits it does not survive now but could with full bulk
  const sugg = r.dies.map((x) => x.h.b).filter((b) => { const sp = zeroSp(); sp.hp = 32; sp[b.stat] = 32; return survives(benchHit(b, m, sp)); }).slice(0, 4);
  TT.opt = { mi, m, curSp: r.sp, goals: [], curSpe: r.sp.spe || 0, benches: sugg.map((b, i) => ({ b, on: i < 2, now: benchHit(b, m, r.sp) })), res: '' };
  renderTester(); fillMoves();
  $('tt-opt').scrollIntoView({ block: 'start' });
}
function fillMoves() { const sel = $('tt-mv'); if (!sel) return; const a = meta.filter((i) => i.ok)[+$('tt-att').value]; sel.innerHTML = a ? damaging(a).map((mv) => `<option>${esc(mv)}</option>`).join('') : ''; }
function runOpt() {
  const o = TT.opt, m = o.m;
  const benches = o.benches.filter((b) => b.on).map((b) => b.b);
  const speSel = $('tt-spe').value;
  const spe = speSel === '' ? o.curSpe : speSel === '0' ? 0 : speFor(m, +speSel);
  const offSel = $('tt-off').value;
  const offense = offSel === 'auto' ? undefined : offSel === 'none' ? [] : [offSel];
  if (spe == null) { o.res = '<p class="bad small">Tu brzinu ne može da dostigne ni sa 32 SP.</p>'; renderTester(); fillMoves(); return; }
  const goals = o.goals.filter((g) => g.on);
  const mo = minOffense(m, goals);
  const res = mo.error ? mo : optimizeSpread(m, benches, { spe, offense, minOff: mo });
  if (res.error) { o.res = `<p class="bad small">${esc(res.error)}</p>`; }
  else {
    const st = L.STATS.map((k) => `${k.toUpperCase()} ${L.calcStat(k, m.species.baseStats[k], res.sp[k], m.nature)}`).join(' · ');
    const check = benches.map((b) => { const r = benchHit(b, m, res.sp); return `<li>${esc(b.label)}: ${r.minPct.toFixed(1)}–${r.maxPct.toFixed(1)}% ${survives(r) ? '<span class="good">preživi</span>' : '<span class="bad">ne</span>'}</li>`; }).join('');
    const gcheck = goals.map((g) => { const c = goalCheck(m, g, res.sp); return `<li>${esc(g.label)}: ${esc(c.text)} ${c.ok ? '<span class="good">✓</span>' : '<span class="bad">✗</span>'}</li>`; }).join('');
    o.sp = res.sp;
    o.res = `<div class="small"><b>Spread:</b> <code id="tt-evs">EVs: ${esc(spTxt(res.sp))}</code> <span class="muted">(${L.spTotal(res.sp)}/66, u bulk ${res.bulk})</span><br>${st} · brzina ${finalSpe(m, res.sp)}<ul>${check || '<li class="muted">bez uslova preživljavanja</li>'}${gcheck}</ul>${goals.length ? `<div class="muted">Minimum za napad: ${mo.atk ? mo.atk + ' Atk ' : ''}${mo.spa ? mo.spa + ' SpA' : ''}${!mo.atk && !mo.spa ? 'ciljevi ispunjeni i sa 0' : ''}; višak ide u napad (ili izaberi "ništa" da sve ide u bulk).</div>` : ''}
      <div class="row"><button id="tt-copy">Kopiraj EVs red</button><button id="tt-apply">Primeni na tim i sačuvaj</button><span class="muted" id="tt-msg"></span></div></div>`;
  }
  const att = $('tt-att').value, mv = $('tt-mv').value;
  renderTester(); $('tt-att').value = att; fillMoves(); $('tt-mv').value = mv;
}
function applyOpt() {
  const o = TT.opt; if (!o || !o.sp) return;
  const sets = L.parseSets($('t-input').value);
  const okIdx = team.map((t, i) => (t.ok ? i : -1)).filter((i) => i >= 0)[o.mi];
  if (okIdx == null || !sets[okIdx]) return;
  sets[okIdx].sp = { ...o.sp }; sets[okIdx].statUnit = 'sp';
  $('t-input').value = sets.map(L.exportSet).join('\n\n');
  const t = curTeam(); t.text = $('t-input').value; teamsSave();
  loadTeam(); renderAll(); TT.opt = null; renderTester();
  $('tt-out').insertAdjacentHTML('afterbegin', `<div class="panel small">Spread primenjen na ${esc(o.m.label)} i sačuvan u timu.</div>`);
}
function wireTester() {
  $('tt-out').addEventListener('click', (e) => {
    const b = e.target.closest('[data-opt]'); if (b) { openOpt(+b.dataset.opt); return; }
    if (e.target.id === 'tt-close') { TT.opt = null; renderTester(); return; }
    if (e.target.id === 'tt-run') { runOpt(); return; }
    if (e.target.id === 'tt-copy') { copy($('tt-evs').textContent, $('tt-msg')); return; }
    if (e.target.id === 'tt-apply') { applyOpt(); return; }
    if (e.target.id === 'tt-gadd') {
      const t = meta.filter((i) => i.ok)[+$('tt-gtgt').value]; const mv = $('tt-gmv').value; if (!t || !mv) return;
      TT.opt.goals.push({ ...mkGoal(TT.opt.m, t, mv, $('tt-gkind').value, $('tt-gpct').value, $('tt-gsp').value), on: true });
      renderTester(); fillMoves(); return;
    }
    if (e.target.id === 'tt-add') {
      const a = meta.filter((i) => i.ok)[+$('tt-att').value]; const mv = $('tt-mv').value; if (!a || !mv) return;
      const bb = mkBench(a, mv, { intim: $('tt-intim').checked, hh: $('tt-hh').checked, crit: $('tt-crit').checked });
      TT.opt.benches.push({ b: bb, on: true, now: benchHit(bb, TT.opt.m, TT.rows[TT.opt.mi].sp) });
      renderTester(); fillMoves();
    }
  });
  $('tt-out').addEventListener('change', (e) => {
    if (e.target.id === 'tt-att') fillMoves();
    const bi = e.target.dataset && e.target.dataset.bi; if (bi != null) TT.opt.benches[+bi].on = e.target.checked;
    const gi = e.target.dataset && e.target.dataset.gi; if (gi != null) TT.opt.goals[+gi].on = e.target.checked;
  });
  $('tt-go').addEventListener('click', renderTester);
}
// test hook
window.VGCT = { get lastReplay() { return lastReplay; }, inferSpreads: (r) => inferSpreads(r), TB, mkGoal, goalCheck, minOffense, optimizeSpread, mkBench, benchHit, survives, damaging: (i) => damaging(i), get team() { return team; }, get meta() { return meta; }, L };
