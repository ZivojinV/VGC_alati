// Solve one position from truth/positions.json with iterative deepening and print one JSON line per depth
// (value with best play, guaranteed value of the safe move, solved to the end or not, time, simulations).
// node truth/solve-one.mjs <index> <budgetMs>
import { V, setup, positions } from './lib.mjs';
const [idx, budget] = [+process.argv[2], +(process.argv[3] || 60000)];
const pos = positions()[idx];
const { st, mine, theirs, ctx } = setup(pos);
const t0 = Date.now();
const emit = (o) => process.stdout.write(JSON.stringify({ idx, file: pos.file, N: pos.N, size: pos.size, won: pos.won, opts: [mine.length, theirs.length], ...o }) + '\n');
const r = V.S.endgameExact(st, mine, theirs, ctx, budget, null, {}, false, {
  maximin: true, untilFull: true, line: false, noLines: true,
  onDepth: (b) => emit({ d: b.d, value: b.value, guar: b.maximin && b.maximin.length ? Math.max(...b.maximin.filter((m) => !m.bound).map((m) => m.worst)) : null, full: !!b.full, ms: Date.now() - t0, sims: b.sims, mem: Math.round(process.memoryUsage().heapUsed / 1e6) }),
});
emit({ final: true, d: r ? r.d : 0, full: !!(r && r.full), ms: Date.now() - t0 });
