// Like solve-one, but logs search progress (phase, counts) with timestamps to find where time goes.
import { V, setup, positions } from './lib.mjs';
const [idx, budget] = [+process.argv[2], +(process.argv[3] || 20000)];
const { st, mine, theirs, ctx } = setup(positions()[idx]);
const t0 = Date.now(); let last = 0, lastKey = '';
const r = V.S.endgameExact(st, mine, theirs, ctx, budget, (d, a, n, ph) => {
  const t = Date.now() - t0, key = d + ph;
  if (t - last > 3000 || key !== lastKey) { last = t; lastKey = key; console.log(`${(t / 1000).toFixed(1)}s d${d} ${ph || 'rows'} ${a}/${n}`); }
}, {}, false, { maximin: true, untilFull: true, line: false, noLines: true, onDepth: (b) => console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s depth ${b.d} done value ${b.value.toFixed(3)}`) });
console.log('end', ((Date.now() - t0) / 1000).toFixed(1), 's, depth', r && r.d);
