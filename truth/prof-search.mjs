// CPU profile of the endgame search only (app load excluded): node truth/prof-search.mjs g:17 [ms]
import { Session } from 'inspector/promises';
import fs from 'fs';
import { loadApp } from '../tools/app-node.mjs';
import { buildSuite, materialize } from '../endgame/suite.mjs';
const id = process.argv[2] || 'g:17', ms = +(process.argv[3] || 40000);
const A = loadApp(), { S } = A;
const e = buildSuite(A).find((x) => x.id === id);
const { st, reg } = materialize(A, e);
const dmg0 = A.makeDmg(reg), cfg = A.solverCfg();
let calls = 0; const dmg = (o) => { calls++; return dmg0(o); };
const mine = S.jointActions(st, 'me', { dmg, predictSwitch: false }), theirs = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
console.log(id, 'options', mine.length, 'x', theirs.length);
const ctx = { dmg, W: cfg.W, keys: cfg.keys, P: cfg.P, blend: cfg.P.blend ?? S.DEFAULT_P.blend, K: 6, base: S.score(st, cfg.W, cfg.keys), nodes: 0, sims: 0, deadline: 0, Droot: 2, Dinner: 1, win: true, Eroot: 1, Einner: 0, noRollout: !!process.env.NOROLL };
const s = new Session(); s.connect(); await s.post('Profiler.enable'); await s.post('Profiler.start');
const T0 = Date.now();
S.endgameExact(st, mine, theirs, ctx, ms, null, {}, false, { maximin: true, untilFull: true, line: false, noLines: true, onDepth: (x) => console.log('d', x.d, 'ms', Date.now() - T0, 'v', x.value.toFixed(4), 'err', +x.err.toFixed(4), 'nodes', x.ctx.nodes, 'sims', x.ctx.sims, 'hits', x.ctx.hits || 0, 'dmg calls', calls) });
const { profile: p } = await s.post('Profiler.stop');
const dt = p.timeDeltas, idx = new Map(p.nodes.map((n) => [n.id, n])), cnt = new Map();
p.samples.forEach((x, i) => cnt.set(x, (cnt.get(x) || 0) + (dt[i] || 0)));
const parent = new Map(); for (const n of p.nodes) for (const c of n.children || []) parent.set(c, n.id);
const self = new Map(), inc = new Map();
for (const [nid, t] of cnt) {
  const n = idx.get(nid); const k = n.callFrame.functionName + ':' + n.callFrame.lineNumber; self.set(k, (self.get(k) || 0) + t);
  let x = nid; const seen = new Set(); while (x != null) { const m = idx.get(x); const f = m.callFrame.functionName; if (!seen.has(f)) { seen.add(f); inc.set(f, (inc.get(f) || 0) + t); } x = parent.get(x); }
}
const tot = [...self.values()].reduce((a, b) => a + b, 0);
console.log('--- self'); console.log([...self.entries()].sort((a, b) => b[1] - a[1]).slice(0, 18).map(([k, t]) => (100 * t / tot).toFixed(1) + '% ' + k).join('\n'));
console.log('--- inclusive'); console.log(['simulate', 'clone', 'execMove', 'outcomes', 'calcWith', 'calculate', 'rolloutVal', 'winLeaf', 'score', 'solveLP', 'lpVal', 'stateKey', 'jointActions', 'monActions', 'topK', 'evalCell', 'gameValue', 'solveNash', 'replOptions', 'applyRepl', 'speedAdv', 'branches'].map((k) => k + ' ' + (100 * (inc.get(k) || 0) / tot).toFixed(1) + '%').join('\n'));
