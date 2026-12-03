import fs from 'fs';
const [dir, g, ...Ns] = process.argv.slice(2);
const f = fs.readdirSync(dir).find((x) => x.includes(g) && x.endsWith('.json'));
const d = JSON.parse(fs.readFileSync(dir + '/' + f, 'utf8'));
const p = (v) => (v == null ? '-' : Math.round(v * 100));
for (const N of Ns) {
  const t = d.turns[N];
  console.log(`\n=== ${g} T${N} ${t.size} d${t.d} val ${p(t.value)} opts ${t.mine}x${t.theirs}`);
  console.log('field', JSON.stringify(t.field));
  console.log('me played:', t.myLog.join(' | '));
  console.log('opp played:', t.oppLog.join(' | '));
  console.log('maximin:', t.maximin.slice(0, 6).map((m) => `${m.desc} g${p(m.guar)}${m.bound ? '≤' : ''} eq${p(m.eq)}`).join(' || '));
  console.log('my:', JSON.stringify(t.my), 'eqOpp:', t.eqOpp.slice(0, 4).map(([a, b]) => `${a} ${p(b)}`).join(' / '));
  const L = (line) => (line || []).slice(0, 3).map((l) => l.end != null ? `END ${l.end}` : `[${l.me} | ${l.opp}] ${(l.log || []).join('; ')} => ${(l.after || []).map((s) => s.filter((m) => m.hp > 0).map((m) => `${m.name} ${m.hp}`).join(',')).join(' vs ')}`).join('\n   ');
  console.log('safeLine:\n   ' + L(t.safeLine));
  if (t.inferred?.length) console.log('inferred:', t.inferred.map((s) => s.split(':')[0] + ':' + s.split('·')[0].split(':')[1]).join(' ; '));
}
