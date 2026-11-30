// Benchmark of the exact search (no browser, no real calc: damage comes from fixed tables).
// node bench.mjs            -> timings per depth
// node --cpu-prof bench.mjs -> CPU profile (open the .cpuprofile in Chrome DevTools > Performance)
import fs from 'fs';
const { S } = new Function(fs.readFileSync(process.env.SOLVER || 'solver.js', 'utf8') + '\nreturn {S};')();
const mv = (name, type, category, extra = {}) => ({ name, type, category, target: 'normal', priority: 0, accuracy: 100, contact: false, ...extra });
const MOVES = {
  'Close Combat': mv('Close Combat', 'Fighting', 'Physical', { contact: true }), 'Protect': mv('Protect', 'Normal', 'Status', { target: 'self', priority: 4 }),
  'Flamethrower': mv('Flamethrower', 'Fire', 'Special'), 'Hyper Voice': mv('Hyper Voice', 'Normal', 'Special', { target: 'allAdjacentFoes' }),
  'Draco Meteor': mv('Draco Meteor', 'Dragon', 'Special', { accuracy: 90 }), 'Iron Head': mv('Iron Head', 'Steel', 'Physical', { contact: true }),
  'Dragon Pulse': mv('Dragon Pulse', 'Dragon', 'Special'), 'Sucker Punch': mv('Sucker Punch', 'Dark', 'Physical', { priority: 1, contact: true }),
};
const mon = (key, side, name, speedBase, types, moves, extra = {}) => ({ key, side, name, speedBase, types, moves: moves.map((m) => MOVES[m]), hp: 100, boosts: {}, status: '', item: '', itemGone: false, ability: '', mega: false, megaForm: null, fakeOutOK: false, protectedLast: false, inPlay: true, maxHp: 160, ...extra });
function state(mons, active, bench) { const st = { weather: '', terrain: '', trLeft: 0, sides: { me: { tailwind: 0, canMega: false }, opp: { tailwind: 0, canMega: false } }, mons: {}, active, bench }; for (const m of mons) st.mons[m.key] = m; return st; }
const T = { 'Close Combat': { gol: 40, arch: 60 }, 'Flamethrower': { gol: 91, arch: 30 }, 'Hyper Voice': { gol: 30, arch: 25 }, 'Iron Head': { snea: 54, sala: 20 }, 'Dragon Pulse': { snea: 60, sala: 110 }, 'Draco Meteor': { arch: 67, gol: 50 }, 'Sucker Punch': { snea: 30, sala: 25 } };
const dmg = ({ move, def, spread }) => { let pct = (T[move.name] || {})[def.key] || 0; if (spread) pct *= 0.75; return { pct, eff: 1 }; };
const mk = () => state([
  mon('snea', 'me', 'Sneasler', 200, ['Fighting', 'Poison'], ['Close Combat', 'Protect'], { hp: 60 }),
  mon('sala', 'me', 'Salamence', 167, ['Dragon', 'Flying'], ['Flamethrower', 'Hyper Voice', 'Draco Meteor', 'Protect'], { hp: 70 }),
  mon('gol', 'opp', 'Golisopod', 100, ['Bug', 'Steel'], ['Iron Head', 'Sucker Punch', 'Protect'], { hp: 80 }),
  mon('arch', 'opp', 'Archaludon', 90, ['Steel', 'Dragon'], ['Dragon Pulse', 'Protect'], { hp: 90 }),
], { me: ['snea', 'sala'], opp: ['gol', 'arch'] }, { me: [], opp: [] });
const ctxOf = (st, extra) => ({ noRollout: true, dmg, W: null, keys: null, P: {}, blend: 0, K: 999, base: S.score(st), nodes: 0, sims: 0, win: true, memo: new Map(), ...extra });

const mv2 = (name, type, category, extra = {}) => ({ name, type, category, target: 'normal', priority: 0, accuracy: 100, contact: false, ...extra });
const M2 = {
  'Expanding Force': mv2('Expanding Force', 'Psychic', 'Special'), 'Trick': mv2('Trick', 'Psychic', 'Status'), 'Mystical Fire': mv2('Mystical Fire', 'Fire', 'Special'), 'Protect': mv2('Protect', 'Normal', 'Status', { target: 'self', priority: 4 }),
  'Rock Slide': mv2('Rock Slide', 'Rock', 'Physical', { target: 'allAdjacentFoes', accuracy: 90 }), 'Knock Off': mv2('Knock Off', 'Dark', 'Physical', { contact: true }), 'Low Kick': mv2('Low Kick', 'Fighting', 'Physical', { contact: true }),
  'Kowtow Cleave': mv2('Kowtow Cleave', 'Dark', 'Physical', { contact: true }), 'Sucker Punch': mv2('Sucker Punch', 'Dark', 'Physical', { priority: 1, contact: true }), 'Swords Dance': mv2('Swords Dance', 'Normal', 'Status', { target: 'self' }),
  'Scale Shot': mv2('Scale Shot', 'Dragon', 'Physical', { accuracy: 90 }), 'Stomping Tantrum': mv2('Stomping Tantrum', 'Ground', 'Physical', { contact: true }),
};
const mon2 = (key, side, name, speedBase, types, moves, extra = {}) => ({ key, side, name, speedBase, types, moves: moves.map((m) => M2[m]), hp: 100, boosts: {}, status: '', item: '', itemGone: false, ability: '', mega: false, megaForm: null, fakeOutOK: false, protectedLast: false, inPlay: true, maxHp: 180, choiceLock: null, ...extra });
const stL = { weather: 'Sand', weatherLeft: 1, terrain: 'Psychic', terrainLeft: 1, trLeft: 0, sides: { me: { tailwind: 0, canMega: true }, opp: { tailwind: 0, canMega: false } }, mons: {}, active: { me: ['ind', 'ttar'], opp: ['gambit', 'chomp'] }, bench: { me: [], opp: [] } };
for (const m of [
  mon2('ind', 'me', 'Indeedee', 220, ['Psychic', 'Normal'], ['Expanding Force', 'Trick', 'Mystical Fire', 'Protect'], { hp: 18.2, item: 'Choice Scarf', ability: 'Psychic Surge' }),
  mon2('ttar', 'me', 'Tyranitar', 124, ['Rock', 'Dark'], ['Rock Slide', 'Knock Off', 'Low Kick', 'Protect'], { boosts: { atk: -1 }, item: 'Tyranitarite', ability: 'Sand Stream', megaForm: { name: 'Tyranitar-Mega', types: ['Rock', 'Dark'], ability: 'Sand Stream', speedBase: 135 } }),
  mon2('gambit', 'opp', 'Kingambit', 85, ['Dark', 'Steel'], ['Kowtow Cleave', 'Sucker Punch', 'Swords Dance', 'Protect'], { hp: 69, boosts: { atk: 1 }, item: 'Life Orb', ability: 'Defiant' }),
  mon2('chomp', 'opp', 'Garchomp-Mega', 158, ['Dragon', 'Ground'], ['Scale Shot', 'Stomping Tantrum', 'Rock Slide', 'Protect'], { hp: 44, ability: 'Rough Skin', mega: false }),
]) stL.mons[m.key] = m;
const BASE2 = { // pct at +0, non-mega
  'Expanding Force': { chomp: 38, gambit: 0 }, 'Mystical Fire': { chomp: 22, gambit: 50 },
  'Rock Slide': { chomp: 22, gambit: 9, ind: 35, ttar: 12 }, 'Knock Off': { chomp: 40, gambit: 12 }, 'Low Kick': { chomp: 32, gambit: 125 },
  'Kowtow Cleave': { ind: 140, ttar: 22 }, 'Sucker Punch': { ind: 95, ttar: 15 }, 'Scale Shot': { ind: 120, ttar: 45 }, 'Stomping Tantrum': { ind: 70, ttar: 88 },
};
const stage2 = (b) => (b >= 0 ? (2 + b) / 2 : 2 / (2 - b));
const dmgL = ({ atk, def, move, spread, st, bpMult }) => {
  let p = (BASE2[move.name] || {})[def.key] || 0;
  if (!p) return { pct: 0, eff: 0 };
  if (move.name === 'Expanding Force' && st.terrain === 'Psychic') p *= 1.5 * 1.3 * (spread ? 0.75 : 1);
  else if (spread) p *= 0.75;
  const b = (atk.boosts || {})[move.category === 'Physical' ? 'atk' : 'spa'] || 0;
  p *= stage2(b) * (atk.mega && atk.key === 'ttar' ? 1.15 : 1) * (bpMult || 1);
  return { pct: p, eff: 1 };
};
const oL = { dmg: dmgL, predictSwitch: false };
const mjL = S.jointActions(stL, 'me', oL), ojL = S.jointActions(stL, 'opp', oL);
const ctxL = { dmg: dmgL, W: null, keys: null, P: {}, blend: 0.3, K: 999, base: S.score(stL), win: true, Droot: 2, Eroot: 1, Dinner: 1 };

// browser-like damage cache: string key per call (like makeDmg in calc-core.js)
const { dmgCache } = new Function(fs.readFileSync('calc-core.js', 'utf8').replace(/^const C = .*$/m, '') + '\nreturn { dmgCache };')();
// ROLLS=1: damage comes with 16 rolls (85-100%), like the real calc, so KO-on-a-roll chance events happen
const ROLLS = Array.from({ length: 16 }, (_, i) => 0.85 + i * 0.01);
function rolled(f) {
  if (!process.env.ROLLS) return f;
  return (o) => { const r = f(o); if (!r || !r.pct) return r; const hi = r.pct / 0.925; return { pct: r.pct, eff: r.eff, rolls: ROLLS.map((x) => x * hi) }; };
}
function keyed(f0) {
  const f = rolled(f0);
  if (!process.env.DMGKEY) return f;
  if (process.env.DMGKEY === '2') return dmgCache(f);
  const cache = new Map();
  return (o) => { const { atk, def, move, spread, hh, st, defSide, crit, bpMult } = o; const sc = st.sides[defSide] || {}; const ab = atk.boosts || {}, db = def.boosts || {};
    const key = [atk.key, atk.mega, ab.atk | 0, ab.spa | 0, atk.status, atk.itemGone, def.key, def.mega, db.def | 0, db.spd | 0, def.itemGone, move.name, spread, hh, st.weather, st.terrain, sc.reflect > 0, sc.ls > 0, sc.veil > 0, !!crit, bpMult || 1, atk.item, atk.abOverride, def.item, def.abOverride].join('|');
    let r = cache.get(key); if (r === undefined) { r = f(o); cache.set(key, r); } return r; };
}
// fixed depths, shared memo (deterministic: compare value and sims between versions)
function fixed(name, st, mj, oj, ctx0, maxD) {
  const memo = new Map(), supp = new Map(), rollMemo = new Map(); const t0 = Date.now(); const out = [];
  for (let d = 1; d <= maxD; d++) {
    const ctx = { ...ctx0, exact: true, memo, supp, rollMemo, open: false, cut: false, nodes: 0, sims: 0, K0: 3, brK: 6, Dinner: 1 };
    const r = S.solveRootExact(st, mj, oj, d, ctx, { mine: [], opp: [] });
    out.push(`d${d}=${r.sol.value.toFixed(5)}/${ctx.sims}`);
    console.log(`  ${name} depth ${d}: value ${r.sol.value.toFixed(5)} sims ${ctx.sims} root ${r.R.length}x${r.C.length} cum ${Date.now() - t0} ms`);
  }
  return out.join(' ');
}
function run(name, st, mj, oj, ctx, ms) {
  const t0 = Date.now(); let last = t0;
  const r = S.endgameExact(st, mj, oj, ctx, ms, (d, a, n, phase) => { if (a === 0 && n === 1 && phase === undefined) { const t = Date.now(); if (d > 1) console.log(`  ${name} depth ${d - 1} done at ${t - t0} ms`); last = t; } }, {}, false, { line: false });
  console.log(`${name}: depth ${r.d}, value ${r.value.toFixed(3)}, full ${r.full}, sims ${r.sims}, ${Date.now() - t0} ms, joints ${mj.length}x${oj.length}`);
}
// 2) 2v2 + 2 on the bench each side (4v4)
const st4 = mk();
st4.mons.b1 = mon('b1', 'me', 'Tyranitar', 120, ['Rock', 'Dark'], ['Iron Head', 'Protect'], { hp: 100 });
st4.mons.b2 = mon('b2', 'me', 'Excadrill', 150, ['Ground', 'Steel'], ['Iron Head', 'Protect'], { hp: 100 });
st4.mons.b3 = mon('b3', 'opp', 'Pelipper', 130, ['Water', 'Flying'], ['Hyper Voice', 'Protect'], { hp: 100 });
st4.mons.b4 = mon('b4', 'opp', 'Basculegion', 160, ['Water', 'Ghost'], ['Dragon Pulse', 'Protect'], { hp: 100 });
st4.bench = { me: ['b1', 'b2'], opp: ['b3', 'b4'] };
const o4 = { dmg, predictSwitch: false };
const mj4 = S.jointActions(st4, 'me', o4), oj4 = S.jointActions(st4, 'opp', o4);
if (process.env.FIXED) {
  const sig = [];
  sig.push(fixed('lawrence', stL, mjL, ojL, { ...ctxL, dmg: keyed(dmgL) }, +(process.env.DL || 4)));

  sig.push(fixed('4v4', st4, mj4, oj4, { dmg: keyed(dmg), W: null, keys: null, P: {}, blend: 0.3, K: 999, base: S.score(st4), win: true, Droot: 2, Eroot: 1, Dinner: 1 }, +(process.env.D4 || 3)));
  console.log('SIGNATURE ' + sig.join(' | '));
} else {
  run('lawrence T5 (2v2)', stL, mjL, ojL, ctxL, 60000);
  run('4v4 (2 bench each)', st4, mj4, oj4, { dmg, W: null, keys: null, P: {}, blend: 0.3, K: 999, base: S.score(st4), win: true, Droot: 2, Eroot: 1, Dinner: 1 }, +(process.env.MS || 40000));
}
