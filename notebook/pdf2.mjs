import { chromium } from 'playwright';
const b = await chromium.launch(); const p = await b.newPage();
await p.goto('file:///home/claude/vgc/notebook/legend.html');
await p.pdf({ path: '/home/claude/vgc/notebook/vgc-bo3-notebook-legend.pdf', preferCSSPageSize: true, printBackground: true });
await b.close();
