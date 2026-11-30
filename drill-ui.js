// ---------- Dril: brzina i šteta ----------
// Speed drill: base Speed recall, stat from base + SP + nature, and "who moves first" with field modifiers.
// Damage drill: one of my Pokemon (my exact spread) against a meta set (its assumed spread), real calc.
const DR = { mode: 'speed', q: null, done: false, session: { n: 0, ok: 0 }, stats: null, opts: null };
const DR_SETUP = { 'Dragon Dance': { atk: 1 }, 'Swords Dance': { atk: 2 }, 'Bulk Up': { atk: 1 }, 'Coil': { atk: 1 }, 'Howl': { atk: 1 }, 'Nasty Plot': { spa: 2 }, 'Quiver Dance': { spa: 1 }, 'Calm Mind': { spa: 1 }, 'Tail Glow': { spa: 3 }, 'Shell Smash': { atk: 2, spa: 2 }, 'Victory Dance': { atk: 1 } };
const DR_WEATHER_AB = { 'Sand Stream': 'Sand', 'Drought': 'Sun', 'Drizzle': 'Rain', 'Snow Warning': 'Snow', 'Mega Sol': 'Sun', 'Orichalcum Pulse': 'Sun', 'Sand Spit': 'Sand' };
const DR_WNAME = { Sand: 'sand', Sun: 'sunce', Rain: 'kiša', Snow: 'sneg' };
const drRnd = (a) => a[Math.floor(Math.random() * a.length)];
const drChance = (p) => Math.random() < p;
function drLoad() {
  try { DR.stats = JSON.parse(store.get('drill', 'null')); } catch { DR.stats = null; }
  if (!DR.stats || !DR.stats.speed) DR.stats = { speed: { n: 0, ok: 0 }, dmg: { n: 0, ok: 0 }, miss: {}, hist: [] };
  try { DR.opts = JSON.parse(store.get('drill-opts', 'null')); } catch { DR.opts = null; }
  DR.opts = Object.assign({ base: true, stat: true, race: true, ko: true, est: true, dir: 'both', cm: true, co: true, pc: true, hints: false }, DR.opts || {});
  DR.mode = store.get('drill-mode', 'speed');
}
function drSave() { store.set('drill', JSON.stringify(DR.stats)); store.set('drill-opts', JSON.stringify(DR.opts)); store.set('drill-mode', DR.mode); }
// weighted pick: things you missed come back more often (each recent miss doubles the weight, capped)
function drPick(list, keyFn) {
  if (!list.length) return null;
  const w = list.map((x) => (1 + Math.min(6, 2 * (DR.stats.miss[keyFn(x)] || 0))) * (x.pop || 1));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let k = 0; k < list.length; k++) { r -= w[k]; if (r <= 0) return list[k]; }
  return list[list.length - 1];
}
function drMine() {
  const out = [];
  for (const i of team.filter((x) => x.ok)) {
    const sp = i.set.sp || L.assumeSp(i.set, 'popular', i.cats);
    out.push({ info: i, sp, mine: true, label: i.label, form: i.species.name });
    if (i.mega) { const b = resolveSet(i.set, { noMega: true }); if (b.ok) out.push({ info: b, sp, mine: true, label: b.species.name + ' (pre Mege)', form: b.species.name, preMega: true }); }
  }
  return out;
}
function drOpp() {
  const seen = new Set(), out = [];
  for (const i of [...meta, ...(typeof speedExtra !== 'undefined' ? speedExtra : [])]) {
    if (!i.ok) continue;
    const k = i.species.name + '|' + (i.item || '') + '|' + (i.nature || '');
    if (seen.has(k)) continue; seen.add(k);
    out.push({ info: i, sp: L.assumeSp(i.set, 'popular', i.cats), mine: false, label: i.label, form: i.species.name });
  }
  // meta sets are listed roughly by usage: the first ones come up more often
  out.forEach((e, k) => { e.pop = 1 + 1.5 * (1 - k / Math.max(1, out.length)); });
  return out;
}
// curveball: a legal Pokemon that is not in the meta list, with a random plausible nature
function drCurveball() {
  try {
    const inMeta = new Set(meta.filter((i) => i.ok).map((i) => L.toID(i.species.baseSpecies || i.species.name)));
    let names;
    if (CUSTOM.roster && CUSTOM.roster.size) names = [...CUSTOM.roster];
    else names = Dex.species.all().filter((x) => x.exists && !x.nfe && !x.isNonstandard && !x.forme && x.num > 0).map((x) => x.name);
    names = names.filter((n) => !inMeta.has(L.toID(n)));
    if (!names.length) return null;
    for (let t = 0; t < 10; t++) {
      const sp = Dex.species.get(drRnd(names)); if (!sp || !sp.exists) continue;
      const set = { species: sp.name, item: '', ability: sp.abilities[0], nature: drRnd(['Jolly', 'Timid', 'Adamant', 'Modest', 'Brave', 'Quiet', 'Hardy', 'Bold', 'Careful']), moves: [] };
      const info = resolveSet(set); if (!info.ok) continue;
      return { info, sp: { spe: drRnd([0, 32]) }, mine: false, label: sp.name, form: sp.name, curve: true };
    }
  } catch { }
  return null;
}
const drHints = () => !!(DR.opts && DR.opts.hints);
const drSpTxt = (sp) => (typeof spTxt === 'function' ? spTxt(sp) : JSON.stringify(sp)) || '0 SP';
const drNat = (n, stat) => { const m = L.natureMult(n, stat); return m > 1 ? '+' : m < 1 ? '−' : 'neutralan'; };
function drMonLine(e, spe) {
  const i = e.info;
  if (e.mine && !drHints()) return `<b>${esc(e.label)}</b>${i.mega && !e.preMega ? '<span class="tag">Mega</span>' : ''} ${typeChips(i.species.types)}<div class="small muted">tvoj set (napamet)</div>`;
  const bits = [esc(i.nature) + ` (${drNat(i.nature, 'spe')} Spe)`, `${spe} SP u Speed`];
  if (i.item) bits.push(esc(i.item));
  if (i.ability) bits.push(esc(i.ability));
  return `<b>${esc(e.mine ? e.label : i.species.name)}</b>${i.mega && !e.preMega ? '<span class="tag">Mega</span>' : ''} ${typeChips(i.species.types)}<div class="small muted">${bits.join(' · ')}</div>`;
}

// ----- speed questions -----
function drSpeedQ() {
  const kinds = ['base', 'stat', 'race'].filter((k) => DR.opts[k]);
  const kind = drRnd(kinds.length ? kinds : ['race']);
  const mine = drMine(), opp = drOpp();
  const all = [...mine, ...opp];
  if (!all.length) return null;
  if (kind === 'base') {
    const forms = new Map(); all.forEach((e) => { if (!forms.has(e.form)) forms.set(e.form, e); });
    const e = (drChance(0.12) && drCurveball()) || drPick([...forms.values()], (x) => 'base|' + x.form);
    const b = e.info.species.baseStats.spe;
    return { kind, key: 'base|' + e.form, title: 'Base Speed', text: `Koliko je base Speed: <b>${esc(e.form)}</b>${e.preMega ? ' (pre Mege)' : ''}? ${typeChips(e.info.species.types)}`, input: true, answer: b,
      explain: () => drTiers(e.form, b) };
  }
  if (kind === 'stat') {
    const e = drPick(all, (x) => 'stat|' + x.form);
    const sp = e.mine ? (e.sp.spe || 0) : drRnd([0, 32, e.sp.spe || 0, e.sp.spe || 0]);
    const b = e.info.species.baseStats.spe, st = L.calcStat('spe', b, sp, e.info.nature);
    const m = L.natureMult(e.info.nature, 'spe');
    return { kind, key: 'stat|' + e.form, title: 'Speed stat (bez modifikatora)', text: `Koliki je Speed stat?<div class="card" style="margin-top:6px">${drMonLine(e, sp)}</div>`, input: true, answer: st,
      explain: () => `(${b} + 20 + ${sp})${m !== 1 ? ` × ${m}` : ''} = ${st}${m !== 1 ? ' (zaokruženo nadole)' : ''}. ${drTiers(e.form, b)}` };
  }
  // race: one of mine vs a meta set. Only modifiers that can actually happen: my Tailwind/Trick Room only
  // if my team has it, his only if his set has it; −1 Speed only from moves that exist on the other side;
  // obvious cases (one side ≥1.5× faster) are mostly skipped.
  for (let tries = 0; tries < 30; tries++) {
    const q = drRaceQ(mine, opp);
    if (q && (!q.obvious || tries > 25)) return q;
  }
  return null;
}
const DR_SPE_DROP = ['Icy Wind', 'Electroweb', 'Bulldoze', 'Rock Tomb', 'Low Sweep', 'Mud Shot', 'Glaciate', 'Scary Face', 'String Shot', 'Cotton Spore', 'Bubble Beam', 'Pounce'];
const DR_PARA = ['Thunder Wave', 'Nuzzle', 'Glare', 'Stun Spore', 'Dire Claw', 'Body Slam', 'Discharge', 'Zap Cannon'];
const DR_SPE_UP = { 'Dragon Dance': 1, 'Quiver Dance': 1, 'Shell Smash': 2, 'Agility': 2, 'Rock Polish': 2, 'Autotomize': 2, 'Flame Charge': 1, 'Trailblaze': 1, 'Aqua Step': 1, 'Esper Wing': 1, 'Shift Gear': 2, 'Victory Dance': 0 };
function drRaceQ(mine, opp) {
  const me = drPick(mine, (x) => 'race|' + x.form);
  const op = (drChance(0.12) && drCurveball()) || drPick(opp, (x) => 'race|' + x.form);
  if (!me || !op) return null;
  const myMoves = new Set(team.filter((i) => i.ok).flatMap((i) => i.moves));
  const opMoves = new Set(op.info.moves);
  const has = (set, list) => list.some((m) => set.has(m));
  const trPossible = myMoves.has('Trick Room') || opMoves.has('Trick Room');
  const tr0 = trPossible && drChance(0.35);
  const abs = [me.info.ability, op.info.ability];
  const wAb = abs.map((x) => ({ 'Sand Rush': 'Sand', 'Swift Swim': 'Rain', 'Chlorophyll': 'Sun', 'Slush Rush': 'Snow' }[x])).filter(Boolean);
  const weather = wAb.length && drChance(0.55) ? drRnd(wAb) : '';
  const opUps = op.info.moves.filter((m) => DR_SPE_UP[m]);
  const myUps = me.info.moves.filter((m) => DR_SPE_UP[m]);
  const c = { tr: tr0, weather,
    twMe: !tr0 && myMoves.has('Tailwind') && drChance(0.25),
    twOp: !tr0 && opMoves.has('Tailwind') && drChance(0.35),
    icyOp: has(myMoves, DR_SPE_DROP) && drChance(0.4),
    icyMe: has(opMoves, DR_SPE_DROP) && drChance(0.3),
    parOp: has(myMoves, DR_PARA) && drChance(0.1),
    upOp: opUps.length && drChance(0.45) ? drRnd(opUps) : '',
    upMe: myUps.length && drChance(0.3) ? drRnd(myUps) : '',
    unbMe: me.info.ability === 'Unburden' && drChance(0.5), unbOp: op.info.ability === 'Unburden' && drChance(0.5) };
  // extra factors, also ones that are less likely for this exact matchup (more practice, the odd curveball)
  c.exMe = 0; c.exOp = 0; c.wild = [];
  if (drChance(0.4)) {
    const pool = ['tr', 'meMinus', 'opPlus', 'opPlus', 'opPlus2', 'opMinus', 'twOp', 'twMe', 'par', 'meMinus'];
    const n = drChance(0.3) ? 2 : 1;
    for (let k = 0; k < n; k++) {
      const f = drRnd(pool);
      if (f === 'tr' && !c.tr) { c.tr = true; c.wild.push('Trick Room'); }
      else if (f === 'meMinus' && !c.icyMe) { c.exMe -= 1; c.wild.push('ti −1 Spe'); }
      else if (f === 'opPlus') { c.exOp += 1; c.wild.push('on +1 Spe'); }
      else if (f === 'opPlus2') { c.exOp += 2; c.wild.push('on +2 Spe'); }
      else if (f === 'opMinus' && !c.icyOp) { c.exOp -= 1; c.wild.push('on −1 Spe'); }
      else if (f === 'twOp' && !c.twOp) { c.twOp = true; c.wild.push('njegov Tailwind'); }
      else if (f === 'twMe' && !c.twMe) { c.twMe = true; c.wild.push('tvoj Tailwind (npr. partner)'); }
      else if (f === 'par' && !c.parOp) { c.parOp = true; c.wild.push('on paralizovan'); }
    }
  }
  const trNow = c.tr;
  const opSp = trNow ? drRnd([0, 0, op.sp.spe || 0]) : drRnd([32, 0, op.sp.spe || 0, op.sp.spe || 0]);
  const side = (e, sp, tw, icy, up, unb, par, ex) => {
    const b = e.info.species.baseStats.spe, st = L.calcStat('spe', b, sp, e.info.nature);
    const stage = Math.max(-6, Math.min(6, (up ? DR_SPE_UP[up] : 0) - (icy ? 1 : 0) + (ex || 0)));
    const fin = L.finalSpeed(st, e.info.ability, e.info.item, { weather: c.weather, tailwind: tw, unburden: unb, stage, paralyzed: par });
    const why = [`(${b} + 20 + ${sp})${L.natureMult(e.info.nature, 'spe') !== 1 ? ' × ' + L.natureMult(e.info.nature, 'spe') : ''} = ${st}`];
    if (stage) why.push(`${stage > 0 ? '+' : ''}${stage} Spe (×${stage > 0 ? (2 + stage) + '/2' : '2/' + (2 - stage)})`);
    if (e.info.item === 'Choice Scarf') why.push('Scarf ×1.5');
    if (c.weather && { 'Sand Rush': 'Sand', 'Swift Swim': 'Rain', 'Chlorophyll': 'Sun', 'Slush Rush': 'Snow' }[e.info.ability] === c.weather) why.push(e.info.ability + ' ×2');
    if (unb) why.push('Unburden ×2');
    if (tw) why.push('Tailwind ×2');
    if (par) why.push('paraliza ×½');
    return { st, fin, why: why.length > 1 ? why.join(' → ') + ` = <b>${fin}</b>` : why[0].replace(/= (\d+)$/, '= <b>$1</b>') };
  };
  const A = side(me, me.sp.spe || 0, c.twMe, c.icyMe, c.upMe, c.unbMe, false, c.exMe);
  const B = side(op, opSp, c.twOp, c.icyOp, c.upOp, c.unbOp, c.parOp, c.exOp);
  const tr = trNow;
  const answer = A.fin === B.fin ? 'tie' : ((A.fin > B.fin) !== tr ? 'me' : 'opp');
  const obvious = Math.max(A.fin, B.fin) >= 1.5 * Math.min(A.fin, B.fin);
  const chips = [tr && !c.wild.includes('Trick Room') && 'Trick Room', ...c.wild, op.curve && 'curveball', c.weather && DR_WNAME[c.weather], c.twMe && 'tvoj Tailwind', c.twOp && 'njegov Tailwind', c.upOp && `on posle ${c.upOp} (+${DR_SPE_UP[c.upOp]} Spe)`, c.upMe && `ti posle ${c.upMe}`, c.icyOp && 'on −1 Spe (tvoj Icy Wind i sl.)', c.icyMe && 'ti −1 Spe (njegov Icy Wind i sl.)', c.parOp && 'on paralizovan', c.unbMe && 'tvoj Unburden aktivan', c.unbOp && 'njegov Unburden aktivan'].filter(Boolean);
  return { kind: 'race', key: 'race|' + op.form, key2: 'race|' + me.form, title: 'Ko je prvi?', input: false, answer, obvious, dg: { game: `Dril brzina: ${me.form} vs ${op.form}`, solverBest: `ti ${A.fin}, on ${B.fin}${tr ? ' (TR)' : ''}`, scn: { me: me.form, mySp: me.sp.spe || 0, op: op.form, opNature: op.info.nature, opSp, c } },
    text: `Isti prioritet napada. Ko ide prvi?<div class="grid2" style="margin-top:6px"><div class="card" style="border-color:var(--accent)">${drMonLine(me, me.sp.spe || 0)}<div class="small muted">tvoj (tvoj spread)</div></div><div class="card">${drMonLine(op, opSp)}<div class="small muted">protivnik</div></div></div>
      <div style="margin-top:6px">${chips.length ? chips.map((x) => `<span class="pill">${esc(x)}</span>`).join('') : '<span class="pill">bez modifikatora</span>'}</div>`,
    buttons: [['me', 'Ja prvi'], ['opp', 'On prvi'], ['tie', 'Speed tie']],
    explain: () => `Ti: ${A.why}<br>On: ${B.why}<br>${tr ? 'Trick Room: sporiji ide prvi. ' : ''}${A.fin === B.fin ? 'Isti broj: speed tie, 50/50 svaki turn.' : ''}` };
}
function drTiers(name, b) {
  const t = (sp, n) => Math.floor((b + 20 + sp) * n);
  return `<span class="small">${esc(name)} base ${b}: min (0 SP, −nature) <b>${t(0, 0.9)}</b> · 0 SP <b>${b + 20}</b> · 32 SP neutralan <b>${b + 52}</b> · 32 SP +nature <b>${t(32, 1.1)}</b> · Scarf uz to <b>${Math.floor(t(32, 1.1) * 1.5)}</b> · Tailwind <b>${t(32, 1.1) * 2}</b></span>`;
}

// ----- damage questions -----
function drDmgQ() {
  const mine = drMine().filter((e) => !e.preMega), opp = drOpp();
  if (!mine.length || !opp.length) return null;
  const kinds = ['ko', 'est'].filter((k) => DR.opts[k]);
  const kind = drRnd(kinds.length ? kinds : ['ko']);
  const teamHasSand = team.some((i) => i.ok && (DR_WEATHER_AB[i.ability] === 'Sand' || DR_WEATHER_AB[i.baseAbility] === 'Sand'));
  for (let tries = 0; tries < 40; tries++) {
    const me = drPick(mine, (x) => 'dmg|' + x.form), op = drPick(opp, (x) => 'dmg|' + x.form);
    const myAtk = DR.opts.dir === 'mine' ? true : DR.opts.dir === 'theirs' ? false : drChance(0.5);
    const atk = myAtk ? me : op, def = myAtk ? op : me;
    const mvs = damaging(atk.info);
    if (!mvs.length) continue;
    const move = drRnd(mvs), d = Dex.moves.get(move);
    if (!d || !d.exists || ['Fake Out', 'Final Gambit', 'Counter', 'Mirror Coat', 'Super Fang', "Nature's Madness", 'Endeavor', 'Seismic Toss', 'Night Shade', 'Ruination'].includes(d.name)) continue;
    // field
    const aB = { atk: 0, spa: 0 }; const notes = [];
    const setup = atk.info.moves.map((m) => DR_SETUP[m] && [m, DR_SETUP[m]]).filter(Boolean);
    if (setup.length && drChance(atk.mine ? 0.3 : 0.5)) { const [m, b] = drRnd(setup); if (b.atk && d.category === 'Physical') { aB.atk += b.atk; notes.push(`posle ${m} (+${b.atk} Atk)`); } if (b.spa && d.category === 'Special') { aB.spa += b.spa; notes.push(`posle ${m} (+${b.spa} SpA)`); } }
    const myTeamMoves = new Set(team.filter((i) => i.ok).flatMap((i) => i.moves));
    const myIntim = team.some((i) => i.ok && (i.ability === 'Intimidate' || i.baseAbility === 'Intimidate'));
    const phys = d.category === 'Physical', spec = d.category === 'Special';
    // drops on the attacker (Intimidate, Snarl, Draco Meteor), and the Defiant/Competitive answers to them
    if (phys && !aB.atk && drChance(0.25) && !INTIM_IMMUNE.includes(atk.info.ability) && atk.info.item !== 'Clear Amulet') {
      const src = atk.mine ? 'njegovog Intimidate-a' : (myIntim ? 'tvog Intimidate-a' : 'Intimidate-a');
      if (atk.info.ability === 'Defiant') { aB.atk = 1; notes.push(`posle ${src} (Defiant: neto +1 Atk)`); }
      else if (!['Guard Dog', 'Contrary'].includes(atk.info.ability)) { aB.atk = drChance(0.25) ? -2 : -1; notes.push(`−${-aB.atk} Atk (posle ${src}${aB.atk === -2 ? ', dvaput' : ''})`); }
    }
    if (spec && !aB.spa && drChance(0.25)) {
      if (atk.info.ability === 'Competitive' && (atk.mine || myIntim)) { aB.spa = 2; notes.push(`posle ${atk.mine ? 'njegovog' : 'tvog'} Intimidate-a (Competitive +2 SpA)`); }
      else if (atk.info.moves.includes('Draco Meteor') && d.name !== 'Draco Meteor' && drChance(0.4)) { aB.spa = -2; notes.push('−2 SpA (posle Draco Meteora)'); }
      else if (atk.mine ? op.info.moves.includes('Snarl') || drChance(0.5) : myTeamMoves.has('Snarl') || myTeamMoves.has('Mystical Fire') || drChance(0.5)) { aB.spa = -1; notes.push(`−1 SpA (${atk.mine ? (op.info.moves.includes('Snarl') ? 'njegov Snarl' : 'Snarl/Mystical Fire') : (myTeamMoves.has('Mystical Fire') ? 'tvoj Mystical Fire' : 'Snarl/Mystical Fire')})`); }
    }
    let weather = '';
    const wset = [teamHasSand && 'Sand', DR_WEATHER_AB[op.info.ability] || DR_WEATHER_AB[op.info.baseAbility]].filter(Boolean);
    if (DR_WEATHER_AB[atk.info.ability]) weather = DR_WEATHER_AB[atk.info.ability];
    else if (wset.length && drChance(0.55)) weather = drRnd(wset);
    let terrain = '';
    if (d.name === 'Expanding Force') terrain = 'Psychic';
    else if (d.name === 'Grassy Glide') terrain = 'Grassy';
    const spreadMove = SPREAD_TARGETS.includes(d.target) || (d.name === 'Expanding Force' && terrain === 'Psychic');
    const single = !spreadMove || drChance(0.3);
    const cond = { bpMult: 1, weather, terrain, hh: false, crit: false, fainted: 0, reflect: false, ls: false, veil: false, fg: false, single };
    // more variety: burn, extra setup, Helping Hand, crit, screens, the defender's own boosts or drops
    let aStatus = '';
    const dB = {};
    const atkTypes = atk.info.species.types;
    if (phys && !atkTypes.includes('Fire') && !['Guts', 'Water Veil', 'Water Bubble', 'Thermal Exchange'].includes(atk.info.ability) && drChance(0.15)) { aStatus = 'brn'; notes.push(`${atk.mine ? 'tvoj' : 'njegov'} napadač burnovan (fizički ×0.5)`); }
    if (!aB.atk && !aB.spa && drChance(0.15)) {
      if (phys) { aB.atk = drRnd([1, 1, 2]); notes.push(`+${aB.atk} Atk (npr. ${aB.atk === 1 ? 'Dragon Dance / Bulk Up' : 'Swords Dance'})`); }
      else if (spec) { aB.spa = drRnd([1, 1, 2]); notes.push(`+${aB.spa} SpA (npr. ${aB.spa === 1 ? 'Calm Mind' : 'Nasty Plot'})`); }
    }
    if (drChance(0.12)) { cond.hh = true; notes.push('Helping Hand (×1.5)'); }
    if (drChance(0.06)) { cond.crit = true; notes.push('crit (×1.5; ignoriše + boostove branioca, − boostove napadača i ekrane)'); }
    if (drChance(0.12)) {
      if (phys) { cond.reflect = true; notes.push(`Reflect na ${def.mine ? 'tvojoj' : 'njegovoj'} strani`); }
      else if (spec) { cond.ls = true; notes.push(`Light Screen na ${def.mine ? 'tvojoj' : 'njegovoj'} strani`); }
    }
    const dMoves = def.info.moves || [];
    if (dMoves.includes('Close Combat') && phys && drChance(0.3)) { dB.def = -1; dB.spd = -1; notes.push('branilac posle svog Close Combata (−1 Def / −1 SpD)'); }
    else if (spec && ['Calm Mind', 'Quiver Dance'].some((m) => dMoves.includes(m)) && drChance(0.35)) { dB.spd = 1; notes.push('branilac posle Calm Mind / Quiver Dance (+1 SpD)'); }
    else if (phys && ['Iron Defense', 'Bulk Up', 'Coil', 'Cosmic Power'].some((m) => dMoves.includes(m)) && drChance(0.35)) { dB.def = 1; notes.push('branilac +1 Def (svoj setup)'); }
    if (cond.crit && dB.def > 0) delete dB.def;
    if (cond.crit && dB.spd > 0) delete dB.spd;
    if (cond.crit) { cond.reflect = false; cond.ls = false; }
    const r = calcWith({ atkInfo: atk.info, aSp: atk.sp, aBoosts: aB, aStatus, defInfo: def.info, dSp: def.sp, dBoosts: dB, moveName: d.name, cond });
    if (!r || r.error || !(r.maxPct > 0)) continue;
    const hpMax = r.hp;
    const rollsAbs = (r.rollsPct && r.rollsPct.length ? r.rollsPct : [r.minPct, r.maxPct]).map((p) => Math.round((p * hpMax) / 100));
    // HP the defender is at: for the KO question pick around the damage so all three answers occur
    let hpPct = 100;
    if (kind === 'ko') {
      const lo = r.minPct, hi = r.maxPct;
      const pick = drRnd(['below', 'mid', 'above', 'mid']);
      if (pick === 'below') hpPct = Math.max(1, Math.floor(lo - 3 - Math.random() * 15));
      else if (pick === 'above') hpPct = Math.ceil(hi + 2 + Math.random() * 15);
      else hpPct = Math.round(lo + (hi - lo) * (0.2 + Math.random() * 0.6));
      hpPct = Math.max(1, Math.min(100, hpPct));
      if (hi < 30 && drChance(0.6)) hpPct = Math.max(1, Math.min(100, Math.round(hi + (Math.random() - 0.6) * 10)));
    } else hpPct = drRnd([100, 100, 100, 75, 60, 50]);
    const curHp = Math.max(1, Math.round((hpMax * hpPct) / 100));
    const sash = def.info.item === 'Focus Sash' && hpPct === 100 && !(r.desc || '').match(/\d+ hits?/);
    const nKo = sash ? 0 : rollsAbs.filter((x) => x >= curHp).length;
    const answer = nKo === 0 ? 'live' : nKo === rollsAbs.length ? 'die' : 'roll';
    // end-of-turn sand chip is not part of the question, but shown in the answer
    const chipSand = weather === 'Sand' && !drSandImmune(def.info) ? Math.max(1, Math.floor(hpMax / 16)) : 0;
    const nKoChip = chipSand ? rollsAbs.filter((x) => x + chipSand >= curHp).length : 0;
    const conds = [...notes, weather && DR_WNAME[weather], terrain && terrain + ' Terrain', spreadMove ? (single ? 'gađa samo njega (jedna meta)' : 'pogađa obe mete (spread ×0.75)') : '', sash && 'Focus Sash ceo'].filter(Boolean);
    const tBoost = terrain && { Psychic: 'Psychic', Grassy: 'Grass', Electric: 'Electric' }[terrain] === d.type;
    const bp0 = BP_OVERRIDES[d.name] || d.basePower;
    const bpTxt = (d.name === 'Expanding Force' && terrain === 'Psychic' ? `${bp0 * 1.5} BP (80 × 1.5 u Psychic Terrainu)` : `${bp0} BP`) + (tBoost ? `, teren ×1.3${atk.info.species.types.includes(d.type) ? ', STAB ×1.5' : ''}` : (atk.info.species.types.includes(d.type) ? ', STAB ×1.5' : ''));
    const who = (e) => `<b>${esc(e.mine ? e.label : e.info.species.name)}</b>${e.info.mega ? '<span class="tag">Mega</span>' : ''} ${typeChips(e.info.species.types)}<div class="small muted">${esc(e.info.nature)} · ${esc(drSpTxt(e.sp))}${e.info.item ? ' · ' + esc(e.info.item) : ''}${e.info.ability ? ' · ' + esc(e.info.ability) : ''}${e.mine ? ' · <b>tvoj spread</b>' : ' · pretpostavljen spread'}</div>`;
    const whoQ = (e) => (e.mine && !drHints() ? `<b>${esc(e.label)}</b>${e.info.mega ? '<span class="tag">Mega</span>' : ''} ${typeChips(e.info.species.types)}<div class="small muted">tvoj set (napamet)</div>` : who(e));
    const head = `<div class="grid2" style="margin-top:6px"><div class="card"${atk.mine ? ' style="border-color:var(--accent)"' : ''}><div class="small muted">napada ${atk.mine ? '(tvoj)' : '(protivnik)'}</div>${whoQ(atk)}<div style="margin-top:4px">${typeChips([d.type])} <b>${esc(d.name)}</b> <span class="small muted">${d.category === 'Physical' ? 'fizički' : 'specijalni'}${d.basePower && drHints() ? ', ' + bpTxt : ''}</span></div></div>
      <div class="card"${def.mine ? ' style="border-color:var(--accent)"' : ''}><div class="small muted">prima ${def.mine ? '(tvoj)' : '(protivnik)'}</div>${whoQ(def)}${kind === 'ko' ? hpBar(hpPct) : ''}</div></div>
      <div style="margin-top:6px">${conds.length ? conds.map((x) => `<span class="pill">${esc(x)}</span>`).join('') : '<span class="pill">bez modifikatora</span>'}</div>`;
    const key = 'dmg|' + op.form;
    const rangeTxt = `${r.minPct.toFixed(1)}–${r.maxPct.toFixed(1)}% (${r.min}–${r.max} od ${hpMax} HP)`;
    const explain = () => `${esc(d.name)} (${bpTxt}): <b>${rangeTxt}</b>${kind === 'ko' ? `. Na ${hpPct}% (${curHp} HP): ${sash ? 'Focus Sash ga drži na 1 HP' : nKo === 0 ? 'uvek preživi' : nKo === rollsAbs.length ? 'uvek pada' : `pada u ${nKo}/${rollsAbs.length} rollova`}` : ''}.${chipSand ? ` Sa sand chipom na kraju turna (+${chipSand} HP): ${kind === 'ko' && !sash ? (nKoChip === 0 ? 'i dalje preživi turn' : nKoChip === rollsAbs.length ? 'ne preživi turn' : `ne preživi turn u ${nKoChip}/${rollsAbs.length} rollova`) : `${((100 * r.min + 100 * chipSand) / hpMax).toFixed(1)}–${((100 * r.max + 100 * chipSand) / hpMax).toFixed(1)}%`}.` : ''}<div class="small muted" style="margin-top:4px">${esc(r.desc || '')}</div>`;
    const scn = { atk: `${atk.mine ? 'moj' : 'njegov'} ${atk.info.species.name} (${atk.info.nature}, ${drSpTxt(atk.sp)}, ${atk.info.item || '-'}, ${atk.info.ability})`, boosts: aB, dBoosts: dB, status: aStatus, hh: cond.hh, crit: cond.crit, screens: cond.reflect || cond.ls,
      def: `${def.mine ? 'moj' : 'njegov'} ${def.info.species.name} (${def.info.nature}, ${drSpTxt(def.sp)}, ${def.info.item || '-'}, ${def.info.ability})`, move: d.name, weather, terrain, single, hpPct, app: rangeTxt, desc: r.desc || '' };
    const dg = { game: `Dril: ${atk.info.species.name} ${d.name} → ${def.info.species.name}`, solverBest: rangeTxt, scn };
    if (kind === 'ko') return { kind: 'ko', key, dg, title: 'Da li pada?', text: `Pretpostavi da pogodi${cond.crit ? ' (i to crit)' : ' (bez crita)'}. Da li ${def.mine ? 'tvoj' : 'njegov'} Pokemon pada od samog udarca${chipSand ? ' (sand chip na kraju turna se ne računa; piše u odgovoru)' : ''}?${head}`, input: false, answer, buttons: [['live', 'Preživi'], ['roll', 'Zavisi od rolla'], ['die', 'Pada']], explain };
    return { kind: 'est', key, dg, title: 'Koliko odnosi?', text: `Pretpostavi da pogodi${cond.crit ? ' (i to crit)' : ' (bez crita)'}. Koliko % HP-a odnosi sam udarac (otprilike)?${head}`, input: true, answer: (r.minPct + r.maxPct) / 2, lo: r.minPct, hi: r.maxPct, explain };
  }
  return null;
}

// ----- flow -----
function drNext() {
  if (!ready) return;
  if (DR.mode === 'tp') { tpStart(); drModeUi(); return; }
  clearInterval(TP.timer);
  DR.done = false;
  DR.recent = DR.recent || [];
  for (let t = 0; t < 10; t++) {
    try { DR.q = DR.mode === 'speed' ? drSpeedQ() : DR.mode === 'hp' ? drHpQ() : DR.mode === 'plan' ? drPlanQ() : drDmgQ(); } catch (e) { console.error(e); DR.q = null; }
    if (!DR.q || DR.q.kind === 'noplan' || !DR.recent.includes(DR.q.text)) break;
  }
  if (DR.q) DR.recent = [...DR.recent, DR.q.text].slice(-20);
  drRender();
  const inp = $('dr-in'); if (inp) inp.focus();
}
function drGrade(val) {
  const q = DR.q; if (!q || DR.done) return;
  if (q.kind === 'plan' && val === 'reveal') { q.revealed = true; drRender(); return; }
  if (q.kind === 'noplan') return;
  let ok = false, near = false;
  if (q.kind === 'est') {
    const v = parseFloat(val); if (!isFinite(v)) return;
    ok = v >= q.lo - 5 && v <= q.hi + 5; near = !ok && Math.abs(v - q.answer) <= 15;
  } else if (q.input) {
    const v = parseInt(val, 10); if (!isFinite(v)) return;
    ok = q.tol ? Math.abs(v - q.answer) <= q.tol : v === q.answer; near = !ok && Math.abs(v - q.answer) <= (q.tol ? 2 * q.tol : 2);
  } else ok = val === q.answer;
  DR.done = true; q.given = val; q.ok = ok; q.near = near;
  const bucket = DR.stats[DR.mode] || (DR.stats[DR.mode] = { n: 0, ok: 0 });
  bucket.n++; if (ok) bucket.ok++;
  DR.session.n++; if (ok) DR.session.ok++;
  for (const k of [q.key, q.key2].filter(Boolean)) {
    if (ok) { if (DR.stats.miss[k]) DR.stats.miss[k] = Math.max(0, DR.stats.miss[k] - 1); if (!DR.stats.miss[k]) delete DR.stats.miss[k]; }
    else DR.stats.miss[k] = (DR.stats.miss[k] || 0) + 1;
  }
  DR.stats.hist = [...(DR.stats.hist || []), { d: new Date().toISOString().slice(0, 10), m: DR.mode, k: q.kind, ok }].slice(-500);
  drSave(); drRender();
}
function drAnsTxt(q) {
  if (q.kind === 'est') return `${q.lo.toFixed(0)}–${q.hi.toFixed(0)}%`;
  if (q.tol) return `${q.answer} (±${q.tol})`;
  if (q.input) return String(q.answer);
  return (q.buttons.find((b) => b[0] === q.answer) || [, q.answer])[1];
}
function drModeUi() {
  document.querySelectorAll('#dr-mode button').forEach((b) => b.classList.toggle('on', b.dataset.v === DR.mode));
  $('dr-opts-speed').style.display = DR.mode === 'speed' ? '' : 'none';
  $('dr-opts-dmg').style.display = DR.mode === 'dmg' ? '' : 'none';
  $('dr-opts-hp').style.display = DR.mode === 'hp' ? '' : 'none';
  for (const k of ['base', 'stat', 'race', 'ko', 'est', 'cm', 'co', 'pc', 'hints']) { const c = $('dr-k-' + k); if (c) c.checked = !!DR.opts[k]; }
  $('dr-dir').value = DR.opts.dir;
}
function drRender() {
  const el = $('dr-q'); if (!el) return;
  if (!DR.opts) drLoad();
  drModeUi();
  if (DR.mode === 'tp' && ready) { tpRender(); return; }
  if (!ready) { el.innerHTML = '<p class="muted">Čekam calc engine…</p>'; return; }
  const q = DR.q;
  if (!q) { el.innerHTML = `<p class="muted">${team.filter((i) => i.ok).length ? 'Klikni "Sledeće" za pitanje.' : 'Nema tima. Unesi ga u tabu Moj tim.'}</p>`; drStats(); return; }
  if (q.kind === 'plan' && !q.revealed && !DR.done) {
    el.innerHTML = `<div class="small muted">${esc(q.title)}</div><div style="margin-top:4px">${q.text}</div><div class="row" style="margin-top:10px"><button class="primary" data-ans="reveal">Otkrij plan (razmak)</button></div>`;
    drStats(); return;
  }
  if (q.kind === 'plan' && !DR.done) {
    el.innerHTML = `<div class="small muted">${esc(q.title)}</div><div style="margin-top:4px">${q.text}</div><div class="card" style="margin-top:10px">${q.explain()}</div>
      <div class="row" style="margin-top:10px">${q.buttons.map(([v, t], k) => `<button data-ans="${v}">${k + 1}. ${esc(t)}</button>`).join('')}</div>`;
    drStats(); return;
  }
  if (q.kind === 'plan' && DR.done) {
    el.innerHTML = `<div class="small muted">${esc(q.title)}</div><div style="margin-top:4px">${q.text}</div><div class="card" style="margin-top:10px">${q.explain()}</div>
      <div class="row" style="margin-top:10px"><button id="dr-next" class="primary">Sledeće (N)</button><span class="small ${q.ok ? 'good' : 'warn'}">${q.ok ? 'Znao si.' : 'Dolazi ponovo uskoro.'}</span></div>`;
    drStats(); return;
  }
  const ansUi = q.input
    ? `<div class="row" style="margin-top:10px"><input type="number" id="dr-in" style="width:110px" ${DR.done ? 'disabled' : ''} value="${DR.done ? esc(q.given) : ''}" placeholder="${q.kind === 'est' ? '%' : 'broj'}"><button class="primary" id="dr-ok" ${DR.done ? 'disabled' : ''}>Proveri</button></div>`
    : `<div class="row" style="margin-top:10px">${q.buttons.map(([v, t], k) => `<button data-ans="${v}" class="${DR.done && v === q.answer ? 'primary' : ''}" ${DR.done ? 'disabled' : ''}>${k + 1}. ${esc(t)}</button>`).join('')}</div>`;
  const fb = DR.done ? `<div class="card" style="margin-top:10px;border-color:${q.ok ? 'var(--ko1)' : q.near ? 'var(--ko2)' : 'var(--bad)'}"><b class="${q.ok ? 'good' : q.near ? 'warn' : 'bad'}">${q.ok ? 'Tačno.' : q.near ? 'Blizu.' : 'Netačno.'}</b> ${q.ok ? '' : 'Tačno: <b>' + esc(drAnsTxt(q)) + '</b>. '}<div style="margin-top:4px">${q.explain()}</div></div>` : '';
  if (DR.done && !q.dg) q.dg = { game: `Dril: ${q.title}`, solverBest: drAnsTxt(q), scn: { pitanje: String(q.text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(), odgovor: q.given } };
  const dgBox = DR.done && q.dg ? dgHtml('dg-dr', { title: 'Ne slažem se sa ovim brojem', sub: 'npr. tvoj calc daje drugačije; tako nalazimo greške u modelu', move: 'Tvoj rezultat (npr. 46–55%)', why: 'Gde si računao i šta je drugačije (teren, spread, boost, spread protivnika…)' }) : '';
  el.innerHTML = `<div class="small muted">${esc(q.title)}</div><div style="margin-top:4px">${q.text}</div>${ansUi}${fb}${dgBox}
    <div class="row" style="margin-top:10px"><button id="dr-next" class="${DR.done ? 'primary' : ''}">Sledeće (N)</button><span class="small muted">Tastatura: 1/2/3 za odgovor, Enter za broj, N za sledeće.</span></div>`;
  if (dgBox) dgWire('dg-dr', { where: 'dril', game: q.dg.game, turn: 0, side: 'mine', solverBest: q.dg.solverBest, position: q.dg.scn });
  drStats();
}
function drStats() {
  const s = DR.stats, pct = (b) => (b.n ? Math.round((100 * b.ok) / b.n) + '%' : '—');
  const today = new Date().toISOString().slice(0, 10);
  const td = (s.hist || []).filter((h) => h.d === today);
  const weak = Object.entries(s.miss || {}).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const lbl = (k) => { const [t, n] = k.split('|'); return `${n} <span class="muted">(${{ base: 'base', stat: 'stat', race: 'ko je prvi', dmg: 'šteta', hp: 'chip', pct: 'HP ↔ %', plan: 'plan' }[t] || t})</span>`; };
  $('dr-stats').innerHTML = `<div class="kpis"><div class="kpi"><div class="kpi-l">Ova sesija</div><div class="kpi-v">${DR.session.ok}/${DR.session.n}</div></div>
    <div class="kpi"><div class="kpi-l">Danas</div><div class="kpi-v">${td.filter((h) => h.ok).length}/${td.length}</div></div>
    <div class="kpi"><div class="kpi-l">Brzina ukupno</div><div class="kpi-v">${pct(s.speed)}</div><div class="kpi-s">${s.speed.n} pitanja</div></div>
    <div class="kpi"><div class="kpi-l">Šteta ukupno</div><div class="kpi-v">${pct(s.dmg)}</div><div class="kpi-s">${s.dmg.n} pitanja</div></div>
    <div class="kpi"><div class="kpi-l">HP i chip</div><div class="kpi-v">${pct(s.hp || { n: 0 })}</div><div class="kpi-s">${(s.hp || { n: 0 }).n} pitanja</div></div>
    <div class="kpi"><div class="kpi-l">Planovi</div><div class="kpi-v">${pct(s.plan || { n: 0 })}</div><div class="kpi-s">${(s.plan || { n: 0 }).n} kartica</div></div>
    <div class="kpi"><div class="kpi-l">Team preview</div><div class="kpi-v">${(s.tp || []).length}</div><div class="kpi-s">${(s.tp || []).length ? 'prosečno ' + Math.round((s.tp || []).reduce((a, h) => a + h.secs, 0) / s.tp.length) + ' s' : 'timova'}</div></div></div>
    ${weak.length ? `<div class="small"><b>Slabe tačke</b> (češće dolaze dok ih ne pogodiš): ${weak.map(([k, n]) => `${lbl(k)} ×${n}`).join(' · ')}</div>` : '<div class="small muted">Promašaji se pamte; ti Pokemoni dolaze češće dok ih ne pogodiš.</div>'}`;
}
function wireDrill() {
  drLoad();
  tpDbInit();
  $('dr-mode').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; DR.mode = b.dataset.v; drSave(); drNext(); });
  for (const k of ['base', 'stat', 'race', 'ko', 'est', 'cm', 'co', 'pc', 'hints']) $('dr-k-' + k).addEventListener('change', (e) => { DR.opts[k] = e.target.checked; drSave(); if (!DR.done) drNext(); });
  $('dr-dir').addEventListener('change', (e) => { DR.opts.dir = e.target.value; drSave(); if (!DR.done) drNext(); });
  $('dr-reset').addEventListener('click', (e) => {
    if (!e.target.dataset.sure) { e.target.dataset.sure = '1'; e.target.textContent = 'Sigurno?'; return; }
    delete e.target.dataset.sure; e.target.textContent = 'Resetuj statistiku';
    DR.stats = { speed: { n: 0, ok: 0 }, dmg: { n: 0, ok: 0 }, miss: {}, hist: [] }; DR.session = { n: 0, ok: 0 }; drSave(); drRender();
  });
  $('dr-q').addEventListener('change', (e) => { if (e.target.id === 'tp-secs') { store.set('tp-secs', e.target.value); TP.secs = +e.target.value; if (!TP.done) { TP.t0 = Date.now(); } } });
  $('dr-q').addEventListener('click', (e) => {
    if (tpClick(e)) return;
    const a = e.target.closest('[data-ans]'); if (a) { drGrade(a.dataset.ans); return; }
    if (e.target.closest('#dr-ok')) { drGrade($('dr-in').value); return; }
    if (e.target.closest('#dr-next')) drNext();
  });
  $('dr-q').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'dr-in') { e.preventDefault(); drGrade(e.target.value); } });
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || !document.getElementById('v-dril').classList.contains('on')) return;
    if (e.target && (/TEXTAREA|SELECT/.test(e.target.tagName) || (e.target.tagName === 'INPUT' && e.target.type !== 'checkbox')) && e.target.id !== 'dr-in') return;
    if (e.target && e.target.id === 'dr-in' && !DR.done && !/^[nN]$/.test(e.key)) return;
    if (DR.mode === 'tp') {
      if (e.target && e.target.tagName === 'TEXTAREA') return;
      if (e.key === 'Enter' && !TP.done) { e.preventDefault(); tpSubmit(false); } else if ((e.key === 'n' || e.key === 'N' || e.key === 'Enter') && TP.done) { e.preventDefault(); tpStart(); }
      return;
    }
    const q = DR.q;
    if ((e.key === 'n' || e.key === 'N' || (e.key === 'Enter' && DR.done))) { e.preventDefault(); drNext(); return; }
    if (q && q.kind === 'plan' && !q.revealed && !DR.done && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); drGrade('reveal'); return; }
    if (q && !DR.done && !q.input && /^[1-3]$/.test(e.key)) { const b = q.buttons[+e.key - 1]; if (b) drGrade(b[0]); }
  });
}
function renderDrill() { if (!DR.opts) drLoad(); if (DR.mode === 'tp') { if (!TP.team && ready) tpStart(); else drRender(); return; } if (!DR.q && ready) drNext(); else drRender(); }

// ---------- Team preview drill ----------
// A real opposing team (from your saved games, or pasted teams), a countdown like at a live event,
// you pick 2 leads + 2 back. Then: your plan for it, what you did before against it, speed and team flags.
const TP = { team: null, pick: {}, t0: 0, secs: 90, timer: null, done: false, res: null };
function tpTeamsPasted() {
  const txt = regGet('tp-teams', '') || '';
  const out = [];
  const chunks = txt.split(/^\s*===\s*(.*?)\s*===\s*$/m);
  // split gives [before, name1, body1, name2, body2, ...]
  const push = (name, body) => { const sets = L.parseSets(body); for (let k = 0; k < sets.length; k += 6) { const six = sets.slice(k, k + 6); if (six.length >= 4) out.push({ name: name || `Tim ${out.length + 1}`, sets: six, src: 'nalepljen' }); } };
  if (chunks.length > 1) { if (chunks[0].trim()) push('', chunks[0]); for (let k = 1; k < chunks.length; k += 2) push(chunks[k], chunks[k + 1] || ''); }
  else push('', txt);
  return out;
}
function tpTeamsFromGames() {
  const seen = new Map();
  for (const g of (typeof LB !== 'undefined' ? LB.list : [])) {
    if ((g.reg || 'M-C') !== REG.cur || !g.previewOpp || g.previewOpp.length < 6) continue;
    const key = [...g.previewOpp].map(L.toID).sort().join(',');
    if (!seen.has(key)) seen.set(key, { name: `vs ${g.opp} (${g.date})`, species: g.previewOpp, src: 'partija' });
  }
  // fill item/ability/nature/moves from the meta list (the replay preview has species only)
  return [...seen.values()].map((t) => ({ ...t, sets: t.species.map((sp) => {
    const id = L.toID(sp), base = L.toID(String(sp).replace(/-.*$/, ''));
    const m = meta.find((i) => i.ok && L.toID(i.set.species) === id) || meta.find((i) => i.ok && L.toID(i.set.species).replace(/mega.*$/, '') === base);
    return m ? { ...m.set, guessed: true } : { species: sp, item: '', ability: '', nature: '', moves: [], guessed: true };
  }) }));
}
TP.db = [];
async function tpDbInit() {
  let db = null;
  try { db = window.claude && window.claude.use ? await window.claude.use('db') : null; } catch { db = null; }
  if (!db) return;
  db.collection('tpteams').onSnapshot((snap) => {
    TP.db = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  }, () => {});
}
function tpTeamsDb() {
  const out = [];
  for (const t of TP.db || []) {
    if ((t.reg || 'M-C') !== REG.cur || !t.text) continue;
    const sets = L.parseSets(t.text).slice(0, 6);
    if (sets.length >= 4) out.push({ name: t.name || t.id, sets, src: t.src || 'baza' });
  }
  return out;
}
function tpAllTeams() { return [...tpTeamsPasted(), ...tpTeamsDb(), ...tpTeamsFromGames()]; }
const tpKey = (t) => t.sets.map((s) => L.toID(s.species)).sort().join(',');
function tpStart() {
  const teams = tpAllTeams();
  TP.done = false; TP.res = null; TP.pick = {};
  if (!teams.length) { TP.team = null; tpRender(); return; }
  const hist = DR.stats.tp || [];
  TP.team = drPick(teams, (t) => 'tp|' + tpKey(t)) || teams[0];
  // teams not practiced recently first
  const recent = new Set(hist.slice(-Math.min(hist.length, Math.floor(teams.length / 2))).map((h) => h.key));
  const fresh = teams.filter((t) => !recent.has(tpKey(t)));
  if (fresh.length && recent.has(tpKey(TP.team))) TP.team = drRnd(fresh);
  TP.infos = TP.team.sets.map((s) => ({ set: s, info: resolveSet(s) }));
  TP.secs = +(store.get('tp-secs', '90')) || 90;
  TP.t0 = Date.now();
  clearInterval(TP.timer);
  TP.timer = setInterval(() => {
    const left = TP.secs - Math.floor((Date.now() - TP.t0) / 1000);
    const el = $('tp-timer'); if (el) { el.textContent = Math.max(0, left) + ' s'; el.className = left <= 15 ? 'bad' : ''; }
    if (left <= 0) tpSubmit(true);
  }, 250);
  tpRender();
}
function tpSubmit(timeout) {
  if (TP.done || !TP.team) return;
  clearInterval(TP.timer);
  TP.done = true;
  const mine = team.filter((i) => i.ok);
  const lead = mine.filter((i) => TP.pick[i.label] === 'lead').map((i) => i.label), back = mine.filter((i) => TP.pick[i.label] === 'back').map((i) => i.label);
  const secs = Math.min(TP.secs, Math.round((Date.now() - TP.t0) / 1000));
  const key = tpKey(TP.team);
  const prev = (DR.stats.tp || []).filter((h) => h.key === key).slice(-1)[0] || null;
  const pm = planMatch(TP.team.sets.map((s) => ({ species: s.species })));
  const plan = pm ? pm.plan : null;
  const norm = (txt) => String(txt || '').toLowerCase();
  const inTxt = (txt, n) => norm(txt).includes(norm(n).replace(/-mega.*$/, '').slice(0, 5));
  const planOk = plan ? { lead: lead.length && lead.every((n) => inTxt(plan.lead, n)), back: back.length && back.every((n) => inTxt(plan.back, n) || inTxt(plan.maybe, n)), never: [...lead, ...back].filter((n) => plan.never && inTxt(plan.never, n)) } : null;
  TP.res = { lead, back, secs, timeout: !!timeout, prev, plan, planOk, pm };
  DR.stats.tp = [...(DR.stats.tp || []), { key, d: new Date().toISOString().slice(0, 10), lead, back, secs, plan: plan ? plan.name : '' }].slice(-300);
  drSave();
  tpRender();
}
function tpSpeedRows() {
  const mine = team.filter((i) => i.ok);
  const mySpe = mine.map((i) => ({ label: i.label, v: L.finalSpeed(L.calcStat('spe', i.species.baseStats.spe, (i.set.sp || {}).spe || 0, i.nature), i.ability, i.item, {}) }));
  return TP.infos.filter((x) => x.info.ok).map(({ info: o }) => {
    const nat = o.nature && o.nature !== 'Hardy' ? o.nature : '';
    const max = L.finalSpeed(L.calcStat('spe', o.species.baseStats.spe, 32, o.nature), o.ability, o.item, {});
    const min = L.finalSpeed(L.calcStat('spe', o.species.baseStats.spe, 0, o.nature), o.ability, o.item, {});
    const faster = mySpe.filter((m) => m.v > max).map((m) => m.label), slower = mySpe.filter((m) => m.v < min).map((m) => m.label);
    const depends = mySpe.filter((m) => m.v <= max && m.v >= min).map((m) => m.label);
    return `<tr><td><b>${esc(o.species.name)}</b> <span class="small muted">${esc(nat || '?')}${o.item === 'Choice Scarf' ? ' · Scarf' : ''}</span></td><td class="num">${min}–${max}</td><td class="small">${esc(faster.join(', ') || '—')}</td><td class="small">${esc(depends.join(', ') || '—')}</td><td class="small">${esc(slower.join(', ') || '—')}</td></tr>`;
  }).join('');
}
function tpHistory() {
  const key = new Set(TP.team.sets.map((s) => L.toID(s.species)));
  const games = (typeof LB !== 'undefined' ? LB.list : []).filter((g) => g.previewOpp && g.previewOpp.filter((x) => key.has(L.toID(x))).length >= 5);
  if (!games.length) return '<p class="small muted">Nema sačuvanih partija protiv ovog tima.</p>';
  const by = new Map();
  for (const g of games) { const k = (g.leadMe || []).join(' + ') + ' | ' + (g.broughtMe || []).join(', '); const r = by.get(k) || { lead: g.leadMe || [], brought: g.broughtMe || [], w: 0, l: 0 }; if (g.won === true) r.w++; else if (g.won === false) r.l++; by.set(k, r); }
  return `<table><thead><tr><th>Tvoj lead</th><th>Doneo</th><th>W–L</th></tr></thead><tbody>${[...by.values()].map((r) => `<tr><td>${esc(r.lead.join(' + '))}</td><td class="small">${esc(r.brought.join(', '))}</td><td class="num">${r.w}–${r.l}</td></tr>`).join('')}</tbody></table>`;
}
function tpRender() {
  const el = $('dr-q'); if (!el) return;
  if (!TP.team) {
    el.innerHTML = `<p class="muted">Nema timova za vežbu. Izvori: (1) tvoje sačuvane partije u tabu Partije (protivnikov tim iz replay-a, regulacija ${esc(REG.cur)}), (2) timovi koje nalepiš ispod (Showdown export, svaki tim počinje redom <code>=== Ime tima ===</code>).</p>${tpPasteBox()}`;
    tpWirePaste(); drStats(); return;
  }
  const mine = team.filter((i) => i.ok);
  const nLead = mine.filter((i) => TP.pick[i.label] === 'lead').length, nBack = mine.filter((i) => TP.pick[i.label] === 'back').length;
  const oppCards = TP.infos.map(({ set, info }) => `<div class="card"><b>${esc(info.ok ? info.species.name : set.species)}</b>${info.ok && info.mega ? '<span class="tag">Mega</span>' : ''} ${info.ok ? typeChips(info.species.types) : ''}
    <div class="small muted">${esc([set.item, info.ok ? info.ability : set.ability, set.nature && set.nature + ' Nature'].filter(Boolean).join(' · ') || '—')}</div>
    <div class="small">${esc((set.moves || []).join(' · ') || '')}</div></div>`).join('');
  const myCards = mine.map((i) => { const p = TP.pick[i.label] || ''; return `<button class="card" data-tp="${esc(i.label)}" style="text-align:left;${p === 'lead' ? 'border-color:var(--accent);box-shadow:inset 3px 0 0 var(--accent)' : p === 'back' ? 'border-color:var(--ko1)' : ''}" ${TP.done ? 'disabled' : ''}>
    <b>${esc(i.label)}</b> ${p ? `<span class="pill">${p === 'lead' ? 'Lead' : 'Pozadi'}</span>` : ''}<div class="small muted">${esc(i.item)}</div></button>`; }).join('');
  let fb = '';
  if (TP.done) {
    const r = TP.res;
    const planHtml = r.plan ? `<div class="card"><b>Tvoj plan: ${esc(r.plan.name)}</b><div class="small muted">poklapa se: ${esc(r.pm.matched.join(', '))}${r.pm.missing.length ? ` · u planu, a nema ih u ovom timu: <span class="warn">${esc(r.pm.missing.join(', '))}</span>` : ''}</div><div class="small"><span class="pill">Lead</span> ${esc(r.plan.lead || '—')} <span class="pill">Pozadi</span> ${esc(r.plan.back || '—')}${r.plan.never ? ` <span class="pill">Ne nosi</span> ${esc(r.plan.never)}` : ''}</div>${r.plan.why ? `<div class="small" style="margin-top:4px">${esc(r.plan.why)}</div>` : ''}
      <div class="small" style="margin-top:4px">${r.planOk.lead ? '<span class="good">Lead po planu.</span>' : '<span class="warn">Lead nije po planu.</span>'} ${r.planOk.back ? '<span class="good">Pozadi po planu.</span>' : '<span class="warn">Pozadi nije po planu.</span>'}${r.planOk.never.length ? ` <span class="bad">Doneo si ${esc(r.planOk.never.join(', '))} (plan: ne nosi).</span>` : ''}</div></div>`
      : `<div class="card"><b>Nemaš plan za ovaj tim.</b> <span class="small muted">Plan se bira automatski kad se bar 2 ključna Pokemona poklope.</span><div class="row" style="margin-top:6px"><button id="tp-saveplan" class="primary">Sačuvaj ovaj izbor kao plan</button><span class="small muted" id="tp-planmsg">Posle ga dopuni u tabu Planovi (zašto, na šta paziti, calcovi).</span></div></div>`;
    const flags = (() => { try { return L.teamFlags(TP.infos.filter((x) => x.info.ok).map((x) => flagShape(x.info))); } catch { return []; } })();
    fb = `<div class="card" style="margin-top:10px"><b>${r.timeout ? '<span class="bad">Isteklo vreme.</span> ' : ''}Tvoj izbor (${r.secs} s):</b> lead ${esc(r.lead.join(' + ') || '—')} · pozadi ${esc(r.back.join(' + ') || '—')}
      ${r.prev ? `<div class="small muted">Prošli put (${esc(r.prev.d)}): lead ${esc((r.prev.lead || []).join(' + ') || '—')} · pozadi ${esc((r.prev.back || []).join(' + ') || '—')}, ${r.prev.secs} s</div>` : ''}</div>
      <div class="grid2" style="margin-top:10px">${planHtml}<div class="card"><b>Ranije protiv ovog tima</b>${tpHistory()}</div></div>
      <div class="card" style="margin-top:10px"><b>Brzina</b> <span class="small muted">(njegov raspon 0–32 SP sa naturom sa sheeta; tvoji sa tvojim spreadom, bez Tailwinda/vremena)</span>
        <table style="margin-top:4px"><thead><tr><th>On</th><th>Speed</th><th>Tvoji brži uvek</th><th>Zavisi od spreada</th><th>Tvoji sporiji uvek</th></tr></thead><tbody>${tpSpeedRows()}</tbody></table></div>
      ${flags.length ? `<div class="card" style="margin-top:10px"><b>Njegov tim</b><ul class="small" style="margin:4px 0 0;padding-left:18px">${flags.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
      ${TP.team.sets.some((s) => s.guessed) ? '<p class="small muted">Itemi i moveovi su iz meta setova (replay daje samo vrste).</p>' : ''}
      ${dgHtml('dg-tp', { title: 'Ne slažem se', sub: 'pogrešan plan, brzina, tim ili nešto drugo; tako popravljamo dril', move: 'Šta bi ti leadovao / doneo', why: 'Šta je pogrešno' })}`;
  }
  el.innerHTML = `<div class="row"><b>${esc(TP.team.name)}</b><span class="small muted">${esc(TP.team.src)}</span><span style="margin-left:auto;font-size:20px;font-weight:650" class="num"><span id="tp-timer">${TP.done ? '' : TP.secs + ' s'}</span></span></div>
    <div class="cards" style="margin-top:8px">${oppCards}</div>
    <div class="small muted" style="margin-top:10px">Tvoj tim: klik = Lead, drugi klik = Pozadi, treći = ništa. (${nLead}/2 lead, ${nBack}/2 pozadi)</div>
    <div class="cards" style="margin-top:6px">${myCards}</div>
    <div class="row" style="margin-top:10px">${TP.done ? '<button class="primary" id="tp-next">Sledeći tim (N)</button>' : '<button class="primary" id="tp-ok">Potvrdi (Enter)</button>'}
      <label class="small">Vreme <select id="tp-secs">${[45, 60, 90, 120].map((v) => `<option${v === TP.secs ? ' selected' : ''}>${v}</option>`).join('')}</select> s</label></div>${fb}
    <details style="margin-top:10px"><summary class="small">Timovi za vežbu (${tpAllTeams().length})</summary>${tpPasteBox()}</details>`;
  tpWirePaste();
  if (TP.done && $('dg-tp')) dgWire('dg-tp', { where: 'dril-tp', game: `Team preview: ${TP.team.name}`, turn: 0, side: 'mine', solverBest: TP.res.plan ? `plan ${TP.res.plan.name}` : 'bez plana', position: { tim: TP.team.sets.map((x) => x.species).join(', '), lead: TP.res.lead, pozadi: TP.res.back, plan: TP.res.plan ? TP.res.plan.name : null } });
  drStats();
}
function tpPasteBox() {
  return `<div class="small muted" style="margin:6px 0">Nalepi timove (Showdown export; svaki počinje sa <code>=== Ime ===</code>), npr. top 16 sa turnira. Plus se automatski koriste protivnički timovi iz tvojih partija.</div>
    <textarea id="tp-paste" style="min-height:120px">${esc(regGet('tp-teams', '') || '')}</textarea><div class="row"><button id="tp-paste-save">Sačuvaj timove</button><span class="small muted" id="tp-paste-msg"></span></div>`;
}
function tpWirePaste() {
  const b = $('tp-paste-save'); if (!b) return;
  b.onclick = () => { regSet('tp-teams', $('tp-paste').value); const n = tpTeamsPasted().length; $('tp-paste-msg').textContent = `${n} nalepljenih timova.`; if (!TP.team) tpStart(); };
}
function tpClick(e) {
  if (DR.mode !== 'tp') return false;
  const c = e.target.closest('[data-tp]');
  if (c && !TP.done) {
    const k = c.dataset.tp, cur = TP.pick[k] || '';
    const n = (v) => Object.values(TP.pick).filter((x) => x === v).length;
    let nxt = cur === '' ? 'lead' : cur === 'lead' ? 'back' : '';
    if (nxt === 'lead' && n('lead') >= 2) nxt = 'back';
    if (nxt === 'back' && n('back') >= 2 && cur !== 'back') nxt = '';
    if (nxt) TP.pick[k] = nxt; else delete TP.pick[k];
    tpRender(); return true;
  }
  if (e.target.closest('#tp-ok')) { tpSubmit(false); return true; }
  if (e.target.closest('#tp-next')) { tpStart(); return true; }
  if (e.target.closest('#tp-saveplan')) {
    const r = TP.res, sp = TP.team.sets.map((s) => s.species);
    const name = 'vs ' + sp.slice(0, 3).join(' / ');
    let id = planId(name), k = 2; while (PL.list.some((x) => x.id === id)) id = planId(name) + '-' + k++;
    plSave({ id, name, keyMons: sp.join(', '), lead: r.lead.join(' + '), back: r.back.join(' + '), reg: REG.cur, team: TEAMS.cur, never: '', why: '', watch: '', calcs: '', maybe: '' }).then(() => { const m = $('tp-planmsg'); if (m) m.textContent = 'Sačuvano u Planovi; dopuni ga tamo.'; if (typeof renderPlans === 'function') renderPlans(); });
    return true;
  }
  return false;
}

// ---------- HP and end-of-turn chip drill ----------
// Champions Lv50: max HP = base + 75 + SP. Sand/burn = 1/16, poison = 1/8 (rounded down, at least 1).
// The opponent's HP is shown as a percentage rounded up (Showdown: ceil, 99 when not full).
const DR_SAND_IMMUNE_AB = ['Sand Rush', 'Sand Veil', 'Sand Force', 'Overcoat', 'Magic Guard'];
const drMaxHp = (info, sp) => info.species.baseStats.hp + 75 + ((sp && sp.hp) || 0);
const drSandImmune = (info) => info.species.types.some((t) => ['Rock', 'Ground', 'Steel'].includes(t)) || DR_SAND_IMMUNE_AB.includes(info.ability) || info.item === 'Safety Goggles';
const drShownPct = (hp, max) => { const p = Math.ceil((100 * hp) / max); return p === 100 && hp < max ? 99 : p; };
function drChip(info, max, eff) {
  if (info.ability === 'Magic Guard') return { total: 0, parts: [] };
  const parts = [];
  if (eff.sand) parts.push(['sand', Math.max(1, Math.floor(max / 16)), '1/16']);
  if (eff.burn) parts.push(['burn', Math.max(1, Math.floor(max / 16)), '1/16']);
  if (eff.psn) parts.push(['poison', Math.max(1, Math.floor(max / 8)), '1/8']);
  if (eff.helmet) parts.push(['Rocky Helmet (kontakt)', Math.max(1, Math.floor(max / 6)), '1/6']);
  if (eff.rough) parts.push([eff.rough + ' (kontakt)', Math.max(1, Math.floor(max / 8)), '1/8']);
  if (eff.lo) parts.push(['Life Orb recoil', Math.max(1, Math.floor(max / 10)), '1/10']);
  return { total: parts.reduce((a, p) => a + p[1], 0), parts };
}
function drHpQ() {
  const kinds = ['cm', 'co', 'pc'].filter((k) => DR.opts[k]);
  const kind = drRnd(kinds.length ? kinds : ['cm']);
  const mine = drMine().filter((e) => !e.preMega);
  if (kind === 'cm') {
    for (let t = 0; t < 30; t++) {
      const e = drPick(mine, (x) => 'hp|' + x.form);
      const types = e.info.species.types;
      const eff = { sand: !drSandImmune(e.info) && drChance(0.75), burn: !types.includes('Fire') && drChance(0.18), psn: !types.some((x) => ['Poison', 'Steel'].includes(x)) && drChance(0.12) };
      if (eff.burn && eff.psn) eff.psn = false;
      // contact recoil: your physical contact move into Rocky Helmet / Rough Skin / Iron Barbs, or Life Orb
      const contact = (e.info.moves || []).some((m) => { const d = Dex.moves.get(m); return d && d.exists && d.category === 'Physical' && d.flags && d.flags.contact; });
      if (contact && drChance(0.3)) { if (drChance(0.55)) eff.helmet = true; else eff.rough = drRnd(['Rough Skin', 'Iron Barbs']); }
      if (e.info.item === 'Life Orb' && drChance(0.3)) eff.lo = true;
      const max = drMaxHp(e.info, e.sp), ch = drChip(e.info, max, eff);
      if (!ch.total) continue;
      const effTxt = ch.parts.map((p) => p[0]).join(' + ');
      const how = ch.parts.map((p) => `${p[0]} ${p[2]} od ${max} = <b>${p[1]}</b>`).join(', ');
      if (eff.sand && !eff.burn && !eff.psn && drChance(0.3)) {
        const cur = 1 + Math.floor(Math.random() * Math.floor(max * 0.45));
        const n = Math.ceil(cur / ch.total);
        return { kind: 'turns', key: 'hp|' + e.form, title: 'HP i chip', input: true, answer: n,
          text: `Tvoj <b>${esc(e.label)}</b>${drHints() ? ` (max ${max} HP)` : ''} ima <b>${cur} HP</b>, sand je aktivan, ne prima drugu štetu. Na kraju kog turna (računajući ovaj) pada od sanda?`,
          explain: () => `${how} po turnu → ${cur} / ${ch.total} = ${(cur / ch.total).toFixed(2)} → pada na kraju ${n}. turna${n > 1 ? ` (posle ${n - 1} preživi sa ${cur - (n - 1) * ch.total} HP)` : ''}.` };
      }
      const cur = drChance(0.75) ? Math.max(1, ch.total + Math.round((Math.random() - 0.5) * 6)) : 1 + Math.floor(Math.random() * Math.floor(max / 4));
      const answer = cur > ch.total ? 'live' : 'die';
      return { kind: 'cm', key: 'hp|' + e.form, title: 'HP i chip', input: false, answer, buttons: [['live', 'Preživi'], ['die', 'Pada']],
        text: `Tvoj <b>${esc(e.label)}</b>${drHints() ? ` (max ${max} HP)` : ''} ima <b>${cur} HP</b>. Ovaj turn prima: <b>${esc(effTxt)}</b>${eff.helmet || eff.rough ? ' (udara kontakt napadom)' : ''}. Preživi li turn?${drHints() ? hpBar((100 * cur) / max) : ''}`,
        explain: () => `${how} → ukupno ${ch.total}. ${cur} ${cur > ch.total ? '>' : '≤'} ${ch.total}: ${answer === 'live' ? `preživi sa ${cur - ch.total} HP` : 'pada'}.` };
    }
  }
  if (kind === 'co') {
    const pool = drOpp().filter((e) => !drSandImmune(e.info));
    const e = drPick(pool, (x) => 'hp|' + x.form);
    if (!e) return null;
    const shown = drRnd([3, 4, 5, 6, 6, 6, 7, 7, 8, 11, 12, 13, 18, 19]);
    const turns = shown > 9 ? (shown > 14 ? 3 : 2) : 1;
    let die = 0, live = 0;
    const lo = drMaxHp(e.info, { hp: 0 }), hi = drMaxHp(e.info, { hp: 32 });
    for (let max = lo; max <= hi; max++) {
      const c = Math.max(1, Math.floor(max / 16)) * turns;
      // the shown % can be rounded up, down or to nearest (Showdown vs the game), so anything within ±1% fits
      for (let h = 1; h <= max; h++) { const pc = (100 * h) / max; if (pc > shown - 1 && pc < shown + 1) { if (h <= c) die++; else live++; } }
    }
    const answer = live === 0 ? 'die' : die === 0 ? 'live' : 'dep';
    return { kind: 'co', key: 'hp|' + e.form, title: 'Njegov HP u %', input: false, answer, buttons: [['die', 'Pada'], ['live', 'Preživi'], ['dep', 'Ne može se znati']],
      text: `Njegov <b>${esc(e.info.species.name)}</b> ${typeChips(e.info.species.types)} je na <b>${shown}%</b>. Sand traje još ${turns === 1 ? 'ovaj turn' : turns + ' turna'} i on ne napada ništa drugo. Da li pada od sanda ${turns === 1 ? 'na kraju turna' : `do kraja ${turns}. turna`}?`,
      explain: () => `Max HP mu je ${lo}–${hi} (0–32 SP u HP), sand ${Math.floor(lo / 16)}–${Math.floor(hi / 16)} HP po turnu (≈${(100 * Math.floor(lo / 16) / lo).toFixed(1)}–6.25%). Prikaz ${shown}% znači stvarno između ${shown - 1}% i ${shown + 1}% (Showdown i igra zaokružuju različito). ${turns} × sand ≈ ${(turns * 6.25).toFixed(1)}% → ${answer === 'die' ? 'pada u svakom slučaju' : answer === 'live' ? 'preživi u svakom slučaju' : `zavisi od tačnog HP-a (pada u ${Math.round((100 * die) / (die + live))}% mogućih slučajeva)`}. Pravilo: 1 turn: ≤5% pada, 6–7% zavisi, ≥8% preživi; 2 turna: ≤10% pada, 11–13% zavisi, ≥14% preživi; 3 turna: ≤16% pada, 17–19% zavisi, ≥20% preživi.` };
  }
  // HP <-> % for your own Pokemon
  const e = drPick(mine, (x) => 'pct|' + x.form);
  const max = drMaxHp(e.info, e.sp);
  if (drChance(0.5)) {
    const cur = 1 + Math.floor(Math.random() * (max - 1));
    const p = (100 * cur) / max;
    return { kind: 'pc', key: 'pct|' + e.form, title: 'HP → %', input: true, answer: Math.round(p), tol: 3,
      text: `Tvoj <b>${esc(e.label)}</b> ima <b>${cur}${drHints() ? '/' + max : ''} HP</b>. Na koliko je procenata (±3)?`,
      explain: () => `${cur} / ${max} = ${p.toFixed(1)}%. Oslonac: 10% od ${max} je ${(max / 10).toFixed(1)} HP, 1/16 (sand) je ${Math.floor(max / 16)}.` };
  }
  const pct = drChance(0.5) ? drRnd([10, 15, 20, 25, 30, 33, 40, 45, 50, 60, 66, 75, 80, 90]) : 3 + Math.floor(Math.random() * 94);
  const hp = Math.round((max * pct) / 100);
  if (drChance(0.5)) return { kind: 'pc', key: 'pct|' + e.form, title: '% → HP', input: true, answer: hp, tol: 3,
    text: `Tvoj <b>${esc(e.label)}</b> je na <b>${pct}%</b>${drHints() ? ` (max ${max} HP)` : ''}. Koliko HP-a ima (±3)?`,
    explain: () => `${max} × ${pct}% = ${(max * pct / 100).toFixed(1)} ≈ ${hp} HP. Oslonac: 10% = ${(max / 10).toFixed(1)}, 25% = ${(max / 4).toFixed(1)}, 50% = ${(max / 2).toFixed(1)}.` };
  return { kind: 'pc', key: 'pct|' + e.form, title: '% → HP', input: true, answer: hp, tol: 3,
    text: `Calc kaže da napad odnosi <b>${pct}%</b> tvom <b>${esc(e.label)}</b>u${drHints() ? ` (max ${max} HP)` : ''}. Koliko HP-a mu oduzima (±3)?`,
    explain: () => `${max} × ${pct}% = ${(max * pct / 100).toFixed(1)} ≈ ${hp} HP oduzeto (ostaje ${max - hp} od punog). Oslonac: 10% = ${(max / 10).toFixed(1)}, 25% = ${(max / 4).toFixed(1)}, 50% = ${(max / 2).toFixed(1)}.` };
}

// ---------- Plan flashcards ----------
// Key Pokemon of a saved plan → say your lead / back / never-bring out loud → reveal → grade yourself.
function drPlanQ() {
  const plans = (typeof plSorted === 'function' ? plSorted() : []).filter((p) => p.lead || p.back);
  if (!plans.length) return { kind: 'noplan', title: 'Planovi', input: false, buttons: [], answer: '', text: '<p class="muted">Nema planova sa leadom za ovu regulaciju i tim. Napiši ih u tabu Planovi (ili sačuvaj izbor iz Team preview drila), pa se vrati ovde.</p>', explain: () => '' };
  const p = drPick(plans, (x) => 'plan|' + x.name);
  return { kind: 'plan', key: 'plan|' + p.name, title: 'Plan napamet', input: false, answer: 'yes', revealed: false, plan: p,
    buttons: [['yes', 'Znao sam'], ['no', 'Nisam znao']],
    text: `Protivnik ima: <b>${esc(p.keyMons || p.name)}</b>. Reci naglas: tvoj lead, pozadi, koga ne nosiš, i plan u jednoj rečenici. Pa otkrij.`,
    explain: () => `<b>${esc(p.name)}</b><div><span class="pill">Lead</span> ${esc(p.lead || '—')} <span class="pill">Pozadi</span> ${esc(p.back || '—')}${p.never ? ` <span class="pill">Ne nosi</span> ${esc(p.never)}` : ''}${p.maybe ? ` <span class="pill">Možda</span> ${esc(p.maybe)}` : ''}</div>${p.why ? `<div class="small" style="margin-top:4px">${esc(p.why)}</div>` : ''}${p.watch ? `<div class="small muted">Pazi na: ${esc(p.watch)}</div>` : ''}` };
}
