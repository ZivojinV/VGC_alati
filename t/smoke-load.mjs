// Does the built app start (stub calc/dex)? Prints page errors and the status line.
import { chromium } from 'playwright';
import fs from 'fs';
const b = await chromium.launch(); const page = await b.newPage(); const errs = [];
page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await page.route('**/*', (r) => { const u = r.request().url();
  if (u.includes('@smogon/calc')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/calc2.js', 'utf8') });
  if (u.includes('@pkmn/dex')) return r.fulfill({ contentType: 'application/javascript', body: fs.readFileSync('stub/dex.js', 'utf8') });
  if (u.startsWith('http://app/')) return r.fulfill({ contentType: 'text/html', body: fs.readFileSync('dist/index.html', 'utf8') });
  return r.abort(); });
await page.goto('http://app/#pozicija');
await page.waitForTimeout(8000);
console.log('status:', await page.textContent('#status'));
console.log('errors:', errs);
await b.close();
