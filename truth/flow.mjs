import fs from 'fs';
const dir = process.argv[2] || 'results';
const p = (v) => (v == null ? '·' : String(Math.round(v * 100)));
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
  const d = JSON.parse(fs.readFileSync(dir + '/' + f, 'utf8'));
  const ts = Object.values(d.turns).filter((t) => t.d).sort((a, b) => a.N - b.N);
  console.log(f.replace(/^Gen9ChampionsVGC2026RegMCBo3-2026-/, '').replace('.json', ''), d.won ? 'W' : 'L');
  ts.forEach((t, k) => { const nx = ts[k + 1]; console.log(`  T${t.N} ${t.size} d${t.d} val ${p(t.value)} my ${p(t.my?.eq)} vsHis ${p(t.my?.vsActual)} next ${nx ? p(nx.value) : (d.won ? 'W' : 'L')} | Δeq ${p(t.diff?.eq)} Δg ${p(t.diff?.guar)}`); });
}
