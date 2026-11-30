import { chromium } from 'playwright';
import fs from 'fs';
process.chdir('/home/claude/vgc');
const b = await chromium.launch(); const errs = [];
for (const [w, h, theme] of [[1300, 1100, 'light'], [1300, 1100, 'dark'], [390, 900, 'light']]) {
  const page = await b.newPage({ viewport: { width: w, height: h }, colorScheme: theme });
  page.on('pageerror', (e) => errs.push(e.message));
  await page.route('**/*', (r) => { const u = r.request().url();
    if (u.includes('@smogon/calc')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/calc2.js','utf8') });
    if (u.includes('@pkmn/dex')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/dex.js','utf8') });
    if (u.startsWith('http://app/')) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync('dist/index.html','utf8') });
    return r.abort(); });
  await page.goto('http://app/#replay');
  await page.waitForFunction(() => document.getElementById('status').textContent.includes('spreman'));
  await page.fill('#r-nick', 'zileu');
  const dir = '/mnt/user-data/uploads/Downloads/';
  await page.setInputFiles('#r-file', fs.readdirSync(dir).map((f) => dir + f));
  await page.waitForTimeout(600);
  for (const tab of (process.env.TABS || 'batch,tester,partije,trening').split(',')) {
    await page.goto('http://app/#' + tab); await page.waitForTimeout(500);
    if (tab === 'partije') { await page.click('#pt-import'); await page.waitForTimeout(500); }
    if (tab === 'trening') { await page.click('#tr-fromreplay'); await page.waitForTimeout(400); await page.click('#tr-start'); await page.waitForTimeout(1500); }
    await page.screenshot({ path: `/tmp/s-${tab}-${w}-${theme}.png` });
  }
  await page.close();
}
console.log('ERR', errs); await b.close();
