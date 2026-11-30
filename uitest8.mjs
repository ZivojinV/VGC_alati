import { chromium } from 'playwright';
import fs from 'fs';
const b = await chromium.launch(); const page = await b.newPage(); const errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.route('**/*', (r) => { const u = r.request().url();
  if (u.includes('@smogon/calc')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/calc.js','utf8') });
  if (u.includes('@pkmn/dex')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/dex.js','utf8') });
  if (u.startsWith('http://app/')) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync('dist/index.html','utf8') });
  return r.abort(); });
await page.setViewportSize({ width: 1400, height: 1400 });
await page.goto('http://app/#replay');
await page.waitForFunction(() => document.getElementById('status').textContent.includes('spreman'));
await page.fill('#r-nick', 'zileu');
await page.setInputFiles('#r-file', '/mnt/user-data/uploads/Downloads/Gen9ChampionsVGC2026RegMCBo3-2026-11-16-zileu-seeyouatlaic.html');
await page.waitForTimeout(400);
for (const [turn, mode] of [['8', 'end']]) {
  await page.selectOption('#ta-turn', turn); await page.click('#ta-go');
  await page.waitForFunction(() => document.querySelector('#ta-out table'), null, { timeout: 60000 });
  const opts = await page.$$eval('#ta-depth option', (o) => o.map((x) => x.value));
  if (!opts.includes(mode)) { console.log('T' + turn, 'mode', mode, 'not offered', opts); continue; }
  await page.selectOption('#ta-depth', mode); const t0 = Date.now(); await page.click('#ta-deepgo');
  await page.waitForFunction(() => document.querySelector('#ta-deep table'), null, { timeout: 200000 });
  console.log('T' + turn, mode, ((Date.now() - t0) / 1000).toFixed(1) + 's', (await page.textContent('#ta-deep div.small')).replace(/\s+/g, ' '));
  console.log('   top:', (await page.textContent('#ta-deep tbody tr:first-child')).replace(/\s+/g, ' ').slice(0, 140));
  await page.click('#ta-deep tbody tr:first-child');
  await page.waitForTimeout(300);
  console.log('   line:', (await page.textContent('#ta-line')).replace(/\s+/g, ' ').slice(0, 300));
}
await page.screenshot({ path: 'shot-deep.png', fullPage: true });
console.log('ERRORS:', errs.join('\n') || 'none'); await b.close();
