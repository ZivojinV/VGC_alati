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
self.onmessage = async (e) => {
  const m = e.data;
  try {
    await libsReady;
    if (m.type === 'endgame') {
      const dmg = makeDmg(m.reg);
      let last = 0;
      const onProgress = (d, a, n, phase) => { const t = Date.now(); if (t - last > 150 || a === n) { last = t; self.postMessage({ type: 'progress', id: m.id, d, a, n, phase }); } };
      const ser = (r) => (r ? { d: r.d, rows: [...r.rows], cols: r.cols, eqY: r.eqY, value: r.value, solved: r.solved, full: r.full, sims: r.sims, line: r.line || null, lineFrom: r.lineFrom, maximin: r.maximin || null, mmLine: r.mmLine || null, worker: true } : null);
      const xo = m.xopts || {};
      const opts = { maximin: !!xo.maximin, untilFull: !!xo.untilFull, line: xo.line !== false };
      if (xo.partial) opts.onDepth = (b) => self.postMessage({ type: 'partial', id: m.id, result: ser(b) });
      const r = S.endgameExact(m.st, m.mine, m.theirs, { ...m.ctx, dmg }, m.budgetMs, onProgress, m.must, m.allRows, opts);
      self.postMessage({ type: 'done', id: m.id, result: ser(r) });
    } else self.postMessage({ type: 'done', id: m.id, result: { error: 'unknown job' } });
  } catch (err) {
    self.postMessage({ type: 'done', id: m.id, result: { error: String((err && err.message) || err) } });
  }
};
