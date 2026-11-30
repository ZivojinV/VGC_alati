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
    try { ko = r.kochance().text || ''; } catch {}
    try { desc = spDesc(r.desc()); } catch {}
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
function makeDmg(reg) {
  const cache = new Map();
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
  return ({ atk, def, move, spread, hh, st, defSide, crit, bpMult }) => {
    const ra = reg[atk.key], rd = reg[def.key];
    if (!ra || !rd) return { pct: 0, eff: 1 };
    const sc = st.sides[defSide] || {};
    const ab = atk.boosts || {}, db = def.boosts || {};
    const key = [atk.key, atk.mega, ab.atk | 0, ab.spa | 0, atk.status, atk.itemGone, def.key, def.mega, db.def | 0, db.spd | 0, def.itemGone, move.name, spread, hh, st.weather, st.terrain, sc.reflect > 0, sc.ls > 0, sc.veil > 0, !!crit, bpMult || 1, atk.item, atk.abOverride, def.item, def.abOverride].join('|');
    if (cache.has(key)) return cache.get(key);
    const cond = { bpMult: bpMult || 1, weather: st.weather, terrain: st.terrain, hh, crit: !!crit, fainted: 0, reflect: sc.reflect > 0, ls: sc.ls > 0, veil: sc.veil > 0, fg: false, single: !spread };
    const r = calcWith({ atkInfo: infoOf(ra, atk), aSp: ra.sp, aBoosts: { atk: ab.atk | 0, spa: ab.spa | 0 }, aStatus: atk.status === 'brn' ? 'brn' : '', defInfo: infoOf(rd, def), dSp: rd.sp, dBoosts: { def: db.def | 0, spd: db.spd | 0 }, moveName: move.name, cond });
    let eff = 1;
    try { if (typeof Dex.getEffectiveness === 'function') { const t = def.mega && def.megaForm ? def.megaForm.types : def.types; eff = Math.pow(2, Dex.getEffectiveness(move.type, t)); } } catch (e) { /* ignore */ }
    const out = { pct: r && !r.error ? r.medPct : 0, eff, rolls: r && !r.error && r.rollsPct && r.rollsPct.length > 1 ? r.rollsPct : null };
    cache.set(key, out);
    return out;
  };
}
