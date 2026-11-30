import { chromium } from 'playwright';
import fs from 'fs';
process.chdir('/home/claude/vgc');
const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1300, height: 1400 } }); const errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text()); });
await page.route('**/*', (r) => { const u = r.request().url();
  if (u.includes('@smogon/calc')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/calc2.js','utf8') });
  if (u.includes('@pkmn/dex')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/dex.js','utf8') });
  if (u.startsWith('http://app/')) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync('dist/index.html','utf8') });
  return r.abort(); });
await page.goto('http://app/#dril');
await page.waitForFunction(() => document.getElementById('status').textContent.includes('spreman'));
await page.waitForTimeout(300);
const kinds = {}; let n = 0, nulls = 0;
for (let i = 0; i < 60; i++) {
  const t = await page.textContent('#dr-q');
  if (/Klikni|Nema tima/.test(t)) { nulls++; await page.click('#dr-next').catch(()=>{}); continue; }
  const title = t.trim().split(/\s{2,}|\n/)[0].slice(0, 40); kinds[title] = (kinds[title] || 0) + 1;
  if (await page.$('#dr-in')) { await page.fill('#dr-in', '100'); await page.keyboard.press('Enter'); }
  else await page.keyboard.press('1');
  await page.waitForTimeout(30);
  if (i < 3) console.log('Q:', (await page.textContent('#dr-q')).replace(/\s+/g, ' ').slice(0, 700));
  await page.keyboard.press('n'); n++;
}
console.log('speed kinds', kinds, 'nulls', nulls);
await page.click('#dr-mode button[data-v="dmg"]'); await page.waitForTimeout(100);
const k2 = {};
for (let i = 0; i < 60; i++) {
  const t = await page.textContent('#dr-q');
  if (/Klikni|Nema tima/.test(t)) { nulls++; await page.click('#dr-next'); continue; }
  const title = t.trim().slice(0, 16); k2[title] = (k2[title] || 0) + 1;
  if (await page.$('#dr-in')) { await page.fill('#dr-in', '40'); await page.click('#dr-ok'); }
  else await page.click('[data-ans="roll"]');
  if (i < 3) console.log('D:', (await page.textContent('#dr-q')).replace(/\s+/g, ' ').slice(0, 900));
  await page.click('#dr-next');
}
console.log('dmg kinds', k2, 'nulls', nulls);
console.log('stats', (await page.textContent('#dr-stats')).replace(/\s+/g, ' '));
await page.screenshot({ path: '/tmp/dril.png' });
await page.goto('http://app/#planovi'); await page.waitForTimeout(500);
await page.evaluate(() => document.getElementById('ns-prev').scrollIntoView());
await page.screenshot({ path: '/tmp/sheet.png' });
console.log('ERR', errs);
await b.close();
