// Pozicija: safe line every turn + tree of his likely replies + picking his replies by hand (stub calc/dex).
// Run from the repo root after `node build.mjs`: node t/t42.mjs
import { chromium } from 'playwright';
import fs from 'fs';
const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1400, height: 1800 } }); const errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text()); });
await page.route('**/*', (r) => { const u = r.request().url();
  if (u.includes('@smogon/calc')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/calc2.js', 'utf8') });
  if (u.includes('@pkmn/dex')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/dex.js', 'utf8') });
  if (u.startsWith('http://app/')) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync('dist/index.html', 'utf8') });
  return r.abort(); });
await page.goto('http://app/#pozicija');
await page.waitForFunction(() => document.getElementById('status').textContent.includes('spreman'));
await page.click('#pz-blank'); await page.waitForTimeout(200);
await page.click('[data-add="me"]'); await page.click('[data-add="me"]'); await page.click('[data-add="opp"]'); await page.click('[data-add="opp"]'); await page.waitForTimeout(300);
for (const [k, v] of [[0, '40'], [2, '35']]) { const hp = await page.$$('#pz-edit input[data-f="hp"]'); await hp[k].fill(v); await hp[k].dispatchEvent('change'); await page.waitForTimeout(200); }
await page.click('#pz-go');
await page.waitForFunction(() => /4\) Stablo/.test(document.getElementById('pz-out').textContent), null, { timeout: 240000 });
await page.waitForTimeout(4000); await page.click('#pz-stop').catch(() => {}); await page.waitForTimeout(500);
const t = (await page.textContent('#pz-out')).replace(/\s+/g, ' ');
const cut = (a, n) => { const k = t.indexOf(a); return k < 0 ? '(nema)' : t.slice(k, k + n); };
console.log('safe:', cut('1) Siguran', 300));
console.log('safe line:', cut('3) Sigurna linija', 700));
console.log('tree:', cut('4) Stablo', 900));
const ok1 = /3\) Sigurna linija/.test(t) && /garantovano pre ovog turna/.test(t), ok2 = /Ako on igra/.test(t) && /Posle turna/.test(t);
// pick one reply by hand
await page.evaluate(() => { document.querySelectorAll('#pz-out details').forEach((d) => { d.open = true; }); });
const boxes = await page.$$('[data-pzrep]');
for (const x of boxes) if (await x.isChecked()) await x.uncheck();
await boxes[boxes.length - 1].check();
await page.click('#pz-tree-go');
await page.waitForFunction(() => /odgovora koje si ti izabrao/.test(document.getElementById('pz-out').textContent), null, { timeout: 120000 });
const t2 = (await page.textContent('#pz-out')).replace(/\s+/g, ' ');
console.log('picked tree:', t2.slice(t2.indexOf('4) Stablo'), t2.indexOf('4) Stablo') + 400));
const ok3 = (t2.match(/Ako on igra/g) || []).length === 1;
console.log('worker', await page.evaluate(() => window.__vgcWorker || 0), 'ERR', errs);
console.log(ok1 && ok2 && ok3 && !errs.length ? 'UI plan ok' : `FAIL safe=${ok1} tree=${ok2} picked=${ok3}`);
await b.close();
if (!(ok1 && ok2 && ok3 && !errs.length)) process.exit(1);
