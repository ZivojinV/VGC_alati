// probe one replay turn: value of each of his replies against one of my moves, and the position after
import fs from 'fs';
import { loadApp } from '../tools/app-node.mjs';
const [g, N, myText, ms] = [process.argv[2], +process.argv[3], process.argv[4], +(process.argv[5] || 30000)];
const A = loadApp(), { S } = A;
const f = fs.readdirSync('replays').find((x) => x.includes(g));
const { rp, me } = A.load(fs.readFileSync('replays/' + f, 'utf8'), 'zileu');
const { st, reg } = A.buildSolverState(rp, N, me);
const dmg = A.makeDmg(reg), cfg = A.solverCfg();
const mine = S.jointActions(st, 'me', { dmg, predictSwitch: false }), theirs = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
const ctx = { dmg, W: cfg.W, keys: cfg.keys, P: cfg.P, blend: cfg.P.blend ?? S.DEFAULT_P.blend, K: 6, base: S.score(st, cfg.W, cfg.keys), nodes: 0, sims: 0, deadline: 0, Droot: 2, Dinner: 1, win: true, Eroot: cfg.W.sporedneDubina ?? 1, Einner: 0 };
console.log('terrain', st.terrain, st.terrainLeft, 'weather', st.weather, st.weatherLeft);
for (const k in st.mons) { const m = st.mons[k]; if (m.hp > 0) console.log(m.side, m.name, m.hp, m.item, m.ability, m.moves.map((x) => x.name).join('/'), JSON.stringify(m.boosts)); }
const i = mine.findIndex((j) => S.describe(st, 'me', j) === myText);
const b = S.endgameExact(st, mine, theirs, ctx, ms, null, { mine: [i] }, false, { maximin: true, line: false, noLines: true });
const mm = b.maximin.find((m) => m.i === i);
console.log('depth', b.d, 'value', b.value.toFixed(3), 'row', myText, 'worst', mm && mm.worst.toFixed(3));
for (const [j, v] of (mm ? mm.per : [])) console.log('  ', v.toFixed(3), S.describe(st, 'opp', theirs[j]));
