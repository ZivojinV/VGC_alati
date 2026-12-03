// Overnight batch: every turn of every replay solved with the exact solver (same code as the app, no browser).
//   [OUT=results] node tools/batch-analyze.mjs [folder=replays] [--nick zileu] [--workers N] [--small ms] [--big ms] [--line ms] [--only text] [--turns 3,5] [--heap MB] [--cap ×]
// Per turn: position before the turn (spreads inferred from damage like the app) → exact search (iterative deepening
// until the time limit, result of the last finished depth): safe move (maximin), equilibrium, value of the move
// you actually played, main line with HP after every turn.
// Results: results/<replay>.json after EVERY turn (finished turns are skipped on a re-run; turns with an error are
// tried again), progress in results/progress.log.
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { loadApp } from './app-node.mjs';

const ROOT = new URL('..', import.meta.url);
const OUT = new URL((process.env.OUT || 'results').replace(/\/?$/, '/'), ROOT);

function args() {
  const a = process.argv.slice(2), o = { cap: 1, heap: 1400, folder: 'replays', nick: 'zileu', workers: Math.max(1, os.cpus().length - 2), small: 180000, big: 720000, line: 15000, only: '', turns: null };
  for (let k = 0; k < a.length; k++) {
    const x = a[k];
    if (x === '--nick') o.nick = a[++k];
    else if (x === '--workers') o.workers = +a[++k];
    else if (x === '--small') o.small = +a[++k];
    else if (x === '--big') o.big = +a[++k];
    else if (x === '--line') o.line = +a[++k];
    else if (x === '--only') o.only = a[++k];
    else if (x === '--heap') o.heap = +a[++k];
    else if (x === '--cap') o.cap = +a[++k];
    else if (x === '--turns') o.turns = a[++k].split(',').map(Number);
    else o.folder = x;
  }
  return o;
}
const resFile = (f) => new URL(f.replace(/\.html?$/i, '') + '.json', OUT);
const fmtMin = (ms) => { const m = Math.round(ms / 60000); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };

async function main() {
  const o = args();
  fs.mkdirSync(OUT, { recursive: true });
  const logF = new URL('progress.log', OUT);
  const log = (s) => { const n = new Date(), p2 = (x) => String(x).padStart(2, '0'); const line = `${n.getFullYear()}-${p2(n.getMonth() + 1)}-${p2(n.getDate())} ${p2(n.getHours())}:${p2(n.getMinutes())}:${p2(n.getSeconds())}  ${s}`; console.log(line); fs.appendFileSync(logF, line + '\n'); };
  const files = fs.readdirSync(o.folder).filter((f) => /\.html?$/i.test(f) && (!o.only || f.includes(o.only))).sort();
  // which turns: the position before each turn where both sides have someone on the field
  const A = loadApp();
  const jobs = [], docs = {};
  for (const f of files) {
    const text = fs.readFileSync(path.join(o.folder, f), 'utf8');
    let lr;
    try { lr = A.load(text, o.nick); } catch (e) { log(`${f}: replay se ne čita (${e.message})`); continue; }
    const { rp, me } = lr;
    const rf = resFile(f);
    const doc = fs.existsSync(rf) ? JSON.parse(fs.readFileSync(rf, 'utf8')) : { file: f, me, players: rp.players, winner: rp.winner || null, won: rp.winner ? rp.winner === rp.players[me] : null, turns: {} };
    docs[f] = doc;
    for (let N = 1; N < rp.turns.length; N++) {
      if (!rp.turns[N].start || (o.turns && !o.turns.includes(N))) continue;
      const done = doc.turns[N];
      if (done && !done.error && !done.partial) continue;
      const b = A.buildSolverState(rp, N, me);
      if (b.error) { doc.turns[N] = { N, skipped: b.error }; continue; }
      const alive = (sd) => Object.values(b.st.mons).filter((m) => m.side === sd && m.hp > 0).length;
      const act = (sd) => b.st.active[sd].filter(Boolean).length;
      if (!act('me') || !act('opp')) continue;
      const [am, ao] = [alive('me'), alive('opp')];
      if (am > 4 || ao > 4) continue;
      const budget = Math.max(am, ao) <= 2 ? o.small : o.big;
      jobs.push({ file: f, folder: o.folder, nick: o.nick, N, size: `${am}v${ao}`, budget, line: o.line, heap: o.heap, cap: o.cap });
    }
    fs.writeFileSync(rf, JSON.stringify(doc, null, 1));
  }
  const W = Math.min(o.workers, jobs.length);
  const totalBudget = jobs.reduce((a, j) => a + j.budget + j.line * 2, 0);
  log(`start: ${files.length} replay-a, ${jobs.length} turna za računanje, ${W} workera, najviše ~${fmtMin(totalBudget / Math.max(1, W))} (limit 2v2 ${fmtMin(o.small)}, veće ${fmtMin(o.big)})`);
  if (!jobs.length) return;
  const t0 = Date.now();
  let next = 0, done = 0, usedBudget = 0, usedTime = 0;
  const save = (f) => fs.writeFileSync(resFile(f), JSON.stringify(docs[f], null, 1));
  await new Promise((resolveAll) => {
    let running = 0;
    const spawn = () => {
      if (next >= jobs.length) { if (!running) resolveAll(); return; }
      const job = jobs[next++];
      running++;
      const w = new Worker(new URL(import.meta.url), { workerData: job, resourceLimits: { maxOldGenerationSizeMb: job.heap || 1400 } });
      const tj = Date.now();
      let finished = false, partial = null;
      const finish = (res) => {
        if (finished) return; finished = true;
        docs[job.file].turns[job.N] = res; save(job.file);
        done++; usedBudget += job.budget + job.line * 2; usedTime += Date.now() - tj;
        // remaining time: the rest of the budgets, scaled by how much of its budget a turn really used so far
        const rest = jobs.slice(next).reduce((a, j) => a + j.budget + j.line * 2, 0);
        const eta = (rest * (usedTime / usedBudget)) / W;
        log(`${done}/${jobs.length}  ${job.file.replace(/^Gen9ChampionsVGC2026RegMCBo3-/, '').replace(/\.html?$/, '')} T${job.N} ${job.size}: ${res.error ? 'GREŠKA ' + res.error : `dubina ${res.d}${res.full ? ' (do kraja)' : ''}, ${Math.round((Date.now() - tj) / 1000)} s, Δ ${res.diff && res.diff.eq != null ? Math.round(res.diff.eq * 100) : '?'} poena`}  · prošlo ${fmtMin(Date.now() - t0)}, ostalo ~${fmtMin(eta)}`);
        running--; spawn();
      };
      w.on('message', (m) => {
        if (m && m.type === 'partial' && !finished) { partial = { ...m.res, partial: true }; docs[job.file].turns[job.N] = partial; save(job.file); }
        if (m && m.type === 'result') finish(m.res);
      });
      w.on('error', (e) => finish({ ...(partial || { N: job.N, size: job.size }), error: String(e && e.message || e) }));
      w.on('exit', (code) => finish({ ...(partial || { N: job.N, size: job.size }), error: `worker exit ${code}` }));
    };
    for (let k = 0; k < W; k++) spawn();
  });
  log(`gotovo: ${done} turna za ${fmtMin(Date.now() - t0)}`);
}

// ---------- worker: one turn ----------
function workerMain() {
  const job = workerData;
  let res;
  try { res = solveTurn(job); } catch (e) { res = { N: job.N, size: job.size, error: String(e && e.stack || e).slice(0, 600) }; }
  parentPort.postMessage({ type: 'result', res });
}
function solveTurn(job) {
  const A = loadApp();
  const { S } = A;
  const text = fs.readFileSync(path.join(job.folder, job.file), 'utf8');
  const { rp, me } = A.load(text, job.nick);
  const built = A.buildSolverState(rp, job.N, me);
  if (built.error) return { N: job.N, size: job.size, error: built.error };
  const { st, reg } = built;
  // same context as Pozicija (pzCtx): app default settings, his model = equilibrium + habits
  const dmg = A.makeDmg(reg), cfg = A.solverCfg();
  const blend = cfg.P.blend != null ? cfg.P.blend : S.DEFAULT_P.blend;
  const mine = S.jointActions(st, 'me', { dmg, predictSwitch: false }), theirs = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
  const ctx = { dmg, W: cfg.W, keys: cfg.keys, P: cfg.P, blend, K: 6, base: S.score(st, cfg.W, cfg.keys), nodes: 0, sims: 0, deadline: 0, Droot: 2, Dinner: 1, win: true, Eroot: cfg.W.sporedneDubina != null ? cfg.W.sporedneDubina : 1, Einner: 0, capScale: job.cap || 1 };
  const oS = me === 'p1' ? 'p2' : 'p1';
  const myIdx = A.matchJoint(mine, A.actualJoint(rp, job.N, me, st, 'me'));
  const oppIdx = A.matchJoint(theirs, A.actualJoint(rp, job.N, oS, st, 'opp'));
  const t0 = Date.now();
  const depths = [];
  const desc = (sd, j) => (j == null || j < 0 ? null : S.describe(st, sd, sd === 'me' ? mine[j] : theirs[j]));
  const played = (side) => {
    const evs = [];
    for (const e of rp.turns[job.N].events) { if (e.t === 'upkeep') break; if (e.side === side) { const t = A.evText(rp, e); if (t) evs.push(t.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')); } }
    return evs;
  };
  const base = { N: job.N, size: job.size, mine: mine.length, theirs: theirs.length, myIdx, oppIdx, myDesc: desc('me', myIdx), oppDesc: desc('opp', oppIdx), myLog: played(me), oppLog: played(oS), inferred: built.inferred, missing: built.missing && built.missing.length ? built.missing : null, field: fieldOf(st) };
  // the result of one finished depth (lines only on the final one)
  const summarize = (b) => {
    const eqVal = (i) => { const r = b.rows.get(i); return r ? r.reduce((a, w, k) => a + w * b.eqY[k], 0) : null; };
    let bestEq = -1, bestEqV = -Infinity;
    for (const i of b.rows.keys()) { const v = eqVal(i); if (v > bestEqV) { bestEqV = v; bestEq = i; } }
    const mm = b.maximin || [];
    const safe = mm.find((m) => !m.bound) || null;
    const mine1 = mm.find((m) => m.i === myIdx) || null;
    const r4 = (v) => (v == null ? null : +v.toFixed(4));
    const compact = (line) => (line || []).map((l) => ({ me: l.me, opp: l.opp, pOpp: l.pOpp != null ? r4(l.pOpp) : undefined, value: r4(l.value), guar: r4(l.guar), log: l.log, after: l.after, luck: l.luck && l.luck.length ? l.luck.map((x) => ({ ev: x.ev, p: r4(x.p), v: r4(x.v) })) : undefined, end: l.end, cut: l.cut, mixMe: l.mixMe, mixOpp: l.mixOpp }));
    const res = {
      ...base, d: b.d, full: !!b.full, ms: Date.now() - t0, sims: b.sims, depths,
      value: r4(b.value),
      eqMe: (b.eqX || []).map(([i, p]) => [desc('me', i), r4(p)]),
      eqOpp: b.cols.map((j, k) => [desc('opp', j), r4(b.eqY[k])]).filter(([, p]) => p > 0.001).sort((x, y) => y[1] - x[1]),
      safe: safe ? { i: safe.i, desc: desc('me', safe.i), guar: r4(safe.worst), eq: r4(eqVal(safe.i)), worstReply: desc('opp', safe.worstJ) } : null,
      best: bestEq >= 0 ? { i: bestEq, desc: desc('me', bestEq), eq: r4(bestEqV) } : null,
      my: myIdx >= 0 ? { eq: r4(eqVal(myIdx)), guar: mine1 ? r4(mine1.worst) : null, guarIsBound: mine1 ? !!mine1.bound : null, worstReply: mine1 ? desc('opp', mine1.worstJ) : null, vsActual: oppIdx >= 0 && b.cols.includes(oppIdx) && b.rows.get(myIdx) ? r4(b.rows.get(myIdx)[b.cols.indexOf(oppIdx)]) : null } : null,
      maximin: mm.slice(0, 12).map((m) => ({ desc: desc('me', m.i), guar: r4(m.worst), bound: m.bound || undefined, eq: r4(eqVal(m.i)) })),
      line: compact(b.line),
      safeLine: b.plan && b.plan.safe ? compact(b.plan.safe.line) : null,
    };
    // how much the move I played gives up: against his equilibrium (vs the best move) and in the guarantee (vs the safe move)
    res.diff = {
      eq: res.my && res.my.eq != null && res.best ? r4(res.best.eq - res.my.eq) : null,
      eqVsSafe: res.my && res.my.eq != null && res.safe ? r4(res.safe.eq - res.my.eq) : null,
      guar: res.my && res.my.guar != null && res.safe ? r4(res.safe.guar - res.my.guar) : null,
    };
      return res;
  };
  const b = S.endgameExact(st, mine, theirs, ctx, job.budget, null, { mine: [myIdx], opp: [oppIdx] }, false, {
    maximin: true, untilFull: true, noLines: true, lineMs: job.line, planMs: job.line, maximinRows: 12,
    onDepth: (x) => {
      depths.push({ d: x.d, value: +x.value.toFixed(4), ms: Date.now() - t0, sims: x.sims, mem: Math.round(process.memoryUsage().heapUsed / 1e6) });
      // every finished depth is saved right away (a long run that dies later keeps it)
      try { parentPort.postMessage({ type: 'partial', res: summarize(x) }); } catch (e) { /* the final result still comes */ }
    },
  });
  if (!b) return { ...base, error: 'ni dubina 1 nije stigla da se završi', depths };
  return summarize(b);
}
function fieldOf(st) {
  const mon = (k) => { const m = st.mons[k]; const b = Object.entries(m.boosts || {}).filter(([, v]) => v).map(([s, v]) => `${s}${v > 0 ? '+' : ''}${v}`).join(' '); return `${m.name} ${Math.round(m.hp)}%${m.status ? ' ' + m.status : ''}${b ? ' (' + b + ')' : ''}${m.mega ? ' Mega' : ''}`; };
  return {
    me: st.active.me.filter(Boolean).map(mon), meBench: st.bench.me.filter((k) => st.mons[k].hp > 0).map(mon),
    opp: st.active.opp.filter(Boolean).map(mon), oppBench: st.bench.opp.filter((k) => st.mons[k].hp > 0).map(mon),
    weather: st.weather || null, terrain: st.terrain || null, trLeft: st.trLeft || 0, tailwind: [st.sides.me && st.sides.me.tailwind || 0, st.sides.opp && st.sides.opp.tailwind || 0],
  };
}

if (isMainThread) main(); else workerMain();
