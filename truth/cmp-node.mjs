// check: positions built in Node (tools/app-node.mjs) = positions built in the browser (truth/positions.json)
import fs from 'fs';
import { loadApp } from '../tools/app-node.mjs';
const A = loadApp();
const pos = JSON.parse(fs.readFileSync('truth/positions.json', 'utf8'));
let same = 0, diff = 0;
for (const p of pos) {
  if (p.error) continue;
  const lr = A.load(fs.readFileSync('replays/' + p.file, 'utf8'), 'zileu');
  const b = A.buildSolverState(lr.rp, p.N, p.me);
  const a = JSON.stringify(b.st), c = JSON.stringify(p.st);
  const r1 = JSON.stringify(A.regForWorker(b.reg)), r2 = JSON.stringify(p.reg);
  if (a === c && r1 === r2) { same++; (globalThis.F = globalThis.F || {})[p.file] = (F[p.file] || "") + "="; } else { (globalThis.F = globalThis.F || {})[p.file] = (F[p.file] || "") + "x"; diff++; if (diff < 4) { const [x, y] = a !== c ? [a, c] : [r1, r2]; let k = 0; while (x[k] === y[k]) k++; console.log(p.file, p.N, a !== c ? 'st' : 'reg', x.slice(k - 100, k + 60), '\n  vs', y.slice(k - 100, k + 60)); } }
}
console.log(globalThis.F); console.log({ same, diff });
