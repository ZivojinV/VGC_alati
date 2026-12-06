// Per-depth search statistics: nodes, cells per node, oracle set size, sims per cell (node truth/node-stats.mjs g:17 30000)
import { loadApp } from '../tools/app-node.mjs';
import { buildSuite, materialize } from '../endgame/suite.mjs';
const id = process.argv[2] || 'g:17', ms = +(process.argv[3] || 30000);
const A = loadApp(), { S } = A;
const e = buildSuite(A).find((x) => x.id === id);
const { st, reg } = materialize(A, e);
const dmg = A.makeDmg(reg), cfg = A.solverCfg();
const mine = S.jointActions(st, 'me', { dmg, predictSwitch: false }), theirs = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
const ctx = { dmg, W: cfg.W, keys: cfg.keys, P: cfg.P, blend: 0.5, K: 6, base: S.score(st, cfg.W, cfg.keys), nodes: 0, sims: 0, deadline: 0, Droot: 2, Dinner: 1, win: true, Eroot: 1, Einner: 0, qOne: !!process.env.QONE };
const T0 = Date.now();
S.endgameExact(st, mine, theirs, ctx, ms, null, {}, false, { maximin: true, untilFull: true, line: false, noLines: true, onDepth: (x) => { const c = x.ctx; console.log(`d${x.d} ${Date.now() - T0}ms v=${x.value.toFixed(4)} err=${x.err.toFixed(3)} nodes=${c.nodes} hits=${c.hits || 0} DOnodes=${c.doNodes || 0} R+C/node=${((c.doRows || 0) / (c.doNodes || 1)).toFixed(1)} cells=${c.cells || 0} cells/node=${((c.cells || 0) / (c.doNodes || 1)).toFixed(1)} sims=${c.sims} rolloutSims=${c.rsims || 0} qsims=${c.qsims || 0}`); } });
