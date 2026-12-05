// Which states stay open at the depth limit (why a small endgame is not "solved to the end")
//   node truth/diag-open.mjs g:1 [ms] [showDepth]
import { loadApp } from '../tools/app-node.mjs';
import { buildSuite, materialize } from '../endgame/suite.mjs';
const id = process.argv[2] || 'g:1', ms = +(process.argv[3] || 20000), showD = +(process.argv[4] || 0);
const A = loadApp(), { S } = A;
const e = buildSuite(A).find((x) => x.id === id);
const { st, reg } = materialize(A, e);
const dmg = A.makeDmg(reg), cfg = A.solverCfg();
const mon = (m) => `${m.side}:${m.name} ${m.hp.toFixed(1)}%${m.status ? ' ' + m.status : ''}${m.item && !m.itemGone ? ' @' + m.item : ''}${m.protectedLast ? ' PL' : ''}${Object.entries(m.boosts || {}).filter(([, v]) => v).map(([k, v]) => ` ${k}${v > 0 ? '+' : ''}${v}`).join('')}`;
const show = (s) => Object.values(s.mons).filter((m) => m.hp > 0).map(mon).join(' | ') + ` || w=${s.weather}${s.weatherLeft || ''} t=${s.terrain}${s.terrainLeft || ''} tr=${s.trLeft}`;
console.log(id);
for (const m of Object.values(st.mons).filter((m) => m.hp > 0)) console.log('  ' + mon(m), '[' + m.moves.map((x) => x.name).join('/') + ']', m.ability || '');
const mine = S.jointActions(st, 'me', { dmg, predictSwitch: false }), theirs = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
let opens = new Map();
const ctx = { dmg, W: cfg.W, keys: cfg.keys, P: cfg.P, blend: cfg.P.blend ?? S.DEFAULT_P.blend, K: 6, base: S.score(st, cfg.W, cfg.keys), nodes: 0, sims: 0, deadline: 0, Droot: 2, Dinner: 1, win: true, Eroot: 1, Einner: 0,
  onOpen: (s) => { const k = show(s); opens.set(k, (opens.get(k) || 0) + 1); } };
const T0 = Date.now();
const b = S.endgameExact(st, mine, theirs, ctx, ms, null, {}, false, { maximin: !!process.env.MM, untilFull: true, onDepth: (x) => {
  console.log('d', x.d, 'ms', Date.now() - T0, 'v', x.value.toFixed(4), 'full', x.full, 'err', +x.err.toFixed(5), 'new open leaves', opens.size);
  if (x.d === showD) console.log([...opens.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([k, n]) => '   ' + n + '  ' + k).join('\n'));
  opens = new Map();
} });
console.log('final d', b && b.d, b && b.value, 'err', b && b.err);
