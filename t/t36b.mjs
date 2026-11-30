import { chromium } from 'playwright';
import fs from 'fs';
process.chdir('/home/claude/vgc');
const b = await chromium.launch(); const page = await b.newPage(); const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.route('**/*', (r) => { const u = r.request().url();
  if (u.includes('@smogon/calc')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/calc2.js','utf8') });
  if (u.includes('@pkmn/dex')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/dex.js','utf8') });
  if (u.startsWith('http://app/')) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync('dist/index.html','utf8') });
  return r.abort(); });
await page.goto('http://app/#dril');
await page.waitForFunction(() => document.getElementById('status').textContent.includes('spreman'));
await page.uncheck('#dr-k-base'); await page.uncheck('#dr-k-stat');
const cnt = {};
for (let i = 0; i < 80; i++) { await page.keyboard.press('n'); await page.keyboard.press('2'); const t = (await page.textContent('#dr-q')).replace(/\s+/g,' ');
  const m = t.match(/Tačno: (\w[\w ]*?)\./); cnt[m ? m[1] : 'ok'] = (cnt[m ? m[1] : 'ok'] || 0) + 1; if (/curveball|Spe|Trick/.test(t) && i % 5 === 0) console.log(t.slice(0, 500)); }
console.log(cnt, errs);
await b.close();
