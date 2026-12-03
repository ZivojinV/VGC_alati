import fs from 'fs';
const dir = process.argv[2] || 'results';
const short = (f) => f.replace(/^Gen9ChampionsVGC2026RegMCBo3-2026-/, '').replace(/\.json$/, '');
const all = [];
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
  const d = JSON.parse(fs.readFileSync(dir + '/' + f, 'utf8'));
  const ts = Object.values(d.turns).filter((t) => !t.error && !t.skipped && t.d);
  console.log(`${short(f)} ${d.won ? 'WIN' : 'LOSS'} | ` + ts.map((t) => `T${t.N}:${Math.round(t.value * 100)}${t.d <= 1 ? '*' : ''}`).join(' '));
  for (const t of ts) all.push({ g: short(f), won: d.won, ...t });
}
const p = (v) => (v == null ? '-' : Math.round(v * 100));
console.log('\nTOP by max(eq diff, guar diff):');
all.map((t) => ({ t, k: Math.max(t.diff?.eq || 0, t.diff?.guar || 0) })).sort((a, b) => b.k - a.k).slice(0, 25).forEach(({ t }) =>
  console.log(`${t.g} T${t.N} ${t.size} d${t.d}${t.full ? 'F' : ''} val${p(t.value)} | my[${t.myDesc}] eq${p(t.my?.eq)} g${p(t.my?.guar)}${t.my?.guarIsBound ? '(≤)' : ''} | safe[${t.safe?.desc}] g${p(t.safe?.guar)} eq${p(t.safe?.eq)} | best[${t.best?.desc}] eq${p(t.best?.eq)} | Δeq ${p(t.diff?.eq)} Δg ${p(t.diff?.guar)} | opp[${t.oppDesc}]`));
console.log('\nunmatched my move:', all.filter((t) => t.myIdx < 0).map((t) => `${t.g} T${t.N}`).join(', '));
console.log('depth by size:', JSON.stringify(all.reduce((a, t) => { (a[t.size] = a[t.size] || []).push(t.d); return a; }, {})));
