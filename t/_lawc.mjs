import fs from 'fs';
process.chdir('/home/claude/vgc');
const { S } = new Function(fs.readFileSync('solver.js', 'utf8') + '\nreturn {S};')();
const mv = (name, type, category, extra = {}) => ({ name, type, category, target: 'normal', priority: 0, accuracy: 100, contact: false, ...extra });
const M = {
  'Expanding Force': mv('Expanding Force', 'Psychic', 'Special'), 'Trick': mv('Trick', 'Psychic', 'Status'), 'Mystical Fire': mv('Mystical Fire', 'Fire', 'Special'), 'Protect': mv('Protect', 'Normal', 'Status', { target: 'self', priority: 4 }),
  'Rock Slide': mv('Rock Slide', 'Rock', 'Physical', { target: 'allAdjacentFoes', accuracy: 90 }), 'Knock Off': mv('Knock Off', 'Dark', 'Physical', { contact: true }), 'Low Kick': mv('Low Kick', 'Fighting', 'Physical', { contact: true }),
  'Kowtow Cleave': mv('Kowtow Cleave', 'Dark', 'Physical', { contact: true }), 'Sucker Punch': mv('Sucker Punch', 'Dark', 'Physical', { priority: 1, contact: true }), 'Swords Dance': mv('Swords Dance', 'Normal', 'Status', { target: 'self' }),
  'Scale Shot': mv('Scale Shot', 'Dragon', 'Physical', { accuracy: 90 }), 'Stomping Tantrum': mv('Stomping Tantrum', 'Ground', 'Physical', { contact: true }),
};
const mon = (key, side, name, speedBase, types, moves, extra = {}) => ({ key, side, name, speedBase, types, moves: moves.map((m) => M[m]), hp: 100, boosts: {}, status: '', item: '', itemGone: false, ability: '', mega: false, megaForm: null, fakeOutOK: false, protectedLast: false, inPlay: true, maxHp: 180, choiceLock: null, ...extra });
const st = { weather: 'Sand', weatherLeft: 1, terrain: 'Psychic', terrainLeft: 1, trLeft: 0, sides: { me: { tailwind: 0, canMega: true }, opp: { tailwind: 0, canMega: false } }, mons: {}, active: { me: ['ind', 'ttar'], opp: ['gambit', 'chomp'] }, bench: { me: [], opp: [] } };
for (const m of [
  mon('ind', 'me', 'Indeedee', 220, ['Psychic', 'Normal'], ['Expanding Force', 'Trick', 'Mystical Fire', 'Protect'], { hp: 18.2, item: 'Choice Scarf', ability: 'Psychic Surge' }),
  mon('ttar', 'me', 'Tyranitar', 124, ['Rock', 'Dark'], ['Rock Slide', 'Knock Off', 'Low Kick', 'Protect'], { boosts: { atk: -1 }, item: 'Tyranitarite', ability: 'Sand Stream', megaForm: { name: 'Tyranitar-Mega', types: ['Rock', 'Dark'], ability: 'Sand Stream', speedBase: 135 } }),
  mon('gambit', 'opp', 'Kingambit', 85, ['Dark', 'Steel'], ['Kowtow Cleave', 'Sucker Punch', 'Swords Dance', 'Protect'], { hp: 69, boosts: { atk: 1 }, item: 'Life Orb', ability: 'Defiant' }),
  mon('chomp', 'opp', 'Garchomp-Mega', 158, ['Dragon', 'Ground'], ['Scale Shot', 'Stomping Tantrum', 'Rock Slide', 'Protect'], { hp: 44, ability: 'Rough Skin', mega: false }),
]) st.mons[m.key] = m;
const BASE = { // pct at +0, non-mega
  'Expanding Force': { chomp: 38, gambit: 0 }, 'Mystical Fire': { chomp: 22, gambit: 50 },
  'Rock Slide': { chomp: 22, gambit: 9, ind: 35, ttar: 12 }, 'Knock Off': { chomp: 40, gambit: 12 }, 'Low Kick': { chomp: 32, gambit: 125 },
  'Kowtow Cleave': { ind: 140, ttar: 22 }, 'Sucker Punch': { ind: 95, ttar: 15 }, 'Scale Shot': { ind: 120, ttar: 45 }, 'Stomping Tantrum': { ind: 70, ttar: 88 },
};
const stage = (b) => (b >= 0 ? (2 + b) / 2 : 2 / (2 - b));
const dmg = ({ atk, def, move, spread, st, bpMult }) => {
  let p = (BASE[move.name] || {})[def.key] || 0;
  if (!p) return { pct: 0, eff: 0 };
  if (move.name === 'Expanding Force' && st.terrain === 'Psychic') p *= 1.5 * 1.3 * (spread ? 0.75 : 1);
  else if (spread) p *= 0.75;
  const b = (atk.boosts || {})[move.category === 'Physical' ? 'atk' : 'spa'] || 0;
  p *= stage(b) * (atk.mega && atk.key === 'ttar' ? 1.15 : 1) * (bpMult || 1);
  return { pct: p, eff: 1 };
};
const o = { dmg, predictSwitch: false };
const mj = S.jointActions(st, 'me', o), oj = S.jointActions(st, 'opp', o);

console.log('joints', mj.length, oj.length);
const seen = new Map(); for (const a of mj) { const d = S.describe(st, 'me', a); seen.set(d, (seen.get(d) || 0) + 1); }
console.log('dup descr', [...seen.entries()].filter(([, n]) => n > 1).length);
console.log(mj.slice(0, 12).map((a) => S.describe(st, 'me', a)));
