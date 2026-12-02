import fs from 'fs'; import assert from 'assert';
const { S } = new Function(fs.readFileSync('solver.js', 'utf8') + '\nreturn {S};')();
const mv = (name, type, category, extra = {}) => ({ name, type, category, target: 'normal', priority: 0, accuracy: 100, contact: false, ...extra });
const MOVES = {
  'Close Combat': mv('Close Combat', 'Fighting', 'Physical', { contact: true }), 'Protect': mv('Protect', 'Normal', 'Status', { target: 'self', priority: 4 }),
  'Flamethrower': mv('Flamethrower', 'Fire', 'Special'), 'Hyper Voice': mv('Hyper Voice', 'Normal', 'Special', { target: 'allAdjacentFoes' }),
  'Draco Meteor': mv('Draco Meteor', 'Dragon', 'Special', { accuracy: 90 }), 'Iron Head': mv('Iron Head', 'Steel', 'Physical', { contact: true }),
  'Dragon Pulse': mv('Dragon Pulse', 'Dragon', 'Special'), 'Sucker Punch': mv('Sucker Punch', 'Dark', 'Physical', { priority: 1, contact: true }),
};
const mon = (key, side, name, speedBase, types, moves, extra = {}) => ({ key, side, name, speedBase, types, moves: moves.map((m) => MOVES[m]), hp: 100, boosts: {}, status: '', item: '', itemGone: false, ability: '', mega: false, megaForm: null, fakeOutOK: false, protectedLast: false, inPlay: true, maxHp: 160, ...extra });
function state(mons, active, bench) { const st = { weather: '', terrain: '', trLeft: 0, sides: { me: { tailwind: 0, canMega: false }, opp: { tailwind: 0, canMega: false } }, mons: {}, active, bench }; for (const m of mons) st.mons[m.key] = m; return st; }
const T = { 'Close Combat': { gol: 40, arch: 60 }, 'Flamethrower': { gol: 91, arch: 30 }, 'Hyper Voice': { gol: 30, arch: 25 }, 'Iron Head': { snea: 54, sala: 20 }, 'Dragon Pulse': { snea: 60, sala: 110 }, 'Draco Meteor': { arch: 67, gol: 50 }, 'Sucker Punch': { snea: 30, sala: 25 } };
const dmg = ({ move, def, spread }) => { let pct = (T[move.name] || {})[def.key] || 0; if (spread) pct *= 0.75; return { pct, eff: 1 }; };
const mk = () => state([
  mon('snea', 'me', 'Sneasler', 200, ['Fighting', 'Poison'], ['Close Combat', 'Protect'], { hp: 60 }),
  mon('sala', 'me', 'Salamence', 167, ['Dragon', 'Flying'], ['Flamethrower', 'Hyper Voice', 'Draco Meteor', 'Protect'], { hp: 70 }),
  mon('gol', 'opp', 'Golisopod', 100, ['Bug', 'Steel'], ['Iron Head', 'Sucker Punch', 'Protect'], { hp: 80 }),
  mon('arch', 'opp', 'Archaludon', 90, ['Steel', 'Dragon'], ['Dragon Pulse', 'Protect'], { hp: 90 }),
], { me: ['snea', 'sala'], opp: ['gol', 'arch'] }, { me: [], opp: [] });
const ctxOf = (st, extra) => ({ noRollout: true, dmg, W: null, keys: null, P: {}, blend: 0, K: 999, base: S.score(st), nodes: 0, sims: 0, win: true, memo: new Map(), ...extra });
// brute force: full width everywhere, LP at every node
function brute(st, depth, ctx) {
  const t = S.terminal(st); if (t !== null) return t > 0 ? 1 : t < 0 ? 0 : 0.5;
  if (depth <= 0) return 1 / (1 + Math.exp(-1.6 * S.score(st, null, null)));
  const key = depth + '#' + S.stateKey(st); if (ctx.bm.has(key)) return ctx.bm.get(key);
  const mj = S.jointActions(st, 'me', { dmg, predictSwitch: false, inner: true }), oj = S.jointActions(st, 'opp', { dmg, predictSwitch: false, inner: true });
  const A = mj.map((m) => oj.map((o) => S.outcomes(st, m, o, dmg, 1, null, 0).reduce((a, x) => a + x.p * brute(x.st, depth - 1, ctx), 0)));
  const v = S.solveLP(A).value; ctx.bm.set(key, v); return v;
}
const st = mk();
const mj = S.jointActions(st, 'me', { dmg, predictSwitch: false }), oj = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
console.log('joints', mj.length, oj.length);
for (const d of [1, 2]) {
  let t0 = Date.now(); const bctx = { bm: new Map() };
  // root via brute (Droot 1 to match)
  const A = mj.map((m) => oj.map((o) => S.outcomes(st, m, o, dmg, 1, null, 0).reduce((a, x) => a + x.p * brute(x.st, d - 1, bctx), 0)));
  const bv = S.solveLP(A).value; const tb = Date.now() - t0;
  t0 = Date.now(); const ctx = ctxOf(st, { exact: true, Droot: 1, Eroot: 0, Dinner: 1, brK: +(process.env.BRK || 0) || undefined });
  const r = S.solveRootExact(st, mj, oj, d, ctx); const te = Date.now() - t0;
  console.log(`depth ${d}: brute ${bv.toFixed(4)} (${tb} ms) | DO ${r.sol.value.toFixed(4)} (${te} ms, sims ${ctx.sims}, root ${r.R.length}x${r.C.length})`);
  assert.ok(Math.abs(bv - r.sol.value) < 2e-3, 'DO = brute');
}
// iterative deepening with shared memo + support reuse
{ const memo = new Map(), supp = new Map(); let t0 = Date.now();
  for (const d of [1, 2, 3]) { const ctx = ctxOf(st, { exact: true, Droot: 1, Eroot: 0, Dinner: 1, memo, supp, brK: +(process.env.BRK || 0) || undefined }); const r = S.solveRootExact(st, mj, oj, d, ctx); console.log(`ID depth ${d}: ${r.sol.value.toFixed(4)} cum ${Date.now() - t0} ms sims ${ctx.sims} open ${ctx.open}`); } }
{
// rock paper scissors
let r = S.solveLP([[0, -1, 1], [1, 0, -1], [-1, 1, 0]]);
console.log(r); assert.ok(Math.abs(r.value) < 1e-9 && r.x.every((v) => Math.abs(v - 1 / 3) < 1e-9) && r.y.every((v) => Math.abs(v - 1 / 3) < 1e-9));
// matching pennies skewed
r = S.solveLP([[3, -1], [-2, 1]]); console.log(r); // value: (3*1 - (-1)(-2))/(3+1+2+1)=1/7
assert.ok(Math.abs(r.value - 1 / 7) < 1e-9);
// saddle
r = S.solveLP([[1, 2], [0, 5], [3, 4]]); console.log(r); assert.ok(Math.abs(r.value - 3) < 1e-9 && r.x[2] > 0.999 && r.y[0] > 0.999);
// random vs regret matching
for (let t = 0; t < 200; t++) {
  const R = 2 + (t % 7), C = 2 + ((t * 3) % 8);
  const A = Array.from({ length: R }, () => Array.from({ length: C }, () => Math.random() * 2 - 1));
  const a = S.solveLP(A), b = S.solveNash(A, 20000);
  // verify: x guarantees value, y holds value
  for (let j = 0; j < C; j++) assert.ok(A.reduce((s, row, i) => s + a.x[i] * row[j], 0) >= a.value - 1e-7, 'x guarantee');
  for (let i = 0; i < R; i++) assert.ok(A[i].reduce((s, v, j) => s + v * a.y[j], 0) <= a.value + 1e-7, 'y guarantee');
  assert.ok(Math.abs(a.value - b.value) < 0.02, 'vs regret ' + a.value + ' ' + b.value);
}
console.log('LP ok');
}
// regression from a logged disagreement (lawrence123 vs zileu G3 T5): with Psychic Terrain ending this turn,
// the opponent's double Protect wins (Sucker Punch then kills the Scarf-locked Indeedee). The search must find it.
{
const mv2 = (name, type, category, extra = {}) => ({ name, type, category, target: 'normal', priority: 0, accuracy: 100, contact: false, ...extra });
const M2 = {
  'Expanding Force': mv2('Expanding Force', 'Psychic', 'Special'), 'Trick': mv2('Trick', 'Psychic', 'Status'), 'Mystical Fire': mv2('Mystical Fire', 'Fire', 'Special'), 'Protect': mv2('Protect', 'Normal', 'Status', { target: 'self', priority: 4 }),
  'Rock Slide': mv2('Rock Slide', 'Rock', 'Physical', { target: 'allAdjacentFoes', accuracy: 90 }), 'Knock Off': mv2('Knock Off', 'Dark', 'Physical', { contact: true }), 'Low Kick': mv2('Low Kick', 'Fighting', 'Physical', { contact: true }),
  'Kowtow Cleave': mv2('Kowtow Cleave', 'Dark', 'Physical', { contact: true }), 'Sucker Punch': mv2('Sucker Punch', 'Dark', 'Physical', { priority: 1, contact: true }), 'Swords Dance': mv2('Swords Dance', 'Normal', 'Status', { target: 'self' }),
  'Scale Shot': mv2('Scale Shot', 'Dragon', 'Physical', { accuracy: 90 }), 'Stomping Tantrum': mv2('Stomping Tantrum', 'Ground', 'Physical', { contact: true }),
};
const mon2 = (key, side, name, speedBase, types, moves, extra = {}) => ({ key, side, name, speedBase, types, moves: moves.map((m) => M2[m]), hp: 100, boosts: {}, status: '', item: '', itemGone: false, ability: '', mega: false, megaForm: null, fakeOutOK: false, protectedLast: false, inPlay: true, maxHp: 180, choiceLock: null, ...extra });
const stL = { weather: 'Sand', weatherLeft: 1, terrain: 'Psychic', terrainLeft: 1, trLeft: 0, sides: { me: { tailwind: 0, canMega: true }, opp: { tailwind: 0, canMega: false } }, mons: {}, active: { me: ['ind', 'ttar'], opp: ['gambit', 'chomp'] }, bench: { me: [], opp: [] } };
for (const m of [
  mon2('ind', 'me', 'Indeedee', 220, ['Psychic', 'Normal'], ['Expanding Force', 'Trick', 'Mystical Fire', 'Protect'], { hp: 18.2, item: 'Choice Scarf', ability: 'Psychic Surge' }),
  mon2('ttar', 'me', 'Tyranitar', 124, ['Rock', 'Dark'], ['Rock Slide', 'Knock Off', 'Low Kick', 'Protect'], { boosts: { atk: -1 }, item: 'Tyranitarite', ability: 'Sand Stream', megaForm: { name: 'Tyranitar-Mega', types: ['Rock', 'Dark'], ability: 'Sand Stream', speedBase: 135 } }),
  mon2('gambit', 'opp', 'Kingambit', 85, ['Dark', 'Steel'], ['Kowtow Cleave', 'Sucker Punch', 'Swords Dance', 'Protect'], { hp: 69, boosts: { atk: 1 }, item: 'Life Orb', ability: 'Defiant' }),
  mon2('chomp', 'opp', 'Garchomp-Mega', 158, ['Dragon', 'Ground'], ['Scale Shot', 'Stomping Tantrum', 'Rock Slide', 'Protect'], { hp: 44, ability: 'Rough Skin', mega: false }),
]) stL.mons[m.key] = m;
const BASE2 = { // pct at +0, non-mega
  'Expanding Force': { chomp: 38, gambit: 0 }, 'Mystical Fire': { chomp: 22, gambit: 50 },
  'Rock Slide': { chomp: 22, gambit: 9, ind: 35, ttar: 12 }, 'Knock Off': { chomp: 40, gambit: 12 }, 'Low Kick': { chomp: 32, gambit: 125 },
  'Kowtow Cleave': { ind: 140, ttar: 22 }, 'Sucker Punch': { ind: 95, ttar: 15 }, 'Scale Shot': { ind: 120, ttar: 45 }, 'Stomping Tantrum': { ind: 70, ttar: 88 },
};
const stage2 = (b) => (b >= 0 ? (2 + b) / 2 : 2 / (2 - b));
const dmgL = ({ atk, def, move, spread, st, bpMult }) => {
  let p = (BASE2[move.name] || {})[def.key] || 0;
  if (!p) return { pct: 0, eff: 0 };
  if (move.name === 'Expanding Force' && st.terrain === 'Psychic') p *= 1.5 * 1.3 * (spread ? 0.75 : 1);
  else if (spread) p *= 0.75;
  const b = (atk.boosts || {})[move.category === 'Physical' ? 'atk' : 'spa'] || 0;
  p *= stage2(b) * (atk.mega && atk.key === 'ttar' ? 1.15 : 1) * (bpMult || 1);
  return { pct: p, eff: 1 };
};
const oL = { dmg: dmgL, predictSwitch: false };
const mjL = S.jointActions(stL, 'me', oL), ojL = S.jointActions(stL, 'opp', oL);
const ctxL = { dmg: dmgL, W: null, keys: null, P: {}, blend: 0.3, K: 999, base: S.score(stL), win: true, Droot: 2, Eroot: 1, Dinner: 1 };
  const r = S.endgameExact(stL, mjL, ojL, ctxL, 30000, null, {}, false);
  const dp = r.cols.findIndex((j) => S.describe(stL, 'opp', ojL[j]) === 'Kingambit: Protect + Garchomp-Mega: Protect');
  console.log('lawrence T5: depth', r.d, 'value', r.value.toFixed(3), 'double protect', dp >= 0 ? r.eqY[dp].toFixed(2) : 'none');
  assert.ok(dp >= 0 && r.eqY[dp] > 0.85, 'double protect is his equilibrium');
  assert.ok(r.value < 0.25, 'position is (nearly) lost vs best play');
}
console.log('exact ok');
// plan: safe line every turn (maximin, tie -> less luck) + tree of his likely replies
{
  const st = mk(), o = { dmg, predictSwitch: false };
  const mj = S.jointActions(st, 'me', o), oj = S.jointActions(st, 'opp', o);
  const ctx = { dmg, W: null, keys: null, P: {}, blend: 0.3, K: 999, base: S.score(st), win: true, Droot: 2, Eroot: 1, Dinner: 1 };
  const r = S.endgameExact(st, mj, oj, ctx, 30000, null, {}, false, { maximin: true, untilFull: true, planMs: 20000 });
  const pl = r.plan;
  assert.ok(pl && pl.safe && pl.tree, 'plan has safe line and tree');
  const top = Math.max(...r.maximin.filter((x) => !x.bound).map((x) => x.worst));
  assert.ok(pl.safe.guar >= top - 0.0051, 'safe move has the best guarantee');
  assert.ok(pl.safe.line.length >= 1 && pl.safe.line[0].after, 'safe line has HP after turn');
  assert.ok(pl.tree.replies.length >= 1 && pl.tree.replies.length <= 3, 'tree: 1-3 replies');
  for (const x of pl.tree.replies) assert.ok(x.line && x.line.filter((l) => l.me).length <= 3, 'tree branch at most 3 turns');
  const ev = pl.tree.replies.reduce((a, x) => a + x.w * x.v, 0);
  assert.ok(Math.abs(ev - pl.tree.ev) < 1e-9, 'tree ev = weighted replies');
  console.log('plan: safe', S.describe(st, 'me', mj[pl.safe.i]), pl.safe.guar.toFixed(3), 'turns', pl.safe.line.length, '| tree', S.describe(st, 'me', mj[pl.tree.i]), pl.tree.replies.map((x) => `${S.describe(st, 'opp', oj[x.j])} ${(x.w * 100).toFixed(0)}% -> ${x.v.toFixed(2)}`).join(' / '));
  // user-picked replies
  const pick = [r.cols[r.cols.length - 1]];
  const p2 = S.planTree(st, mj, oj, r, r.ctx, { replies: pick, treeOnly: true, ms: 5000 });
  assert.ok(!p2.safe && p2.tree.replies.length === 1 && p2.tree.replies[0].j === pick[0], 'tree for picked reply');
  console.log('plan ok');
}
