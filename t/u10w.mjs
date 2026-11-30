import { chromium } from 'playwright';
import fs from 'fs';
const b = await chromium.launch(); const page = await b.newPage(); const errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
await page.route('**/*', (r) => { const u = r.request().url();
  if (u.includes('@smogon/calc')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/calc.js','utf8') });
  if (u.includes('@pkmn/dex')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/dex.js','utf8') });
  if (u.startsWith('http://app/')) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync('dist/index.html','utf8') });
  return r.abort(); });
await page.setViewportSize({ width: 1400, height: 1600 });
await page.goto('http://app/#replay');
await page.waitForFunction(() => document.getElementById('status').textContent.includes('spreman'));
await page.fill('#r-nick', 'zileu'); await page.click('#r-go').catch(() => {});
await page.goto('http://app/#trening');
const dir = '/mnt/user-data/uploads/Downloads/';
await page.setInputFiles('#tr-file', fs.readdirSync(dir).map((f) => dir + f));
await page.waitForTimeout(500);
console.log('count:', await page.textContent('#tr-count'));
await page.selectOption('#tr-side', 'both'); await page.waitForTimeout(200);
console.log('both:', await page.textContent('#tr-count'));
await page.selectOption('#tr-side', 'mine'); await page.waitForTimeout(200);
for (let k = 0; k < 4; k++) {
  if (k === 0) await page.click('#tr-start'); else await page.click('#tr-next');
  await page.waitForSelector('#tr-go', { timeout: 30000 });
  const head = (await page.textContent('#tr-puzzle .small.muted')).replace(/\s+/g, ' ');
  const sels = await page.$$eval('.tr-pick', (s) => s.map((x) => x.options.length));
  // pick the last option in each select (often a switch or Protect) to vary
  for (const el of await page.$$('.tr-pick')) { const n = await el.evaluate((x) => x.options.length); await el.selectOption(String(Math.min(1, n - 1))); }
  const t0 = Date.now();
  await page.click('#tr-go');
  await page.waitForSelector("#tr-next", { timeout: 200000 });
  console.log(`#${k + 1} ${head} | opcije ${sels.join('x')} | ${((Date.now() - t0) / 1000).toFixed(1)}s | ${(await page.textContent('#tr-result h2')).replace(/\s+/g, ' ')}`);
  await page.click('#tr-line-best'); await page.waitForTimeout(200);
  console.log('   line:', (await page.textContent('#tr-line')).replace(/\s+/g, ' ').slice(0, 220));
}
console.log('worker runs:', await page.evaluate(() => window.__vgcWorker || 0));
console.log('stats:', (await page.textContent('#tr-stats')).replace(/\s+/g, ' ').slice(0, 300));
await page.screenshot({ path: 'shot-trainer.png', fullPage: true });
console.log('ERRORS:', errs.join('\n') || 'none'); await b.close();
