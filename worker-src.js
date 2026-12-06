// ---------- Solver worker: runs the exact endgame search off the page's main thread ----------
let C = null, Dex = null, GEN = null;
/*LOGIC*/
/*CALCCORE*/
/*SOLVER*/
async function tryImport(urls) {
  let last;
  for (const u of urls) { try { return await import(u); } catch (e) { last = e; } }
  throw last;
}
const libsReady = (async () => {
  const cm = await tryImport(['https://cdn.jsdelivr.net/npm/@smogon/calc@0.11.0/+esm', 'https://cdn.jsdelivr.net/npm/@smogon/calc/+esm']);
  C = cm.calculate ? cm : (cm.default && cm.default.calculate ? cm.default : cm);
  const dm = await tryImport(['https://cdn.jsdelivr.net/npm/@pkmn/dex@latest/+esm', 'https://cdn.jsdelivr.net/npm/@pkmn/dex/+esm']);
  Dex = dm.Dex || (dm.default && (dm.default.Dex || dm.default));
  GEN = C.Generations.get(9);
})();
// ---- pool of helper workers (same code) for the parallel root (opt-in) ----
// Each helper keeps its own transposition table for the current position; rows stick to a helper (i % n) so
// its table keeps helping across depths; an idle helper takes work from the busiest queue.
let HELPER = null; // in a helper: { cw }
let POOL = null;   // in the main solver worker
let POOL_N = 0; // test override
function poolSize() {
  if (POOL_N) return POOL_N;
  const hc = (self.navigator && self.navigator.hardwareConcurrency) || 2;
  return Math.max(0, Math.min(6, hc - 1));
}
function getPool() {
  const n = poolSize();
  if (n < 2 || typeof Worker === 'undefined') return null;
  if (POOL && POOL.n === n && !POOL.broken) return POOL;
  const ws = [];
  for (let k = 0; k < n; k++) ws.push(new Worker(self.location.href, { type: 'module' }));
  const pool = { n, ws, seq: 0, waits: new Map(), broken: false };
  ws.forEach((w) => {
    w.onmessage = (ev) => { const f = pool.waits.get(ev.data.id); if (f) { pool.waits.delete(ev.data.id); f(ev.data); } };
    w.onerror = () => { pool.broken = true; for (const f of pool.waits.values()) f({ error: 'helper error' }); pool.waits.clear(); };
  });
  POOL = pool;
  return pool;
}
const pcall = (pool, w, msg) => new Promise((res) => { const id = ++pool.seq; pool.waits.set(id, res); w.postMessage({ ...msg, id }); });
async function poolFor(m) {
  const pool = getPool();
  if (!pool) return null;
  const init = Promise.all(pool.ws.map((w) => pcall(pool, w, { type: 'pinit', st: m.st, mine: m.mine, theirs: m.theirs, ctx: m.ctx, reg: m.reg })));
  const ok = await Promise.race([init.then((rs) => rs.every((r) => r && r.ok)), new Promise((res) => setTimeout(() => res(false), 30000))]);
  if (!ok) { pool.broken = true; return null; }
  const n = pool.n;
  return {
    size: n,
    cells: (d, pairs, deadline, onDone) => new Promise((resolve, reject) => {
      const out = new Array(pairs.length), qs = pool.ws.map(() => []);
      pairs.forEach(([i], k) => qs[i % n].push(k));
      let left = pairs.length, fin = 0, failed = false;
      const next = (wi) => {
        let q = qs[wi];
        if (!q.length) q = qs.reduce((a, b) => (b.length > a.length ? b : a));
        if (!q.length || failed) return;
        const k = q.shift(); const [i, j] = pairs[k];
        pcall(pool, pool.ws[wi], { type: 'pcell', i, j, d, deadline }).then((r) => {
          if (r.error) { failed = true; reject(new Error(r.error)); return; }
          out[k] = r.r; fin++; if (onDone) onDone(fin);
          if (--left === 0) resolve(out); else next(wi);
        });
      };
      pool.ws.forEach((_, wi) => next(wi));
    }),
    line: (i, j, depth, ms) => pcall(pool, pool.ws[i % n], { type: 'pline', i, j, depth, ms }).then((r) => (r.error ? null : r.r)),
  };
}
self.onmessage = async (e) => {
  const m = e.data;
  // helper side
  if (m.type === 'pinit' || m.type === 'pcell' || m.type === 'pline') {
    try {
      await libsReady;
      if (m.type === 'pinit') { HELPER = { cw: S.makeCellWorker(m.st, m.mine, m.theirs, { ...m.ctx, dmg: makeDmg(m.reg) }) }; self.postMessage({ id: m.id, ok: true }); }
      else if (!HELPER) self.postMessage({ id: m.id, error: 'not initialized' });
      else if (m.type === 'pcell') self.postMessage({ id: m.id, r: HELPER.cw.cell(m.i, m.j, m.d, m.deadline) });
      else self.postMessage({ id: m.id, r: HELPER.cw.line(m.i, m.j, m.depth, m.ms) });
    } catch (err) { self.postMessage({ id: m.id, error: String((err && err.message) || err) }); }
    return;
  }
  try {
    await libsReady;
    if (m.type === 'endgame') {
      const dmg = makeDmg(m.reg);
      let last = 0;
      const onProgress = (d, a, n, phase) => { const t = Date.now(); if (t - last > 150 || a === n) { last = t; self.postMessage({ type: 'progress', id: m.id, d, a, n, phase }); } };
      const ser = (r) => (r ? { d: r.d, rows: [...r.rows], cols: r.cols, eqY: r.eqY, eqX: r.eqX || null, value: r.value, lo: r.lo, hi: r.hi, err: r.err, solved: r.solved, full: r.full, sims: r.sims, line: r.line || null, lineFrom: r.lineFrom, maximin: r.maximin || null, maximinPartial: !!r.maximinPartial, plan: r.plan || null, worker: true, par: r.par || 0 } : null);
      const xo = m.xopts || {};
      const opts = { maximin: !!xo.maximin, untilFull: !!xo.untilFull, line: xo.line !== false };
      // partial results during a parallel run are posted the same way
      if (xo.partial) opts.onDepth = (b) => self.postMessage({ type: 'partial', id: m.id, result: ser(b) });
      let r = null, par = 0;
      if (xo.par) {
        if (xo.parN) POOL_N = xo.parN;
        const t0 = Date.now();
        try {
          const pool = await poolFor(m);
          if (pool) { par = pool.size; r = await S.endgameExactPar(m.st, m.mine, m.theirs, { ...m.ctx, dmg }, Math.max(1000, m.budgetMs - (Date.now() - t0)), onProgress, m.must, m.allRows, opts, pool); }
        } catch (err) { r = null; par = 0; if (POOL) POOL.broken = true; }
        if (!r) par = 0;
        if (!par) m.budgetMs = Math.max(1000, m.budgetMs - (Date.now() - t0));
      }
      if (!par) r = S.endgameExact(m.st, m.mine, m.theirs, { ...m.ctx, dmg }, m.budgetMs, onProgress, m.must, m.allRows, opts);
      const out = ser(r); if (out) out.par = par;
      self.postMessage({ type: 'done', id: m.id, result: out });
    } else if (m.type === 'tree') {
      // tree for the replies the user picked, from a finished search result (fresh tables)
      const ctx = { ...m.ctx, dmg: makeDmg(m.reg), exact: true, memo: new Map(), supp: new Map(), rollMemo: new Map(), open: false, cut: false, nodes: 0, sims: 0, deadline: 0, K0: 3, brK: 6, Dinner: m.ctx.Dinner == null ? 1 : m.ctx.Dinner };
      const plan = S.planTree(m.st, m.mine, m.theirs, { ...m.b, rows: new Map(m.b.rows) }, ctx, { replies: m.replies, treeOnly: true, ms: m.ms });
      self.postMessage({ type: 'done', id: m.id, result: plan });
    } else self.postMessage({ type: 'done', id: m.id, result: { error: 'unknown job' } });
  } catch (err) {
    self.postMessage({ type: 'done', id: m.id, result: { error: String((err && err.message) || err) } });
  }
};
