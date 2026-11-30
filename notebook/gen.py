# Printable Bo3 notebook: one Bo3 per spread, lines and simple shapes only (Play! Pokemon outline rule).
# Duplex: sheet front = right page, sheet back = left page; spiral on the long left edge of the front.
import math, sys
W, H = 148, 210  # designed in mm for A5 portrait; A4 = same drawing scaled by sqrt(2)
INK = '#4a4a4a'; THIN = 0.28; MID = 0.42
TOP, ROWH, NROWS = 26, 24, 6
BOT = TOP + ROWH * NROWS + 4   # 174
INNER, OUTER = 15, 8

def page(side):
    o = []
    line = lambda x1, y1, x2, y2, w=THIN: o.append(f'<line x1="{x1:.2f}" y1="{y1:.2f}" x2="{x2:.2f}" y2="{y2:.2f}" stroke="{INK}" stroke-width="{w}" stroke-linecap="round"/>')
    rect = lambda x, y, w, h, sw=MID, rx=1, fill='none': o.append(f'<rect x="{x:.2f}" y="{y:.2f}" width="{w:.2f}" height="{h:.2f}" rx="{rx}" fill="{fill}" stroke="{INK}" stroke-width="{sw}"/>')
    circ = lambda cx, cy, r, sw=MID, fill='none': o.append(f'<circle cx="{cx:.2f}" cy="{cy:.2f}" r="{r}" fill="{fill}" stroke="{INK}" stroke-width="{sw}"/>')
    diam = lambda cx, cy, r: o.append(f'<path d="M{cx} {cy-r}L{cx+r} {cy}L{cx} {cy+r}L{cx-r} {cy}Z" fill="none" stroke="{INK}" stroke-width="{MID}"/>')
    if side == 'L':
        x0, x1 = OUTER, W - INNER
        gx = [x1 - 39, x1 - 26, x1 - 13]           # three game columns, 13 mm each
        spd0, spd1 = gx[0] - 30, gx[0] - 3          # speed box
        nm1 = spd0 - 3                               # name area end
        # header: opponent name line, one result circle per game, marker over speed column
        line(x0, 19, nm1 - 6, 19, MID)
        rect(spd0 + (spd1 - spd0) / 2 - 2.5, 13.5, 5, 5)
        for g in gx: circ(g + 6.5, 16, 3)
        for r in range(NROWS):
            y = TOP + r * ROWH
            rect(x0 - 1, y, x1 - x0 + 2, ROWH - 2, THIN, 2)
            line(x0 + 1, y + 8.5, nm1 - 8, y + 8.5, MID)          # name
            diam(nm1 - 3.5, y + 6, 2.8)                            # Mega
            line(x0 + 1, y + 15, nm1, y + 15)                      # item / ability / moves
            line(x0 + 1, y + 20.5, nm1, y + 20.5)
            rect(spd0, y + 2.5, spd1 - spd0, ROWH - 7)              # speed: top = he outspeeds, bottom = mine outspeed him
            line(spd0, y + 2.5 + (ROWH - 7) / 2, spd1, y + 2.5 + (ROWH - 7) / 2)
            for g in gx:
                line(g, y + 2, g, y + ROWH - 4)
                rect(g + 6.5 - 2.7, y + 4, 5.4, 5.4)                # led
                circ(g + 6.5, y + 15, 2.8)                          # brought
        # bottom: one box per game for the key turn / his habits
        bw = (x1 - x0 - 4) / 3
        for g in range(3):
            bx = x0 + g * (bw + 2)
            rect(bx, BOT, bw, H - 8 - BOT, MID, 2)
            circ(bx + 4, BOT + 4, 1.8)
            for k in range(1, 4): line(bx + 2.5 if k > 1 else bx + 8, BOT + k * 6.4 + 1, bx + bw - 2.5, BOT + k * 6.4 + 1)
    else:
        x0, x1 = INNER, W - OUTER
        mid = (x0 + x1) / 2
        circ(x0 + 4, 16, 1.7, MID, INK)   # left half: damage he did to me
        circ(mid + 4, 16, 1.7, MID)       # right half: damage I did to him
        for r in range(NROWS):
            y = TOP + r * ROWH
            rect(x0 - 1, y, x1 - x0 + 2, ROWH - 2, THIN, 2)
            line(mid, y + 2, mid, y + ROWH - 4, MID)
            for k in range(3):
                ly = y + 6.5 + k * 6
                line(x0 + 2, ly, mid - 3, ly); line(mid + 3, ly, x1 - 2, ly)
        # bottom: per game, field timers (2 rows x 8 boxes: Trick Room / Tailwind / terrain / weather) + a line
        bw = (x1 - x0 - 4) / 3
        for g in range(3):
            bx = x0 + g * (bw + 2)
            rect(bx, BOT, bw, H - 8 - BOT, MID, 2)
            circ(bx + 4, BOT + 4, 1.8)
            t = 3.7; tx = bx + bw - 8 * t - 2.5
            for row in range(2):
                for k in range(8): rect(tx + k * t, BOT + 2.5 + row * (t + 2), t, t, THIN, 0.4)
            line(bx + 2.5, BOT + 19.5, bx + bw - 2.5, BOT + 19.5)
    return ''.join(o)

def html(fmt, sheets):
    s = 1 if fmt == 'A5' else math.sqrt(2)
    pw, ph = (148, 210) if fmt == 'A5' else (210, 297)
    svg = lambda body: f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{pw}mm" height="{ph}mm">{body}</svg>'
    pages = [svg('')]                      # sheet 1 front: blank (cover side)
    for k in range(sheets - 1):
        pages.append(svg(page('L')))       # back of sheet k  = left page of spread k
        pages.append(svg(page('R')))       # front of sheet k+1 = right page of spread k
    pages.append(svg(''))                  # last back: blank
    css = f'@page{{size:{fmt} portrait;margin:0}}html,body{{margin:0;padding:0}}.p{{width:{pw}mm;height:{ph}mm;page-break-after:always;overflow:hidden}}.p:last-child{{page-break-after:auto}}svg{{display:block}}'
    return f'<!DOCTYPE html><html><head><meta charset="utf-8"><style>{css}</style></head><body>' + ''.join(f'<div class="p">{p}</div>' for p in pages) + '</body></html>'

def spread_preview():
    a = f'<svg x="0" y="0" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><rect width="{W}" height="{H}" fill="#fff"/>{page("L")}</svg>'
    b = f'<svg x="{W+4}" y="0" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><rect width="{W}" height="{H}" fill="#fff"/>{page("R")}</svg>'
    return f'<!DOCTYPE html><html><body style="margin:0;background:#ccc"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {2*W+4} {H}" width="{(2*W+4)*5}" height="{H*5}">{a}{b}</svg></body></html>'

if __name__ == '__main__':
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 13
    for fmt in ('A5', 'A4'):
        open(f'notebook/notebook-{fmt}.html', 'w').write(html(fmt, n))
    open('notebook/preview.html', 'w').write(spread_preview())

def legend():
    a = f'<svg x="0" y="0" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><rect width="{W}" height="{H}" fill="#fff" stroke="#bbb" stroke-width="0.3"/>{page("L")}</svg>'
    b = f'<svg x="{W+4}" y="0" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><rect width="{W}" height="{H}" fill="#fff" stroke="#bbb" stroke-width="0.3"/>{page("R")}</svg>'
    pv = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {2*W+4} {H}" style="width:100%;height:auto">{a}{b}</svg>'
    items = [
        ('Top left', 'Opponent\'s name. The three circles above the game columns: fill in the games you win.'),
        ('Six rows (both pages)', 'His six Pokémon in team-sheet order. The rows line up across the spread, so row 3 on the left is row 3 on the right.'),
        ('Name lines', 'First line: species. Next two: item, ability, nature, moves you see. Diamond: fill it when that one Mega Evolves.'),
        ('Speed box', 'Top half: your Pokémon he outspeeds. Bottom half: yours that outspeed him (e.g. "Exca", "Mence"). Only what you saw: same priority, no Trick Room; add "TW" if Tailwind was up. Write his nature here if it matters.'),
        ('Three game columns', 'Square = he led it. Circle = he brought it. (Your own picks you know.)'),
        ('Right page, left half (filled dot)', 'Damage he did to you: "RSlide → TTar 38".'),
        ('Right page, right half (empty dot)', 'Damage you did to him: "HHP 62". Round percentages are enough.'),
        ('Bottom left, one box per game', 'Key turn or his habit: "T1 Protect + switch", "doubles Indeedee".'),
        ('Bottom right, one box per game', 'Turn counters: write what it is in the first box (TR, TW, terrain, weather), tick one box per turn. The line below: anything else.'),
        ('Between games (~1 min, from memory)', 'What did he see from me? What did I see from him? What do I change, and what does each wrong guess cost me?'),
        ('Between rounds', 'Turn the numbers into one conclusion ("his Kingambit is bulky, Low Kick doesn\'t OHKO"). Enter them in the app after the event.'),
    ]
    lis = ''.join(f'<li><b>{k}:</b> {v}</li>' for k, v in items)
    css = '@page{size:A4 portrait;margin:12mm}body{font-family:Inter,Arial,sans-serif;font-size:10.5pt;color:#222}h1{font-size:15pt;margin:0 0 2mm}p{margin:1mm 0 3mm}ul{padding-left:5mm;margin:3mm 0}li{margin:1.2mm 0}.n{font-size:9pt;color:#555}'
    return f'''<!DOCTYPE html><html><head><meta charset="utf-8"><style>{css}</style></head><body>
<h1>Bo3 notebook: how to fill it in</h1>
<p class="n">For studying at home. Do not bring this page to the table: the notebook itself has no words or symbols (Play! Pokémon rule: outline must be blank at the start of the match, only lines and simple shapes, at the organizer's discretion; ask at check-in).</p>
{pv}<ul>{lis}</ul>
<p class="n">Printing: double-sided, flip on long edge, spiral on the left. Each open spread = one Bo3 (left page = back of one sheet, right page = front of the next). Fold used spreads back; if a judge wants used pages off the table, tear them out.</p>
</body></html>'''

if __name__ == '__main__':
    open('notebook/legend.html', 'w').write(legend())
