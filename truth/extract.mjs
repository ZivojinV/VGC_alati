// Measuring stick, step 1: export every turn's position from the replays in replays/ exactly as the app reads
// them (real app in headless Chromium, real calc + dex from jsDelivr). Output: truth/positions.json
// Run from the repo root after `node build.mjs`: node truth/extract.mjs [nick]
import { chromium } from 'playwright';
import fs from 'fs';
const NICK = process.argv[2] || 'zileu';
const files = fs.readdirSync('replays').filter((f) => /\.html?$/i.test(f)).sort();
const b = await chromium.launch();
const page = await b.newPage();
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.route('http://app/**', (r) => r.fulfill({ contentType: 'text/html', body: fs.readFileSync('dist/index.html', 'utf8') }));
await page.goto('http://app/#replay');
await page.waitForFunction(() => /spreman/.test(document.getElementById('status').textContent), null, { timeout: 120000 });
const out = [];
for (const f of files) {
  const text = fs.readFileSync('replays/' + f, 'utf8');
  const rows = await page.evaluate(({ text, nick, f }) => {
    const { store, R, $, renderReplay, buildSolverState, regForWorker } = window.__vgc;
    store.set('useinferred', '1');
    $('r-nick').value = nick;
    $('r-input').value = R.extractLog(text);
    renderReplay();
    const { rp, me } = window.__vgc.lastReplay;
    const res = [];
    for (let N = 1; N < rp.turns.length; N++) {
      if (!rp.turns[N].start) continue;
      const bs = buildSolverState(rp, N, me);
      if (bs.error) { res.push({ file: f, N, error: bs.error }); continue; }
      const alive = (sd) => Object.values(bs.st.mons).filter((m) => m.side === sd && m.hp > 0).length;
      res.push({ file: f, N, me, players: rp.players, winner: rp.winner, won: rp.winner ? rp.winner === rp.players[me] : null, size: `${alive('me')}v${alive('opp')}`, st: bs.st, reg: regForWorker(bs.reg), missing: bs.missing || null });
    }
    return res;
  }, { text, nick: NICK, f });
  console.log(f, rows.length, 'turns', rows.map((r) => r.error ? 'ERR' : r.size).join(' '));
  out.push(...rows);
}
fs.writeFileSync('truth/positions.json', JSON.stringify(out));
console.log('positions', out.filter((r) => !r.error).length, 'errors', out.filter((r) => r.error).length, 'page errors', errs);
await b.close();
