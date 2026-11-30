// ---------- Note sheet for live matches ----------
// Play! Pokemon: a preconstructed outline must be blank at the start of the match and contain only
// lines and simple shapes (no words or symbols), and the tournament organizer may refuse it.
// So the printed sheet is lines/boxes/circles only; the legend lives in the app, not on the paper.
function nsSvg() {
  const W = 297, H = 210, m = 8, rowH = 26, top = 24;
  const ink = '#555', thin = 0.3, mid = 0.45;
  const out = [];
  const line = (x1, y1, x2, y2, w = thin, c = ink) => out.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}"/>`);
  const rect = (x, y, w, h, sw = mid, fill = 'none', rx = 1) => out.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" stroke="${ink}" stroke-width="${sw}"/>`);
  const circ = (cx, cy, r, sw = mid, fill = 'none') => out.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${ink}" stroke-width="${sw}"/>`);
  const X = { name: m, nameW: 52, spd: 63, spdW: 28, g: [95, 112, 129], gW: 15, dmg: 148, dmgW: W - m - 148 };
  // header: opponent name line, one circle per game (fill = won), damage halves markers
  line(m, 15, m + X.nameW, 15, mid);
  X.g.forEach((gx) => circ(gx + X.gW / 2, 13, 3.2));
  const half = X.dmg + X.dmgW / 2;
  circ(X.dmg + 4, 14, 1.6, mid, ink); // left half = damage he did to me (filled dot)
  circ(half + 4, 14, 1.6, mid);        // right half = damage I did to him (empty dot)
  rect(X.spd, 10.5, 6, 6, mid);        // speed column marker
  // six opponent rows
  for (let r = 0; r < 6; r++) {
    const y = top + r * rowH;
    rect(m - 1, y, W - 2 * m + 2, rowH - 2, thin, 'none', 2);
    line(X.name + 1, y + 9, X.name + X.nameW - 7, y + 9, mid);
    line(X.name + 1, y + 17, X.name + X.nameW, y + 17);
    // diamond: fill when this one Mega Evolves
    const dx = X.name + X.nameW - 2.5, dy = y + 6.5;
    out.push(`<path d="M${dx} ${dy - 3}L${dx + 3} ${dy}L${dx} ${dy + 3}L${dx - 3} ${dy}Z" fill="none" stroke="${ink}" stroke-width="${mid}"/>`);
    // speed box: top half = which of mine he outspeeds, bottom half = which of mine outspeed him
    rect(X.spd, y + 2, X.spdW, rowH - 6, mid);
    line(X.spd, y + 2 + (rowH - 6) / 2, X.spd + X.spdW, y + 2 + (rowH - 6) / 2);
    // per game: square = led, circle = brought
    X.g.forEach((gx) => {
      line(gx - 1, y + 2, gx - 1, y + rowH - 4);
      rect(gx + X.gW / 2 - 3, y + 4, 6, 6, mid);
      circ(gx + X.gW / 2, y + 16, 3, mid);
    });
    line(X.g[2] + X.gW + 1, y + 2, X.g[2] + X.gW + 1, y + rowH - 4);
    // damage: left half received, right half dealt, three writing lines each
    line(half, y + 2, half, y + rowH - 4, mid);
    for (let k = 1; k <= 3; k++) {
      const ly = y + 1 + k * 6.3;
      line(X.dmg + 2, ly, half - 3, ly);
      line(half + 3, ly, X.dmg + X.dmgW - 2, ly);
    }
  }
  // bottom: one box per game for the key turn / what he did
  const by = top + 6 * rowH + 2, bh = H - m - by, bw = (W - 2 * m - 8) / 3;
  for (let g = 0; g < 3; g++) {
    const bx = m + g * (bw + 4);
    rect(bx, by, bw, bh, mid, 'none', 2);
    circ(bx + 4.5, by + 4.5, 2, mid);
    // field timers: two rows of 8 boxes (tick one per turn: Trick Room/Tailwind/terrain/weather)
    const tw = 4, tx = bx + bw - 8 * tw - 3;
    for (let row = 0; row < 2; row++) for (let k = 0; k < 8; k++) rect(tx + k * tw, by + 3 + row * (tw + 2.5), tw, tw, thin, 'none', 0.4);
    for (let k = 1; k <= 2; k++) line(bx + 9, by + k * (bh / 3) + 1, tx - 3, by + k * (bh / 3) + 1);
    line(bx + 9, by + bh - 2.5, bx + bw - 3, by + bh - 2.5);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}mm" height="${H}mm">${out.join('')}</svg>`;
}
function nsPrintHtml(copies) {
  const svg = nsSvg();
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Sablon</title><style>@page{size:A4 landscape;margin:0}html,body{margin:0;padding:0;background:#fff}
.pg{width:297mm;height:210mm;page-break-after:always;break-after:page;overflow:hidden}.pg:last-child{page-break-after:auto;break-after:auto}svg{display:block}</style></head><body>
${Array.from({ length: copies }, () => `<div class="pg">${svg}</div>`).join('')}
<scr` + `ipt>window.onload=()=>{try{window.print()}catch(e){}}</scr` + `ipt></body></html>`;
}
async function nsPrint() {
  const n = Math.max(1, Math.min(20, +$('ns-copies').value || 1));
  let dl = null;
  try { dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null; } catch { dl = null; }
  const msg = $('ns-msg');
  if (!dl) { msg.textContent = 'Preuzimanje nije dostupno ovde.'; return; }
  try { await dl.save({ filename: 'vgc-sablon-beleske.html', data: nsPrintHtml(n) }); msg.textContent = `Preuzeto (${n} ${n === 1 ? 'list' : 'listova'}): otvori fajl, dijalog za štampu se otvara sam (A4, položeno).`; }
  catch { msg.textContent = 'Preuzimanje odbijeno.'; }
}
function renderSheet() {
  const el = $('ns-prev'); if (!el) return;
  el.innerHTML = nsSvg().replace(/width="297mm" height="210mm"/, 'style="width:100%;height:auto;background:#fff;border-radius:6px"');
}
function wireSheet() {
  $('ns-print').addEventListener('click', nsPrint);
  renderSheet();
}
