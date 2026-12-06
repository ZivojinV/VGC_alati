// Parallel root on a real suite position (real calc), N worker_threads vs sequential, same time budget.
//   node truth/par-real.mjs g:17 [ms] [workers]
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import { loadApp } from '../tools/app-node.mjs';
import { buildSuite, materialize } from '../endgame/suite.mjs';

function setup(id) {
  const A = loadApp(), { S } = A;
  const e = buildSuite(A).find((x) => x.id === id);
  const { st, reg } = materialize(A, e);
  const dmg = A.makeDmg(reg), cfg = A.solverCfg();
  const mine = S.jointActions(st, 'me', { dmg, predictSwitch: false }), theirs = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
  const ctx = { dmg, W: cfg.W, keys: cfg.keys, P: cfg.P, blend: 0.5, K: 6, base: S.score(st, cfg.W, cfg.keys), nodes: 0, sims: 0, deadline: 0, Droot: 2, Dinner: 1, win: true, Eroot: 1, Einner: 0 };
  return { S, st, mine, theirs, ctx };
}

if (!isMainThread) {
  const { S, st, mine, theirs, ctx } = setup(workerData.id);
  const cw = S.makeCellWorker(st, mine, theirs, ctx);
  parentPort.postMessage({ ready: true });
  parentPort.on('message', (m) => { parentPort.postMessage({ id: m.id, r: cw.cell(m.i, m.j, m.d, m.deadline) }); });
} else {
  const id = process.argv[2] || 'g:17', ms = +(process.argv[3] || 60000), N = +(process.argv[4] || 10);
  const { S, st, mine, theirs, ctx } = setup(id);
  const fmt = (x, t0) => `d${x.d} ${Date.now() - t0}ms v=${x.value.toFixed(4)} [${(x.lo ?? 0).toFixed(3)}, ${(x.hi ?? 1).toFixed(3)}]${x.full ? ' SOLVED' : ''}`;
  if (N === 0) {
    const t0 = Date.now();
    S.endgameExact(st, mine, theirs, ctx, ms, null, {}, false, { maximin: true, untilFull: true, line: false, noLines: true, onDepth: (x) => console.log('SEQ', fmt(x, t0)) });
    process.exit(0);
  }
  const ws = []; let ready = 0;
  await new Promise((res) => { for (let k = 0; k < N; k++) { const w = new Worker(new URL(import.meta.url), { workerData: { id }, resourceLimits: { maxOldGenerationSizeMb: 2500 } }); w.once('message', () => { if (++ready === N) res(); }); ws.push(w); } });
  // simple pool: a queue of cells, each free worker takes the next one
  let seq = 0;
  const pool = {
    size: N,
    cells(d, pairs, deadline, onDone) {
      return new Promise((resolve) => {
        const out = new Array(pairs.length); let next = 0, done = 0;
        const give = (w) => {
          if (next >= pairs.length) return;
          const n = next++, [i, j] = pairs[n], mid = ++seq;
          const h = (m) => { if (m.id !== mid) return; w.off('message', h); out[n] = m.r; done++; if (onDone) onDone(done); if (done === pairs.length) resolve(out); else give(w); };
          w.on('message', h); w.postMessage({ id: mid, i, j, d, deadline });
        };
        for (const w of ws) give(w);
      });
    },
    line: async () => null,
  };
  const t0 = Date.now();
  await S.endgameExactPar(st, mine, theirs, ctx, ms, null, {}, false, { maximin: true, untilFull: true, line: false, noLines: true, onDepth: (x) => console.log(`PAR${N}`, fmt(x, t0)) }, pool);
  for (const w of ws) w.terminate();
}
