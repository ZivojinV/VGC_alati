// Indeedee alone after the self-KO (worst case: he KOs both of mine): is it really a win?
import { loadApp } from '../tools/app-node.mjs';
const A = loadApp(), { S } = A;
const mine = (n) => A.team.find((t) => t.set.species.startsWith(n)).set, meta = (n) => A.meta.find((t) => t.set.species === n).set;
A.PZ.mons = []; A.PZ.seq = 100;
A.PZ.field = { ...A.pzEmptyField(), weather: 'Sand', weatherLeft: 2, terrain: 'Psychic', terrainLeft: 5 };
A.PZ.field.sides.me.canMega = false; A.PZ.field.sides.opp.canMega = false;
A.PZ.mons.push(A.pzEntry(mine('Indeedee'), 'me', 'a', { hp: 100 }));
A.PZ.mons.push(A.pzEntry(meta('Staraptor-Mega'), 'opp', 'a', { hp: +(process.argv[2] || 70), megaNow: true, boosts: { def: 1, spd: 1 } }));
A.PZ.mons.push(A.pzEntry(meta('Rillaboom'), 'opp', 'b', { hp: +(process.argv[3] || 50) }));
const { st, reg } = A.pzBuild(); const dmg = A.makeDmg(reg), cfg = A.solverCfg();
for (const m of Object.values(st.mons)) console.log(m.side, m.name, m.hp, 'spe', S.speedOf(st, m), m.item, m.ability);
const mj = S.jointActions(st, 'me', { dmg, predictSwitch: false }), oj = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
const ctx = { dmg, W: cfg.W, keys: cfg.keys, P: cfg.P, blend: 0.5, K: 6, base: S.score(st, cfg.W, cfg.keys), nodes: 0, sims: 0, deadline: 0, Droot: 2, Dinner: 1, win: true, Eroot: 1, Einner: 0 };
const b = S.endgameExact(st, mj, oj, ctx, 60000, null, {}, false, { maximin: true, untilFull: true, lineMs: 10000 });
console.log('depth', b.d, 'full', b.full, 'value', b.value.toFixed(3), 'guar', Math.max(...b.maximin.filter((m) => !m.bound).map((m) => m.worst)).toFixed(3));
for (const l of b.line || []) console.log(l.end != null ? 'END ' + l.end : `${l.me} | ${l.opp} :: ${(l.log || []).join('; ')}`);
