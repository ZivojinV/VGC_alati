// Endgame benchmark (step 0 of docs/endgame-plan.md): the fixed endgame set (endgame/suite.mjs), each position
// solved with iterative deepening up to a time limit, in parallel (worker_threads, one position per worker).
// Per class: how many were solved to the end, how long that took, and how deep the rest got.
//   node bench-endgame.mjs [--ms 120000] [--workers N] [--label base] [--only "≤2v2"] [--ids r:...,g:12] [--cap 1]
// Output: endgame/out-<label>.json (every position) and a summary table on stdout + endgame/out-<label>.md
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import fs from 'fs';
import os from 'os';
import { loadApp } from './tools/app-node.mjs';
import { buildSuite, materialize, classify } from './endgame/suite.mjs';

function args() {
  const a = process.argv.slice(2), o = { ms: 120000, workers: Math.max(1, os.cpus().length - 2), label: 'base', only: '', ids: null, cap: 1 };
  for (let k = 0; k < a.length; k++) {
    if (a[k] === '--ms') o.ms = +a[++k];
    else if (a[k] === '--workers') o.workers = +a[++k];
    else if (a[k] === '--label') o.label = a[++k];
    else if (a[k] === '--only') o.only = a[++k];
    else if (a[k] === '--ids') o.ids = a[++k].split(',');
    else if (a[k] === '--cap') o.cap = +a[++k];
  }
  return o;
}

async function main() {
  const o = args();
  const A = loadApp();
  let suite = buildSuite(A).map((e) => { const b = materialize(A, e); return { ...e, cls: classify(A, b.st, A.makeDmg(b.reg)) }; });
  if (o.only) suite = suite.filter((e) => e.cls === o.only);
  if (o.ids) suite = suite.filter((e) => o.ids.includes(e.id));
  const W = Math.min(o.workers, suite.length);
  console.log(`${suite.length} pozicija, ${W} workera, limit ${o.ms / 1000} s → najviše ~${Math.ceil((suite.length * o.ms) / W / 60000)} min`);
  const res = [];
  const t0 = Date.now();
  let next = 0;
  await new Promise((done) => {
    let running = 0;
    const spawn = () => {
      if (next >= suite.length) { if (!running) done(); return; }
      const e = suite[next++]; running++;
      const w = new Worker(new URL(import.meta.url), { workerData: { e, ms: o.ms, cap: o.cap }, resourceLimits: { maxOldGenerationSizeMb: 3000 } });
      let fin = false;
      const finish = (r) => {
        if (fin) return; fin = true; res.push({ id: e.id, cls: e.cls, ...r }); running--;
        process.stdout.write(`\r${res.length}/${suite.length}  (${Math.round((Date.now() - t0) / 60000)} min)   `);
        spawn();
      };
      w.on('message', (m) => finish(m));
      w.on('error', (err) => finish({ error: String(err && err.message || err) }));
      w.on('exit', (c) => finish({ error: `exit ${c}` }));
    };
    for (let k = 0; k < W; k++) spawn();
  });
  console.log();
  fs.mkdirSync('endgame', { recursive: true });
  res.sort((x, y) => (x.id < y.id ? -1 : 1));
  fs.writeFileSync(`endgame/out-${o.label}.json`, JSON.stringify({ ms: o.ms, cap: o.cap, date: new Date().toISOString(), res }, null, 1));
  const md = summary(res, o);
  fs.writeFileSync(`endgame/out-${o.label}.md`, md);
  console.log(md);
}

function summary(res, o) {
  const classes = ['≤2v2', '3v2/2v3', '3v3 low HP', '3v3', 'larger'];
  const med = (a) => { if (!a.length) return '–'; const s = a.slice().sort((x, y) => x - y); return s[Math.floor((s.length - 1) / 2)]; };
  const s = (ms) => (ms === '–' ? '–' : `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)} s`);
  let out = `Limit ${o.ms / 1000} s po poziciji, tabela ×${o.cap}\n\n| Klasa | Pozicija | Rešeno do kraja | Medijana do rešenja | Max do rešenja | Nerešene: dubina (medijana) | Greške |\n|---|---|---|---|---|---|---|\n`;
  for (const c of classes) {
    const r = res.filter((x) => x.cls === c);
    if (!r.length) continue;
    const ok = r.filter((x) => x.solved), open = r.filter((x) => !x.solved && !x.error);
    out += `| ${c} | ${r.length} | ${ok.length} (${Math.round((ok.length / r.length) * 100)}%) | ${s(med(ok.map((x) => x.msSolved)))} | ${ok.length ? s(Math.max(...ok.map((x) => x.msSolved))) : '–'} | ${open.length ? med(open.map((x) => x.d)) : '–'} | ${r.filter((x) => x.error).length} |\n`;
  }
  return out;
}

function work() {
  const { e, ms, cap } = workerData;
  try {
    const A = loadApp(), { S } = A;
    const { st, reg } = materialize(A, e);
    const dmg = A.makeDmg(reg), cfg = A.solverCfg();
    const mine = S.jointActions(st, 'me', { dmg, predictSwitch: false }), theirs = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
    const ctx = { dmg, W: cfg.W, keys: cfg.keys, P: cfg.P, blend: cfg.P.blend ?? S.DEFAULT_P.blend, K: 6, base: S.score(st, cfg.W, cfg.keys), nodes: 0, sims: 0, deadline: 0, Droot: 2, Dinner: 1, win: true, Eroot: cfg.W.sporedneDubina ?? 1, Einner: 0, capScale: cap };
    const t0 = Date.now(), depths = [];
    let msSolved = null;
    const b = S.endgameExact(st, mine, theirs, ctx, ms, null, {}, false, {
      maximin: true, untilFull: true, line: false, noLines: true,
      onDepth: (x) => { const t = Date.now() - t0; depths.push([x.d, +x.value.toFixed(4), t, !!x.full]); if (x.full && msSolved == null) msSolved = t; },
    });
    const guar = b && b.maximin ? Math.max(...b.maximin.filter((m) => !m.bound).map((m) => m.worst)) : null;
    const al = (sd) => Object.values(st.mons).filter((m) => m.side === sd && m.hp > 0).length;
    parentPort.postMessage({ size: `${al('me')}v${al('opp')}`, opts: [mine.length, theirs.length], solved: !!(b && b.full), msSolved, d: b ? b.d : 0, value: b ? +b.value.toFixed(4) : null, guar: guar == null ? null : +guar.toFixed(4), ms: Date.now() - t0, sims: b ? b.sims : 0, mem: Math.round(process.memoryUsage().heapUsed / 1e6), depths });
  } catch (err) { parentPort.postMessage({ error: String(err && err.stack || err).slice(0, 500) }); }
}

if (isMainThread) main(); else work();
