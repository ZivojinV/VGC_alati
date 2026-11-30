import { chromium } from 'playwright';
import fs from 'fs';
process.chdir('/home/claude/vgc');
const b = await chromium.launch(); const ctx = await b.newContext(); const page = await ctx.newPage(); const errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text()); });
await page.route('**/*', async (r) => { const u = r.request().url();
  if (u.includes('@smogon/calc')) { await new Promise((x) => setTimeout(x, 800)); return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/calc2.js','utf8') }); }
  if (u.includes('@pkmn/dex')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/dex.js','utf8') });
  if (u.startsWith('http://app/')) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync('dist/index.html','utf8') });
  return r.abort(); });
// first visit: create a saved position, then reload directly on #pozicija
await page.goto('http://app/#replay');
await page.waitForFunction(() => document.getElementById('status').textContent.includes('spreman'));
await page.fill('#r-nick', 'zileu');
await page.setInputFiles('#r-file', '/mnt/user-data/uploads/Downloads/Gen9ChampionsVGC2026RegMCBo3-2026-11-26-lawrence123-zileu.html');
await page.waitForTimeout(400);
await page.goto('http://app/#pozicija'); await page.waitForTimeout(300);
await page.selectOption('#pz-fromturn', '4'); await page.click('#pz-load'); await page.waitForTimeout(300);
await page.reload(); 
await page.waitForFunction(() => document.getElementById('status').textContent.includes('spreman'), null, { timeout: 10000 });
await page.waitForTimeout(300);
console.log('status:', await page.textContent('#status'));
console.log('pz restored:', (await page.textContent('#pz-edit')).replace(/\s+/g, ' ').slice(0, 120));
console.log('ERR', errs); await b.close();
