// Parallel root (endgameExactPar) vs sequential endgameExact: same choices/values? speed with worker_threads?
import fs from 'fs';
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
const { S } = new Function(fs.readFileSync('solver.js', 'utf8') + '\nreturn {S};')();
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


const ROLLS = Array.from({ length: 16 }, (_, i) => 0.85 + i * 0.01);
const rolled = (f) => (o) => { const r = f(o); if (!r || !r.pct) return r; const hi = r.pct / 0.925; return { pct: r.pct, eff: r.eff, rolls: ROLLS.map((x) => x * hi) }; };
const st4 = mk();
st4.mons.b1 = mon('b1', 'me', 'Tyranitar', 120, ['Rock', 'Dark'], ['Iron Head', 'Protect'], { hp: 100 });
st4.mons.b2 = mon('b2', 'me', 'Excadrill', 150, ['Ground', 'Steel'], ['Iron Head', 'Protect'], { hp: 100 });
st4.mons.b3 = mon('b3', 'opp', 'Pelipper', 130, ['Water', 'Flying'], ['Hyper Voice', 'Protect'], { hp: 100 });
st4.mons.b4 = mon('b4', 'opp', 'Basculegion', 160, ['Water', 'Ghost'], ['Dragon Pulse', 'Protect'], { hp: 100 });
st4.bench = { me: ['b1', 'b2'], opp: ['b3', 'b4'] };
const POS = {
  lawrence: () => { const dm = rolled(dmgL); return { st: stL, mine: S.jointActions(stL, 'me', { dmg: dm, predictSwitch: false }), theirs: S.jointActions(stL, 'opp', { dmg: dm, predictSwitch: false }), ctx: { ...ctxL, dmg: dm } }; },
  '4v4': () => { const dm = rolled(dmg); return { st: st4, mine: S.jointActions(st4, 'me', { dmg: dm, predictSwitch: false }), theirs: S.jointActions(st4, 'opp', { dmg: dm, predictSwitch: false }), ctx: { dmg: dm, W: null, keys: null, P: {}, blend: 0.3, K: 999, base: S.score(st4), win: true, Droot: 2, Eroot: 1, Dinner: 1 } }; },
};
if (!isMainThread) {
  const p = POS[workerData.pos]();
  const cw = S.makeCellWorker(p.st, p.mine, p.theirs, p.ctx);
  parentPort.on('message', (m) => {
    if (m.type === 'cell') { const t0 = Date.now(); const r = cw.cell(m.i, m.j, m.d, m.deadline); r.ms = Date.now() - t0; parentPort.postMessage({ id: m.id, r }); }
    else if (m.type === 'line') parentPort.postMessage({ id: m.id, r: cw.line(m.i, m.j, m.depth, m.ms) });
  });
} else {
  const N = +(process.env.N || 2), MS = +(process.env.MS || 30000), MODE = process.env.MODE || 'both';
  // in-process pool (correctness) or worker_threads pool (speed); rows stick to a worker (i % N) so its table helps across depths
  function inProc(p) { const ws = Array.from({ length: N }, () => S.makeCellWorker(p.st, p.mine, p.theirs, p.ctx));
    return { size: N, cells: async (d, pairs, deadline) => pairs.map(([i, j]) => ws[i % N].cell(i, j, d, deadline)), line: async (i, j, depth, ms) => ws[i % N].line(i, j, depth, ms) }; }
  function threads(name) {
    const ws = Array.from({ length: N }, () => new Worker(new URL(import.meta.url), { workerData: { pos: name } }));
    let seq = 0; const waits = new Map();
    ws.forEach((w) => w.on('message', (m) => { const f = waits.get(m.id); waits.delete(m.id); f(m.r); }));
    const call = (w, msg) => new Promise((res) => { const id = ++seq; waits.set(id, res); w.postMessage({ ...msg, id }); });
    // queue per worker (row affinity) with stealing
    const stats = { batches: 0, cells: 0, busy: 0, sizes: [] };
    const cells = (d, pairs, deadline, onDone) => new Promise((resolve) => { stats.batches++; stats.cells += pairs.length; stats.sizes.push(pairs.length);
      const out = new Array(pairs.length); const qs = ws.map(() => []); pairs.forEach(([i, j], n) => qs[i % N].push(n)); let left = pairs.length, fin = 0;
      const next = (wi) => { let q = qs[wi]; if (!q.length) { q = qs.reduce((a, b) => (b.length > a.length ? b : a)); } if (!q.length) return; const n = q.shift(); const [i, j] = pairs[n];
        call(ws[wi], { type: 'cell', i, j, d, deadline }).then((r) => { stats.busy += r.ms; out[n] = r; fin++; if (onDone) onDone(fin); if (--left === 0) resolve(out); else next(wi); }); };
      ws.forEach((_, wi) => next(wi));
    });
    return { size: N, cells, line: (i, j, depth, ms) => call(ws[i % N], { type: 'line', i, j, depth, ms }), close: () => ws.forEach((w) => w.terminate()), stats };
  }
  const brief = (r) => r && `d${r.d} v=${r.value.toFixed(4)} full=${r.full} rows=${[...r.rows.keys()].length} best=${[...r.rows.entries()].map(([i, v]) => [i, v.reduce((a, w, k) => a + w * r.eqY[k], 0)]).sort((a, b) => b[1] - a[1])[0][0]} mm=${r.maximin ? r.maximin.slice(0, 3).map((x) => x.i + ':' + x.worst.toFixed(3)).join(',') : '-'}`;
  for (const name of (process.env.POS || 'lawrence,4v4').split(',')) {
    const p = POS[name]();
    let t0 = Date.now();
    if (MODE !== 'par') { const r1 = S.endgameExact(p.st, p.mine, p.theirs, p.ctx, MS, null, {}, false, { maximin: true, line: false }); console.log(name, 'SEQ', brief(r1), Date.now() - t0, 'ms'); }
    if (MODE !== 'seq') {
      t0 = Date.now(); const r2 = await S.endgameExactPar(p.st, p.mine, p.theirs, p.ctx, MS, null, {}, false, { maximin: true, line: false }, inProc(p)); console.log(name, 'PAR(in-proc)', brief(r2), Date.now() - t0, 'ms');
      const pool = threads(name); t0 = Date.now(); const r3 = await S.endgameExactPar(p.st, p.mine, p.theirs, p.ctx, MS, null, {}, false, { maximin: true, line: false }, pool); console.log(name, `PAR(${N} threads)`, brief(r3), Date.now() - t0, 'ms', 'batches', pool.stats.batches, 'cells', pool.stats.cells, 'busy', pool.stats.busy, 'sizes', pool.stats.sizes.join(',')); pool.close();
    }
  }
}
