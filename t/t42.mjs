// Endgame kalkulator: SOLVED / ESTIMATE badge, safe move, safe line every turn; no habits / tree (stub calc/dex).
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
await page.goto('http://app/#endgame');
await page.waitForFunction(() => document.getElementById('status').textContent.includes('spreman'));
const navOk = /Endgame kalkulator/.test(await page.textContent('#nav')) && await page.isVisible('#v-pozicija');
await page.click('#pz-blank'); await page.waitForTimeout(200);
await page.click('[data-add="me"]'); await page.click('[data-add="me"]'); await page.click('[data-add="opp"]'); await page.click('[data-add="opp"]'); await page.waitForTimeout(300);
for (const [k, v] of [[0, '40'], [2, '35']]) { const hp = await page.$$('#pz-edit input[data-f="hp"]'); await hp[k].fill(v); await hp[k].dispatchEvent('change'); await page.waitForTimeout(200); }
await page.click('#pz-go');
await page.waitForFunction(() => /3\) Sigurna linija/.test(document.getElementById('pz-out').textContent), null, { timeout: 240000 });
await page.waitForFunction(() => !document.getElementById('pz-go').disabled, null, { timeout: 300000 }).catch(async () => { await page.click('#pz-stop').catch(() => {}); });
await page.waitForTimeout(500);
const t = (await page.textContent('#pz-out')).replace(/\s+/g, ' ');
const cut = (a, n) => { const k = t.indexOf(a); return k < 0 ? '(nema)' : t.slice(k, k + n); };
console.log('badge:', t.slice(0, 200));
console.log('safe:', cut('1) Siguran', 300));
console.log('safe line:', cut('3) Sigurna linija', 500));
const okBadge = /REŠENO DO KRAJA/.test(t) || /PROCENA tačna vrednost je između/.test(t);
const ok1 = /3\) Sigurna linija/.test(t) && /garantovano pre ovog turna/.test(t);
const okNoMid = !/Stablo/.test(t) && !/navike/.test(t) && !/sa navikama/.test(t);
console.log('worker', await page.evaluate(() => window.__vgcWorker || 0), 'ERR', errs);
const ok = navOk && okBadge && ok1 && okNoMid && !errs.length;
console.log(ok ? 'UI endgame ok' : `FAIL nav=${navOk} badge=${okBadge} safe=${ok1} noMidgame=${okNoMid}`);
await b.close();
if (!ok) process.exit(1);
