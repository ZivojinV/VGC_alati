// compare several of my moves in one replay turn: chance vs his equilibrium, guarantee, and his worst replies
// node truth/rows.mjs <replay text> <turn> <ms> "<my move 1>" "<my move 2>" ...   (no moves: list all my moves)
import fs from 'fs';
import { loadApp } from '../tools/app-node.mjs';
const [g, N, ms, ...want] = process.argv.slice(2);
const A = loadApp(), { S } = A;
const f = fs.readdirSync('replays').find((x) => x.includes(g));
const { rp, me } = A.load(fs.readFileSync('replays/' + f, 'utf8'), 'zileu');
const { st, reg } = A.buildSolverState(rp, +N, me);
const dmg = A.makeDmg(reg), cfg = A.solverCfg();
const mine = S.jointActions(st, 'me', { dmg, predictSwitch: false }), theirs = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
if (!want.length) { mine.forEach((j) => console.log(S.describe(st, 'me', j))); process.exit(0); }
const ctx = { dmg, W: cfg.W, keys: cfg.keys, P: cfg.P, blend: cfg.P.blend ?? S.DEFAULT_P.blend, K: 6, base: S.score(st, cfg.W, cfg.keys), nodes: 0, sims: 0, deadline: 0, Droot: 2, Dinner: 1, win: true, Eroot: cfg.W.sporedneDubina ?? 1, Einner: 0, capScale: 4 };
const idx = want.map((w) => { const i = mine.findIndex((j) => S.describe(st, 'me', j) === w); if (i < 0) console.log('NEMA:', w); return i; }).filter((i) => i >= 0);
const b = S.endgameExact(st, mine, theirs, ctx, +ms, null, { mine: idx }, false, { maximin: true, line: false, noLines: true, maximinRows: 30 });
const p = (v) => Math.round(v * 100) + '%';
console.log(`dubina ${b.d}, vrednost pozicije ${p(b.value)}`);
for (const i of idx) {
  const row = b.rows.get(i); const eq = row ? row.reduce((a, w, k) => a + w * b.eqY[k], 0) : null;
  const mm = b.maximin.find((m) => m.i === i);
  console.log(`\n${S.describe(st, 'me', mine[i])}: šansa ${eq == null ? '?' : p(eq)}, garantovano ${mm ? (mm.bound ? '≤' : '') + p(mm.worst) : '?'}`);
  for (const [j, v] of (mm ? mm.per.slice(0, 4) : [])) console.log(`   ${p(v)}  ako on: ${S.describe(st, 'opp', theirs[j])}`);
}
