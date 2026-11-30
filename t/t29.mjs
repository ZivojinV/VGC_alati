import { chromium } from 'playwright';
import fs from 'fs';
process.chdir('/home/claude/vgc');
const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1400, height: 1600 } }); const errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) errs.push(m.text()); });
await page.route('**/*', (r) => { const u = r.request().url();
  if (u.includes('@smogon/calc')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/calc2.js','utf8') });
  if (u.includes('@pkmn/dex')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/dex.js','utf8') });
  if (u.startsWith('http://app/')) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync('dist/index.html','utf8') });
  return r.abort(); });
await page.goto('http://app/#replay');
await page.waitForFunction(() => document.getElementById('status').textContent.includes('spreman'));
await page.fill('#r-nick', 'zileu');
await page.setInputFiles('#r-file', '/mnt/user-data/uploads/Downloads/Gen9ChampionsVGC2026RegMCBo3-2026-11-18-ovmbaby-zileu.html');
await page.waitForTimeout(500);
const turns = await page.$$eval('#ta-turn option', (o) => o.map((x) => x.value));
for (const t of turns.reverse()) {
  await page.selectOption('#ta-turn', t); await page.click('#ta-go');
  await page.waitForFunction(() => document.querySelector('#ta-out table'), null, { timeout: 60000 });
  if (await page.$('#ta-depth option[value="end"]')) {
    await page.selectOption('#ta-depth', 'end'); const t0 = Date.now(); await page.click('#ta-deepgo');
    await page.waitForFunction(() => document.querySelector('#ta-deep table'), null, { timeout: 120000 });
    console.log('T' + t, ((Date.now() - t0) / 1000).toFixed(1) + 's', (await page.textContent('#ta-deep')).replace(/\s+/g, ' ').slice(0, 700));
    await page.click('#ta-deep tr[data-a]'); await page.waitForTimeout(1500);
    console.log('line:', (await page.textContent('#ta-line')).replace(/\s+/g, ' ').slice(0, 300));
    break;
  }
}
console.log('worker runs:', await page.evaluate(() => window.__vgcWorker || 0));
console.log('ERR', errs);
await b.close();
