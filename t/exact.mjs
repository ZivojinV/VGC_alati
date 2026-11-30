import fs from 'fs'; import assert from 'assert';
process.chdir('/home/claude/vgc');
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
const ctxOf = (st, extra) => ({ dmg, W: null, keys: null, P: {}, blend: 0, K: 999, base: S.score(st), nodes: 0, sims: 0, win: true, memo: new Map(), ...extra });
// brute force: full width everywhere, LP at every node
function brute(st, depth, ctx) {
  const t = S.terminal(st); if (t !== null) return t > 0 ? 1 : t < 0 ? 0 : 0.5;
  if (depth <= 0) return 1 / (1 + Math.exp(-1.6 * S.score(st, null, null)));
  const key = depth + '#' + S.stateKey(st); if (ctx.bm.has(key)) return ctx.bm.get(key);
  const mj = S.jointActions(st, 'me', { dmg, predictSwitch: false }), oj = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
  const A = mj.map((m) => oj.map((o) => S.outcomes(st, m, o, dmg, 1, null, 0).reduce((a, x) => a + x.p * brute(x.st, depth - 1, ctx), 0)));
  const v = S.solveLP(A).value; ctx.bm.set(key, v); return v;
}
const st = mk();
const mj = S.jointActions(st, 'me', { dmg, predictSwitch: false }), oj = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
console.log('joints', mj.length, oj.length);
for (const d of [1, 2, 3]) {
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
  for (const d of [1, 2, 3, 4]) { const ctx = ctxOf(st, { exact: true, Droot: 1, Eroot: 0, Dinner: 1, memo, supp, brK: +(process.env.BRK || 0) || undefined }); const r = S.solveRootExact(st, mj, oj, d, ctx); console.log(`ID depth ${d}: ${r.sol.value.toFixed(4)} cum ${Date.now() - t0} ms sims ${ctx.sims} open ${ctx.open}`); } }
console.log('exact ok');
