import fs from 'fs'; import assert from 'assert';
const { S } = new Function(fs.readFileSync('solver.js', 'utf8') + '\nreturn {S};')();
const mv = (name, type, category, extra = {}) => ({ name, type, category, target: 'normal', priority: 0, accuracy: 100, contact: false, ...extra });
const MOVES = {
  'Close Combat': mv('Close Combat', 'Fighting', 'Physical', { contact: true }),
  'Protect': mv('Protect', 'Normal', 'Status', { target: 'self', priority: 4 }),
  'Flamethrower': mv('Flamethrower', 'Fire', 'Special'),
  'Hyper Voice': mv('Hyper Voice', 'Normal', 'Special', { target: 'allAdjacentFoes' }),
  'Draco Meteor': mv('Draco Meteor', 'Dragon', 'Special', { accuracy: 90 }),
  'Iron Head': mv('Iron Head', 'Steel', 'Physical', { contact: true }),
  'Dragon Pulse': mv('Dragon Pulse', 'Dragon', 'Special'),
  'Tailwind': mv('Tailwind', 'Flying', 'Status', { target: 'allySide' }),
  'Wide Guard': mv('Wide Guard', 'Rock', 'Status', { target: 'allySide', priority: 3 }),
  'Fake Out': mv('Fake Out', 'Normal', 'Physical', { priority: 3, contact: true }),
  'Sucker Punch': mv('Sucker Punch', 'Dark', 'Physical', { priority: 1, contact: true }),
  'Expanding Force': mv('Expanding Force', 'Psychic', 'Special'),
};
const mon = (key, side, name, speedBase, types, moves, extra = {}) => ({ key, side, name, speedBase, types, moves: moves.map((m) => MOVES[m]), hp: 100, boosts: {}, status: '', item: '', itemGone: false, ability: '', mega: false, megaForm: null, fakeOutOK: false, protectedLast: false, inPlay: true, maxHp: 160, ...extra });
function state(mons, active, bench, extra = {}) {
  const st = { weather: '', terrain: '', trLeft: 0, sides: { me: { tailwind: 0, canMega: true }, opp: { tailwind: 0, canMega: true } }, mons: {}, active, bench, ...extra };
  for (const m of mons) st.mons[m.key] = m;
  return st;
}
// damage table: [attacker move][defender] = pct
const T = { 'Close Combat': { gol: 40, arch: 60, pel: 30, bas: 0 }, 'Flamethrower': { gol: 91, arch: 30, pel: 25, bas: 20 }, 'Hyper Voice': { gol: 30, arch: 25, pel: 45, bas: 46 }, 'Iron Head': { snea: 54, sala: 20, ind: 70 }, 'Dragon Pulse': { snea: 60, sala: 110, ind: 50 }, 'Draco Meteor': { arch: 67, gol: 50 }, 'Fake Out': { snea: 10, sala: 8, arch: 5 }, 'Sucker Punch': { snea: 30, sala: 25 }, 'Expanding Force': { gol: 50, arch: 40 } };
const dmg = ({ atk, def, move, spread }) => {
  let pct = (T[move.name] || {})[def.key] || 0;
  if (spread) pct *= 0.75;
  if (atk.boosts.atk && move.category === 'Physical') pct *= (2 + Math.max(0, atk.boosts.atk)) / (2 - Math.min(0, atk.boosts.atk));
  return { pct, eff: 1 };
};
const mk = () => state([
  mon('snea', 'me', 'Sneasler', 200, ['Fighting', 'Poison'], ['Close Combat', 'Protect', 'Fake Out']),
  mon('sala', 'me', 'Salamence', 167, ['Dragon', 'Flying'], ['Flamethrower', 'Hyper Voice', 'Draco Meteor', 'Protect'], { ability: 'Intimidate', item: 'Salamencite', megaForm: { name: 'Salamence-Mega', types: ['Dragon', 'Flying'], ability: 'Aerilate', speedBase: 189 } }),
  mon('ind', 'me', 'Indeedee', 217, ['Psychic', 'Normal'], ['Expanding Force', 'Protect'], { ability: 'Psychic Surge' }),
  mon('gol', 'opp', 'Golisopod-Mega', 100, ['Bug', 'Steel'], ['Iron Head', 'Sucker Punch'], { mega: true }),
  mon('arch', 'opp', 'Archaludon', 90, ['Steel', 'Dragon'], ['Dragon Pulse', 'Protect']),
  mon('pel', 'opp', 'Pelipper', 85, ['Water', 'Flying'], ['Tailwind', 'Wide Guard'], { ability: 'Drizzle' }),
  mon('bas', 'opp', 'Basculegion', 214, ['Water', 'Ghost'], ['Iron Head']),
], { me: ['snea', 'sala'], opp: ['gol', 'arch'] }, { me: ['ind'], opp: ['pel', 'bas'] });

// 1) counts + mega exclusivity
let st = mk();
const mine = S.jointActions(st, 'me');
assert.ok(mine.every(([a, b]) => !(a && b && a.mega && b.mega)));
assert.ok(mine.length > 40, 'joint count ' + mine.length);
console.log('my joint actions:', mine.length, '| opp:', S.jointActions(st, 'opp').length);

// 2) order + KO before acting: Flamethrower 91 on Gol, CC on Arch (Protect)
const A = (move, target = null, mega = false) => ({ kind: 'move', move, target, mega });
let r = S.simulate(st, [A('Close Combat', 1), A('Flamethrower', 0)], [A('Iron Head', 0), A('Protect')], dmg, null, true);
assert.equal(r.st.mons.gol.hp, 9); assert.equal(r.st.mons.arch.hp, 100); assert.equal(r.st.mons.snea.hp, 46);
assert.ok(r.log.some((l) => /Protect/.test(l)));
console.log('T1 replica:', r.log.join(' | '));

// 3) retarget: both into Gol, Gol dies to first -> second redirects to Arch
st = mk(); st.mons.gol.hp = 9;
r = S.simulate(st, [A('Close Combat', 0), A('Flamethrower', 0)], [A('Iron Head', 0), A('Dragon Pulse', 0)], dmg, null, true);
assert.equal(r.st.mons.gol.hp, 0); assert.equal(r.st.mons.arch.hp, 70);
// 4) double switch punish: HV + Sneasler -> Indeedee vs opp double switch to Pel/Bas
st = mk(); st.mons.gol.hp = 9;
r = S.simulate(st, [{ kind: 'switch', to: 'ind' }, A('Hyper Voice')], [{ kind: 'switch', to: 'pel' }, { kind: 'switch', to: 'bas' }], dmg, null, true);
assert.equal(r.st.terrain, 'Psychic'); assert.equal(r.st.weather, 'Rain');
assert.equal(r.st.active.me[0], 'ind'); assert.ok(r.st.mons.pel.hp < 100 && r.st.mons.bas.hp < 100);
console.log('T2 alt:', r.log.join(' | '));
// 5) Wide Guard blocks spread
st = mk(); st.active.opp = ['pel', 'arch']; st.bench.opp = ['gol', 'bas'];
r = S.simulate(st, [A('Protect'), A('Hyper Voice')], [A('Wide Guard'), A('Dragon Pulse', 1)], dmg, null, true);
assert.equal(r.st.mons.pel.hp, 100); assert.equal(r.st.mons.arch.hp, 100); assert.equal(r.st.mons.sala.hp, 0);
// 6) Tailwind dynamic order: Pelipper Tailwind first (prankster-less, but bas faster anyway) -> Archaludon (90 -> 180) outspeeds Salamence (167)
st = mk(); st.active.opp = ['pel', 'arch'];
st.mons.pel.ability = 'Prankster';
r = S.simulate(st, [A('Protect'), A('Draco Meteor', 1)], [A('Tailwind'), A('Dragon Pulse', 1)], dmg, null, true);
assert.equal(r.st.mons.sala.hp, 0, 'Arch should move first after Tailwind'); assert.equal(r.st.mons.arch.hp, 100);
assert.equal(r.st.sides.opp.tailwind, 3);
// 7) Sash
st = mk(); st.mons.sala.item = 'Focus Sash'; st.mons.sala.megaForm = null;
r = S.simulate(st, [A('Protect'), A('Flamethrower', 0)], [A('Iron Head', 0), A('Dragon Pulse', 1)], dmg, null, false);
assert.equal(r.st.mons.snea.hp, 100); assert.ok(r.st.mons.sala.hp > 0 && r.st.mons.sala.hp < 1);
// 8) Psychic terrain blocks Sucker Punch on grounded; Expanding Force spread
st = mk(); st.terrain = 'Psychic'; st.active.me = ['ind', 'sala']; st.bench.me = ['snea'];
r = S.simulate(st, [A('Expanding Force', 0), A('Protect')], [A('Sucker Punch', 0), A('Protect')], dmg, null, true);
assert.equal(r.st.mons.ind.hp, 100); assert.equal(r.st.mons.gol.hp, 100 - 50 * 0.75);
assert.ok(r.log.some((l) => /Psychic Terrain/.test(l)));
// 9) Intimidate on switch-in lowers Golisopod's Atk
st = mk(); st.active.me = ['snea', 'ind']; st.bench.me = ['sala'];
r = S.simulate(st, [A('Protect'), { kind: 'switch', to: 'sala' }], [A('Iron Head', 1), A('Protect')], dmg, null, true);
assert.equal(r.st.mons.gol.boosts.atk, -1); assert.equal(r.st.mons.sala.hp, 100 - 20 * 2 / 3);
// 10) Fake Out flinch
st = mk(); st.mons.snea.fakeOutOK = true;
r = S.simulate(st, [A('Fake Out', 1), A('Protect')], [A('Iron Head', 0), A('Dragon Pulse', 1)], dmg, null, true);
assert.ok(r.log.some((l) => /Archaludon flinch/.test(l)));
// 11) Nash on rock-paper-scissors
const rps = [[0, -1, 1], [1, 0, -1], [-1, 1, 0]];
const ns = S.solveNash(rps, 5000);
ns.x.forEach((v) => assert.ok(Math.abs(v - 1 / 3) < 0.03, 'rps ' + ns.x));
// 12) full matrix + ranking on T2 position
st = mk(); st.mons.gol.hp = 9; st.mons.snea.hp = 46; st.mons.arch.protectedLast = true; st.sides.opp.canMega = false;
const t0 = Date.now();
const M = S.buildMatrix(st, dmg, null, { Salamence: ['Rillaboom'] });
const nash = S.solveNash(M.A, 1500);
const ranks = S.rankOptions(M, nash).sort((a, b) => b.exp - a.exp);
console.log(`matrix ${M.mine.length}x${M.theirs.length} in ${Date.now() - t0} ms`);
for (const r0 of ranks.slice(0, 5)) console.log(r0.exp.toFixed(2), r0.worst.toFixed(2), Math.round(r0.robust * 100) + '%', S.describe(st, 'me', M.mine[r0.i]));
const opTop = nash.y.map((p, j) => [p, j]).sort((a, b) => b[0] - a[0]).slice(0, 4);
for (const [p, j] of opTop) console.log('  opp', (p * 100).toFixed(0) + '%', S.describe(st, 'opp', M.theirs[j]));
assert.ok(M.theirs.some(([a, b]) => b && b.move === 'Protect'), 'double Protect is an option (1/3)');
console.log('solver tests passed');
const cfg = S.parseConfig('# x\nalive = 0.7\nhp=0.5\nTyranitar: Alakazam-Mega, Delphox-Mega\nSalamence-Mega: Rillaboom');
assert.equal(cfg.W.alive, 0.7); assert.deepEqual(cfg.keys.Tyranitar, ['Alakazam-Mega', 'Delphox-Mega']); assert.deepEqual(cfg.keys.Salamence, ['Rillaboom']);
console.log('config ok');
// ---- step 1 features ----
{
  // pruning: immune target (CC into Ghost), priority into Psychic Terrain, Fake Out after first turn
  const base = mk();
  base.mons.bas.types = ['Water', 'Ghost'];
  base.active.opp = ['gol', 'bas']; base.bench.opp = ['arch', 'pel'];
  const dmgG = (a) => (a.move.name === 'Close Combat' && a.def.key === 'bas' ? { pct: 0, eff: 0 } : dmg(a));
  const stats = {};
  const acts = S.monActions(base, 'me', 0, { dmg: dmgG, stats });
  assert.ok(!acts.some((x) => x && x.move === 'Close Combat' && x.target === 1), 'CC into Ghost pruned');
  assert.ok(acts.some((x) => x && x.move === 'Close Combat' && x.target === 0));
  assert.ok(!acts.some((x) => x && x.move === 'Fake Out'), 'Fake Out pruned');
  assert.equal(stats['napad u imunu metu (predikcije isključene)'], 1); assert.equal(stats['Fake Out posle prvog turna'], 1);
  const pred = S.monActions(base, 'me', 0, { dmg: dmgG, predictSwitch: true });
  assert.ok(pred.some((x) => x && x.move === 'Close Combat' && x.target === 1 && x.predict), 'kept as switch prediction');
  const ps = mk(); ps.terrain = 'Psychic';
  const st2 = {}; const oa = S.monActions(ps, 'opp', 0, { dmg, stats: st2 });
  assert.ok(!oa.some((x) => x && x.move === 'Sucker Punch' && x.target === 0), 'Sucker Punch into grounded Sneasler pruned (no Flying bench to switch to... Indeedee is grounded)');
  const oaP = S.monActions(ps, 'opp', 0, { dmg, predictSwitch: true });
  assert.ok(!oaP.some((x) => x && x.move === 'Sucker Punch' && x.target === 0), 'still pruned: my bench (Indeedee) is grounded, terrain cannot stop applying');
  assert.ok(oa.some((x) => x && x.move === 'Sucker Punch' && x.target === 1), 'Salamence is Flying: not protected by terrain'); assert.equal(st2['priority koji ne može da prođe'], 1);
  // Emergency Exit: Golisopod (non-mega) drops below 50% -> switches to bench, second attack hits the newcomer
  const ee = mk(); ee.mons.gol.hp = 80; ee.mons.gol.mega = false; ee.mons.gol.ability = 'Emergency Exit'; ee.mons.gol.megaForm = null;
  const r1 = S.simulate(ee, [A('Close Combat', 0), A('Flamethrower', 0)], [A('Iron Head', 0), A('Protect')], dmg, null, true);
  assert.ok(r1.log.some((l) => /↪ Pelipper.*Emergency Exit/.test(l)), r1.log.join(' | '));
  assert.equal(r1.st.mons.gol.hp, 40); assert.equal(r1.st.mons.pel.hp, 75); assert.equal(r1.st.active.opp[0], 'pel');
  // Lightning Rod redirect (via Storm Drain on water move)
  // tendency prior: threatened mon with Protect gets most weight on T1
  const pr = mk(); pr.turn = 1; pr.sides.opp.canMega = false;
  const J = S.jointActions(pr, 'opp', { dmg });
  const w = S.priorWeights(pr, 'opp', J, {}, dmg);
  const sumArchProtect = J.reduce((acc, j, k) => acc + (j[1] && j[1].move === 'Protect' ? w[k] : 0), 0);
  const sumGolProtect = 0;
  console.log('prior: Archaludon Protect share', (sumArchProtect * 100).toFixed(0) + '%');
  assert.ok(sumArchProtect > 0.3, 'threatened Archaludon protects often');
  assert.ok(Math.abs(w.reduce((a, b) => a + b, 0) - 1) < 1e-9);
  const cfg2 = S.parseConfig('navika.blend = 0.7\nnavika.protect.ugrozen = 6\nalive = 0.5');
  assert.equal(cfg2.P.blend, 0.7); assert.equal(cfg2.P['protect.ugrozen'], 6); assert.equal(cfg2.W.alive, 0.5);
  // unmodeled ability reporting
  const um = mk(); um.mons.pel.ability = 'Magic Bounce';
  assert.deepEqual(S.unmodeled(um).map((x) => x.a), ['Magic Bounce']);
  console.log('step1 tests passed');
}

{
  // double Protect: 1/3 chance branch
  const dp = mk(); dp.mons.arch.protectedLast = true;
  const v = S.evalCell(dp, [A('Close Combat', 1), A('Flamethrower', 0)], [A('Iron Head', 0), A('Protect')], dmg, null, null, S.score(dp));
  const ok = S.simulate(dp, [A('Close Combat', 1), A('Flamethrower', 0)], [A('Iron Head', 0), A('Protect')], dmg, new Set(), true);
  const fail = S.simulate(dp, [A('Close Combat', 1), A('Flamethrower', 0)], [A('Iron Head', 0), A('Protect')], dmg, new Set(['arch']), true);
  assert.equal(ok.st.mons.arch.hp, 100); assert.equal(fail.st.mons.arch.hp, 40);
  const b0 = S.score(dp); const exp = (S.score(ok.st) - b0) / 3 + 2 * (S.score(fail.st) - b0) / 3;
  assert.ok(Math.abs(v - exp) < 1e-9, v + ' vs ' + exp);
  assert.ok(S.describe(dp, 'opp', [null, A('Protect')]).includes('1/3'));
  console.log('double protect ok');
}
{
  // ---- multi-turn search ----
  const MV2 = {
    'Hyper Voice': mv('Hyper Voice', 'Normal', 'Special', { target: 'allAdjacentFoes' }),
    'Protect': mv('Protect', 'Normal', 'Status', { target: 'self', priority: 4 }),
    'Grassy Glide': mv('Grassy Glide', 'Grass', 'Physical', { contact: true }),
    'Wood Hammer': mv('Wood Hammer', 'Grass', 'Physical', { contact: true }),
  };
  const m2 = (key, side, name, speedBase, types, moves, extra = {}) => ({ ...mon(key, side, name, speedBase, types, []), moves: moves.map((x) => MV2[x]), ...extra });
  const T2 = { 'Hyper Voice': { rilla: 120 }, 'Grassy Glide': { sala: 20 }, 'Wood Hammer': { sala: 20 } };
  const dmg2 = ({ move, def }) => ({ pct: (T2[move.name] || {})[def.key] || 0, eff: 1 });
  const gst = (terrainLeft) => state([
    m2('sala', 'me', 'Salamence', 189, ['Dragon', 'Flying'], ['Hyper Voice', 'Protect'], { hp: 10 }),
    m2('rilla', 'opp', 'Rillaboom', 100, ['Grass'], ['Grassy Glide', 'Wood Hammer'], { hp: 100 }),
  ], { me: ['sala', null], opp: ['rilla', null] }, { me: [], opp: [] }, { terrain: 'Grassy', terrainLeft });
  const ctx = (st) => ({ dmg: dmg2, W: null, keys: null, P: {}, blend: 0.5, K: 6, base: S.score(st), nodes: 0, sims: 0 });
  // terrain ends after this turn: depth 1 can't see the win, depth 2 can
  let gs = gst(1);
  const mj = S.jointActions(gs, 'me', { dmg: dmg2 }), oj = S.jointActions(gs, 'opp', { dmg: dmg2 });
  const iP = mj.findIndex((j) => j[0].move === 'Protect'), iH = mj.findIndex((j) => j[0].move === 'Hyper Voice');
  const c1 = ctx(gs), c2 = ctx(gs);
  const v1P = Math.min(...oj.map((o) => S.rootCell(gs, mj[iP], o, 1, c1))), v2P = Math.min(...oj.map((o) => S.rootCell(gs, mj[iP], o, 2, c2)));
  const v2H = Math.min(...oj.map((o) => S.rootCell(gs, mj[iH], o, 2, c2)));
  console.log('Grassy (1 turn left): depth1 Protect', v1P.toFixed(2), '| depth2 Protect', v2P.toFixed(2), '| depth2 Hyper Voice (worst)', v2H.toFixed(2));
  assert.ok(v2P > 4, 'Protect then Hyper Voice wins'); assert.ok(v2H < -4, 'Hyper Voice now loses to Grassy Glide'); assert.ok(v1P < 1);
  // two turns of terrain left: needs Protect, Protect (1/3), then win: depth 3
  gs = gst(2);
  const c3 = ctx(gs);
  const v3P = Math.min(...oj.map((o) => S.rootCell(gs, mj[iP], o, 3, c3))), v3H = Math.min(...oj.map((o) => S.rootCell(gs, mj[iH], o, 3, c3)));
  console.log('Grassy (2 turns left): depth3 Protect', v3P.toFixed(2), '| depth3 Hyper Voice (worst)', v3H.toFixed(2), '| sims', c3.sims);
  assert.ok(v3P > v3H + 2, 'double Protect line beats attacking now');
  assert.ok(v3P < v2P - 2, 'second Protect only works 1/3 of the time, so this is worse than the 1-turn-left case');
  // line of play
  const line = S.principalLine(gst(1), mj[iP], oj[0], 2, ctx(gst(1)));
  console.log('line:', line.map((l) => `[${l.me} | ${l.opp}] ${l.log.join(', ')}`).join(' => '));
  assert.ok(line.length === 2 && /Hyper Voice/.test(line[1].me));
  // replacement after KO + performance on a real-size position
  const st5 = mk(); st5.mons.gol.hp = 9; st5.mons.snea.hp = 46; st5.sides.opp.canMega = false; st5.mons.arch.protectedLast = true;
  const r5 = S.simulate(st5, [A('Close Combat', 1), A('Flamethrower', 0)], [A('Iron Head', 0), A('Dragon Pulse', 1)], dmg, null, false).st;
  assert.equal(r5.mons.gol.hp, 0);
  const ro = S.replOptions(r5, 'opp'); assert.equal(ro.length, 2);
  const after = S.applyRepl(r5, [], ro[0], null); assert.equal(after.active.opp[0], ro[0][0][1]);
  const big = ctx(st5); big.dmg = dmg; big.K = 6;
  const mj5 = S.jointActions(st5, 'me', { dmg }), oj5 = S.jointActions(st5, 'opp', { dmg });
  const mi5 = S.topK(st5, 'me', mj5, big, 12), oi5 = S.topK(st5, 'opp', oj5, big, 12);
  let t0 = Date.now();
  for (const i of mi5) for (const j of oi5) S.rootCell(st5, mj5[i], oj5[j], 2, big);
  console.log(`depth2 root ${mi5.length}x${oi5.length}: ${Date.now() - t0} ms, sims ${big.sims}`);
  const big3 = { ...big, sims: 0, nodes: 0, K: 5 }; t0 = Date.now();
  for (const i of mi5.slice(0, 4)) for (const j of oi5.slice(0, 4)) S.rootCell(st5, mj5[i], oj5[j], 3, big3);
  console.log(`depth3 sample 4x4: ${Date.now() - t0} ms, sims ${big3.sims}`);
  console.log('search tests passed');
}
{
  // roll branching: Flamethrower rolls 85..100 on Golisopod at 91% -> KO chance 10/16
  const rollDmg = (a) => { const r = dmg(a); if (a.move.name === 'Flamethrower' && a.def.key === 'gol') { const rolls = Array.from({ length: 16 }, (_, i) => 85 + i); return { pct: rolls[7], eff: 1, rolls }; } return r; };
  const rs = mk(); rs.mons.gol.hp = 91;
  const outs = S.outcomes(rs, [A('Protect'), A('Flamethrower', 0)], [A('Iron Head', 0), A('Protect')], rollDmg, 2);
  const pKO = outs.filter((o) => o.st.mons.gol.hp === 0).reduce((a, o) => a + o.p, 0);
  assert.ok(Math.abs(pKO - 10 / 16) < 1e-9, 'KO chance ' + pKO);
  assert.ok(Math.abs(outs.reduce((a, o) => a + o.p, 0) - 1) < 1e-9);
  // Sash + rolls
  const sa = mk(); sa.mons.gol.mega = false; sa.mons.gol.item = 'Focus Sash'; sa.mons.gol.megaForm = null;
  const big = (a) => (a.move.name === 'Flamethrower' ? { pct: 105, eff: 1, rolls: Array.from({ length: 16 }, (_, i) => 95 + i) } : dmg(a));
  const so = S.outcomes(sa, [A('Protect'), A('Flamethrower', 0)], [A('Iron Head', 0), A('Protect')], big, 2);
  assert.ok(so.every((o) => o.st.mons.gol.hp > 0), 'Sash always survives from full');
  // speed tie 50/50
  const tie = mk(); tie.mons.arch.speedBase = 167; tie.mons.arch.hp = 60; // same as Salamence
  const to = S.outcomes(tie, [A('Protect'), A('Draco Meteor', 1)], [A('Protect'), A('Dragon Pulse', 1)], dmg, 2);
  const salaDead = to.filter((o) => o.st.mons.sala.hp === 0).reduce((a, o) => a + o.p, 0);
  assert.ok(Math.abs(salaDead - 0.55) < 1e-9, 'tie 50% + Draco miss 10%: ' + salaDead);
  console.log('roll/tie branching ok (KO chance', (pKO * 100).toFixed(1) + '%, tie loss', (salaDead * 100).toFixed(0) + '%)');
}
{
  // iterative deepening to the end with memo: Grassy Terrain with 3 turns left -> needs Protect x3 (1/3 each) or wait; check it terminates and reports solved
  const MV3 = { 'Hyper Voice': mv('Hyper Voice', 'Normal', 'Special', { target: 'allAdjacentFoes' }), 'Protect': mv('Protect', 'Normal', 'Status', { target: 'self', priority: 4 }), 'Grassy Glide': mv('Grassy Glide', 'Grass', 'Physical', { contact: true }), 'Wood Hammer': mv('Wood Hammer', 'Grass', 'Physical', { contact: true }) };
  const m3 = (key, side, name, sp, types, moves, extra = {}) => ({ ...mon(key, side, name, sp, types, []), moves: moves.map((x) => MV3[x]), ...extra });
  const T3 = { 'Hyper Voice': { rilla: 100 }, 'Grassy Glide': { sala: 20 }, 'Wood Hammer': { sala: 20 } };
  const d3 = ({ move, def }) => ({ pct: (T3[move.name] || {})[def.key] || 0, eff: 1 });
  const st = state([m3('sala', 'me', 'Salamence', 189, ['Dragon', 'Flying'], ['Hyper Voice', 'Protect'], { hp: 15 }), m3('rilla', 'opp', 'Rillaboom', 100, ['Grass'], ['Grassy Glide', 'Wood Hammer'], { hp: 100 })], { me: ['sala', null], opp: ['rilla', null] }, { me: [], opp: [] }, { terrain: 'Grassy', terrainLeft: 1 });
  // Sala 30%: survives one Glide (20%), dies to two. Rilla needs two Hyper Voices.
  const mj = S.jointActions(st, 'me', { dmg: d3 }), oj = S.jointActions(st, 'opp', { dmg: d3 });
  let last = null, prev = null, stable = false;
  for (let d = 2; d <= 10; d++) {
    const ctx = { dmg: d3, W: null, keys: null, P: {}, blend: 0.5, K: S.endgameK(st), base: S.score(st), nodes: 0, sims: 0, memo: new Map(), open: false };
    const vals = mj.map((m) => Math.min(...oj.map((o) => S.rootCell(st, m, o, d, ctx))));
    last = { d, vals, open: ctx.open, hits: ctx.hits || 0, sims: ctx.sims };
    if (!ctx.open || (prev && d >= 3 && vals.every((v, i) => Math.abs(v - prev[i]) < 0.02))) { stable = true; break; }
    prev = vals;
  }
  console.log('to the end:', JSON.stringify({ depth: last.d, stable, memoHits: last.hits, sims: last.sims, vals: last.vals.map((v) => +v.toFixed(2)) }));
  assert.ok(stable, 'endgame values converge');
  const iP = mj.findIndex((j) => j[0].move === 'Protect'), iH = mj.findIndex((j) => j[0].move === 'Hyper Voice');
  assert.ok(last.vals[iP] > last.vals[iH], 'Protect first (terrain ends) beats attacking into Grassy Glide');
  console.log('endgame deepening ok');
}
{
  // Choice lock: locked mon only gets its locked move (+ switches); using a move locks it inside the sim
  const cl = mk(); cl.active.me = ['ind', 'sala']; cl.bench.me = ['snea'];
  cl.mons.ind.item = 'Choice Scarf'; cl.mons.ind.choiceLock = 'Expanding Force';
  const acts = S.monActions(cl, 'me', 0, { dmg });
  assert.ok(acts.every((a) => a.kind === 'switch' || a.move === 'Expanding Force'), 'locked into Expanding Force');
  cl.mons.ind.choiceLock = null;
  const r = S.simulate(cl, [A('Protect'), A('Protect')], [A('Iron Head', 0), A('Protect')], dmg, null, false);
  assert.equal(r.st.mons.ind.choiceLock, 'Protect');
  assert.ok(S.monActions(r.st, 'me', 0, { dmg }).every((a) => a.kind === 'switch' || a.move === 'Protect'), 'Protect with Scarf locks into Protect');
  console.log('choice lock ok');
}
{
  // win-probability mode + event labels
  const MV3 = { 'Hyper Voice': mv('Hyper Voice', 'Normal', 'Special', { target: 'allAdjacentFoes' }), 'Protect': mv('Protect', 'Normal', 'Status', { target: 'self', priority: 4 }), 'Grassy Glide': mv('Grassy Glide', 'Grass', 'Physical'), 'Draco Meteor': mv('Draco Meteor', 'Dragon', 'Special', { accuracy: 90 }) };
  const m3 = (key, side, name, sp, types, moves, extra = {}) => ({ ...mon(key, side, name, sp, types, []), moves: moves.map((x) => MV3[x]), ...extra });
  const d3 = ({ move, def }) => ({ pct: move.name === 'Draco Meteor' && def.key === 'rilla' ? 100 : move.name === 'Grassy Glide' ? 100 : 0, eff: 1 });
  const st = state([m3('sala', 'me', 'Salamence', 189, ['Dragon', 'Flying'], ['Draco Meteor', 'Protect']), m3('rilla', 'opp', 'Rillaboom', 100, ['Grass'], ['Grassy Glide'])], { me: ['sala', null], opp: ['rilla', null] }, { me: [], opp: [] });
  const mj = S.jointActions(st, 'me', { dmg: d3 }), oj = S.jointActions(st, 'opp', { dmg: d3 });
  const iD = mj.findIndex((j) => j[0].move === 'Draco Meteor');
  const ctx = { dmg: d3, W: null, keys: null, P: {}, blend: 0.5, K: 6, base: S.score(st), nodes: 0, sims: 0, win: true, memo: new Map() };
  const w = S.rootCell(st, mj[iD], oj[0], 2, ctx);
  assert.ok(Math.abs(w - 0.9) < 1e-9, 'win 90% = Draco accuracy: ' + w);
  const outs = S.outcomes(st, mj[iD], oj[0], d3, 2);
  assert.ok(outs.some((o) => o.ev.includes('Salamence Draco Meteor promašuje')) && outs.some((o) => o.ev.includes('Salamence Draco Meteor pogađa')));
  console.log('win mode ok:', outs.map((o) => `${(o.p * 100).toFixed(0)}% ${o.ev.join(', ')}`).join(' | '));
}
{
  // Coil boosts, accuracy stages lower hit chance
  const c = mk(); c.mons.arch.moves = c.mons.arch.moves.concat([{ name: 'Coil', type: 'Poison', category: 'Status', target: 'self', priority: 0, accuracy: true }]);
  const r = S.simulate(c, [A('Protect'), A('Protect')], [A('Protect'), { kind: 'move', move: 'Coil', target: null, mega: false }], dmg, null, false);
  assert.equal(r.st.mons.arch.boosts.def, 1); assert.equal(r.st.mons.arch.boosts.accuracy, 1);
  const a2 = mk(); a2.mons.sala.boosts.accuracy = -1; // Draco 90% at -1 acc -> 67.5%
  const br = S.branches(a2, [A('Protect'), A('Draco Meteor', 1)], [A('Protect'), A('Protect')]);
  const hit = br.filter((b) => !b.miss.has('sala')).reduce((x, b) => x + b.p, 0);
  assert.ok(Math.abs(hit - 0.675) < 1e-9, 'acc -1: ' + hit);
  const a3 = mk(); a3.mons.snea.boosts.accuracy = -1; // CC 100% at -1 -> 75%
  const br3 = S.branches(a3, [A('Close Combat', 1), A('Protect')], [A('Protect'), A('Protect')]);
  assert.equal(br3.length, 2);
  console.log('coil/accuracy ok');
}
{
  // sleep: Hypnosis 60% accuracy, sleeper skips 1-3 turns, Yawn next turn, powder immunity
  const sl = mk();
  sl.mons.arch.moves = sl.mons.arch.moves.concat([{ name: 'Hypnosis', type: 'Psychic', category: 'Status', target: 'normal', priority: 0, accuracy: 60 }, { name: 'Yawn', type: 'Normal', category: 'Status', target: 'normal', priority: 0, accuracy: true }]);
  const outs = S.outcomes(sl, [A('Protect'), A('Protect')], [A('Protect'), A('Hypnosis', 1)], dmg, 2);
  const asleep = outs.filter((o) => o.st.mons.sala.status === 'slp').reduce((x, o) => x + o.p, 0);
  assert.ok(Math.abs(asleep - 0) < 1e-9, 'Protect blocks Hypnosis');
  const o2 = S.outcomes(sl, [A('Protect'), A('Flamethrower', 0)], [A('Protect'), A('Hypnosis', 1)], dmg, 2);
  assert.ok(Math.abs(o2.filter((o) => o.st.mons.sala.status === 'slp').reduce((x, o) => x + o.p, 0) - 0.6) < 1e-9, 'Hypnosis 60%');
  // sleeping Salamence: first attempt never wakes, second wakes 1/3
  const z = mk(); z.mons.sala.status = 'slp'; z.mons.sala.slpAttempts = 0;
  const r0 = S.simulate(z, [A('Protect'), A('Flamethrower', 0)], [A('Protect'), A('Protect')], dmg, null, true);
  assert.equal(r0.st.mons.gol.hp, 100); assert.equal(r0.st.mons.sala.slpAttempts, 1);
  const z1 = mk(); z1.mons.sala.status = 'slp'; z1.mons.sala.slpAttempts = 1;
  const oo = S.outcomes(z1, [A('Protect'), A('Flamethrower', 0)], [A('Protect'), A('Protect')], dmg, 2);
  const woke = oo.filter((o) => o.st.mons.gol.hp < 100).reduce((x, o) => x + o.p, 0);
  assert.ok(Math.abs(woke - 1 / 3) < 1e-9, 'wake 1/3: ' + woke);
  // Yawn: drowsy now, asleep at end of next turn
  const y = mk(); y.mons.arch.moves = sl.mons.arch.moves;
  const ry = S.simulate(y, [A('Protect'), A('Flamethrower', 0)], [A('Protect'), A('Yawn', 1)], dmg, null, false);
  assert.equal(ry.st.mons.sala.status, ''); assert.equal(ry.st.mons.sala.yawn, 1);
  const ry2 = S.simulate(ry.st, [A('Protect'), A('Flamethrower', 0)], [A('Protect'), A('Iron Head', 0)], dmg, null, false);
  assert.equal(ry2.st.mons.sala.status, 'slp');
  // score: sleeping is worse
  const a1 = mk(), a2 = mk(); a2.mons.sala.status = 'slp';
  assert.ok(S.score(a2) < S.score(a1));
  console.log('sleep ok');
}
{
  // secondary chances: flinch (only on slower, not-yet-moved target), burn, crit only where it changes a KO
  const P = (o, f) => o.filter(f).reduce((x, y) => x + y.p, 0);
  const sec = mk();
  // Sneasler (200) Iron Head-like flinch move into Archaludon (90) before it moves
  sec.mons.snea.moves = sec.mons.snea.moves.concat([{ name: 'Iron Head', type: 'Steel', category: 'Physical', target: 'normal', priority: 0, accuracy: 100, contact: true, sec: [{ chance: 30, flinch: 1 }] }]);
  const T2 = { snea: { arch: 20 } };
  const dmg2 = (x) => (x.atk.key === 'snea' && x.move.name === 'Iron Head' ? { pct: x.crit ? 30 : 20, eff: 1 } : dmg(x));
  const o1 = S.outcomes(sec, [A('Iron Head', 1), A('Flamethrower', 0)], [A('Protect'), A('Dragon Pulse', 1)], dmg2, 2, null, 2);
  const flinched = P(o1, (o) => o.st.mons.sala.hp === 100);
  assert.ok(Math.abs(flinched - 0.3) < 1e-9, 'flinch 30%: ' + flinched);
  assert.ok(o1.some((o) => o.ev.some((e) => /flinch/.test(e))));
  // E=0 → most likely result only (no flinch)
  const o0 = S.outcomes(sec, [A('Iron Head', 1), A('Flamethrower', 0)], [A('Protect'), A('Dragon Pulse', 1)], dmg2, 2, null, 0);
  assert.equal(o0.length, 1); assert.equal(o0[0].st.mons.sala.hp, 0);
  // burn 30% (Scald-like) on Salamence, Fire types immune
  const sb = mk();
  sb.mons.arch.moves = sb.mons.arch.moves.concat([{ name: 'Scald', type: 'Water', category: 'Special', target: 'normal', priority: 0, accuracy: 100, sec: [{ chance: 30, status: 'brn' }] }]);
  const dmg3 = (x) => (x.move.name === 'Scald' ? { pct: 30, eff: 1 } : dmg(x));
  const ob = S.outcomes(sb, [A('Close Combat', 0), A('Protect')], [A('Protect'), A('Scald', 0)], dmg3, 2, null, 2);
  assert.ok(Math.abs(P(ob, (o) => o.st.mons.snea.status === 'brn') - 0.3) < 1e-9);
  sb.mons.snea.types = ['Fire'];
  const ob2 = S.outcomes(sb, [A('Close Combat', 0), A('Protect')], [A('Protect'), A('Scald', 0)], dmg3, 2, null, 2);
  assert.equal(P(ob2, (o) => o.st.mons.snea.status === 'brn'), 0);
  // crit: branched only when it turns a non-KO into a KO (1/24)
  const sc = mk(); sc.mons.arch.hp = 25; sc.mons.snea.moves = sec.mons.snea.moves;
  const oc = S.outcomes(sc, [A('Iron Head', 1), A('Protect')], [A('Protect'), A('Protect')], dmg2, 2, null, 2);
  // Arch Protect blocks; use a non-protecting target instead
  const sc2 = mk(); sc2.mons.arch.hp = 25; sc2.mons.snea.moves = sec.mons.snea.moves;
  const oc2 = S.outcomes(sc2, [A('Iron Head', 1), A('Flamethrower', 0)], [A('Protect'), A('Dragon Pulse', 1)], dmg2, 2, null, 2);
  const koP = P(oc2, (o) => o.st.mons.arch.hp === 0);
  assert.ok(Math.abs(koP - 1 / 24) < 1e-9, 'crit KO 1/24: ' + koP);
  assert.equal(oc.length >= 1, true);
  // Thunder Wave: Ground immune; full para 25%
  const tw = mk();
  tw.mons.arch.moves = tw.mons.arch.moves.concat([{ name: 'Thunder Wave', type: 'Electric', category: 'Status', target: 'normal', priority: 0, accuracy: 90 }]);
  const ot = S.outcomes(tw, [A('Close Combat', 0), A('Protect')], [A('Protect'), A('Thunder Wave', 0)], dmg, 2, null, 0);
  assert.ok(Math.abs(P(ot, (o) => o.st.mons.snea.status === 'par') - 0.9) < 1e-9);
  tw.mons.snea.types = ['Ground'];
  assert.equal(P(S.outcomes(tw, [A('Close Combat', 0), A('Protect')], [A('Protect'), A('Thunder Wave', 0)], dmg, 2, null, 0), (o) => o.st.mons.snea.status === 'par'), 0);
  const pz = mk(); pz.mons.sala.status = 'par';
  const op = S.outcomes(pz, [A('Protect'), A('Flamethrower', 0)], [A('Protect'), A('Protect')], dmg, 2, null, 2);
  assert.ok(Math.abs(P(op, (o) => o.st.mons.gol.hp === 100) - 0.25) < 1e-9, 'full para');
  // confusion: first attempt never snaps out, 1/3 self-hit
  const cf = mk(); cf.mons.sala.conf = 1; cf.mons.sala.confN = 0;
  const oconf = S.outcomes(cf, [A('Protect'), A('Flamethrower', 0)], [A('Protect'), A('Protect')], dmg, 2, null, 2);
  assert.ok(Math.abs(P(oconf, (o) => o.st.mons.sala.hp < 100) - 1 / 3) < 1e-9, 'self-hit 1/3 ' + JSON.stringify(oconf.map((o) => [o.p, o.st.mons.sala.hp, o.ev])));
  // freeze: 20% thaw
  const fz = mk(); fz.mons.sala.status = 'frz';
  assert.ok(Math.abs(P(S.outcomes(fz, [A('Protect'), A('Flamethrower', 0)], [A('Protect'), A('Protect')], dmg, 2, null, 2), (o) => o.st.mons.gol.hp < 100) - 0.2) < 1e-9, 'thaw 20%');
  // toxic grows each turn
  const tx = mk(); tx.mons.gol.status = 'tox'; tx.mons.gol.toxN = 0;
  const r1 = S.simulate(tx, [A('Protect'), A('Protect')], [A('Protect'), A('Protect')], dmg, null, false);
  assert.equal(r1.st.mons.gol.hp, 100 - 6.25);
  const r2 = S.simulate(r1.st, [A('Protect'), A('Protect')], [A('Iron Head', 0), A('Protect')], dmg, null, false);
  assert.equal(r2.st.mons.gol.hp, 100 - 6.25 - 12.5);
  console.log('secondary chances ok');
}
{
  // Protect fails if the user moves last (1v1: both Protect, slower one fails)
  const one = mk(); one.mons.snea.hp = 0; one.mons.gol.hp = 0;
  const r = S.simulate(one, [null, A('Protect')], [null, A('Protect')], dmg, null, true);
  assert.ok(r.log.some((l) => /Archaludon Protect.*ne uspeva/.test(l)), r.log.join(' | '));
  console.log('protect-last ok');
}
{
  // ---- v4.2 mechanics ----
  const M = (name, type, category, extra = {}) => ({ name, type, category, target: 'normal', priority: 0, accuracy: 100, contact: false, ...extra });
  const add = (st, k, ...mvs) => { st.mons[k].moves = st.mons[k].moves.concat(mvs); };
  const has = (log, re) => log.some((l) => re.test(l));
  // Taunt (Prankster-less): Archaludon Taunt hits Salamence before it moves -> Salamence's Protect fails this turn and Protect is pruned next turn
  let s1 = mk(); add(s1, 'arch', M('Taunt', 'Dark', 'Status', { priority: 0 }));
  s1.mons.arch.speedBase = 300;
  let r = S.simulate(s1, [A('Close Combat', 0), A('Protect')], [A('Iron Head', 0), A('Taunt', 1)], dmg, null, true);
  assert.ok(has(r.log, /Taunt: Protect/) && !r.st.mons.sala.taunt, 'Protect blocks Taunt: ' + r.log.join(' | '));
  r = S.simulate(s1, [A('Close Combat', 0), A('Flamethrower', 0)], [A('Iron Head', 0), A('Taunt', 1)], dmg, null, true);
  assert.equal(r.st.mons.sala.taunt, 2);
  assert.ok(!S.monActions(r.st, 'me', 1, { dmg }).some((x) => x && x.move === 'Protect'), 'taunted: no Protect');
  // Encore: Salamence used Protect last turn -> locked into Protect
  let s2 = mk(); add(s2, 'arch', M('Encore', 'Normal', 'Status')); s2.mons.sala.lastMove = 'Flamethrower';
  r = S.simulate(s2, [A('Protect'), A('Flamethrower', 0)], [A('Protect'), A('Encore', 1)], dmg, null, true);
  // Archaludon is slower than Salamence: Salamence already used Flamethrower -> encored into it for 4 more
  assert.deepEqual(r.st.mons.sala.encore, { move: 'Flamethrower', left: 3 });
  const encActs = S.monActions(r.st, 'me', 1, { dmg }).filter((x) => x && x.kind === 'move');
  assert.ok(encActs.every((x) => x.move === 'Flamethrower'), JSON.stringify(encActs));
  // Encore before the target moves: queued move replaced
  let s3 = mk(); add(s3, 'arch', M('Encore', 'Normal', 'Status', { priority: 3 })); s3.mons.sala.lastMove = 'Hyper Voice';
  r = S.simulate(s3, [A('Protect'), A('Flamethrower', 0)], [A('Protect'), A('Encore', 1)], dmg, null, true);
  assert.ok(has(r.log, /Encore → Hyper Voice/), r.log.join(' | '));
  // Trick a Choice Scarf onto Archaludon: it gets Scarf, gets locked into its next move
  let s4 = mk(); s4.mons.snea.item = 'Choice Scarf'; s4.mons.arch.item = 'Leftovers'; add(s4, 'snea', M('Trick', 'Psychic', 'Status'));
  r = S.simulate(s4, [A('Trick', 1), A('Protect')], [A('Protect'), A('Dragon Pulse', 1)], dmg, null, true);
  assert.equal(r.st.mons.arch.item, 'Choice Scarf'); assert.equal(r.st.mons.snea.item, 'Leftovers');
  assert.equal(r.st.mons.arch.choiceLock, 'Dragon Pulse');
  // Perish Song: everybody on the field faints after 3 more end-of-turns (4 total)
  let s5 = mk(); add(s5, 'arch', M('Perish Song', 'Normal', 'Status', { target: 'all' }));
  r = S.simulate(s5, [A('Protect'), A('Protect')], [A('Protect'), A('Perish Song')], dmg, null, false);
  assert.equal(r.st.mons.snea.perish, 3); assert.equal(r.st.mons.arch.perish, 3);
  let x = r.st; for (let i = 0; i < 3; i++) x = S.simulate(x, [A('Close Combat', 0), A('Flamethrower', 1)], [A('Iron Head', 0), A('Dragon Pulse', 0)], () => ({ pct: 0, eff: 1 }), null, false).st;
  assert.equal(x.mons.snea.hp, 0); assert.equal(x.mons.gol.hp, 0);
  // Substitute absorbs a hit
  let s6 = mk(); add(s6, 'arch', M('Substitute', 'Normal', 'Status', { target: 'self' })); s6.mons.arch.speedBase = 300;
  r = S.simulate(s6, [A('Protect'), A('Flamethrower', 1)], [A('Protect'), A('Substitute')], dmg, null, true);
  assert.equal(r.st.mons.arch.hp, 75); assert.equal(r.st.mons.arch.sub, 0); assert.ok(has(r.log, /Substitute pukao/), r.log.join(' | '));
  // Leech Seed drains 12.5% and heals the seeder's slot
  let s7 = mk(); add(s7, 'arch', M('Leech Seed', 'Grass', 'Status', { accuracy: 90 })); s7.mons.gol.hp = 50;
  r = S.simulate(s7, [A('Protect'), A('Protect')], [A('Protect'), A('Leech Seed', 0)], dmg, null, false);
  assert.ok(!r.st.mons.snea.seed, 'Protect blocks');
  r = S.simulate(s7, [A('Close Combat', 1), A('Protect')], [A('Protect'), A('Leech Seed', 0)], dmg, null, false);
  assert.equal(r.st.mons.snea.hp, 87.5); assert.equal(r.st.mons.arch.hp, 52.5);
  // Infestation traps: no switch actions, chip every turn
  let s8 = mk(); add(s8, 'arch', M('Infestation', 'Bug', 'Special'));
  const dmg8 = (a) => (a.move.name === 'Infestation' ? { pct: 3, eff: 1 } : dmg(a));
  r = S.simulate(s8, [A('Protect'), A('Flamethrower', 0)], [A('Protect'), A('Infestation', 1)], dmg8, null, false);
  assert.equal(r.st.mons.sala.hp, 100 - 3 - 12.5);
  assert.ok(!S.monActions(r.st, 'me', 1, { dmg }).some((x) => x && x.kind === 'switch'), 'trapped');
  // Stomping Tantrum doubles after a failed move
  let s9 = mk(); add(s9, 'gol', M('Stomping Tantrum', 'Ground', 'Physical', { contact: true })); s9.mons.gol.lastFailed = true;
  let seen = 0; const dmg9 = (a) => { if (a.move.name === 'Stomping Tantrum') { seen = a.bpMult; return { pct: 10, eff: 1 }; } return dmg(a); };
  S.simulate(s9, [A('Protect'), A('Flamethrower', 0)], [A('Stomping Tantrum', 1), A('Protect')], dmg9, null, false);
  assert.equal(seen, 2);
  // failed move (into Protect) sets lastFailed for next turn
  r = S.simulate(mk(), [A('Protect'), A('Protect')], [A('Iron Head', 0), A('Dragon Pulse', 1)], dmg, null, false);
  assert.equal(r.st.mons.gol.lastFailed, true);
  // Spiky Shield punishes contact
  let s10 = mk(); s10.mons.snea.moves = s10.mons.snea.moves.concat([M('Spiky Shield', 'Grass', 'Status', { target: 'self', priority: 4 })]);
  r = S.simulate(s10, [A('Spiky Shield'), A('Protect')], [A('Iron Head', 0), A('Protect')], dmg, null, false);
  assert.equal(r.st.mons.gol.hp, 87.5);
  // Quick Guard stops Fake Out
  let s11 = mk(); add(s11, 'arch', M('Quick Guard', 'Fighting', 'Status', { target: 'allySide', priority: 3 })); s11.mons.snea.fakeOutOK = true;
  r = S.simulate(s11, [A('Fake Out', 0), A('Protect')], [A('Iron Head', 0), A('Quick Guard')], dmg, null, true);
  assert.ok(has(r.log, /Quick Guard/) && r.st.mons.gol.hp === 100, r.log.join(' | '));
  // Prankster status into a Dark type fails
  let s12 = mk(); s12.mons.arch.ability = 'Prankster'; add(s12, 'arch', M('Thunder Wave', 'Electric', 'Status', { accuracy: 90 })); s12.mons.snea.types = ['Dark'];
  const o12 = S.outcomes(s12, [A('Close Combat', 0), A('Protect')], [A('Protect'), A('Thunder Wave', 0)], dmg, 2, null, 0);
  assert.ok(o12.every((o) => o.st.mons.snea.status === ''));
  // Roar drags in the bench Pokemon; Dragon Tail too
  let s13 = mk(); add(s13, 'arch', M('Roar', 'Normal', 'Status', { priority: -6, accuracy: true }));
  r = S.simulate(s13, [A('Protect'), A('Protect')], [A('Protect'), A('Roar', 1)], dmg, null, true);
  assert.equal(r.st.active.me[1], 'ind', 'Roar bypasses Protect');
  // Ally Switch: Iron Head aimed at slot 0 hits whoever is there
  let s14 = mk(); add(s14, 'snea', M('Ally Switch', 'Psychic', 'Status', { target: 'self', priority: 2 }));
  r = S.simulate(s14, [A('Ally Switch'), A('Flamethrower', 0)], [A('Iron Head', 0), A('Protect')], dmg, null, true);
  assert.equal(r.st.active.me[0], 'sala'); assert.equal(r.st.mons.sala.hp, 80); assert.equal(r.st.mons.snea.hp, 100);
  // After You: slow Archaludon moves right after
  let s15 = mk(); add(s15, 'gol', M('After You', 'Normal', 'Status')); s15.mons.gol.speedBase = 400;
  r = S.simulate(s15, [A('Protect'), A('Flamethrower', 0)], [{ kind: 'move', move: 'After You', target: null, ally: true }, A('Dragon Pulse', 1)], dmg, null, true);
  const iDP = r.log.findIndex((l) => /Dragon Pulse/.test(l)), iFT = r.log.findIndex((l) => /Flamethrower/.test(l));
  assert.ok(iDP >= 0 && (iFT < 0 || iDP < iFT), r.log.join(' | '));
  // Instruct: Golisopod repeats Iron Head
  let s16 = mk(); add(s16, 'arch', M('Instruct', 'Psychic', 'Status')); s16.mons.gol.speedBase = 400;
  r = S.simulate(s16, [A('Protect'), A('Flamethrower', 1)], [A('Iron Head', 0), { kind: 'move', move: 'Instruct', target: null, ally: true }], dmg, null, true);
  assert.equal(r.log.filter((l) => /Golisopod-Mega Iron Head/.test(l)).length, 2, r.log.join(' | '));
  // Regenerator heals on switch-out
  let s17 = mk(); s17.mons.gol.ability = 'Regenerator'; s17.mons.gol.mega = false; s17.mons.gol.hp = 50;
  r = S.simulate(s17, [A('Protect'), A('Protect')], [{ kind: 'switch', to: 'pel' }, A('Protect')], dmg, null, false);
  assert.ok(Math.abs(r.st.mons.gol.hp - (50 + 100 / 3)) < 1e-9);
  // Skill Swap gives Intimidate: activates
  let s18 = mk(); add(s18, 'arch', M('Skill Swap', 'Psychic', 'Status')); s18.mons.arch.ability = 'Stamina';
  r = S.simulate(s18, [A('Protect'), A('Flamethrower', 0)], [A('Protect'), A('Skill Swap', 1)], dmg, null, true);
  assert.equal(S.speedOf(r.st, r.st.mons.sala) > 0, true); assert.equal(r.st.mons.arch.abOverride, 'Intimidate'); assert.equal(r.st.mons.snea.boosts.atk, -1);
  // U-turn style pivot: user goes out after hitting
  let s19 = mk(); add(s19, 'snea', M('U-turn', 'Bug', 'Physical', { contact: true }));
  r = S.simulate(s19, [A('U-turn', 0), A('Protect')], [A('Protect'), A('Protect')], dmg, null, true);
  assert.equal(r.st.active.me[0], 'snea', 'blocked by Protect: no pivot');
  r = S.simulate(s19, [A('U-turn', 0), A('Protect')], [A('Iron Head', 0), A('Protect')], (a) => (a.move.name === 'U-turn' ? { pct: 10, eff: 1 } : dmg(a)), null, true);
  assert.equal(r.st.active.me[0], 'ind'); assert.equal(r.st.mons.ind.hp, 30, 'Iron Head hits the new Pokemon');
  // speed control: Tailwind that flips who moves first is worth more than one that changes nothing
  const sp1 = mk(); sp1.sides.opp.tailwind = 3; const sp0 = mk();
  assert.ok(S.score(sp1) < S.score(sp0), 'their Tailwind hurts me');
  const sp2 = mk(); sp2.sides.me.tailwind = 3; sp2.mons.bas.speedBase = 100; const sp0b = mk(); sp0b.mons.bas.speedBase = 100; // already faster than all: nothing changes
  assert.ok(Math.abs(S.score(sp2) - S.score(sp0b)) < 1e-9);
  const sp3 = mk(); sp3.trLeft = 3;
  assert.ok(S.score(sp3) < S.score(sp0), 'TR hurts the faster side');
  // Cursed Body disables the move with 30%
  let s20 = mk(); s20.mons.gol.ability = 'Cursed Body'; s20.mons.gol.mega = false;
  const o20 = S.outcomes(s20, [A('Close Combat', 0), A('Protect')], [A('Protect'), A('Protect')], dmg, 2, null, 2);
  void o20;
  const o20b = S.outcomes(s20, [A('Close Combat', 0), A('Protect')], [A('Iron Head', 1), A('Protect')], dmg, 2, null, 2);
  assert.ok(Math.abs(o20b.filter((o) => o.st.mons.snea.disabled).reduce((a, o) => a + o.p, 0) - 0.3) < 1e-9);
  console.log('v4.2 mechanics ok');
}
{
  // Trick Room threat: an alive opposing setter costs me when TR would flip speed; killing it removes the cost
  const base = mk(); base.mons.bas.speedBase = 100;
  const withSetter = mk(); withSetter.mons.bas.speedBase = 100; withSetter.mons.arch.moves = withSetter.mons.arch.moves.concat([{ name: 'Trick Room', type: 'Psychic', category: 'Status', target: 'all', priority: -7, accuracy: true }]);
  assert.ok(S.score(withSetter) < S.score(base), 'opposing TR setter alive is a threat');
  const dead = mk(); dead.mons.bas.speedBase = 100; dead.mons.arch.moves = withSetter.mons.arch.moves; dead.mons.arch.hp = 0;
  const deadBase = mk(); deadBase.mons.bas.speedBase = 100; deadBase.mons.arch.hp = 0;
  assert.ok(Math.abs(S.score(dead) - S.score(deadBase)) < 1e-9, 'dead setter: no threat');
  const taunted = mk(); taunted.mons.bas.speedBase = 100; taunted.mons.arch.moves = withSetter.mons.arch.moves; taunted.mons.arch.taunt = 2;
  assert.ok(S.score(taunted) > S.score(withSetter) && S.score(taunted) < S.score(base), 'Taunt reduces the threat');
  console.log('TR threat ok');
}
{
  // Dire Claw: 50% to inflict poison / paralysis / sleep (1/3 each)
  const dc = mk(); dc.mons.snea.moves = dc.mons.snea.moves.concat([{ name: 'Dire Claw', type: 'Poison', category: 'Physical', target: 'normal', priority: 0, accuracy: 100, contact: true }]);
  const dmgD = (a) => (a.move.name === 'Dire Claw' ? { pct: 20, eff: 1 } : dmg(a));
  dc.mons.gol.types = ['Bug', 'Water'];
  const o = S.outcomes(dc, [A('Dire Claw', 0), A('Protect')], [A('Iron Head', 0), A('Protect')], dmgD, 2, null, 6);
  const P = (f) => o.filter(f).reduce((x, y) => x + y.p, 0);
  assert.ok(Math.abs(P((x) => x.st.mons.gol.status !== '') - 0.5) < 1e-9, 'any status 50%');
  for (const s of ['psn', 'par', 'slp']) assert.ok(Math.abs(P((x) => x.st.mons.gol.status === s) - 0.5 / 3) < 1e-9, s + ' 1/6');
  console.log('Dire Claw ok');
}
// accuracy abilities: No Guard (user, its Mega form, or target) = always hits; Compound Eyes x1.3; Hustle x0.8 physical
{
  const zc = mv('Zap Cannon', 'Electric', 'Special', { accuracy: 50 });
  const rs = mv('Rock Slide', 'Rock', 'Physical', { target: 'allAdjacentFoes', accuracy: 90 });
  const mk = (myAb, myMega, foeAb, move) => {
    const a = { ...mon('rai', 'me', 'Raichu', 110, ['Electric'], []), moves: [move], ability: myAb, megaForm: myMega ? { name: 'Raichu-Mega-Y', types: ['Electric'], ability: myMega, speedBase: 150 } : null };
    const b = { ...mon('foe', 'opp', 'Salamence', 100, ['Dragon', 'Flying'], ['Protect']), ability: foeAb || '' };
    return state([a, b], { me: ['rai', null], opp: ['foe', null] }, { me: [], opp: [] });
  };
  const nBr = (st, mega) => S.branches(st, [{ kind: 'move', move: st.mons.rai.moves[0].name, target: 0, mega: !!mega }, null], [null, null]);
  const hitP = (st, mega) => nBr(st, mega).filter((b) => !b.miss.size).reduce((a, b) => a + b.p, 0);
  assert.equal(nBr(mk('Static', null, '', zc)).length, 2, 'plain Zap Cannon can miss');
  assert.equal(nBr(mk('No Guard', null, '', zc)).length, 1, 'No Guard user: never misses');
  assert.equal(nBr(mk('Static', 'No Guard', '', zc), true).length, 1, 'Mega with No Guard this turn: never misses');
  assert.equal(nBr(mk('Static', null, 'No Guard', zc)).length, 1, 'No Guard target: never misses');
  assert.ok(Math.abs(hitP(mk('Compound Eyes', null, '', zc)) - 0.65) < 1e-9, 'Compound Eyes 50 -> 65');
  assert.ok(Math.abs(hitP(mk('Hustle', null, '', rs)) - 0.72) < 1e-9, 'Hustle 90 -> 72');
  console.log('accuracy abilities ok');
}
