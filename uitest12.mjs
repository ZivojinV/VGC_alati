import { chromium } from 'playwright';
import fs from 'fs';
const b = await chromium.launch(); const page = await b.newPage(); const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.route('**/*', (r) => { const u = r.request().url();
  if (u.includes('@smogon/calc')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/calc.js','utf8') });
  if (u.includes('@pkmn/dex')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/dex.js','utf8') });
  if (u.startsWith('http://app/')) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync('dist/index.html','utf8') });
  return r.abort(); });
await page.setViewportSize({ width: 1400, height: 1800 });
await page.goto('http://app/#replay');
await page.waitForFunction(() => document.getElementById('status').textContent.includes('spreman'));
await page.fill('#r-nick', 'zileu'); await page.click('#r-go').catch(() => {});
await page.goto('http://app/#trening');
await page.setInputFiles('#tr-file', ['/mnt/user-data/uploads/Downloads/Gen9ChampionsVGC2026RegMCBo3-2026-11-14-racka-zileu.html', '/mnt/user-data/uploads/Downloads/Gen9ChampionsVGC2026RegMCBo3-2026-11-16-zileu-zerilulu.html']);
await page.waitForTimeout(400);
for (let k = 0; k < 3; k++) {
  if (k === 0) await page.click('#tr-start'); else await page.click('#tr-next');
  await page.waitForSelector('#tr-go');
  const head = (await page.textContent('#tr-puzzle .small.muted')).replace(/\s+/g, ' ').slice(0, 90);
  await page.click('#tr-go');
  await page.waitForSelector('#tr-next', { timeout: 120000 });
  const txt = (await page.textContent('#tr-result')).replace(/\s+/g, ' ');
  console.log(`#${k + 1} ${head}\n   ${txt.slice(0, 700)}\n`);
}
await page.screenshot({ path: 'shot-explain.png', fullPage: true });
console.log('ERRORS:', errs.join('\n') || 'none'); await b.close();
