import fs from 'fs';
const src = fs.readFileSync('logic.js', 'utf8') + '\n' + fs.readFileSync('replay.js', 'utf8') + '\nreturn {L, R};';
const { L, R } = new Function(src)();
const html = fs.readFileSync('/mnt/user-data/uploads/Downloads/Gen9ChampionsVGC2026RegMCBo3-2026-11-26-lawrence123-zileu.html', 'utf8');
const rp = R.parse(R.extractLog(html));
for (const n of [5, 6]) {
  const t = rp.turns[n]; const s = t.start;
  console.log('T' + n, JSON.stringify({ weather: s.weather, weatherLeft: s.weatherLeft, terrain: s.terrain, terrainLeft: s.terrainLeft, megaUsed: s.megaUsed }));
  for (const [k, m] of Object.entries(s.mons)) if (m.active) console.log('  ', k, m.species, m.hp, 'boosts', JSON.stringify(m.boosts), 'lock', m.choiceLock, 'item', m.item, m.itemGone, 'prot', m.protectedLast);
}
for (const n of [5, 6]) { const s = rp.turns[n].start; console.log('T' + n, 'active', JSON.stringify(s.active), 'tset', JSON.stringify(s.terrainSet), 'wset', JSON.stringify(s.weatherSet));
  for (const k of Object.values(s.active)) if (k) { const m = s.mons[k]; console.log('  ', k, m.species, m.hp, JSON.stringify(m.boosts), 'last', m.lastMove, 'item', m.itemNow, m.itemGone, 'prot', m.protectedLast, 'entered', m.enteredTurn); } }
