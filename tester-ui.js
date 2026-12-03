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
// ---------- Stages (setup boosts) ----------
// My stages for attack / speed goals from one setup move; Showdown stage math (+1 = ×1.5, +2 = ×2, −1 = ×2/3) is done by
// the calc for damage and by L.finalSpeed for speed.
const SETUPS = {
  '': { label: 'bez setupa' },
  dd: { label: 'Dragon Dance (+1 Atk, +1 Spe)', atk: 1, spe: 1 },
  sd: { label: 'Swords Dance (+2 Atk)', atk: 2 },
  np: { label: 'Nasty Plot (+2 SpA)', spa: 2 },
  cm: { label: 'Calm Mind (+1 SpA, +1 SpD)', spa: 1, spd: 1 },
  qd: { label: 'Quiver Dance (+1 SpA, +1 SpD, +1 Spe)', spa: 1, spd: 1, spe: 1 },
  bu: { label: 'Bulk Up (+1 Atk, +1 Def)', atk: 1, def: 1 },
  coil: { label: 'Coil (+1 Atk, +1 Def)', atk: 1, def: 1 },
  ss: { label: 'Shell Smash (+2 Atk, +2 SpA, +2 Spe, −1 Def, −1 SpD)', atk: 2, spa: 2, spe: 2, def: -1, spd: -1 },
};
const STAT_NAME = { hp: 'HP', atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe' };
const stg = (n) => (n > 0 ? '+' + n : String(n));
const stageTxt = (n, stat) => (n ? `${stg(n)} ${STAT_NAME[stat]} ` : '');
const stageSel = (attrs, v) => `<select ${attrs}>${[6, 5, 4, 3, 2, 1, 0, -1, -2, -3, -4, -5, -6].map((n) => `<option value="${n}"${n === (v || 0) ? ' selected' : ''}>${n ? stg(n) : '±0'}</option>`).join('')}</select>`;
// species the calc does not know yet: stats typed in by hand (Meta setovi → Pokemoni u regulaciji)
const manualTag = (i) => (i && i.species && i.species.custom ? ' (ručni podaci)' : '');

// one benchmark = attacker set + move (+ conditions); attacker uses max attack (32 Atk / 32 SpA) or its tournament spread
// o: intim, hh, crit, weather, terrain, aSp, aSpMode ('max' | 'turn'), hisStage (his Atk/SpA stage), myStage (my Def/SpD stage)
function mkBench(att, move, o = {}) {
  const cond = benchCond(att, o), stat = defStatOf(move), off = offStatOf(move);
  if (o.hisStage) { cond.stages.op.atk = o.hisStage; cond.stages.op.spa = o.hisStage; }
  const aSp = o.aSp || (o.aSpMode === 'turn' ? L.assumeSp(att.set, 'popular', att.cats) : L.assumeSp(att.set, 'worst-off'));
  return { att, move, o, cond, aSp, aBoosts: attackerBoosts(att, cond, 'op'), stat, dBoosts: o.myStage ? { [stat]: o.myStage } : {},
    label: `${att.label}${manualTag(att)} ${o.hisStage ? stageTxt(o.hisStage, off) : ''}${move}${o.aSpMode === 'turn' ? ' (turnirski spread)' : ''}${o.intim ? ' (-1 Intimidate)' : ''}${o.hh ? ' + Helping Hand' : ''}${o.crit ? ' (crit)' : ''}${(o.terrain != null ? o.terrain : AB_TERRAIN[att.ability]) ? ' u ' + (o.terrain != null ? o.terrain : AB_TERRAIN[att.ability]) + ' Terrainu' : ''}${o.myStage ? `, moj ${stg(o.myStage)} ${STAT_NAME[stat]}` : ''}` };
}
function benchHit(b, def, dSp) { return calcWith({ atkInfo: b.att, aSp: b.aSp, aBoosts: b.aBoosts, defInfo: def, dSp, dBoosts: b.dBoosts || {}, moveName: b.move, cond: b.cond }); }
// result line, e.g. "Earth Power od Heatran-Mega (max SpA, Modest): 78–92% → preživi"
function benchLine(b, r) {
  const off = offStatOf(b.move), extra = [b.o.intim && '-1 Intimidate', b.o.hh && 'Helping Hand', b.o.crit && 'crit'].filter(Boolean);
  const who = `${b.o.hisStage ? stageTxt(b.o.hisStage, off) : ''}${b.move} od ${b.att.label}${manualTag(b.att)} (${b.o.aSpMode === 'turn' ? 'turnirski spread ' + spTxt(b.aSp) : 'max ' + STAT_NAME[off]}, ${b.att.nature}${extra.length ? ', ' + extra.join(', ') : ''})${b.o.myStage ? ` u moj ${stg(b.o.myStage)} ${STAT_NAME[b.stat]}` : ''}${fieldTxt(b.cond)}`;
  if (!r || r.error) return `${who}: calc greška`;
  return `${who}: ${r.minPct.toFixed(1)}–${r.maxPct.toFixed(1)}% → ${survives(r) ? 'preživi' : 'ne preživi'}`;
}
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
    if (impossible.length) return { error: `Nemoguće preživeti ni sa max bulkom: ${impossible.map((b) => b.label).join('; ')}` };
    // what each part costs: the cheapest bulk for all survive goals together, and per goal
    const bulkFor = (list) => {
      let m = null;
      for (let hp = 0; hp <= SP_MAX; hp++) {
        let d = 0, s = 0, ok = true;
        for (const b of list) { const need = minStatFor(def, b, hp); if (need == null) { ok = false; break; } if (b.stat === 'def') d = Math.max(d, need); else s = Math.max(s, need); }
        if (ok && (!m || hp + d + s < m.t)) m = { t: hp + d + s, hp, d, s };
      }
      return m;
    };
    const all = bulkFor(benches);
    const parts = benches.map((b) => { const x = bulkFor([b]); return `${b.label}: ${x ? x.t : '?'} SP`; });
    return { error: `Zajedno ne staju u 66 SP: preživljavanje ${all ? `${all.t} (${all.hp} HP / ${all.d} Def / ${all.s} SpD)` : '?'} + napad ${offNeed} (${minOff.atk ? minOff.atk + ' Atk ' : ''}${minOff.spa ? minOff.spa + ' SpA' : ''}${!offNeed ? '–' : ''}) + brzina ${spe} = ${(all ? all.t : 0) + offNeed + spe}.`,
      hint: `Po uslovu preživljavanja: ${parts.join('; ')}. ${spe ? 'Ako ti brzina ne treba, stavi "Brzina bez cilja: 0 SP" ili cilj brzine. ' : ''}Isključi najskuplji uslov ili smanji cilj napada.` };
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
// o.aStage: my Atk/SpA stage (setup +, Intimidate / Snarl on me −); o.dStage: his Def/SpD stage
function mkGoal(me, tgt, move, kind, pct, tSpMode, o = {}) {
  const tSp = tSpMode === 'max' ? L.assumeSp(tgt.set, Dex.moves.get(move).category === 'Physical' ? 'worst-def-phys' : 'worst-def-spec') : (tgt.set.sp && L.spTotal(tgt.set.sp) > 0 ? tgt.set.sp : L.assumeSp(tgt.set, 'popular', tgt.cats));
  const g = { tgt, move, kind, pct: +pct || 0, tSp, tSpMode, stat: offStatOf(move), dStat: defStatOf(move), aStage: +o.aStage || 0, dStage: +o.dStage || 0, cond: benchCond(me, { terrain: o.terrain, weather: o.weather }) };
  Object.defineProperty(g, 'label', { enumerable: true, get: () => goalLabel(g) });
  return g;
}
// weather / terrain the goal is computed in (the attacker's own, e.g. Grassy Surge → Grassy Terrain)
const fieldTxt = (c) => [c.terrain && ` u ${c.terrain} Terrainu`, c.weather && ` u ${c.weather}`].filter(Boolean).join(',');
function goalLabel(g) {
  const k = g.kind === 'pct' ? `najmanje ${g.pct}%` : GOAL_KINDS[g.kind];
  return `${stageTxt(g.aStage, g.stat)}${g.move} → ${g.tgt.label}${manualTag(g.tgt)}${g.tgt.item ? ' @ ' + g.tgt.item : ''}${g.dStage ? ` (njegov ${stg(g.dStage)} ${STAT_NAME[g.dStat]})` : ''}${fieldTxt(g.cond)}: ${k}${g.tSpMode === 'max' ? ' (max bulk)' : ' (turnirski spread)'}`;
}
function goalHit(me, g, aSp, defInfo) { return calcWith({ atkInfo: me, aSp, aBoosts: g.aStage ? { [g.stat]: g.aStage } : {}, defInfo: defInfo || g.tgt, dSp: g.tSp, dBoosts: g.dStage ? { [g.dStat]: g.dStage } : {}, moveName: g.move, cond: g.cond }); }
// result line, e.g. "+1 Atk Flare Blitz → 32 HP / 4 Def Incineroar: 100.0–118.0% → OHKO ✓"
function goalLine(me, g, aSp) {
  const c = goalCheck(me, g, aSp), sp = g.tSp || {};
  const want = g.kind === 'pct' ? `≥${g.pct}%` : g.kind === 'ohko' ? 'OHKO' : '2HKO';
  return { ok: c.ok, text: `${stageTxt(g.aStage, g.stat)}${g.move} → ${sp.hp || 0} HP / ${sp[g.dStat] || 0} ${STAT_NAME[g.dStat]} ${g.tgt.label}${manualTag(g.tgt)}${g.dStage ? ` (${stg(g.dStage)} ${STAT_NAME[g.dStat]})` : ''}${fieldTxt(g.cond)}: ${c.text} → ${want}` };
}

// ---------- Speed goals: outspeed X (both sides: stage, Tailwind, Scarf, paralysis) ----------
// s: { tgt, mode: 'max' | 'turn', his: { st, tw, scarf, par }, my: { st, tw, scarf, par } }
function hisSpeed(s) {
  const t = s.tgt, spe = s.mode === 'turn' ? (L.assumeSp(t.set, 'popular', t.cats).spe || 0) : SP_MAX;
  return L.finalSpeed(L.calcStat('spe', t.species.baseStats.spe, spe, t.nature), t.ability, s.his.scarf ? 'Choice Scarf' : t.item, { stage: s.his.st, tailwind: s.his.tw, paralyzed: s.his.par });
}
function mySpeed(me, s, spe) { return L.finalSpeed(L.calcStat('spe', me.species.baseStats.spe, spe, me.nature), me.ability, s.my.scarf ? 'Choice Scarf' : me.item, { stage: s.my.st, tailwind: s.my.tw, paralyzed: s.my.par }); }
// smallest Spe SP that is strictly faster; null if even 32 is not
function speNeed(me, s) { const h = hisSpeed(s); for (let x = 0; x <= SP_MAX; x++) if (mySpeed(me, s, x) > h) return x; return null; }
const speMods = (x, me) => [x.st ? stg(x.st) + ' Spe' : '', x.tw ? 'Tailwind' : '', x.scarf && !(me && me.item === 'Choice Scarf') ? 'Scarf' : '', x.par ? 'para' : ''].filter(Boolean).join(', ');
function speLabel(s) { const h = speMods(s.his, s.tgt); return `prestigni ${s.tgt.label}${manualTag(s.tgt)} (${s.mode === 'turn' ? 'turnirski spread' : 'max brzina'}${h ? ', ' + h : ''})${speMods(s.my) ? ` sa ${speMods(s.my)}` : ''}`; }
// result line, e.g. "+1 Spe: 251 > 230 (max Scarf Garchomp)"
function speLine(me, s, spe) {
  const a = mySpeed(me, s, spe), b = hisSpeed(s), h = speMods(s.his, s.tgt);
  return { ok: a > b, text: `${speMods(s.my) || 'Spe'}: ${a} ${a > b ? '>' : a === b ? '= (speed tie)' : '<'} ${b} (${s.mode === 'turn' ? 'turnirski spread' : 'max'}${h ? ' ' + h : ''} ${s.tgt.label})` };
}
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
  // end of turn between the hits: Grassy Terrain heals grounded Pokemon 1/16, Leftovers 1/16
  const t = g.tgt, grounded = !t.species.types.includes('Flying') && t.ability !== 'Levitate' && item !== 'Air Balloon';
  if (g.cond.terrain === 'Grassy' && grounded) { rem += Math.floor(r.hp / 16); note += ' + Grassy lečenje'; }
  if (item === 'Leftovers') { rem += Math.floor(r.hp / 16); note += ' + Leftovers'; }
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
    if (!at(SP_MAX)) {
      // how close 32 gets: the range and the calc's KO chance
      const sp = zeroSp(); sp[g.stat] = SP_MAX; const c = goalCheck(me, g, sp), r = goalHit(me, g, sp);
      return { error: `Nedostižno ni sa 32 ${g.stat === 'atk' ? 'Atk' : 'SpA'}: ${g.label}. Sa 32: ${c.text}${r && r.ko ? ' (' + r.ko + ')' : ''}.`, hint: g.kind === 'ohko' ? 'Sigurni OHKO znači i najniži roll. Ako ti je dovoljna šansa, stavi cilj "najmanje %" (npr. 95%) ili 2HKO.' : '' };
    }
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
  const su = SETUPS[o.setup || ''] || {}, opts = pool.map((x, i) => `<option value="${i}">${esc(x.label)}${esc(manualTag(x))}${x.item ? ' @ ' + esc(x.item) : ''}</option>`).join('');
  const cb = (id, txt) => `<label><input type="checkbox" id="${id}">${txt}</label>`;
  return `<div class="panel" id="tt-opt"><h2>Optimizuj spread: ${esc(m.label)}${esc(manualTag(m))} <span class="small muted">(${esc(m.nature)}, ${esc(m.item || 'bez itema')}, ${esc(m.ability || '')})</span></h2>
    <p class="small muted" style="margin:0 0 6px">Izaberi šta mora da preživi, šta mora da uradi (OHKO, 2HKO, najmanje X%) i koga mora da prestigne. Napad i bulk dobijaju tačno koliko treba, ostatak ide u napad pa u HP. Mega Pokemon se računa u Mega formi. Stage-ovi idu od −6 do +6 za obe strane: setup (+), Intimidate / Snarl / Icy Wind i sl. (−); ability (npr. Tough Claws) calc već računa.</p>
    <div class="row small"><b>Setup:</b><select id="tt-setup">${Object.entries(SETUPS).map(([k, v]) => `<option value="${k}"${k === (o.setup || '') ? ' selected' : ''}>${esc(v.label)}</option>`).join('')}</select>
      <span class="muted">popunjava tvoje stage-ove u svim ciljevima napada i brzine (svaki cilj može posebno da se promeni)</span></div>
    <div class="small" style="margin-top:8px"><b>Mora da preživi:</b></div>
    <div id="tt-bl">${o.benches.map((b, i) => `<div class="row small"><label><input type="checkbox" data-bi="${i}" ${b.on ? 'checked' : ''}> ${esc(b.b.label)}</label><span class="muted">${b.now ? `sada ${b.now.minPct.toFixed(0)}–${b.now.maxPct.toFixed(0)}%` : ''}</span></div>`).join('') || '<div class="small muted">Ništa izabrano.</div>'}</div>
    <div class="row small" style="margin-top:6px">Dodaj: <select id="tt-att">${opts}</select><select id="tt-mv"></select>
      <select id="tt-asp"><option value="max">njegov max Atk/SpA</option><option value="turn">njegov turnirski spread</option></select>
      njegov stage ${stageSel('id="tt-hst"', 0)} tvoj Def/SpD ${stageSel('id="tt-mst"', 0)}
      <select id="tt-bter"><option value="auto">teren: po abilityju</option><option value="">bez terena</option><option>Grassy</option><option>Psychic</option><option>Electric</option><option>Misty</option></select><select id="tt-bwea"><option value="auto">vreme: po abilityju</option><option value="">bez vremena</option><option>Sun</option><option>Rain</option><option>Sand</option><option>Snow</option></select>${cb('tt-intim', 'posle Intimidate')}${cb('tt-hh', 'Helping Hand')}${cb('tt-crit', 'crit')}<button id="tt-add">Dodaj</button></div>
    <div class="small" style="margin-top:8px"><b>Mora da uradi (napad):</b></div>
    <div>${o.goals.map((g, i) => { const c = goalCheck(m, g, o.curSp); return `<div class="row small"><label><input type="checkbox" data-gi="${i}" ${g.on ? 'checked' : ''}> ${esc(g.label)}</label>tvoj ${STAT_NAME[g.stat]} ${stageSel(`data-gst="${i}"`, g.aStage)} njegov ${STAT_NAME[g.dStat]} ${stageSel(`data-gdst="${i}"`, g.dStage)}<span class="muted">sada ${esc(c.text)} ${c.ok ? '✓' : '✗'}</span></div>`; }).join('') || '<div class="small muted">Ništa izabrano (npr. Knock Off uvek OHKO-uje Sitrus Farigirafa).</div>'}</div>
    <div class="row small" style="margin-top:6px">Dodaj: <select id="tt-gmv">${damaging(m).map((mv) => `<option>${esc(mv)}</option>`).join('')}</select> → <select id="tt-gtgt">${opts}</select>
      <select id="tt-gkind"><option value="ohko">sigurni OHKO</option><option value="2hko">sigurni 2HKO</option><option value="pct">najmanje %</option></select><input type="number" id="tt-gpct" value="50" min="1" max="100" style="width:60px">
      <select id="tt-gsp"><option value="turn">njihov turnirski spread</option><option value="max">njihov max bulk</option></select><select id="tt-gter"><option value="auto">teren: po abilityju</option><option value="">bez terena</option><option>Grassy</option><option>Psychic</option><option>Electric</option><option>Misty</option></select><select id="tt-gwea"><option value="auto">vreme: po abilityju</option><option value="">bez vremena</option><option>Sun</option><option>Rain</option><option>Sand</option><option>Snow</option></select><button id="tt-gadd">Dodaj</button>
      <span class="muted">(tvoj stage iz setupa: Atk ${stg(su.atk || 0)}, SpA ${stg(su.spa || 0)})</span></div>
    <div class="small" style="margin-top:8px"><b>Mora da prestigne:</b></div>
    <div>${(o.spe || []).map((s, i) => { const n = speNeed(m, s); return `<div class="row small"><label><input type="checkbox" data-si="${i}" ${s.on ? 'checked' : ''}> ${esc(speLabel(s))}</label>tvoj Spe ${stageSel(`data-sst="${i}"`, s.my.st)} njegov Spe ${stageSel(`data-shst="${i}"`, s.his.st)}<span class="muted">treba ${n == null ? 'nedostižno ni sa 32' : n + ' SP'} (${esc(speLine(m, s, o.curSpe).text)})</span></div>`; }).join('') || '<div class="small muted">Bez cilja brzine.</div>'}</div>
    <div class="row small" style="margin-top:6px">Dodaj: <select id="tt-stgt">${opts}</select><select id="tt-smode"><option value="max">njegova max brzina (32 SP)</option><option value="turn">njegov turnirski spread</option></select>
      njegov stage ${stageSel('id="tt-shst"', 0)}${cb('tt-stw', 'njegov Tailwind')}${cb('tt-ssc', 'njegov Scarf')}${cb('tt-spar', 'on paralisan')}
      · tvoj stage ${stageSel('id="tt-sst"', su.spe || 0)}${cb('tt-mtw', 'tvoj Tailwind')}${cb('tt-msc', 'tvoj Scarf')}${cb('tt-mpar', 'ti paralisan')}<button id="tt-sadd">Dodaj</button></div>
    <div class="row small" style="margin-top:6px"><b>Brzina bez cilja:</b><select id="tt-spe"><option value="">zadrži trenutnu: ${o.curSpe} SP</option><option value="0">0 SP</option></select>
      <b>Napad u:</b><select id="tt-off"><option value="auto">automatski</option><option value="atk">Atk</option><option value="spa">SpA</option><option value="none">ništa (sve u bulk)</option></select>
      <button class="primary" id="tt-run">Izračunaj</button><button id="tt-close">Zatvori</button></div>
    <div id="tt-res" style="margin-top:8px">${o.res || ''}</div></div>`;
}
function openOpt(mi) {
  const r = TT.rows[mi], m = r.m;
  // suggestions: hits it does not survive now but could with full bulk
  const sugg = r.dies.map((x) => x.h.b).filter((b) => { const sp = zeroSp(); sp.hp = 32; sp[b.stat] = 32; return survives(benchHit(b, m, sp)); }).slice(0, 4);
  TT.opt = { mi, m, curSp: r.sp, goals: [], spe: [], setup: '', curSpe: r.sp.spe || 0, benches: sugg.map((b, i) => ({ b, on: i < 2, now: benchHit(b, m, r.sp) })), res: '' };
  renderTester(); fillMoves();
  $('tt-opt').scrollIntoView({ block: 'start' });
}
// re-render the optimizer panel and keep every choice in it (speed, "Napad u", the add rows); `fresh`: ids that take
// their new default instead (e.g. my speed stage after a new setup preset)
// field chosen in an add row: 'auto' = the attacker's ability (undefined), '' = none
const fieldOf = (p) => { const v = (id) => $(id).value; return { terrain: v('tt-' + p + 'ter') === 'auto' ? undefined : v('tt-' + p + 'ter'), weather: v('tt-' + p + 'wea') === 'auto' ? undefined : v('tt-' + p + 'wea') }; };
function redrawOpt(fresh = []) {
  const keep = {};
  for (const e of document.querySelectorAll('#tt-opt [id^="tt-"]')) if (e.tagName === 'SELECT' || e.tagName === 'INPUT') keep[e.id] = e.type === 'checkbox' ? e.checked : e.value;
  renderTester();
  const put = (id) => { const e = $(id); if (!e || !(id in keep) || fresh.includes(id)) return; if (e.type === 'checkbox') e.checked = keep[id]; else if (e.tagName !== 'SELECT' || [...e.options].some((x) => x.value === keep[id])) e.value = keep[id]; };
  put('tt-att'); fillMoves();
  for (const id of Object.keys(keep)) if (id !== 'tt-att') put(id);
}
function fillMoves() { const sel = $('tt-mv'); if (!sel) return; const a = meta.filter((i) => i.ok)[+$('tt-att').value]; sel.innerHTML = a ? damaging(a).map((mv) => `<option>${esc(mv)}</option>`).join('') : ''; }
function runOpt() {
  const o = TT.opt, m = o.m;
  const benches = o.benches.filter((b) => b.on).map((b) => b.b);
  const speSel = $('tt-spe').value;
  const speGoals = (o.spe || []).filter((s) => s.on);
  const speNeeds = speGoals.map((s) => ({ s, n: speNeed(m, s) }));
  const speBad = speNeeds.filter((x) => x.n == null);
  const spe = speGoals.length ? Math.max(...speNeeds.map((x) => x.n || 0)) : speSel === '0' ? 0 : o.curSpe;
  const offSel = $('tt-off').value;
  const offense = offSel === 'auto' ? undefined : offSel === 'none' ? [] : [offSel];
  if (speBad.length) { o.res = `<p class="bad small">Ne može da prestigne ni sa 32 SP: ${speBad.map((x) => esc(speLabel(x.s))).join('; ')}</p>`; redrawOpt(); return; }
  const goals = o.goals.filter((g) => g.on);
  const mo = minOffense(m, goals);
  const res = mo.error ? mo : optimizeSpread(m, benches, { spe, offense, minOff: mo });
  if (res.error) { o.res = `<p class="bad small">${esc(res.error)}</p>${res.hint ? `<p class="small muted">${esc(res.hint)}</p>` : ""}`; }
  else {
    const st = L.STATS.map((k) => `${k.toUpperCase()} ${L.calcStat(k, m.species.baseStats[k], res.sp[k], m.nature)}`).join(' · ');
    const mark = (ok) => (ok ? '<span class="good">✓</span>' : '<span class="bad">✗</span>');
    const check = benches.map((b) => { const r = benchHit(b, m, res.sp); return `<li>${esc(benchLine(b, r))} ${mark(survives(r))}</li>`; }).join('');
    const gcheck = goals.map((g) => { const c = goalLine(m, g, res.sp); return `<li>${esc(c.text)} ${mark(c.ok)}</li>`; }).join('');
    const scheck = speGoals.map((s) => { const c = speLine(m, s, res.sp.spe); return `<li>${esc(c.text)} ${mark(c.ok)}</li>`; }).join('');
    o.sp = res.sp;
    o.res = `<div class="small"><b>Spread:</b> <code id="tt-evs">EVs: ${esc(spTxt(res.sp))}</code> <span class="muted">(${L.spTotal(res.sp)}/66, u bulk ${res.bulk})</span><br>${st} · brzina ${finalSpe(m, res.sp)}<ul>${check || '<li class="muted">bez uslova preživljavanja</li>'}${gcheck}${scheck}</ul>${goals.length ? `<div class="muted">Minimum za napad: ${mo.atk ? mo.atk + ' Atk ' : ''}${mo.spa ? mo.spa + ' SpA' : ''}${!mo.atk && !mo.spa ? 'ciljevi ispunjeni i sa 0' : ''}; višak ide u napad (ili izaberi "ništa" da sve ide u bulk).</div>` : ''}
      <div class="row"><button id="tt-copy">Kopiraj EVs red</button><button id="tt-apply">Primeni na tim i sačuvaj</button><span class="muted" id="tt-msg"></span></div></div>`;
  }
  
  redrawOpt();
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
      const su = SETUPS[TT.opt.setup || ''] || {}, stat = offStatOf(mv);
      TT.opt.goals.push(Object.assign(mkGoal(TT.opt.m, t, mv, $('tt-gkind').value, $('tt-gpct').value, $('tt-gsp').value, { aStage: su[stat] || 0, ...fieldOf('g') }), { on: true }));
      redrawOpt(); return;
    }
    if (e.target.id === 'tt-sadd') {
      const t = meta.filter((i) => i.ok)[+$('tt-stgt').value]; if (!t) return;
      const c = (id) => $(id).checked;
      TT.opt.spe.push({ tgt: t, mode: $('tt-smode').value, his: { st: +$('tt-shst').value, tw: c('tt-stw'), scarf: c('tt-ssc'), par: c('tt-spar') }, my: { st: +$('tt-sst').value, tw: c('tt-mtw'), scarf: c('tt-msc'), par: c('tt-mpar') }, on: true });
      redrawOpt(); return;
    }
    if (e.target.id === 'tt-add') {
      const a = meta.filter((i) => i.ok)[+$('tt-att').value]; const mv = $('tt-mv').value; if (!a || !mv) return;
      const bb = mkBench(a, mv, { intim: $('tt-intim').checked, hh: $('tt-hh').checked, crit: $('tt-crit').checked, aSpMode: $('tt-asp').value, ...fieldOf('b'), hisStage: +$('tt-hst').value, myStage: +$('tt-mst').value });
      TT.opt.benches.push({ b: bb, on: true, now: benchHit(bb, TT.opt.m, TT.rows[TT.opt.mi].sp) });
      redrawOpt();
    }
  });
  $('tt-out').addEventListener('change', (e) => {
    if (e.target.id === 'tt-att') fillMoves();
    const o = TT.opt, d = (e.target.dataset) || {}, v = +e.target.value;
    if (d.bi != null) o.benches[+d.bi].on = e.target.checked;
    if (d.gi != null) o.goals[+d.gi].on = e.target.checked;
    if (d.si != null) o.spe[+d.si].on = e.target.checked;
    // per-goal stage overrides
    let redraw = false;
    if (d.gst != null) { o.goals[+d.gst].aStage = v; redraw = true; }
    if (d.gdst != null) { o.goals[+d.gdst].dStage = v; redraw = true; }
    if (d.sst != null) { o.spe[+d.sst].my.st = v; redraw = true; }
    if (d.shst != null) { o.spe[+d.shst].his.st = v; redraw = true; }
    // setup preset: fills my stages in every attack and speed goal
    if (e.target.id === 'tt-setup') {
      o.setup = e.target.value; const su = SETUPS[o.setup] || {};
      for (const g of o.goals) g.aStage = su[g.stat] || 0;
      for (const s of o.spe) s.my.st = su.spe || 0;
      redraw = true;
    }
    if (redraw) redrawOpt(e.target.id === 'tt-setup' ? ['tt-sst'] : []);
  });
  $('tt-go').addEventListener('click', renderTester);
}
// test hook
window.VGCT = { get lastReplay() { return lastReplay; }, inferSpreads: (r) => inferSpreads(r), TB, mkGoal, goalCheck, goalLine, benchLine, speNeed, speLine, hisSpeed, mySpeed, SETUPS, minOffense, optimizeSpread, mkBench, benchHit, survives, damaging: (i) => damaging(i), get team() { return team; }, get meta() { return meta; }, L };
