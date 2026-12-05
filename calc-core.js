// The npm calc only knows EVs. Champions Stat Points map exactly: EV = 8*SP - 4 (0 SP = 0 EV) gives the same Lv50 stat,
// so its description is rewritten back into SP, the way the Champions calc on Showdown prints it.
function spDesc(txt) {
  return String(txt || '').replace(/(\d+)(\+|-)? (HP|Atk|Def|SpA|SpD|Spe)\b/g, (m, ev, nat, st) => `${+ev === 0 ? 0 : Math.round((+ev + 4) / 8)}${nat || ''} ${st}`);
}
// ---------- Calc core (shared by the page and the solver worker) ----------
// Champions move power changes not present in the npm calc data. Add confirmed ones here.
const BP_OVERRIDES = { 'Slash': 80, 'Mountain Gale': 120 };
const SPREAD_TARGETS = ['allAdjacentFoes', 'allAdjacent'];
function mkPokemon(info, sp, extra) {
  const s = info.species;
  const evs = {}, ivs = {};
  for (const k of L.STATS) { evs[k] = L.spToEv(sp[k] || 0); ivs[k] = 31; }
  const calcName = !s.custom || GEN.species.get(L.toID(s.name)) ? s.name : (GEN.species.get(L.toID(s.baseSpecies)) ? s.baseSpecies : 'Bulbasaur');
  const p = new C.Pokemon(GEN, calcName, {
    level: 50, nature: info.nature, evs, ivs, ability: info.ability,
    item: info.mega ? undefined : (info.item || undefined),
    boosts: extra.boosts || {}, status: extra.status || '', alliesFainted: extra.fainted || 0,
    overrides: { name: s.name, baseStats: { ...s.baseStats }, types: [...s.types], weightkg: s.weightkg },
  });
  p.types = [...s.types];
  if (p.species) { try { p.species.types = [...s.types]; } catch {} }
  p.weightkg = s.weightkg;
  return p;
}
function mkMove(name, info, cond) {
  const d = Dex.moves.get(name);
  const inCalc = GEN.moves.get(L.toID(name));
  const ov = {};
  if (!inCalc) Object.assign(ov, { name: d.name, basePower: d.basePower, type: d.type, category: d.category, target: d.target, flags: { ...d.flags }, priority: d.priority });
  if (BP_OVERRIDES[d.name]) ov.basePower = BP_OVERRIDES[d.name];
  if (cond.bpMult && cond.bpMult !== 1) ov.basePower = Math.floor((ov.basePower || (inCalc && (inCalc.basePower || inCalc.bp)) || d.basePower) * cond.bpMult);
  const target = (inCalc && inCalc.target) || d.target;
  if (cond.single && SPREAD_TARGETS.includes(target)) ov.target = 'normal';
  if (info.ability === 'Dragonize' && d.type === 'Normal') { ov.type = 'Dragon'; ov.basePower = Math.floor((ov.basePower || d.basePower) * 1.2); }
  return new C.Move(GEN, d.name, { ability: info.ability, item: info.mega ? undefined : info.item, species: info.species.name, isCrit: cond.crit, overrides: ov });
}
function mkField(cond, atkInfo, moveName) {
  let weather = cond.weather || undefined;
  if (atkInfo.ability === 'Mega Sol') weather = 'Sun';
  // the calc turns Expanding Force in Psychic Terrain into a spread move (×0.75) even when only one foe is
  // hit; for a single target compute it as Singles (spread modifier off). With screens Singles would change
  // the screen multiplier, so there the BP is scaled instead (see calcWith).
  const efSingle = cond.single && moveName === 'Expanding Force' && cond.terrain === 'Psychic';
  const screens = cond.reflect || cond.ls || cond.veil;
  return new C.Field({
    gameType: efSingle && !screens ? 'Singles' : 'Doubles', weather, terrain: cond.terrain || undefined,
    attackerSide: { isHelpingHand: cond.hh },
    defenderSide: { isReflect: cond.reflect, isLightScreen: cond.ls, isAuroraVeil: cond.veil, isFriendGuard: cond.fg },
  });
}
// Low-level: explicit spreads, boosts and conditions (used by batch, matchup and replay checks)
function calcWith(o) {
  const { atkInfo, aSp, defInfo, dSp, moveName, cond } = o;
  const d = Dex.moves.get(moveName);
  if (!d || !d.exists || d.category === 'Status') return null;
  try {
    const atk = mkPokemon(atkInfo, aSp, { boosts: o.aBoosts || {}, status: o.aStatus || '', fainted: cond.fainted || 0 });
    const def = mkPokemon(defInfo, dSp, { boosts: o.dBoosts || {} });
    const efScreens = cond.single && moveName === 'Expanding Force' && cond.terrain === 'Psychic' && (cond.reflect || cond.ls || cond.veil);
    const mcond = efScreens ? { ...cond, bpMult: (cond.bpMult || 1) * 4 / 3 } : cond;
    const r = C.calculate(GEN, atk, def, mkMove(moveName, atkInfo, mcond), mkField(cond, atkInfo, Dex.moves.get(moveName).name));
    const [mn, mx] = r.range();
    const hp = def.maxHP();
    let ko = '', desc = '';
    // the search only needs the rolls: KO chance and description text are the slowest part of a calc call
    if (!o.noText) { try { ko = r.kochance().text || ''; } catch {} try { desc = spDesc(r.desc()); } catch {} }
    const minPct = (mn / hp) * 100, maxPct = (mx / hp) * 100;
    let rolls = Array.isArray(r.damage) ? r.damage : [r.damage];
    if (Array.isArray(rolls[0])) rolls = rolls[0].map((_, i) => r.damage.reduce((acc, dd) => acc + (dd[i] || 0), 0));
    const med = rolls.length ? rolls[Math.floor((rolls.length - 1) / 2)] : 0;
    const rollsPct = rolls.map((x) => (x / hp) * 100).sort((x, y) => x - y);
    return { move: d.name, min: mn, max: mx, hp, minPct, maxPct, medPct: (med / hp) * 100, rollsPct, ko, desc };
  } catch (e) {
    return { move: d.name, error: String(e && e.message || e) };
  }
}
// Damage cache with numeric keys (a string key built from ~25 parts on every call was ~25% of the search time).
// Attacker (30 bits), defender (29 bits) and move + field (24 bits) are packed into three small integers; small
// per-cache ids for Pokemon, moves, items and abilities. Falls back to a string key if ids run out.
function dmgCache(compute) {
  const ids = { k: new Map(), m: new Map(), i: new Map(), a: new Map(), w: new Map(), b: new Map() };
  const id = (t, v, max) => { const mp = ids[t]; let x = mp.get(v); if (x === undefined) { x = mp.size + 1; mp.set(v, x); } return x <= max ? x : -1; };
  const outer = new Map(), slow = new Map();
  let count = 0; // cap: about 300k cached results, then start over (memory)
  const bst = (v) => ((v | 0) + 6) & 15;
  return (o) => {
    const { atk, def, move, spread, hh, st, defSide, crit, bpMult } = o;
    const sc = st.sides[defSide] || {};
    const ab = atk.boosts || {}, db = def.boosts || {};
    // ids cached on the objects: moves are shared and never change; a Pokemon's item can (Trick), so its id is
    // remembered together with the item it was computed for
    const aK = atk._kid || (atk._kid = id('k', atk.key, 255)), dK = def._kid || (def._kid = id('k', def.key, 255));
    let mv = move._mid; if (mv === undefined) mv = move._mid = id('m', move.name, 255);
    const itemId = (m) => { if (m._itFor !== m.item) { m._itFor = m.item; m._itId = id('i', m.item || '', 63); } return m._itId; };
    const aIt = atk.mega ? 0 : atk.itemGone ? 1 : itemId(atk), dIt = def.mega ? 0 : def.itemGone ? 1 : itemId(def);
    const aAb = atk.abOverride ? id('a', atk.abOverride, 63) : 0, dAb = def.abOverride ? id('a', def.abOverride, 63) : 0;
    const w = st.weather ? id('w', st.weather, 7) : 0, te = st.terrain ? id('w', 't' + st.terrain, 7) : 0, bp = bpMult && bpMult !== 1 ? id('b', bpMult, 15) : 0;
    if (aK < 0 || dK < 0 || mv < 0 || aIt < 0 || dIt < 0 || aAb < 0 || dAb < 0 || w < 0 || te < 0 || bp < 0) {
      const key = [atk.key, atk.mega, ab.atk | 0, ab.spa | 0, atk.status, atk.itemGone, def.key, def.mega, db.def | 0, db.spd | 0, def.itemGone, move.name, spread, hh, st.weather, st.terrain, sc.reflect > 0, sc.ls > 0, sc.veil > 0, !!crit, bpMult || 1, atk.item, atk.abOverride, def.item, def.abOverride].join('|');
      let r = slow.get(key); if (r === undefined) { r = compute(o); if (++count > 300000) { outer.clear(); slow.clear(); count = 0; } slow.set(key, r); } return r;
    }
    // attacker: key 8 | mega 1 | atk 4 | spa 4 | burn 1 | item 6 | ability 6  = 30 bits
    const k1 = aK | (atk.mega ? 256 : 0) | (bst(ab.atk) << 9) | (bst(ab.spa) << 13) | (atk.status === 'brn' ? 1 << 17 : 0) | (aIt << 18) | (aAb << 24);
    // defender: key 8 | mega 1 | def 4 | spd 4 | item 6 | ability 6 = 29 bits; move + field: move 8 | spread | hh | crit | bp 4 | weather 3 | terrain 3 | screens 3 = 24 bits
    const kd = dK | (def.mega ? 256 : 0) | (bst(db.def) << 9) | (bst(db.spd) << 13) | (dIt << 17) | (dAb << 23);
    const km = mv | (spread ? 256 : 0) | (hh ? 512 : 0) | (crit ? 1024 : 0) | (bp << 11) | (w << 15) | (te << 18) | (sc.reflect > 0 ? 1 << 21 : 0) | (sc.ls > 0 ? 1 << 22 : 0) | (sc.veil > 0 ? 1 << 23 : 0);
    // three levels of small-integer keys (fast Map lookups, no strings, no doubles)
    let m1 = outer.get(k1);
    if (m1 === undefined) { m1 = new Map(); outer.set(k1, m1); }
    let m2 = m1.get(kd);
    if (m2 === undefined) { m2 = new Map(); m1.set(kd, m2); }
    let r = m2.get(km);
    if (r === undefined) { r = compute(o); if (++count > 300000) { outer.clear(); slow.clear(); count = 0; } m2.set(km, r); }
    return r;
  };
}
function makeDmg(reg) {
  const infoOf0 = (r, mega, itemGone) => {
    if (mega && r.megaInfo) return r.megaInfo;
    if (itemGone && !r.megaNow && r.set.item) return r.infoNoItem || r.info;
    return r.info;
  };
  // Trick/Skill Swap: the Pokemon's current item/ability can differ from its set
  const infoOf = (r, m) => {
    let i = infoOf0(r, m.mega, m.itemGone);
    if (!m.mega && !m.itemGone && m.item && m.item !== (i.item || '')) i = { ...i, item: m.item };
    if (m.abOverride && m.abOverride !== i.ability) i = { ...i, ability: m.abOverride };
    return i;
  };
  return dmgCache(({ atk, def, move, spread, hh, st, defSide, crit, bpMult }) => {
    const ra = reg[atk.key], rd = reg[def.key];
    if (!ra || !rd) return { pct: 0, eff: 1 };
    const sc = st.sides[defSide] || {};
    const ab = atk.boosts || {}, db = def.boosts || {};
    const cond = { bpMult: bpMult || 1, weather: st.weather, terrain: st.terrain, hh, crit: !!crit, fainted: 0, reflect: sc.reflect > 0, ls: sc.ls > 0, veil: sc.veil > 0, fg: false, single: !spread };
    const r = calcWith({ atkInfo: infoOf(ra, atk), aSp: ra.sp, aBoosts: { atk: ab.atk | 0, spa: ab.spa | 0 }, aStatus: atk.status === 'brn' ? 'brn' : '', defInfo: infoOf(rd, def), dSp: rd.sp, dBoosts: { def: db.def | 0, spd: db.spd | 0 }, moveName: move.name, cond, noText: true });
    let eff = 1;
    try { if (typeof Dex.getEffectiveness === 'function') { const t = def.mega && def.megaForm ? def.megaForm.types : def.types; eff = Math.pow(2, Dex.getEffectiveness(move.type, t)); } } catch (e) { /* ignore */ }
    return { pct: r && !r.error ? r.medPct : 0, eff, rolls: r && !r.error && r.rollsPct && r.rollsPct.length > 1 ? r.rollsPct : null };
  });
}
