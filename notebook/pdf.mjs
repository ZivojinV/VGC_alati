import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage();
for (const f of ['A5', 'A4']) {
  await p.goto('file:///home/claude/vgc/notebook/notebook-' + f + '.html');
  await p.pdf({ path: '/home/claude/vgc/notebook/vgc-bo3-notebook-' + f + '.pdf', preferCSSPageSize: true, printBackground: true });
}
await p.setViewportSize({ width: 1500, height: 1050 });
await p.goto('file:///home/claude/vgc/notebook/preview.html'); await p.screenshot({ path: '/tmp/spread.png', fullPage: true });
await b.close();
