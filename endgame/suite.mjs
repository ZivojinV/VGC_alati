// Fixed endgame position set (step 0 of docs/endgame-plan.md).
// - replay: every turn of every replay in replays/ where each side has ≤3 Pokémon left (exactly as the app reads it)
// - gen: endgames made from replay positions with a seeded random generator (which Pokémon are left, HP, status,
//   field), so the set is the same on every run and on every machine with the same replays.
// An entry stores only how to rebuild the position; materialize() rebuilds it with the app's own code.
import fs from 'fs';
import path from 'path';

const REPLAYS = 'replays';
export const GEN_COUNT = 200;
const SIZES = [[1, 1, 0.12], [2, 1, 0.1], [1, 2, 0.1], [2, 2, 0.3], [3, 2, 0.1], [2, 3, 0.1], [3, 3, 0.18]];

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const aliveOf = (st, sd) => Object.values(st.mons).filter((m) => m.side === sd && m.hp > 0);

// parse again every time: buildSolverState infers spreads only for the replay loaded last (lastReplay)
const replay = (A, file, nick) => A.load(fs.readFileSync(path.join(REPLAYS, file), 'utf8'), nick);
function base(A, file, N, nick) {
  const { rp, me } = replay(A, file, nick);
  const b = A.buildSolverState(rp, N, me);
  if (b.error) return null;
  return b;
}

export function buildSuite(A, nick = 'zileu') {
  const files = fs.readdirSync(REPLAYS).filter((f) => /\.html?$/i.test(f)).sort();
  const out = [], pool = [];
  for (const f of files) {
    const { rp } = replay(A, f, nick);
    for (let N = 1; N < rp.turns.length; N++) {
      if (!rp.turns[N].start) continue;
      const b = base(A, f, N, nick);
      if (!b || !b.st.active.me.some(Boolean) || !b.st.active.opp.some(Boolean)) continue;
      const [a, o] = [aliveOf(b.st, 'me').length, aliveOf(b.st, 'opp').length];
      if (a <= 3 && o <= 3) out.push({ id: `r:${f}:${N}`, kind: 'replay', file: f, N });
      // any position whose sides have ≥3 Pokémon with a known set can seed generated endgames
      const all = (sd) => Object.values(b.st.mons).filter((m) => m.side === sd).length;
      if (all('me') >= 3 && all('opp') >= 3) pool.push({ file: f, N });
    }
  }
  const r = rng(20261203);
  for (let k = 0; k < GEN_COUNT; k++) {
    let x = r(), size = SIZES[0];
    for (const s of SIZES) { if (x < s[2]) { size = s; break; } x -= s[2]; }
    const src = pool[Math.floor(r() * pool.length)];
    out.push({ id: `g:${k}`, kind: 'gen', file: src.file, N: src.N, nMe: size[0], nOpp: size[1], seed: Math.floor(r() * 2 ** 31) });
  }
  return out;
}

// rebuild one entry as { st, reg } (the generated ones: random survivors, HP, status and field, volatile state cleared)
export function materialize(A, e, nick = 'zileu') {
  const b = base(A, e.file, e.N, nick);
  if (!b) throw new Error('position not readable');
  if (e.kind === 'replay') return b;
  const r = rng(e.seed);
  const { st } = b;
  const pick = (sd, n) => {
    const mons = Object.values(st.mons).filter((m) => m.side === sd);
    for (let i = mons.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [mons[i], mons[j]] = [mons[j], mons[i]]; }
    return mons.slice(0, n);
  };
  const STATUS = ['par', 'brn', 'psn'];
  for (const sd of ['me', 'opp']) {
    const keep = pick(sd, sd === 'me' ? e.nMe : e.nOpp);
    for (const m of Object.values(st.mons)) if (m.side === sd && !keep.includes(m)) m.hp = 0;
    for (const m of keep) {
      m.hp = r() < 0.35 ? 1 + Math.floor(r() * 35) : 1 + Math.floor(r() * 100);
      m.status = '';
      if (r() < 0.12) {
        const s = STATUS[Math.floor(r() * STATUS.length)];
        const immune = (s === 'par' && m.types.includes('Electric')) || (s === 'brn' && m.types.includes('Fire')) || (s === 'psn' && (m.types.includes('Poison') || m.types.includes('Steel')));
        if (!immune) m.status = s;
      }
      Object.assign(m, { boosts: {}, protectedLast: false, choiceLock: null, fakeOutOK: false, lastMove: null, lastFailed: false, taunt: 0, encore: null, disabled: null, perish: 0, sub: 0, trap: null, seed: null, yawn: 0, conf: 0, confN: 0, toxN: 0, slpAttempts: 0 });
    }
    st.active[sd] = keep.slice(0, 2).map((m) => m.key);
    if (st.active[sd].length < 2) st.active[sd].push(null);
    st.bench[sd] = keep.slice(2).map((m) => m.key);
    st.sides[sd] = { ...st.sides[sd], tailwind: 0, reflect: 0, ls: 0, veil: 0 };
  }
  // field: keep the replay's weather/terrain half of the time (with 1–5 turns left), otherwise clear it
  if (!(st.weather && r() < 0.5)) { st.weather = ''; delete st.weatherLeft; } else st.weatherLeft = 1 + Math.floor(r() * 5);
  if (!(st.terrain && r() < 0.5)) { st.terrain = ''; delete st.terrainLeft; } else st.terrainLeft = 1 + Math.floor(r() * 5);
  st.trLeft = 0;
  return b;
}

// class of a position: by Pokémon left, and for 3v3 whether most of them are within 2 hits
export function classify(A, st, dmg) {
  const me = aliveOf(st, 'me'), op = aliveOf(st, 'opp');
  const [a, o] = [me.length, op.length];
  if (a <= 2 && o <= 2) return '≤2v2';
  if (a <= 3 && o <= 3 && a + o <= 5) return '3v2/2v3';
  if (a === 3 && o === 3) {
    // hits needed for the strongest single-target attack of any opposing Pokémon (median roll)
    const hits = (def, foes, defSide) => {
      let best = 0;
      for (const atk of foes) for (const mv of atk.moves) {
        if (mv.category === 'Status') continue;
        const x = dmg({ atk, def, move: mv, spread: false, hh: false, st, defSide });
        if (x && x.pct > best) best = x.pct;
      }
      return best > 0 ? Math.ceil(def.hp / best) : 99;
    };
    const h = [...me.map((m) => hits(m, op, 'me')), ...op.map((m) => hits(m, me, 'opp'))];
    classify.lastHits = h;
    // "most within 1–2 hits": at least 4 of 6 need ≤2 hits and at least 2 of them only one hit
    return h.filter((x) => x <= 2).length >= 4 && h.filter((x) => x <= 1).length >= 2 ? '3v3 low HP' : '3v3';
  }
  return 'larger';
}
