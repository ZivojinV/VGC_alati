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
const ctx = { dmg, W: null, keys: null, P: {}, blend: 0.3, K: 999, base: S.score(st), win: true, Droot: 2, Eroot: 1, Dinner: 1 };
const t0 = Date.now(); const r = S.endgameExact(st, mj, oj, ctx, +(process.env.BUD || 60000), (d) => console.log("start depth", d, Date.now() - t0, "ms"), {}, !process.env.NOALL);
console.log('depth', r.d, 'solved', r.solved, 'value', r.value.toFixed(3), 'sims', r.sims);
const eq = r.cols.map((j, k) => [S.describe(st, 'opp', oj[j]), r.eqY[k]]).filter((x) => x[1] > 0.01);
console.log('opp equilibrium:', eq);
const rows = [...r.rows.entries()].map(([i, v]) => [S.describe(st, 'me', mj[i]), v.reduce((a, x, k) => a + x * r.eqY[k], 0)]).sort((a, b) => b[1] - a[1]).slice(0, 6);
console.log(rows);
// T6 after: EF->Chomp + Low Kick->Gambit vs double Protect
const iMe = mj.findIndex((a) => S.describe(st, 'me', a) === 'Indeedee: Expanding Force → Garchomp-Mega + Tyranitar: Low Kick → Kingambit');
const iOp = oj.findIndex((a) => S.describe(st, 'opp', a) === 'Kingambit: Protect + Garchomp-Mega: Protect');
const outs = S.outcomes(st, mj[iMe], oj[iOp], dmg, 2, null, 0);
console.log('T5 outcomes', outs.length, outs.map((x) => x.p.toFixed(2)));
const s6 = outs[0].st;
console.log('T6 state: terrain', s6.terrain, 'weather', s6.weather, 'locks', Object.values(s6.mons).map((m) => m.name + ':' + m.choiceLock + ':' + m.hp.toFixed(0)));
const mj6 = S.jointActions(s6, 'me', o), oj6 = S.jointActions(s6, 'opp', o);
const r6 = S.endgameExact(s6, mj6, oj6, { ...ctx, base: S.score(s6) }, 200000, null, {}, true);
console.log('T6 depth', r6.d, 'solved', r6.solved, 'value', r6.value.toFixed(3));
console.log('opp eq', r6.cols.map((j, k) => [S.describe(s6, 'opp', oj6[j]), r6.eqY[k].toFixed(2)]).filter((x) => +x[1] > 0.01));
console.log([...r6.rows.entries()].map(([i, v]) => [S.describe(s6, 'me', mj6[i]), v.reduce((a, x, k) => a + x * r6.eqY[k], 0).toFixed(3)]).sort((a, b) => b[1] - a[1]).slice(0, 5));
// play the main line
const ctxL = { ...r6.ctx, deadline: 0 };
