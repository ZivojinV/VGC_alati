// one turn of a replay position: my move vs his move, every outcome with probability, log and HP after
// node truth/turn.mjs <replay text> <turn> "<my move>" "<his move>"
import fs from 'fs';
import { loadApp } from '../tools/app-node.mjs';
const [g, N, myW, oppW] = process.argv.slice(2);
const A = loadApp(), { S } = A;
const f = fs.readdirSync('replays').find((x) => x.includes(g));
const { rp, me } = A.load(fs.readFileSync('replays/' + f, 'utf8'), 'zileu');
const { st, reg } = A.buildSolverState(rp, +N, me);
const dmg = A.makeDmg(reg), cfg = A.solverCfg();
const mine = S.jointActions(st, 'me', { dmg, predictSwitch: false }), theirs = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
const mj = mine.find((j) => S.describe(st, 'me', j) === myW), oj = theirs.find((j) => S.describe(st, 'opp', j) === oppW);
if (!mj || !oj) { console.log('nema poteza', !!mj, !!oj); process.exit(1); }
for (const k in st.mons) { const m = st.mons[k]; if (m.hp > 0) console.log(m.side, m.name, m.hp + '%', m.item, 'brzina', S.speedOf(st, m)); }
const ctx = { dmg, W: cfg.W, keys: cfg.keys, P: cfg.P, base: S.score(st, cfg.W, cfg.keys), win: true };
for (const o of S.outcomes(st, mj, oj, dmg, 3, ctx, 2)) {
  const r = S.simulate(st, mj, oj, dmg, o.miss || null, true, o.tape || null);
  const hp = Object.values(o.st.mons).filter((m) => m.hp > 0).map((m) => `${m.name} ${Math.round(m.hp)}`).join(', ');
  console.log(`\n${Math.round(o.p * 100)}% ${(o.ev || []).join(', ')} → ${hp}`);
  if (r && r.log) console.log('   ' + r.log.join(' · '));
}
