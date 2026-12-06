// ---------- Turn analysis (one-turn solver) ----------
const DEFAULT_SOLVER_CFG = `# Težine ocene pozicije (veće = važnije)
alive = 0.6       # vrednost živog Pokemona
hp = 0.4          # vrednost punog HP-a (po Pokemonu)
speed = 0.08      # kontrola brzine (Tailwind/TR): po preostalom turnu, koliko menja ko udara prvi
trThreat = 0.6    # TR još nije gore, ali živ setter: koliko od toga se već računa (ubiti settera ga briše)
boostOff = 0.08   # po Atk/SpA stage-u aktivnog Pokemona
boostDef = 0.04   # po Def/SpD stage-u
boostSpe = 0.05   # po Spe stage-u
weather = 0.15    # vreme koje odgovara tvom/njegovom timu
key = 0.4         # bonus ključnom Pokemonu po živoj meti
mega = 0.1        # Mega još dostupna

# Ključni Pokemoni: tvoj Pokemon: protiv koga je ključan
Tyranitar: Alakazam-Mega, Delphox-Mega
Salamence: Rillaboom

# Navike protivnika (model igrača; >1 = češće, <1 = ređe)
navika.blend = 0.5            # 0 = čista teorija igara, 1 = samo navike
navika.protect.ugrozen = 4    # Protect na Pokemonu kome pretiš velikom štetom
navika.prag = 50              # koliko % štete se računa kao "ugrožen"
navika.protect.t1 = 2         # Protect u prvom turnu
navika.fakeout = 3            # Fake Out kad radi
navika.tailwind = 3           # Tailwind kad ga nema
navika.trickroom = 3          # Trick Room kad ga nema
navika.switch = 0.4           # switch
navika.double = 1.3           # oba napada u istu metu
navika.mega = 3               # Mega evolucija kad je dostupna
navika.status = 0.5           # ostali status moveovi
navika.sleep = 2              # sleep move (Hypnosis, Spore, Yawn...) kad meta može da zaspi
sleep = 0.35                  # koliko vrednosti gubi Pokemon koji spava
freeze = 0.4                  # ... koji je zamrznut
par = 0.12                    # ... paralizovan (brzina se računa posebno)
burn = 0.25                   # ... fizički napadač sa burnom
poison = 0.06                 # ... otrovan
conf = 0.12                   # ... confused
sporedne = 2                  # analiza turna: koliko sporednih šansi da grana (crit koji menja KO, flinch, burn/para/freeze, pad statova, full para, confusion)
sporedneDubina = 1            # pretraga unapred: isto, samo za prvi turn (dublje: najverovatniji ishod)
sub = 0.08                    # Substitute na terenu
seed = 0.04                   # Leech Seed na Pokemonu
trapped = 0.03                # zarobljen (Infestation i sl.)
navika.taunt = 1.5            # Taunt na settera (kad meta ima status moveove)
navika.encore = 1.5           # Encore kad je meta poslednje igrala status move`;
let solverCfgText = null;
function solverCfg() { if (solverCfgText == null) solverCfgText = teamGet('solvercfg', DEFAULT_SOLVER_CFG); return S.parseConfig(solverCfgText); }

// short labels for volatile effects (Taunt, Encore, Substitute...) on a solver Pokemon
function volTxt(m) {
  const t = [];
  if (m.taunt > 0) t.push(`Taunt ${m.taunt}`);
  if (m.encore) t.push(`Encore: ${m.encore.move} (${m.encore.left})`);
  if (m.disabled) t.push(`Disable: ${m.disabled.move} (${m.disabled.left})`);
  if (m.perish > 0) t.push(`Perish ${m.perish}`);
  if (m.sub > 0) t.push('Substitute');
  if (m.seed) t.push('Leech Seed');
  if (m.trap) t.push('zarobljen');
  if (m.imprison) t.push('Imprison');
  if (m.abOverride) t.push(`ability: ${m.abOverride}`);
  if (m.conf) t.push('confused');
  if (m.yawn) t.push('Yawn');
  return t;
}
// Champions move changes not in the dex data (1.3.0, Dec 2026; Showdown data/mods/champions/moves.ts)
const CHAMPIONS_MOVES = { 'Rock Slide': { accuracy: 95, flinch: 20 }, 'Screech': { accuracy: 100 }, 'Metal Sound': { accuracy: 100 }, 'Steel Wing': { accuracy: 100 }, 'Frost Breath': { accuracy: 100 } };
function solverMoves(info) {
  return info.moves.map((n) => {
    const d = Dex.moves.get(n);
    const ch = CHAMPIONS_MOVES[d.name] || {};
    const raw = d.secondaries || (d.secondary ? [d.secondary] : []);
    const sec = raw.map((x) => {
      const o = { chance: x.chance || 100 };
      if (x.status) o.status = x.status;
      if (x.volatileStatus === 'flinch') { o.flinch = 1; if (ch.flinch) o.chance = ch.flinch; }
      if (x.volatileStatus === 'confusion') o.conf = 1;
      if (x.boosts) o.boosts = { ...x.boosts };
      if (x.self && x.self.boosts) o.self = { ...x.self.boosts };
      return o;
    }).filter((o) => o.status || o.flinch || o.conf || o.boosts || o.self);
    return { name: d.name, type: d.type, category: d.category, target: d.target, priority: d.priority || 0, accuracy: ch.accuracy || d.accuracy, contact: !!(d.flags && d.flags.contact), sound: !!(d.flags && d.flags.sound), sec, critRatio: d.critRatio || 1, willCrit: !!d.willCrit };
  });
}
// Build solver state at the start of turn N, from my perspective (pSide = 'p1'|'p2').
let built_inferred = null;
let usedInferred = [];
function buildSolverState(rp, N, pSide, opts) {
  usedInferred = [];
  built_inferred = opts && opts.inferred !== undefined ? opts.inferred : (store.get('useinferred', '1') === '1' && lastReplay && lastReplay.rp === rp ? inferSpreads([...lastReplay.D, ...(lastReplay.SPI || [])]) : null);
  const snap = rp.turns[N] && rp.turns[N].start;
  if (!snap) return { error: 'Nema snimka stanja za taj turn.' };
  const oSide = pSide === 'p1' ? 'p2' : 'p1';
  const sideOf = (ps) => (ps === pSide ? 'me' : 'opp');
  const reg = {};
  const st = { turn: N, weather: snap.weather, terrain: snap.terrain, trLeft: snap.trLeft, sides: {}, mons: {}, active: { me: [null, null], opp: [null, null] }, bench: { me: [], opp: [] } };
  const missing = [];
  for (const rm of Object.values(rp.mons)) {
    if (rm.appeared == null) continue;
    const src = replaySetFor(rp, rm, pSide, opts);
    if (!src) { missing.push(rm.species); continue; }
    const sm = snap.mons[rm.key];
    const megaNow = !!(sm && sm.mega);
    const info = infoFor(src.set, megaNow);
    if (!info.ok) { missing.push(rm.species); continue; }
    const isMe = rm.side === pSide;
    let sp = isMe && src.known ? src.set.sp : L.assumeSp(src.set, 'popular', info.cats);
    const inf = !isMe && !src.known && built_inferred && built_inferred[rm.key];
    if (inf) {
      sp = { ...sp, ...inf.sp };
      let over = L.spTotal(sp) - 66;
      // too many points after adding what the damage showed: take them from stats the damage didn't show,
      // the unused attacking stat first and Speed last (Speed decides turn order and is rarely left empty)
      const unusedOff = info.cats.physical && !info.cats.physOnlyFakeOut ? (info.cats.special ? [] : ['spa']) : ['atk'];
      for (const st2 of [...unusedOff, 'def', 'spd', 'hp', 'atk', 'spa', 'spe']) { if (over <= 0) break; if (st2 in inf.sp) continue; const cut = Math.min(over, sp[st2] || 0); sp[st2] -= cut; over -= cut; }
      usedInferred.push(`${rm.species}: ${inf.text}`);
    }
    let megaForm = null, megaInfo = null;
    if (!megaNow) {
      const mi = infoFor(src.set, true);
      if (mi.ok && mi.mega) { megaInfo = mi; megaForm = { name: mi.species.name, types: [...mi.species.types], ability: mi.ability, speedBase: L.calcStat('spe', mi.species.baseStats.spe, sp.spe || 0, mi.nature) }; }
    }
    const k = rm.key;
    const infoNoItem = !megaNow && src.set.item ? infoFor({ ...src.set, item: '' }, false) : null;
    reg[k] = { set: src.set, sp, info, megaInfo, megaNow, infoNoItem, source: src.source };
    st.mons[k] = {
      key: k, side: sideOf(rm.side), name: info.species.name, types: [...info.species.types], ability: info.ability, item: megaNow ? '' : (sm && sm.itemNow != null ? sm.itemNow : (info.item || '')),
      speedBase: L.calcStat('spe', info.species.baseStats.spe, sp.spe || 0, info.nature), maxHp: L.calcStat('hp', info.species.baseStats.hp, sp.hp || 0, info.nature),
      moves: solverMoves(info), hp: sm ? sm.hp : 100, boosts: sm ? { ...sm.boosts } : {}, status: sm ? (sm.status || '') : '',
      itemGone: !!(sm && sm.itemGone), unburdenOn: !!(sm && sm.itemGone), mega: false, megaForm,
      fakeOutOK: !!(sm && sm.enteredTurn === N - 1), protectedLast: !!(sm && sm.protectedLast), inPlay: true, choiceLock: sm && sm.lastMove ? sm.lastMove : null, slpAttempts: sm ? sm.slpAttempts || 0 : 0, yawn: sm && sm.yawn ? 1 : 0, conf: sm && sm.conf ? 1 : 0, confN: sm ? sm.confN || 0 : 0, toxN: sm ? sm.toxN || 0 : 0,
      atkStat: L.calcStat('atk', info.species.baseStats.atk, sp.atk || 0, info.nature), defStat: L.calcStat('def', info.species.baseStats.def, sp.def || 0, info.nature),
      lastMove: sm ? sm.lastMove || null : null, lastFailed: !!(sm && sm.lastFailed),
      taunt: sm ? sm.taunt || 0 : 0, encore: sm && sm.encore && sm.encore.move ? { ...sm.encore } : null, disabled: sm && sm.disabled && sm.disabled.move ? { ...sm.disabled } : null,
      perish: sm ? sm.perish || 0 : 0, sub: sm && sm.sub ? 25 : 0, imprison: !!(sm && sm.imprison), abOverride: sm ? sm.abOverride || null : null,
      trap: sm && sm.trap && sm.trap.by ? { ...sm.trap } : null, _seedBy: sm && sm.seed ? sm.seed.by : null,
    };
    if (sm && sm.fainted) st.mons[k].hp = 0;
  }
  // remaining weather/terrain turns (5, or 8 with the setter's Rock item / Terrain Extender)
  const leftOf = (setInfo, longItem) => {
    if (!setInfo) return undefined;
    const setter = setInfo.by && reg[setInfo.by];
    const item = setter ? (setter.set.item || '') : '';
    const dur = longItem(item) ? 8 : 5;
    // a field effect set after the end-of-turn countdown (replacement or lead) starts counting next turn
    const used = N - (setInfo.turn + (setInfo.late ? 1 : 0));
    return Math.max(1, dur - used);
  };
  const ROCKS = { Rain: 'Damp Rock', Sun: 'Heat Rock', Sand: 'Smooth Rock', Snow: 'Icy Rock' };
  if (st.weather) st.weatherLeft = leftOf(snap.weatherSet, (it) => it === ROCKS[st.weather]);
  if (st.terrain) st.terrainLeft = leftOf(snap.terrainSet, (it) => it === 'Terrain Extender');
  for (const [ps, sd] of [[pSide, 'me'], [oSide, 'opp']]) {
    st.active[sd] = ['a', 'b'].map((l) => { const k = snap.active[ps + l]; return k && st.mons[k] && st.mons[k].hp > 0 ? k : null; });
    st.bench[sd] = Object.values(st.mons).filter((m) => m.side === sd && m.hp > 0 && !st.active[sd].includes(m.key)).map((m) => m.key);
    for (const m of Object.values(st.mons)) if (m._seedBy !== undefined) {
      const by = m._seedBy; delete m._seedBy;
      if (!by || !st.mons[by]) continue;
      const bs = st.mons[by].side;
      m.seed = { side: bs, slot: Math.max(0, ['a', 'b'].findIndex((l) => snap.active[(bs === 'me' ? pSide : oSide) + l] === by)) };
    }
    st.sides[sd] = { tailwind: snap.tw[ps] || 0, reflect: (snap.scr[ps] || {}).reflect || 0, ls: (snap.scr[ps] || {}).ls || 0, veil: (snap.scr[ps] || {}).veil || 0, canMega: !snap.megaUsed[ps] };
  }
  return { st, reg, missing, inferred: usedInferred.slice() };
}
// What was actually chosen in turn N, as solver actions.
function actualJoint(rp, N, ps, st, sd) {
  const t = rp.turns[N];
  const evs = [];
  for (const e of t.events) { if (e.t === 'upkeep') break; evs.push(e); }
  return ['a', 'b'].map((l, i) => {
    const key = st.active[sd][i];
    if (!key) return null;
    const sw = evs.find((e) => e.t === 'switch' && e.slot === ps + l && !e.pivot && !e.replacement && e.replaced === key);
    if (sw) return { kind: 'switch', to: sw.mon };
    const mv = evs.find((e) => e.t === 'move' && e.mon === key && !e.from);
    if (!mv) return { kind: 'unknown' };
    const mega = evs.some((e) => e.t === 'mega' && e.mon === key);
    let target = null, ally = false;
    if (mv.targetSlot && mv.targetSlot.slice(0, 2) !== ps) target = mv.targetSlot.slice(2) === 'a' ? 0 : 1;
    // aimed at the partner's slot (e.g. KO your own Pokemon for a free switch-in)
    else if (mv.targetSlot && mv.targetSlot !== ps + l && Dex.moves.get(mv.move).category !== 'Status' && ['normal', 'any'].includes(Dex.moves.get(mv.move).target)) ally = true;
    return ally ? { kind: 'move', move: mv.move, target: null, ally: true, mega } : { kind: 'move', move: mv.move, target, mega };
  });
}
function matchJoint(list, act) {
  const eq = (a, b, loose) => {
    if (!a || !b) return !a && !b;
    if (b.kind === 'unknown') return true;
    if (a.kind !== b.kind) return false;
    if (a.kind === 'switch') return a.to === b.to;
    if (!!a.ally !== !!b.ally) return false;
    return a.move === b.move && !!a.mega === !!b.mega && (loose || a.target == null || b.target == null || a.target === b.target);
  };
  let i = list.findIndex((j) => eq(j[0], act[0]) && eq(j[1], act[1]));
  if (i < 0) i = list.findIndex((j) => eq(j[0], act[0], true) && eq(j[1], act[1], true));
  return i;
}

let lastSolve = null;
async function solveTurn(rp, N, pSide) {
  const out = $('ta-out');
  const built = buildSolverState(rp, N, pSide);
  if (built.error) { out.innerHTML = `<p class="bad small">${esc(built.error)}</p>`; return; }
  const { st, reg, missing, inferred } = built;
  if (!st.active.me.some(Boolean) || !st.active.opp.some(Boolean)) { out.innerHTML = '<p class="small muted">Na početku ovog turna nema aktivnih Pokemona na obe strane.</p>'; return; }
  const cfg = solverCfg();
  const dmg = makeDmg(reg);
  const predictSwitch = store.get('predictswitch', '1') === '1';
  const pruneMe = {}, pruneOpp = {};
  const mine = S.jointActions(st, 'me', { dmg, predictSwitch, stats: pruneMe }), theirs = S.jointActions(st, 'opp', { dmg, predictSwitch, stats: pruneOpp });
  const base = S.score(st, cfg.W, cfg.keys);
  out.innerHTML = `<p class="small muted">Računam ${mine.length} × ${theirs.length} = ${mine.length * theirs.length} ishoda…</p>`;
  const A = [];
  const t0 = performance.now();
  for (let i = 0; i < mine.length; i++) {
    A.push(theirs.map((oj) => S.evalCell(st, mine[i], oj, dmg, cfg.W, cfg.keys, base)));
    if (i % 6 === 5) { out.innerHTML = `<p class="small muted">Računam… ${Math.round(((i + 1) / mine.length) * 100)}%</p>`; await new Promise((r) => setTimeout(r, 0)); }
  }
  const M = { mine, theirs, A, base };
  const nash = S.solveNash(A, 1500);
  const prior = S.priorWeights(st, 'opp', theirs, cfg.P, dmg);
  const blend = cfg.P.blend != null ? Math.max(0, Math.min(1, cfg.P.blend)) : S.DEFAULT_P.blend;
  const model = nash.y.map((v, j) => (1 - blend) * v + blend * prior[j]);
  const ms = Math.round(performance.now() - t0);
  const oS = pSide === 'p1' ? 'p2' : 'p1';
  const myAct = actualJoint(rp, N, pSide, st, 'me'), oppAct = actualJoint(rp, N, oS, st, 'opp');
  const myIdx = matchJoint(mine, myAct), oppIdx = matchJoint(theirs, oppAct);
  lastSolve = { rp, N, pSide, st, reg, M, nash, model, blend, myIdx, oppIdx, dmg, cfg, ms, missing, inferred, read: [], pruneMe, pruneOpp, predictSwitch, unmod: S.unmodeled(st) };
  renderSolve();
}
function renderSolve() {
  const z = lastSolve; if (!z) return;
  const { st, M, nash, myIdx, oppIdx } = z;
  const ranks = S.rankOptions(M, nash, z.read, z.model);
  const sorted = ranks.slice().sort((a, b) => b.exp - a.exp);
  const rankOf = (i) => sorted.findIndex((r) => r.i === i) + 1;
  const flt = (z.filter || '').trim().toLowerCase();
  const words = flt.split(/\s+/).filter(Boolean);
  const matches = (r) => { const d = S.describe(st, 'me', M.mine[r.i]).toLowerCase(); return words.every((w) => d.includes(w)); };
  const top = flt ? sorted.filter(matches).slice(0, 60) : (z.showAll ? sorted : sorted.slice(0, 12));
  if (!flt && myIdx >= 0 && !top.some((r) => r.i === myIdx)) top.push(ranks[myIdx]);
  const f2 = (v) => (v >= 0 ? '+' : '') + v.toFixed(2);
  const monLine = (sd) => st.active[sd].filter(Boolean).map((k) => { const m = st.mons[k]; const b = Object.entries(m.boosts || {}).filter(([, v]) => v).map(([s, v]) => `${s}${v > 0 ? '+' : ''}${v}`).join(' '); return `${esc(m.name)} ${Math.round(m.hp)}%${b ? ' (' + b + ')' : ''}`; }).join(', ');
  const benchLine = (sd) => st.bench[sd].map((k) => `${esc(st.mons[k].name)} ${Math.round(st.mons[k].hp)}%`).join(', ') || '–';
  const field = [st.weather && `${st.weather}${st.weatherLeft ? ' (' + st.weatherLeft + ')' : ''}`, st.terrain && `${st.terrain} Terrain${st.terrainLeft ? ' (' + st.terrainLeft + ')' : ''}`, st.trLeft && `Trick Room (${st.trLeft})`, st.sides.me.tailwind && `tvoj Tailwind (${st.sides.me.tailwind})`, st.sides.opp.tailwind && `njegov Tailwind (${st.sides.opp.tailwind})`, ...[...st.active.me, ...st.active.opp].filter(Boolean).map((k) => { const v = volTxt(st.mons[k]); return v.length ? `${st.mons[k].name}: ${v.join(', ')}` : ''; })].filter(Boolean).join(', ') || 'ništa';
  const oppTop = z.model.map((p, j) => [p, j]).sort((a, b) => b[0] - a[0]).filter(([p]) => p > 0.005).slice(0, 12);
  if (oppIdx >= 0 && !oppTop.some(([, j]) => j === oppIdx)) oppTop.push([z.model[oppIdx], oppIdx]);
  const prunedTxt = (o) => Object.entries(o).map(([k, v]) => `${k}: ${v}`).join(', ') || 'ništa';
  const rows = top.map((r) => {
    const isAct = r.i === myIdx;
    return `<tr class="${isAct ? 'mine' : ''}" data-i="${r.i}" style="cursor:pointer"><td>${rankOf(r.i)}</td><td>${esc(S.describe(st, 'me', M.mine[r.i]))}${isAct ? ' <span class="pill">odigrao si</span>' : ''}</td>
      <td class="dmg">${f2(r.exp)}</td><td class="small muted">${f2(r.expNash)}</td><td class="small">${f2(r.worst)}<div class="muted">${esc(S.describe(st, 'opp', M.theirs[r.worstJ]))}</div></td><td>${Math.round(r.robust * 100)}%</td><td>${r.nashP > 0.005 ? Math.round(r.nashP * 100) + '%' : ''}</td></tr>`;
  }).join('');
  const oppRows = oppTop.map(([p, j]) => `<tr${j === oppIdx ? ' class="mine"' : ''}><td><input type="checkbox" class="ta-read" value="${j}" ${z.read.includes(j) ? 'checked' : ''}></td><td>${esc(S.describe(st, 'opp', M.theirs[j]))}${j === oppIdx ? ' <span class="pill">odigrao</span>' : ''}</td><td>${Math.round(p * 100)}%</td><td class="muted">${Math.round(z.nash.y[j] * 100)}%</td></tr>`).join('');
  $('ta-out').innerHTML = `
    ${checklistHtml(st, { open: true })}
    <div class="small" style="margin:6px 0">
      <b>Pozicija na početku T${z.N}:</b> ti ${monLine('me')} · pozadi ${benchLine('me')}<br>
      protivnik ${monLine('opp')} · pozadi ${benchLine('opp')}<br>
      Teren: ${esc(field)} · Mega: ti ${st.sides.me.canMega ? 'dostupna' : 'iskorišćena'}, on ${st.sides.opp.canMega ? 'dostupna' : 'iskorišćena'}
      <div class="muted">${M.mine.length} tvojih × ${M.theirs.length} njegovih opcija, ${z.ms} ms.${z.missing.length ? ' Bez seta (preskočeni): ' + esc(z.missing.join(', ')) : ''}</div>
      <div class="muted">Protivnički spread: ${z.inferred.length ? 'procenjen iz štete u ovoj partiji (' + esc(z.inferred.join('; ')) + '), ostalo popularan' : 'popularan (nema dovoljno podataka iz štete ili je isključeno)'}</div>
      <div class="muted">Odsečeno kod tebe: ${esc(prunedTxt(z.pruneMe))} · kod njega: ${esc(prunedTxt(z.pruneOpp))}</div>
      ${z.unmod.length ? `<div class="warn">Simulator ne modeluje: ${esc(z.unmod.map((u) => `${u.a} (${u.name})`).join(', '))}</div>` : ''}
    </div>
    <div class="row" style="align-items:flex-start;gap:18px">
      <div style="flex:2;min-width:420px">
        <div class="row" style="margin-bottom:6px"><input type="text" id="ta-filter" placeholder="Nađi opciju (npr. indeedee hyper)" value="${esc(z.filter || '')}" style="min-width:260px"><label><input type="checkbox" id="ta-all" ${z.showAll ? 'checked' : ''}>Prikaži svih ${M.mine.length}</label>${flt ? `<span class="small muted">${sorted.filter(matches).length} pogodaka</span>` : ''}</div>
        <table><thead><tr><th>#</th><th>Tvoja opcija</th><th title="Očekivana promena ocene protiv ${z.read.length ? 'tvog reada' : 'modela protivnika (ravnoteža + navike)'}">Očekivano${z.read.length ? ' (tvoj read)' : ''}</th><th title="Protiv čiste ravnoteže iz teorije igara, bez navika">vs ravnoteža</th><th>Najgori slučaj</th><th title="U koliko % njegovih realnih opcija je ovo blizu najboljeg">Robusnost</th><th title="Koliko često bi ovu opciju birala optimalna (ravnotežna) strategija">Ravnoteža</th></tr></thead><tbody>${rows}</tbody></table>
        ${myIdx < 0 ? '<p class="small warn">Tvoj odigrani potez nije među opcijama: možda je odsečen kao potez koji uvek pada (npr. Fake Out posle prvog turna), ili su predikcije switcha isključene.</p>' : ''}
        <p class="small muted">Klikni na red za simulaciju tog poteza protiv njegovog odigranog i najverovatnijeg odgovora.</p>
      </div>
      <div style="flex:1;min-width:300px">
        <b class="small">Njegove verovatne opcije (model: ${Math.round((1 - z.blend) * 100)}% ravnoteža + ${Math.round(z.blend * 100)}% navike)</b>
        <table><thead><tr><th title="Označi šta očekuješ">read</th><th>Opcija</th><th>model</th><th title="Čista ravnoteža">ravn.</th></tr></thead><tbody>${oppRows}</tbody></table>
        <div class="row" style="margin-top:6px"><button id="ta-read">Preračunaj po mom readu</button><button id="ta-clear">Bez reada</button></div>
      </div>
    </div>
    <div id="ta-detail" class="small" style="margin-top:8px"></div>
    ${dgHtml('dg-ta')}
    <div class="row" style="margin-top:10px;border-top:1px solid var(--line);padding-top:8px">
      <b class="small">Gledaj unapred:</b>
      <select id="ta-depth"><option value="2">2 turna</option><option value="3">3 turna</option>${endgameOk(st) ? '<option value="end">endgame do kraja</option>' : ''}</select>
      <button class="primary" id="ta-deepgo">Pretraži</button><button id="ta-edit" title="Otvori ovu poziciju u Endgame kalkulatoru i menjaj je">Uredi poziciju</button>
      <span class="small muted">Računa tvojih i njegovih ${'12'} najboljih opcija iz ovog turna, pa u svakom sledećem turnu najverovatnije odgovore obe strane (selektivna pretraga kao šahovski engine). 2 turna: sekunde; 3 turna: do minut.</span>
    </div>
    <div id="ta-deep"></div>
    <p class="small muted">Model protivnika = mešavina ravnoteže iz teorije igara (nepredvidljiv igrač bez navika) i tvojih pravila o navikama (Podešavanja). Ocena: razlika pozicije posle turna (Pokemoni, HP, Tailwind/TR, boostovi, vreme, Mega, ključni Pokemoni) prema tvojim težinama. Gleda se samo ovaj turn. Šteta: kad KO zavisi od rolla, računa se prava verovatnoća iz 16 rollova (grananje KO / preživeo); inače srednji roll. Isti speed: 50/50. Promašaji se računaju za napade ispod 100% preciznosti. Crit (kad menja KO), flinch, burn i ostale sporedne šanse: granaju se najvažnije (Podešavanja: sporedne).</p>`;
  $('ta-out').querySelectorAll('tr[data-i]').forEach((tr) => tr.addEventListener('click', () => showSolveDetail(+tr.dataset.i)));
  const fi = $('ta-filter');
  fi.addEventListener('change', () => { z.filter = fi.value; renderSolve(); setTimeout(() => { const el = $('ta-filter'); el.focus(); el.setSelectionRange(el.value.length, el.value.length); }, 0); });
  fi.addEventListener('keydown', (e) => { if (e.key === 'Enter') { z.filter = fi.value; renderSolve(); } });
  $('ta-all').addEventListener('change', () => { z.showAll = $('ta-all').checked; renderSolve(); });
  $('ta-read').addEventListener('click', () => { z.read = [...$('ta-out').querySelectorAll('.ta-read:checked')].map((x) => +x.value); renderSolve(); });
  $('ta-clear').addEventListener('click', () => { z.read = []; renderSolve(); });
  $('ta-deepgo').addEventListener('click', () => deepSearch($('ta-depth').value));
  $('ta-edit').addEventListener('click', () => pzOpenFrom(z.rp, z.N, z.pSide));
  dgWire('dg-ta', { where: 'analiza turna', rp: z.rp, turn: z.N, side: z.pSide, solverBest: sorted[0] ? S.describe(st, 'me', M.mine[sorted[0].i]) : '', solverVal: sorted[0] ? f2(sorted[0].exp) : '', mine: myIdx >= 0 ? S.describe(st, 'me', M.mine[myIdx]) : '' });
  if (z.deep) renderDeep();
}
function showSolveDetail(i) {
  const z = lastSolve;
  const { st, M, nash, oppIdx } = z;
  const likely = nash.y.indexOf(Math.max(...nash.y));
  const cols = [...new Set([oppIdx, likely].filter((j) => j >= 0))];
  const parts = cols.map((j) => {
    const r = S.simulate(st, M.mine[i], M.theirs[j], z.dmg, null, true);
    return `<div class="card" style="margin-top:6px"><b>${j === oppIdx ? 'Protiv njegovog odigranog' : 'Protiv najverovatnijeg'}:</b> ${esc(S.describe(st, 'opp', M.theirs[j]))} → <span class="dmg">${(M.A[i][j] >= 0 ? '+' : '') + M.A[i][j].toFixed(2)}</span><div class="muted">${r.log.map(esc).join(' · ')}</div></div>`;
  }).join('');
  $('ta-detail').innerHTML = `<b>${esc(S.describe(st, 'me', M.mine[i]))}</b>${parts}`;
}
function turnPanelHtml(rp) {
  const opts = rp.turns.filter((t) => t.n > 0 && t.start).map((t) => `<option value="${t.n}">T${t.n}</option>`).join('');
  return `<div class="panel scroll"><h2>Pregled partije (kao šah engine)</h2>
    <div class="row"><button class="primary" id="rv-go">Analiziraj celu partiju</button><span class="small muted">Šansa za pobedu kroz partiju i ocena svakog tvog poteza. Traje oko pola minuta.</span></div>
    <div id="rv-out" style="margin-top:8px"></div></div>
    <div class="panel scroll"><h2>Analiza turna (svi potezi, 1 turn unapred)</h2>
    <div class="row"><label>Turn <select id="ta-turn">${opts}</select></label><button class="primary" id="ta-go">Analiziraj turn</button><button id="ta-cfgbtn">Podešavanja ocene i navika</button>
      <label title="Koristi protivnički spread procenjen iz štete u celoj partiji (tabela Šteta)"><input type="checkbox" id="ta-inferred" ${store.get('useinferred', '1') === '1' ? 'checked' : ''}>Spread iz štete</label>
      <label title="Zadrži napade u imunu ili blokiranu metu kad protivnik ima koga da ubaci (npr. Zap Cannon u Excadrilla jer očekuješ switch, priority dok Farigiraf može da izađe)"><input type="checkbox" id="ta-predict" ${store.get('predictswitch', '1') === '1' ? 'checked' : ''}>Predikcije switcha</label></div>
    <div id="ta-cfg" style="display:none;margin-top:8px"><textarea id="ta-cfgtext" style="min-height:220px"></textarea><div class="row" style="margin-top:6px"><button id="ta-cfgsave">Sačuvaj</button><button id="ta-cfgreset">Vrati podrazumevano</button><span class="small muted">Ključni Pokemoni: "tvoj Pokemon: protiv koga je ključan". Važe za sve partije.</span></div></div>
    <div id="ta-out"></div></div>`;
}
function wireTurnPanel(rp, pSide) {
  if (!$('ta-go')) return;
  $('ta-go').addEventListener('click', () => solveTurn(rp, +$('ta-turn').value, pSide));
  $('rv-go').addEventListener('click', () => runReview(rp, pSide));
  $('ta-inferred').addEventListener('change', () => { store.set('useinferred', $('ta-inferred').checked ? '1' : ''); if (lastSolve) solveTurn(lastSolve.rp, lastSolve.N, lastSolve.pSide); });
  $('ta-predict').addEventListener('change', () => { store.set('predictswitch', $('ta-predict').checked ? '1' : ''); if (lastSolve) solveTurn(lastSolve.rp, lastSolve.N, lastSolve.pSide); });
  $('ta-cfgbtn').addEventListener('click', () => { const c = $('ta-cfg'); c.style.display = c.style.display === 'none' ? '' : 'none'; $('ta-cfgtext').value = solverCfgText == null ? teamGet('solvercfg', DEFAULT_SOLVER_CFG) : solverCfgText; });
  $('ta-cfgsave').addEventListener('click', () => { solverCfgText = $('ta-cfgtext').value; teamSet('solvercfg', solverCfgText); if (lastSolve) solveTurn(lastSolve.rp, lastSolve.N, lastSolve.pSide); });
  $('ta-cfgreset').addEventListener('click', () => { solverCfgText = DEFAULT_SOLVER_CFG; $('ta-cfgtext').value = DEFAULT_SOLVER_CFG; teamSet('solvercfg', DEFAULT_SOLVER_CFG); });
}

function endgameOk(st) {
  const n = (sd) => Object.values(st.mons).filter((m) => m.side === sd && m.inPlay && m.hp > 0).length;
  return n('me') <= 2 && n('opp') <= 2;
}
async function deepSearch(mode) {
  const z = lastSolve; if (!z) return;
  const { st, M } = z;
  const out = $('ta-deep');
  const depth = mode === 'end' ? 0 : +mode;
  const K = mode === 'end' ? 4 : depth >= 3 ? 5 : 6;
  const KR = mode === 'end' ? 8 : 12;
  const budget = mode === 'end' ? 90000 : depth >= 3 ? 90000 : 40000;
  const ranks = S.rankOptions(M, z.nash, z.read, z.model).sort((a, b) => b.exp - a.exp);
  const mi = ranks.slice(0, KR).map((r) => r.i);
  if (z.myIdx >= 0 && !mi.includes(z.myIdx)) mi.push(z.myIdx);
  const oi = z.model.map((p, j) => [p, j]).sort((a, b) => b[0] - a[0]).slice(0, KR).map(([, j]) => j);
  if (z.oppIdx >= 0 && !oi.includes(z.oppIdx)) oi.push(z.oppIdx);
  const ctx = { dmg: z.dmg, W: z.cfg.W, keys: z.cfg.keys, P: z.cfg.P, blend: z.blend, K, base: S.score(st, z.cfg.W, z.cfg.keys), nodes: 0, sims: 0, deadline: Date.now() + budget, cut: false, win: mode === 'end', Eroot: z.cfg.W.sporedneDubina != null ? z.cfg.W.sporedneDubina : 1, Einner: 0 };
  const t0 = performance.now();
  let D = [];
  let useDepth = depth, solved = false, usedCtx = ctx;
  let eq = null;
  if (mode === 'end') {
    const res = await endgameExact(st, M.mine, M.theirs, ctx, 90000, (d, a, n, ph, cells) => { out.innerHTML = `<p class="small muted">Endgame (tačno, sve opcije): dubina ${d} turna… ${ph === 'root' ? cells + ' kombinacija' : Math.round((a / n) * 100) + '%'}</p>`; }, { mine: [z.myIdx], opp: [z.oppIdx] }, z.reg);
    if (!res) { out.innerHTML = '<p class="small warn">Vreme isteklo pre prve dubine.</p>'; return; }
    mi.length = 0; mi.push(...res.rows.keys()); oi.length = 0; oi.push(...res.cols);
    D = mi.map((i) => res.rows.get(i)); useDepth = res.d; solved = res.full; usedCtx = res.ctx; eq = { y: res.eqY, value: res.value }; eq.line = res.line;
  } else {
    for (let a = 0; a < mi.length; a++) {
      out.innerHTML = `<p class="small muted">Pretražujem ${depth} turna… ${Math.round((a / mi.length) * 100)}% (${ctx.sims} simulacija)</p>`;
      await new Promise((r) => setTimeout(r, 0));
      D.push(oi.map((j) => S.rootCell(st, M.mine[mi[a]], M.theirs[j], depth, ctx)));
    }
  }
  const nash = eq ? { x: S.solveLP(D).x, y: eq.y, value: eq.value } : S.solveNash(D, 1500);
  const pri = oi.map((j) => z.model[j]); const ps = pri.reduce((x, y) => x + y, 0) || 1;
  const model = oi.map((_, k) => (1 - z.blend) * nash.y[k] + z.blend * pri[k] / ps);
  z.deep = { mode, depth: useDepth, solved, mi, oi, D, nash, model, eq, ms: Math.round(performance.now() - t0), sims: usedCtx.sims, cut: usedCtx.cut, ctx: usedCtx };
  renderDeep();
}
function renderDeep() {
  const z = lastSolve, d = z.deep; if (!d) return;
  const { st, M } = z;
  const win = d.mode === 'end';
  const f2 = (v) => (win ? pctTxt(v) : (v >= 0 ? '+' : '') + v.toFixed(2));
  const rows = d.mi.map((i, a) => {
    let exp = 0, worst = Infinity, wj = 0;
    let vsEq = 0;
    d.oi.forEach((j, k) => { exp += d.D[a][k] * d.model[k]; vsEq += d.D[a][k] * (d.eq ? d.eq.y[k] : 0); if (d.D[a][k] < worst) { worst = d.D[a][k]; wj = j; } });
    return { i, a, exp, worst, wj, vsEq, nashP: d.nash.x[a] };
  }).sort((x, y) => y.exp - x.exp);
  const r1 = S.rankOptions(M, z.nash, z.read, z.model).sort((a, b) => b.exp - a.exp);
  const rank1 = (i) => r1.findIndex((r) => r.i === i) + 1;
  const eqRep = d.eq ? d.oi.map((j, k) => ({ j, w: d.eq.y[k] })).filter((x) => x.w > 0.04).sort((a, b) => b.w - a.w) : [];
  const label = d.mode === 'end' ? `endgame tačno (sve opcije obe strane): ${d.solved ? 'rešeno do kraja' : 'vreme isteklo, ocena na kraju linija'} (${d.depth} turna unapred)${d.eq ? ` · vrednost pozicije uz najbolju igru obe strane: ${pctTxt(d.eq.value)} · njegov najbolji odgovor: ${eqRep.map((x) => S.describe(st, 'opp', M.theirs[x.j]) + (eqRep.length > 1 ? ` (${Math.round(x.w * 100)}%)` : '')).join(' · ')}` : ''}` : `${d.depth} turna`;
  $('ta-deep').innerHTML = `<div class="small" style="margin-top:8px"><b>Pretraga ${esc(label)}</b> · ${d.mi.length} × ${d.oi.length} početnih parova, ${d.sims} simulacija, ${(d.ms / 1000).toFixed(1)} s${d.cut ? ' · <span class="warn">vreme isteklo: deo grana ocenjen pliće</span>' : ''}</div>
    ${d.eq && d.eq.line ? optimalLineHtml(d.eq.line, z.N, 'Optimalna linija do kraja') : ''}
    <table><thead><tr><th>#</th><th>Tvoja opcija (ovaj turn)</th><th>${win ? 'Šansa za pobedu' : 'Očekivano posle ' + d.depth + ' turna'}</th><th>Najgori slučaj</th>${d.eq ? '<th title="Protiv njegove optimalne (ravnotežne) igre, bez navika">vs ravnoteža</th>' : ''}<th>Ravnoteža</th><th title="Rang u analizi samo ovog turna">rang (1 turn)</th></tr></thead>
    <tbody>${rows.map((r, n) => `<tr class="${r.i === z.myIdx ? 'mine' : ''}" data-a="${r.a}" style="cursor:pointer"><td>${n + 1}</td><td>${esc(S.describe(st, 'me', M.mine[r.i]))}${r.i === z.myIdx ? ' <span class="pill">odigrao si</span>' : ''}</td><td class="dmg">${f2(r.exp)}</td><td class="small">${f2(r.worst)}<div class="muted">${esc(S.describe(st, 'opp', M.theirs[r.wj]))}</div></td>${d.eq ? `<td>${f2(r.vsEq)}</td>` : ''}<td>${r.nashP > 0.005 ? Math.round(r.nashP * 100) + '%' : ''}</td><td class="muted">${rank1(r.i)}</td></tr>`).join('')}</tbody></table>
    ${win ? `<p class="small">${summarizeWin(st, M.mine, M.theirs, rows, (i) => d.D[d.mi.indexOf(i)], d.oi, d.model)}</p>` : `${rows[0] && rows[0].exp <= -(S.WIN - 0.5) ? '<p class="warn small"><b>Izgubljena pozicija:</b> u svim realnim linijama protivnik pobeđuje, pa redosled poteza ovde ne znači ništa.</p>' : ''}${rows[0] && rows[0].worst >= S.WIN - 0.5 ? '<p class="small" style="color:var(--ko1)"><b>Dobijena pozicija</b> uz prvi potez, šta god protivnik odigra.</p>' : ''}`}
    <p class="small muted">Vrednost ±${S.WIN} znači sigurna pobeda/poraz u tom broju turna. Klik na red prikazuje očekivani tok partije (tvoj najbolji odgovor, njegov najverovatniji).</p>
    <div id="ta-line" class="small"></div>`;
  $('ta-deep').querySelectorAll('tr[data-a]').forEach((tr) => tr.addEventListener('click', () => {
    const a = +tr.dataset.a;
    const k = d.model.indexOf(Math.max(...d.model));
    const line = S.principalLine(st, M.mine[d.mi[a]], M.theirs[d.oi[k]], Math.min(d.depth, 6), { ...d.ctx, deadline: 0 });
    const replies = d.oi.map((j, k) => ({ j, w: d.model[k] })).sort((x, y) => y.w - x.w).slice(0, 3);
    const ex = win ? explainOption(st, M.mine, M.theirs, d.mi[a], replies, z.dmg, d.ctx, d.depth).map((x) => x.html).join('') : '';
    $('ta-line').innerHTML = (ex ? `<div class="card" style="margin-top:6px">${ex}</div>` : '') + line.map((l, t) => `<div class="card" style="margin-top:6px"><b>T${z.N + t}:</b> ti ${esc(l.me)} · on ${esc(l.opp)}<div class="muted">${l.log.map(esc).join(' · ')}</div></div>`).join('');
  }));
}

// HP of everyone standing after a turn ([me list, opp list] from the solver's hpAfter), as HTML.
function hpAfterHtml(after) {
  const st8 = { par: 'par', brn: 'burn', psn: 'poison', tox: 'toxic', slp: 'spava', frz: 'led' };
  return after.map((side, k) => `${k ? 'on' : 'ti'}: ${side.map((m) => `${m.active ? '<b>' : ''}${esc(m.name)}${m.mega && !/Mega/.test(m.name) ? ' (Mega)' : ''}${m.active ? '</b>' : ''} ${m.hp}%${m.status ? ' ' + (st8[m.status] || m.status) : ''}${m.b ? ' ' + esc(m.b) : ''}`).join(', ') || 'nema nikog'}`).join(' · ');
}
// Tree for Pozicija: tree job in the worker (his replies picked by the user), falls back to the page.
async function planTreeRun(st, mine, theirs, baseCtx, b, replies, reg, ms) {
  const plainCtx = { W: baseCtx.W, keys: baseCtx.keys, P: baseCtx.P, blend: baseCtx.blend, base: baseCtx.base, win: baseCtx.win, Droot: baseCtx.Droot, Eroot: baseCtx.Eroot, Dinner: baseCtx.Dinner, Einner: baseCtx.Einner || 0 };
  const bb = { d: b.d, rows: [...b.rows], cols: b.cols, eqY: b.eqY };
  try {
    const r = await solverWorkerRun({ type: 'tree', st, mine, theirs, ctx: plainCtx, reg: regForWorker(reg), b: bb, replies, ms });
    if (r && r.stopped) return null;
    if (r && !r.error) return r;
  } catch (e) { console.warn('worker unavailable', e); }
  const ctx = { ...plainCtx, dmg: baseCtx.dmg, exact: true, memo: new Map(), supp: new Map(), rollMemo: new Map(), K0: 3, brK: 6, Dinner: plainCtx.Dinner == null ? 1 : plainCtx.Dinner, nodes: 0, sims: 0, deadline: 0, open: false, cut: false };
  return S.planTree(st, mine, theirs, b, ctx, { replies, treeOnly: true, ms });
}
// The optimal line (both sides play their equilibrium every turn), as HTML.
function optimalLineHtml(line, turn0, title, sub) {
  if (!line || !line.length) return '';
  const mix = (arr) => arr && arr.length ? ` <span class="muted">(meša: ${arr.map(([d, p]) => `${esc(d)} ${Math.round(p * 100)}%`).join(' / ')})</span>` : '';
  const rows = line.map((l, t) => {
    if (l.end != null) return `<div class="small"><b>${l.end > 0 ? 'Pobeda' : l.end < 0 ? 'Poraz' : 'Nerešeno'}</b> posle T${turn0 + t - 1}.</div>`;
    if (l.cut) return '<div class="small muted">… (dalje nije stiglo da izračuna)</div>';
    const aft = l.after ? `<div class="small">Posle turna: ${hpAfterHtml(l.after)} <span class="muted">(podebljano = na terenu)</span></div>` : '';
    const before = l.guar != null ? ` <span class="muted">(garantovano pre ovog turna ${pctTxt(l.guar)})</span>` : l.value != null ? ` <span class="muted">(šansa za pobedu pre ovog turna ${pctTxt(l.value)})</span>` : '';
    const luck = (l.luck || []).map((x) => `<div class="small" style="margin-left:14px">↳ <b>ako ${esc(x.ev.join(', ') || 'drugačiji ishod')}</b> (${Math.round(x.p * 100)}%) → šansa ${pctTxt(x.v)}<div class="muted">${hpAfterHtml(x.after)}</div></div>`).join('');
    return `<div class="small" style="margin-top:6px"><b>T${turn0 + t}</b>${before}<b>:</b> ti <b>${esc(l.me)}</b>${mix(l.mixMe)} · on <b>${esc(l.opp)}</b>${l.pOpp != null ? ` <span class="muted">(najverovatnije, ${Math.round(l.pOpp * 100)}%)</span>` : ''}${mix(l.mixOpp)}${l.chance ? ` <span class="muted">(najverovatnije: ${esc(l.chance.ev.join(', '))}, ${Math.round(l.chance.p * 100)}%)</span>` : ''}<div class="muted">${(l.log || []).map(esc).join(' · ')}</div>${aft}${luck}</div>`;
  }).join('');
  return `<div class="card" style="margin-top:8px"><b>${esc(title || 'Optimalna linija')}</b> <span class="small muted">${sub != null ? sub : 'svaki turn tvoj i njegov potez, šta se desilo i HP posle turna; procenat u zagradi je šansa za pobedu, ne HP'}</span>${rows}</div>`;
}

// Exact endgame: runs S.endgameExact in a Web Worker (page stays responsive); falls back to the page itself.
async function endgameExact(st, mine, theirs, baseCtx, budgetMs, onProgress0, must, reg, allRows, xopts) {
  // progress while the turn itself is being solved comes as a count of evaluated combinations (phase 'root')
  const onProgress = onProgress0 ? (d, a, n, ph) => (ph === 'root' ? onProgress0(d, 0, 1, 'root', a) : onProgress0(d, a, n, ph)) : null;
  const plainCtx = { W: baseCtx.W, keys: baseCtx.keys, P: baseCtx.P, blend: baseCtx.blend, base: baseCtx.base, win: baseCtx.win, Droot: baseCtx.Droot, Eroot: baseCtx.Eroot, Dinner: baseCtx.Dinner, Einner: baseCtx.Einner || 0 };
  const finish = (r) => {
    if (!r) return null;
    // a context for follow-up calls on the page (lines of play, explanations, an option not in rows)
    r.ctx = { ...plainCtx, dmg: baseCtx.dmg, exact: true, memo: new Map(), supp: new Map(), K: baseCtx.K, K0: 3, brK: 6, Dinner: plainCtx.Dinner == null ? 1 : plainCtx.Dinner, nodes: 0, sims: r.sims || 0, deadline: 0, open: false, cut: false };
    return r;
  };
  if (reg) {
    try {
      const onPartial = xopts && xopts.onDepth ? (r) => { if (r) xopts.onDepth(finish({ ...r, rows: new Map(r.rows) })); } : null;
      const r = await solverWorkerRun({ type: 'endgame', st, mine, theirs, ctx: plainCtx, budgetMs, must, reg: regForWorker(reg), allRows, xopts: xopts ? { maximin: !!xopts.maximin, untilFull: !!xopts.untilFull, partial: !!xopts.onDepth, par: !!xopts.par, parN: +(store.get('pz-parN', '0')) || 0 } : null }, onProgress, onPartial);
      if (r && r.stopped) return null;
      if (r && !r.error) { window.__vgcWorker = (window.__vgcWorker || 0) + 1; return finish({ ...r, rows: new Map(r.rows) }); }
      if (r && r.error) console.warn('worker:', r.error);
    } catch (e) { console.warn('worker unavailable', e); }
  }
  await new Promise((res) => setTimeout(res, 0));
  return finish(S.endgameExact(st, mine, theirs, baseCtx, budgetMs, onProgress, must, allRows, xopts ? { maximin: !!xopts.maximin, untilFull: !!xopts.untilFull, onDepth: xopts.onDepth ? (b) => xopts.onDepth(finish({ ...b })) : null } : undefined));
}
function regForWorker(reg) {
  const strip = (i) => i && JSON.parse(JSON.stringify({ ...i, species: { name: i.species.name, baseSpecies: i.species.baseSpecies, custom: !!i.species.custom, baseStats: i.species.baseStats, types: i.species.types, weightkg: i.species.weightkg } }));
  return Object.fromEntries(Object.entries(reg).map(([k, r]) => [k, { sp: r.sp, megaNow: r.megaNow, set: { item: r.set.item || '' }, info: strip(r.info), megaInfo: strip(r.megaInfo), infoNoItem: strip(r.infoNoItem) }]));
}
let SW = null;
function solverWorker() {
  if (SW) return SW;
  if (typeof Worker === 'undefined' || typeof WORKER_SRC === 'undefined') throw new Error('no worker');
  const url = URL.createObjectURL(new Blob([WORKER_SRC], { type: 'text/javascript' }));
  const w = new Worker(url, { type: 'module' });
  SW = { w, jobs: new Map(), seq: 0, ready: null };
  w.onmessage = (e) => { const m = e.data; const j = SW.jobs.get(m.id); if (!j) return; if (m.type === 'progress') { if (j.onProgress) j.onProgress(m.d, m.a, m.n, m.phase); } else if (m.type === 'partial') { if (j.onProgress) j.onProgress(m.result.d, 1, 1, 'depth'); if (j.onPartial) j.onPartial(m.result); } else { SW.jobs.delete(m.id); j.resolve(m.result); } };
  w.onerror = (e) => { for (const j of SW.jobs.values()) j.resolve({ error: String(e.message || 'worker error') }); SW.jobs.clear(); SW = null; };
  return SW;
}
// stop every running solver job (the worker is restarted on next use); jobs resolve with { stopped: true }
function solverWorkerStop() {
  if (!SW) return;
  const sw = SW; SW = null;
  try { sw.w.terminate(); } catch { /* ignore */ }
  for (const j of sw.jobs.values()) j.resolve({ stopped: true });
  sw.jobs.clear();
}
function solverWorkerRun(msg, onProgress, onPartial) {
  const sw = solverWorker();
  const id = ++sw.seq;
  return new Promise((resolve) => {
    // if the worker never answers (libraries blocked or slow to load), give up after 25 s and let the page solve it
    const guard = setTimeout(() => { const j = sw.jobs.get(id); if (j && !j.heard) { sw.jobs.delete(id); try { sw.w.terminate(); } catch {} if (SW === sw) SW = null; resolve({ error: 'worker timeout' }); } }, 25000);
    sw.jobs.set(id, { resolve: (r) => { clearTimeout(guard); resolve(r); }, onProgress: (d, a, n, ph) => { const j = sw.jobs.get(id); if (j) j.heard = true; if (onProgress) onProgress(d, a, n, ph); }, onPartial });
    sw.w.postMessage({ ...msg, id });
  });
}

// Iterative deepening to the end of the game: grows depth until values stop changing or the time budget runs out.
async function deepenToEnd(st, mineList, mi, theirList, oi, baseCtx, budgetMs, onProgress) {
  const deadline = Date.now() + budgetMs;
  let best = null, prev = null;
  for (let d = 2; d <= 14; d++) {
    const ctx = { ...baseCtx, K: S.endgameK(st), memo: new Map(), open: false, cut: false, nodes: 0, sims: 0, deadline };
    const rows = new Map();
    let aborted = false;
    for (let a = 0; a < mi.length; a++) {
      rows.set(mi[a], oi.map((j) => S.rootCell(st, mineList[mi[a]], theirList[j], d, ctx)));
      if (onProgress) onProgress(d, a + 1, mi.length);
      await new Promise((r) => setTimeout(r, 0));
      if (Date.now() > deadline) { aborted = a < mi.length - 1 || ctx.cut; break; }
    }
    if (aborted || ctx.cut) break;
    const vals = mi.map((i) => rows.get(i));
    const thr = baseCtx.win ? 0.005 : 0.02;
    const stable = prev && d >= 3 && vals.every((row, a) => row.every((v, k) => Math.abs(v - prev[a][k]) < thr));
    best = { d, rows, ctx, solved: !ctx.open || !!stable };
    if (best.solved) break;
    prev = vals;
  }
  return best;
}

// Explanation of one of my options in win mode: win chance vs his likely replies and the chance events it hinges on.
const pctTxt = (v) => `${Math.round(v * 100)}%`;
function explainOption(st, mineList, theirsList, i, replies, dmg, ctx, depth) {
  const parts = replies.map(({ j, w }) => {
    const outs = S.outcomes(st, mineList[i], theirsList[j], dmg, 2, null, ctx.W && ctx.W.sporedne != null ? ctx.W.sporedne : 2);
    const vals = outs.map((o) => ({ ...o, win: S.afterTurnValue(o.st, depth - 1, { ...ctx, deadline: 0 }) }));
    const tot = vals.reduce((a, o) => a + o.p * o.win, 0);
    const lines = vals.filter((o) => o.p >= 0.03).sort((a, b) => b.p - a.p).slice(0, 4)
      .map((o) => `<li>${o.ev.length ? esc(o.ev.join(', ')) : 'bez slučajnosti'} <span class="muted">(${pctTxt(o.p)})</span> → pobeda ${pctTxt(o.win)}</li>`).join('');
    return { j, w, tot, html: `<div style="margin-top:4px">Ako on igra <b>${esc(S.describe(st, 'opp', theirsList[j]))}</b> <span class="muted">(verovatnoća ${pctTxt(w)})</span>: pobeda <b>${pctTxt(tot)}</b>${vals.length > 1 ? `<ul style="margin:2px 0 0">${lines}</ul>` : ''}</div>` };
  });
  return parts;
}
function summarizeWin(st, mineList, theirsList, res, rowsOf, oi, model) {
  const best = res[0];
  const second = res[1];
  const d = (i) => esc(S.describe(st, 'me', mineList[i]));
  if (best.exp >= 0.97) return `<b>Dobijeno.</b> ${d(best.i)} vodi do pobede skoro u svim linijama (${pctTxt(best.exp)}).`;
  if (best.exp <= 0.03) {
    // any desperate chances: option + specific opponent reply with real win chance
    const chances = [];
    for (const r of res) { const row = rowsOf(r.i); oi.forEach((j, k) => { if (row[k] >= 0.3) chances.push({ i: r.i, j, v: row[k], w: model[k] }); }); }
    chances.sort((a, b) => b.v - a.v);
    if (!chances.length) return '<b>Izgubljeno.</b> Ni jedan potez ne daje realnu šansu, šta god protivnik odigra.';
    const c = chances[0];
    return `<b>Izgubljeno uz dobar odgovor protivnika.</b> Jedina šansa je read: ${d(c.i)}, ako on odigra ${esc(S.describe(st, 'opp', theirsList[c.j]))} (onda pobeda ${pctTxt(c.v)}, a on to igra u ~${pctTxt(c.w)} slučajeva).`;
  }
  const dbl = /2\. zaredom/.test(S.describe(st, 'me', mineList[best.i])) ? ' Pobeda prolazi kroz dupli Protect (1/3).' : '';
  if (!second || best.exp - second.exp >= 0.1) return `<b>Jedini dobar put:</b> ${d(best.i)}, šansa za pobedu ${pctTxt(best.exp)}${second ? ` (sledeći najbolji ${pctTxt(second.exp)})` : ''}.${dbl}`;
  const close = res.filter((r) => r.exp >= best.exp - 0.03).map((r) => d(r.i));
  if (close.length === 1) return `<b>Najbolja šansa:</b> ${d(best.i)} (${pctTxt(best.exp)} pobede), sledeća opcija ${d(second.i)} (${pctTxt(second.exp)}).${dbl}`;
  return `<b>Više podjednako dobrih opcija</b> (~${pctTxt(best.exp)} pobede): ${close.slice(0, 3).join(' · ')}.${dbl}`;
}

// ---------- Game review: every turn, win% before and after your move (like a chess engine) ----------
const REVIEW_CLASSES = [
  { max: 0.02, name: 'najbolji', color: 'var(--ko1)' },
  { max: 0.06, name: 'dobar', color: 'var(--ko1p)' },
  { max: 0.12, name: 'nepreciznost', color: 'var(--ko2p)' },
  { max: 0.25, name: 'greška', color: 'var(--ko2)' },
  { max: 2, name: 'gruba greška', color: 'var(--bad)' },
];
async function reviewTurn(rp, N, pSide) {
  const built = buildSolverState(rp, N, pSide);
  if (built.error) return null;
  const { st, reg } = built;
  if (!st.active.me.some(Boolean) || !st.active.opp.some(Boolean)) return null;
  const cfg = solverCfg();
  const dmg = makeDmg(reg);
  const blend = cfg.P.blend != null ? cfg.P.blend : S.DEFAULT_P.blend;
  const mine = S.jointActions(st, 'me', { dmg, predictSwitch: true }), theirs = S.jointActions(st, 'opp', { dmg, predictSwitch: true });
  const oS = pSide === 'p1' ? 'p2' : 'p1';
  const myIdx = matchJoint(mine, actualJoint(rp, N, pSide, st, 'me'));
  const oppIdx = matchJoint(theirs, actualJoint(rp, N, oS, st, 'opp'));
  const ctx = { dmg, W: cfg.W, keys: cfg.keys, P: cfg.P, blend, K: 4, base: S.score(st, cfg.W, cfg.keys), nodes: 0, sims: 0, win: true, memo: new Map(), Droot: 1, Dinner: 1, Eroot: cfg.W.sporedneDubina != null ? cfg.W.sporedneDubina : 1, Einner: 0 };
  const oi = S.topK(st, 'opp', theirs, ctx, 8, [oppIdx]);
  const pri = S.priorWeights(st, 'opp', oi.map((j) => theirs[j]), cfg.P, dmg);
  // quick 1-turn screen of my options, then 2-turn search on the best ones + what was played
  const quick = mine.map((mj) => oi.reduce((a, j, k) => a + pri[k] * S.evalCell(st, mj, theirs[j], dmg, cfg.W, cfg.keys, ctx.base, 1), 0));
  const mi = mine.map((_, i) => i).sort((a, b) => quick[b] - quick[a]).slice(0, 10);
  if (myIdx >= 0 && !mi.includes(myIdx)) mi.push(myIdx);
  const D = [];
  for (const i of mi) { D.push(oi.map((j) => S.rootCell(st, mine[i], theirs[j], 2, ctx))); await new Promise((r) => setTimeout(r, 0)); }
  const nash = S.solveNash(D, 800);
  const model = oi.map((_, k) => (1 - blend) * nash.y[k] + blend * pri[k]);
  const ex = D.map((row) => row.reduce((a, v, k) => a + v * model[k], 0));
  let bi = 0; ex.forEach((v, a) => { if (v > ex[bi]) bi = a; });
  const a = mi.indexOf(myIdx);
  return { N, st, best: ex[bi], bestDesc: S.describe(st, 'me', mine[mi[bi]]), played: a >= 0 ? ex[a] : null, playedDesc: myIdx >= 0 ? S.describe(st, 'me', mine[myIdx]) : '(nije prepoznat)', oppDesc: oppIdx >= 0 ? S.describe(st, 'opp', theirs[oppIdx]) : '' };
}
function reviewChart(rows) {
  const W = 640, H = 160, pad = 24;
  const xs = (k) => pad + (k * (W - 2 * pad)) / Math.max(1, rows.length - 1);
  const ys = (v) => H - pad - v * (H - 2 * pad);
  const pts = rows.map((r, k) => `${xs(k)},${ys(r.best)}`).join(' ');
  return `<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:${W}px;background:var(--bg);border:1px solid var(--line);border-radius:8px">
    <line x1="${pad}" x2="${W - pad}" y1="${ys(0.5)}" y2="${ys(0.5)}" stroke="var(--line)" stroke-dasharray="4 4"/>
    <text x="4" y="${ys(1) + 4}" font-size="10" fill="var(--muted)">100%</text><text x="4" y="${ys(0) + 4}" font-size="10" fill="var(--muted)">0%</text>
    <polyline points="${pts}" fill="none" stroke="var(--accent)" stroke-width="2"/>
    ${rows.map((r, k) => { const c = r.cls ? r.cls.color : 'var(--muted)'; return `<circle cx="${xs(k)}" cy="${ys(r.best)}" r="5" fill="${c}"><title>T${r.N}: ${Math.round(r.best * 100)}%${r.cls ? ' · ' + r.cls.name : ''}</title></circle><text x="${xs(k) - 6}" y="${H - 6}" font-size="10" fill="var(--muted)">T${r.N}</text>`; }).join('')}
  </svg>`;
}
async function runReview(rp, pSide) {
  const out = $('rv-out');
  const turns = rp.turns.filter((t) => t.n > 0 && t.start);
  const rows = [];
  for (const t of turns) {
    out.innerHTML = `<p class="small muted">Analiziram T${t.n} od ${turns.length}…</p>`;
    await new Promise((r) => setTimeout(r, 0));
    const r = await reviewTurn(rp, t.n, pSide);
    if (r) rows.push(r);
  }
  rows.forEach((r, k) => {
    if (r.played != null) { const loss = Math.max(0, r.best - r.played); r.loss = loss; r.cls = REVIEW_CLASSES.find((c) => loss <= c.max); }
    const nx = rows[k + 1];
    if (nx && r.played != null) r.luck = nx.best - r.played;
  });
  const p = (v) => (v == null ? '–' : Math.round(v * 100) + '%');
  const counts = {}; rows.forEach((r) => { if (r.cls) counts[r.cls.name] = (counts[r.cls.name] || 0) + 1; });
  const worst = rows.filter((r) => r.loss != null).sort((a, b) => b.loss - a.loss)[0];
  out.innerHTML = `${reviewChart(rows)}
    <p class="small">${REVIEW_CLASSES.map((c) => counts[c.name] ? `<span class="pill" style="background:${c.color};color:#111">${c.name}: ${counts[c.name]}</span>` : '').join(' ')}${worst && worst.loss > 0.06 ? ` · Najveći gubitak: <b>T${worst.N}</b> (−${Math.round(worst.loss * 100)} poena)` : ''}</p>
    <table><thead><tr><th>Turn</th><th>Šansa pre poteza</th><th>Tvoj potez</th><th>Ocena</th><th>Posle tvog</th><th>Najbolje je bilo</th><th title="Promena šanse zbog slučajnosti i protivnikovog poteza do sledećeg turna">Sreća / protivnik</th></tr></thead>
    <tbody>${rows.map((r) => `<tr data-n="${r.N}" style="cursor:pointer"><td><b>T${r.N}</b></td><td class="dmg">${p(r.best)}</td><td class="small">${esc(r.playedDesc)}<div class="muted">on: ${esc(r.oppDesc)}</div></td><td>${r.cls ? `<span class="pill" style="background:${r.cls.color};color:#111">${r.cls.name}</span>` : '–'}</td><td class="dmg">${p(r.played)}</td><td class="small">${r.cls && r.cls.name !== 'najbolji' ? esc(r.bestDesc) : ''}</td><td class="small">${r.luck == null ? '' : (r.luck >= 0 ? '+' : '') + Math.round(r.luck * 100)}</td></tr>`).join('')}</tbody></table>
    <p class="small muted">Šansa za pobedu: 2 turna unapred, protivnik = ravnoteža + navike, pozicije van tog horizonta procenjene. Ocena poteza = koliko si šanse izgubio u odnosu na najbolji potez (najbolji ≤2, dobar ≤6, nepreciznost ≤12, greška ≤25 poena, gruba greška preko). "Sreća / protivnik" pokazuje kako se šansa promenila do sledećeg turna zbog rollova, critova, promašaja i njegovog poteza. Klik na turn otvara detaljnu analizu.</p>`;
  out.querySelectorAll('tr[data-n]').forEach((tr) => tr.addEventListener('click', () => { $('ta-turn').value = tr.dataset.n; solveTurn(rp, +tr.dataset.n, pSide); $('ta-turn').scrollIntoView({ behavior: 'smooth' }); }));
}
