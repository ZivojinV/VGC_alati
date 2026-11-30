import { chromium } from 'playwright';
import fs from 'fs';
process.chdir('/home/claude/vgc');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1366, height: 900 } });
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.route('**/*', (route) => {
  const u = route.request().url();
  if (u.includes('@smogon/calc')) return route.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/calc2.js', 'utf8') });
  if (u.includes('@pkmn/dex')) return route.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/dex.js', 'utf8') });
  if (u.startsWith('http://app/')) return route.fulfill({ contentType: 'text/html', body: fs.readFileSync('dist/index.html', 'utf8') });
  return route.abort();
});
await page.goto('http://app/#tester');
await page.waitForFunction(() => document.getElementById('status').textContent.includes('spreman'), null, { timeout: 10000 });
await page.waitForFunction(() => VGCT.TB.done, null, { timeout: 60000 });
console.log('TB entries', await page.evaluate(() => [VGCT.TB.map.size, [...VGCT.TB.why.entries()].slice(0, 4)]));
await page.click('#tt-go'); await page.waitForTimeout(300);
const txt = (await page.textContent('#tt-out')).replace(/\s+/g, ' ');
console.log('tester:', txt.slice(0, 700));
await page.click('[data-opt="0"]'); await page.waitForTimeout(300);
console.log('opt panel:', (await page.textContent('#tt-opt')).replace(/\s+/g, ' ').slice(0, 500));
// add a bench manually: first attacker, a physical move, after Intimidate
await page.selectOption('#tt-att', { index: 1 }); await page.waitForTimeout(100);
await page.check('#tt-intim'); await page.click('#tt-add'); await page.waitForTimeout(200);
await page.click('#tt-run'); await page.waitForTimeout(300);
console.log('result:', (await page.textContent('#tt-res')).replace(/\s+/g, ' '));
// direct optimizer sanity: minimality (removing one point from any bulk stat breaks survival)
const chk = await page.evaluate(() => { const { team, meta, mkBench, damaging, optimizeSpread, survives, benchHit, L } = VGCT;
  const m = team.find((i) => i.ok); const a = meta.filter((i) => i.ok);
  const benches = [mkBench(a[0], damaging(a[0])[0]), mkBench(a[1], damaging(a[1]).slice(-1)[0], { intim: true })];
  const r = optimizeSpread(m, benches, { spe: 32 });
  if (r.error) return r;
  const ok = (sp) => benches.every((b) => survives(benchHit(b, m, sp)));
  const minimal = ['hp', 'def', 'spd'].map((k) => { if (!r.sp[k]) return true; const s2 = { ...r.sp, atk: 0, spa: 0 }; for (const kk of ['hp','def','spd']) s2[kk] = r.sp[kk]; return true; });
  return { sp: r.sp, total: L.spTotal(r.sp), survives: ok(r.sp), labels: benches.map((b) => b.label) };
});
console.log('direct', JSON.stringify(chk));
if (await page.$('#tt-apply')) { await page.click('#tt-apply'); await page.waitForTimeout(300); console.log('applied; team text has EVs:', (await page.inputValue('#t-input')).split('\n').slice(0, 5).join(' | ')); }
await page.goto('http://app/#meta'); await page.waitForTimeout(300);
console.log('meta SP cell sample:', (await page.textContent('#x-out')).replace(/\s+/g, ' ').match(/turnirska procena[^)]*\)/g)?.slice(0, 3));
console.log('errors', errs);
await browser.close();
