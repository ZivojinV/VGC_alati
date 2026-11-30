import fs from 'fs';
const src = fs.readFileSync('logic.js','utf8') + fs.readFileSync('replay.js','utf8');
const { R } = new Function(src + '\nreturn {L, R};')();
for (const f of fs.readdirSync('/mnt/user-data/uploads/Downloads')) {
  const rp = R.parse(fs.readFileSync('/mnt/user-data/uploads/Downloads/' + f, 'utf8'));
  const me = rp.players.p1 === 'zileu' ? 'p1' : 'p2';
  console.log('\n=====', f, '| me', me, '| turns', rp.turns.length - 1, '| winner', rp.winner, '| errors', rp.errors.length);
  const S = R.summary(rp, me); console.log(JSON.stringify({ leads: S.leads, ko: S.ko, left: S.left, unused: S.unused }));
  for (const h of R.hints(rp, me)) console.log(`  T${h.turn} [${h.cat}] ${h.text}`);
  const hits = rp.turns.flatMap((t) => t.events.filter((e) => e.t === 'move' && e.hits.length).map((e) => `T${t.n} ${e.species} ${e.move} -> ${e.hits.map((h) => `${h.species} ${h.before}->${h.after}${h.exact ? 'x' : ''}${h.crit ? ' crit' : ''}`).join(', ')} | w=${e.ctx.weather} t=${e.ctx.terrain} spread=${e.spread ? e.spread.length : 0} boosts=${JSON.stringify(e.atk.boosts)}`));
  console.log(hits.slice(0, 40).join('\n'));
  if (rp.errors.length) console.log(rp.errors);
}
