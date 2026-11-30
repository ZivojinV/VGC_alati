import { chromium } from 'playwright';
import fs from 'fs';
process.chdir('/home/claude/vgc');
const b = await chromium.launch(); const page = await b.newPage({ viewport: { width: 1400, height: 1800 } }); const errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load/.test(m.text())) errs.push(m.text()); });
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
// from turn analysis button
await page.selectOption('#ta-turn', '4'); await page.click('#ta-go');
await page.waitForFunction(() => document.querySelector('#ta-out table'), null, { timeout: 60000 });
await page.click('#ta-edit'); await page.waitForTimeout(500);
if (process.env.PAR) { await page.evaluate((n) => { localStorage.setItem(Object.keys(localStorage).find((k) => k.endsWith('pz-par')) || 'vgc:pz-par', '1'); }, 0); await page.check('#pz-par'); await page.evaluate((n) => { const k = Object.keys(localStorage).find((x) => x.endsWith('pz-par')); localStorage.setItem(k.replace('pz-par', 'pz-parN'), String(n)); }, +process.env.PAR); }
console.log('hash', await page.evaluate(() => location.hash));
console.log('edit:', (await page.textContent('#pz-edit')).replace(/\s+/g, ' ').slice(0, 400));
// what-if: Salamence stays bench, Indeedee on field 18% (already). Set budget 15s, run
await page.click('#pz-go');
await page.waitForFunction(() => /Uz najbolju igru obe strane/.test(document.getElementById('pz-out').textContent), null, { timeout: 120000 });
await page.waitForFunction(() => !document.getElementById('pz-go').disabled, null, { timeout: 120000 }).catch(() => {});
console.log('status1:', await page.textContent('#pz-status'));
console.log('out:', (await page.textContent('#pz-out')).replace(/\s+/g, ' ').slice(0, 1500));
// edit: blank position test
await page.click('#pz-blank'); await page.waitForTimeout(200);
await page.click('[data-add="me"]'); await page.click('[data-add="me"]'); await page.click('[data-add="opp"]'); await page.click('[data-add="opp"]'); await page.waitForTimeout(300);
const hp = await page.$$('#pz-edit input[data-f="hp"]'); await hp[0].fill('40'); await hp[0].dispatchEvent('change');
await page.click('#pz-go');
await page.waitForFunction(() => /Uz najbolju igru obe strane/.test(document.getElementById('pz-out').textContent), null, { timeout: 120000 });
await page.waitForTimeout(3000); await page.click('#pz-stop').catch(() => {}); await page.waitForTimeout(500);
console.log('status:', await page.textContent('#pz-status'));
console.log('blank out:', (await page.textContent('#pz-out')).replace(/\s+/g, ' ').slice(0, 500));
await page.screenshot({ path: '/tmp/pz.png', fullPage: false });
await page.evaluate(() => document.getElementById('dg-pz').open = true); await page.fill('#dg-pz .dg-why', 'test'); await page.click('#dg-pz .dg-save'); await page.waitForTimeout(300); console.log('dg:', await page.textContent('#dg-pz .dg-msg'));
console.log('worker', await page.evaluate(() => window.__vgcWorker || 0), 'ERR', errs);
await b.close();
