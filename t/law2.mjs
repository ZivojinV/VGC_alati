import { chromium } from 'playwright';
import fs from 'fs';
process.chdir('/home/claude/vgc');
const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1400, height: 1600 } }); const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.route('**/*', (r) => { const u = r.request().url();
  if (u.includes('@smogon/calc')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/calc2.js','utf8') });
  if (u.includes('@pkmn/dex')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/dex.js','utf8') });
  if (u.startsWith('http://app/')) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync('dist/index.html','utf8') });
  return r.abort(); });
await page.goto('http://app/#replay');
await page.waitForFunction(() => document.getElementById('status').textContent.includes('spreman'));
await page.fill('#r-nick', 'zileu');
await page.setInputFiles('#r-file', '/mnt/user-data/uploads/Downloads/Gen9ChampionsVGC2026RegMCBo3-2026-11-26-lawrence123-zileu.html');
await page.waitForTimeout(500);
await page.goto('http://app/#trening'); await page.waitForTimeout(300);
await page.click('#tr-fromreplay'); await page.waitForTimeout(300);
await page.click('#tr-start'); await page.waitForTimeout(800);
for (let k = 0; k < 3; k++) {
  const head = (await page.textContent('#tr-puzzle')).replace(/\s+/g, ' ');
  console.log('puzzle', head.match(/· T(\d+) ·/)?.[1], JSON.stringify(await page.$$eval('#tr-puzzle select', (ss) => ss.map((s) => [...s.options].map((o) => o.textContent)))), head.match(/zaključan: [A-Za-z ]+/)?.[0]);
  await page.waitForFunction(() => /Solver gotov/.test(document.getElementById('tr-prog')?.textContent || ''), null, { timeout: 120000 }).catch(() => {});
  await page.click('#tr-go'); await page.waitForTimeout(1500);
  console.log('  result:', (await page.textContent('#tr-result')).replace(/\s+/g, ' ').slice(0, 500));
  await page.click('#tr-next').catch(() => {}); await page.waitForTimeout(800);
}
console.log('ERR', errs); await b.close();
