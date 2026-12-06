// ==SOLVER START==
// One-turn doubles solver: enumerate both sides' joint actions, simulate the turn, score, solve the matrix game.
// Pure JS. Damage comes from an injected callback so the engine can be tested without @smogon/calc.
const S = (() => {
  const PROTECTS = ['Protect', 'Detect', 'Spiky Shield', "King's Shield", 'Baneful Bunker', 'Silk Trap', 'Burning Bulwark', 'Obstruct'];
  const SPREAD_T = ['allAdjacentFoes', 'allAdjacent'];
  const FOE_T = ['normal', 'any', 'adjacentFoe', 'randomNormal'];
  const ALLY_HIT_T = ['normal', 'any']; // single-target attacks that may be aimed at the partner
  const INTIM_IMMUNE = ['Clear Body', 'White Smoke', 'Full Metal Body', 'Hyper Cutter', 'Inner Focus', 'Oblivious', 'Own Tempo', 'Scrappy', 'Mirror Armor'];
  const WEATHER_AB = { 'Drought': 'Sun', 'Drizzle': 'Rain', 'Sand Stream': 'Sand', 'Snow Warning': 'Snow', 'Orichalcum Pulse': 'Sun' };
  const TERRAIN_AB = { 'Psychic Surge': 'Psychic', 'Grassy Surge': 'Grassy', 'Electric Surge': 'Electric', 'Misty Surge': 'Misty', 'Hadron Engine': 'Electric' };
  const SPEED_AB = { 'Sand Rush': 'Sand', 'Swift Swim': 'Rain', 'Chlorophyll': 'Sun', 'Slush Rush': 'Snow' };
  const PRIO_BLOCK_AB = ['Armor Tail', 'Queenly Majesty', 'Dazzling'];
  const SELF_DROP = { 'Draco Meteor': { spa: -2 }, 'Overheat': { spa: -2 }, 'Leaf Storm': { spa: -2 }, 'Fleur Cannon': { spa: -2 }, 'Make It Rain': { spa: -1 }, 'Close Combat': { def: -1, spd: -1 }, 'Superpower': { atk: -1, def: -1 }, 'Headlong Rush': { def: -1, spd: -1 }, 'Armor Cannon': { def: -1, spd: -1 }, 'Hammer Arm': { spe: -1 } };
  const SECONDARY_DROP = { 'Icy Wind': { spe: -1 }, 'Electroweb': { spe: -1 }, 'Rock Tomb': { spe: -1 }, 'Bulldoze': { spe: -1 }, 'Snarl': { spa: -1 }, 'Struggle Bug': { spa: -1 }, 'Mystical Fire': { spa: -1 }, 'Spirit Break': { spa: -1 }, 'Lunge': { atk: -1 }, 'Breaking Swipe': { atk: -1 }, 'Trop Kick': { atk: -1 }, 'Drum Beating': { spe: -1 }, 'Mud Shot': { spe: -1 }, 'Pounce': { spe: -1 }, 'Low Sweep': { spe: -1 }, 'Chilling Water': { atk: -1 }, 'Mud-Slap': { accuracy: -1 } };
  const SELF_BOOST_STATUS = { 'Swords Dance': { atk: 2 }, 'Nasty Plot': { spa: 2 }, 'Dragon Dance': { atk: 1, spe: 1 }, 'Calm Mind': { spa: 1, spd: 1 }, 'Quiver Dance': { spa: 1, spd: 1, spe: 1 }, 'Bulk Up': { atk: 1, def: 1 }, 'Shell Smash': { atk: 2, spa: 2, spe: 2, def: -1, spd: -1 }, 'Agility': { spe: 2 }, 'Iron Defense': { def: 2 }, 'Coil': { atk: 1, def: 1, accuracy: 1 }, 'Hone Claws': { atk: 1, accuracy: 1 }, 'Work Up': { atk: 1, spa: 1 }, 'Growth': { atk: 1, spa: 1 }, 'Cosmic Power': { def: 1, spd: 1 }, 'Amnesia': { spd: 2 } };
  const RECOIL = { 'Brave Bird': 0.33, 'Flare Blitz': 0.33, 'Wave Crash': 0.33, 'Double-Edge': 0.33, 'Wood Hammer': 0.33, 'Head Smash': 0.5, 'Volt Tackle': 0.33, 'Wild Charge': 0.25, 'Take Down': 0.25 };
  const DRAIN = { 'Draining Kiss': 0.75, 'Leech Life': 0.5, 'Matcha Gotcha': 0.5, 'Drain Punch': 0.5, 'Giga Drain': 0.5, 'Horn Leech': 0.5, 'Parabolic Charge': 0.5, 'Bitter Blade': 0.5 };
  const RESIST_BERRY = { 'Chople Berry': 'Fighting', 'Occa Berry': 'Fire', 'Passho Berry': 'Water', 'Wacan Berry': 'Electric', 'Rindo Berry': 'Grass', 'Yache Berry': 'Ice', 'Kebia Berry': 'Poison', 'Shuca Berry': 'Ground', 'Coba Berry': 'Flying', 'Payapa Berry': 'Psychic', 'Tanga Berry': 'Bug', 'Charti Berry': 'Rock', 'Kasib Berry': 'Ghost', 'Haban Berry': 'Dragon', 'Colbur Berry': 'Dark', 'Babiri Berry': 'Steel', 'Roseli Berry': 'Fairy', 'Chilan Berry': 'Normal' };
  const SLEEP_MOVES = { 'Hypnosis': 0, 'Sleep Powder': 1, 'Spore': 1, 'Sing': 0, 'Lovely Kiss': 0, 'Grass Whistle': 0, 'Dark Void': 0 }; // value: powder?
  const SLEEP_IMMUNE_AB = ['Insomnia', 'Vital Spirit', 'Sweet Veil', 'Purifying Salt', 'Comatose', 'Good as Gold'];
  // status moves that inflict a major status or confusion: value = {status|conf, powder, boosts}
  const STATUS_MOVES = {
    'Thunder Wave': { status: 'par' }, 'Glare': { status: 'par' }, 'Stun Spore': { status: 'par', powder: 1 },
    'Will-O-Wisp': { status: 'brn' }, 'Toxic': { status: 'tox' }, 'Poison Powder': { status: 'psn', powder: 1 }, 'Poison Gas': { status: 'psn' },
    'Confuse Ray': { conf: 1 }, 'Sweet Kiss': { conf: 1 }, 'Supersonic': { conf: 1 }, 'Swagger': { conf: 1, boosts: { atk: 2 } }, 'Flatter': { conf: 1, boosts: { spa: 1 } },
  };
  const STATUS_NAME = { brn: 'burn', par: 'paraliza', psn: 'otrov', tox: 'Toxic', frz: 'freeze', slp: 'san' };
  // crit chance by stage (Gen 7+)
  const CRIT_P = [1 / 24, 1 / 8, 1 / 2, 1];
  const THAW_MOVES = ['Scald', 'Scorching Sands', 'Steam Eruption', 'Flame Wheel', 'Flare Blitz', 'Sacred Fire', 'Fusion Flare', 'Pyro Ball', 'Burn Up', 'Matcha Gotcha'];
  // Gen 9 sleep: 1-3 skipped turns. Wake chance on the next move attempt, by attempts already slept through.
  const WAKE_P = [0, 1 / 3, 1 / 2, 1];
  // confusion: 2-5 turns; chance to snap out on the k-th attempt, given still confused
  const CONF_END_P = [0, 1 / 4, 1 / 3, 1 / 2, 1];
  const PIVOT_DMG = ['U-turn', 'Volt Switch', 'Flip Turn'];
  const PHAZE_DMG = ['Dragon Tail', 'Circle Throw'];
  const TRAP_MOVES = ['Infestation', 'Whirlpool', 'Fire Spin', 'Sand Tomb', 'Wrap', 'Bind', 'Magma Storm', 'Snap Trap', 'Thunder Cage', 'Clamp'];
  const ALLY_TARGET = ['Instruct', 'After You'];
  const NO_STATUS_PROTECT = ["King's Shield", 'Silk Trap', 'Obstruct'];
  const NO_SWAP_AB = ['Wonder Guard', 'Multitype', 'Illusion', 'Stance Change', 'Schooling', 'Comatose', 'Shields Down', 'Disguise', 'RKS System', 'Battle Bond', 'Power Construct', 'Ice Face', 'Gulp Missile', 'Neutralizing Gas', 'Hunger Switch', 'As One (Glastrier)', 'As One (Spectrier)', 'Zero to Hero', 'Commander', 'Protosynthesis', 'Quark Drive', 'Orichalcum Pulse', 'Hadron Engine', 'Tera Shift', 'Poison Puppeteer'];
  const NO_INSTRUCT = ['Instruct', 'Bide', 'Focus Punch', 'Beak Blast', 'Shell Trap', 'Solar Beam', 'Electro Shot', 'Sky Attack', 'Meteor Beam', 'Hyper Beam', 'Giga Impact', 'Transform', 'Mimic'];
  const CHOICE = ['Choice Scarf', 'Choice Band', 'Choice Specs'];
  const choiceItem = (m) => !m.itemGone && !m.mega && CHOICE.includes(m.item);
  const other = (s) => (s === 'me' ? 'opp' : 'me');
  // Fast state copy: mons' moves/types/megaForm are never mutated, so they are shared; so are fainted Pokemon
  // (nothing changes a Pokemon once it has fainted; checked by t/share-fainted.mjs).
  const clone = (st) => {
    const mons = {};
    for (const k in st.mons) { const m = st.mons[k]; mons[k] = m.hp > 0 ? { ...m, boosts: { ...m.boosts } } : m; }
    return { ...st, sides: { me: { ...st.sides.me }, opp: { ...st.sides.opp } }, active: { me: [...st.active.me], opp: [...st.active.opp] }, bench: { me: [...st.bench.me], opp: [...st.bench.opp] }, mons };
  };

  // ---------- state helpers ----------
  const ab = (m) => m.abOverride || (m.mega && m.megaForm ? m.megaForm.ability : m.ability);
  const types = (m) => (m.mega && m.megaForm ? m.megaForm.types : m.types);
  const grounded = (m) => !types(m).includes('Flying') && ab(m) !== 'Levitate';
  const hasItem = (m, name) => !m.itemGone && m.item === name && !(m.mega);
  const alive = (m) => m && m.hp > 0;
  function activeMons(st, side) { return st.active[side].map((k) => (k ? st.mons[k] : null)); }

  function speedOf(st, m) {
    let s = m.mega && m.megaForm ? m.megaForm.speedBase : m.speedBase;
    const stg = (m.boosts && m.boosts.spe) || 0;
    if (stg) s = Math.floor(s * (stg > 0 ? (2 + stg) / 2 : 2 / (2 - stg)));
    let mult = 1;
    const a = ab(m);
    if (SPEED_AB[a] && SPEED_AB[a] === st.weather) mult *= 2;
    if (a === 'Unburden' && m.itemGone && m.unburdenOn) mult *= 2;
    if (hasItem(m, 'Choice Scarf')) mult *= 1.5;
    if (st.sides[m.side].tailwind > 0) mult *= 2;
    s = Math.floor(s * mult);
    if (m.status === 'par') s = Math.floor(s / 2);
    return s;
  }

  function applyBoosts(st, target, delta, fromFoe, log) {
    const a = ab(target);
    if (fromFoe) {
      if (hasItem(target, 'Clear Amulet') || ['Clear Body', 'White Smoke', 'Full Metal Body'].includes(a)) { const anyNeg = Object.values(delta).some((v) => v < 0); if (anyNeg) return; }
    }
    let dropped = false;
    for (const [k, v] of Object.entries(delta)) {
      const mult = a === 'Contrary' ? -1 : 1;
      const before = target.boosts[k] || 0;
      target.boosts[k] = Math.max(-6, Math.min(6, before + v * mult));
      if (v * mult < 0 && target.boosts[k] < before) dropped = true;
    }
    if (dropped && fromFoe) {
      if (a === 'Defiant') target.boosts.atk = Math.min(6, (target.boosts.atk || 0) + 2);
      if (a === 'Competitive') target.boosts.spa = Math.min(6, (target.boosts.spa || 0) + 2);
    }
    if (dropped && hasItem(target, 'White Herb')) {
      for (const k of Object.keys(target.boosts)) if (target.boosts[k] < 0) target.boosts[k] = 0;
      target.itemGone = true; target.unburdenOn = true;
    }
    if (log) log.push(`${target.name} ${Object.entries(delta).map(([k, v]) => `${k}${v > 0 ? '+' : ''}${v}`).join(' ')}`);
  }

  const ROCK = { Rain: 'Damp Rock', Sun: 'Heat Rock', Sand: 'Smooth Rock', Snow: 'Icy Rock' };
  function setWeather(st, m, w, log) {
    if (st.weather === w && st.weatherLeft > 0) { /* same weather: no reset */ }
    st.weather = w; st.weatherLeft = hasItem(m, ROCK[w]) ? 8 : 5;
    if (log) log.push(`${w}`);
  }
  // everything a Pokemon loses when it leaves the field (switch, pivot, phaze, Emergency Exit)
  function switchOutReset(st, out) {
    if (alive(out) && ab(out) === 'Regenerator') out.hp = Math.min(100, out.hp + 100 / 3);
    if (ab(out) === 'Natural Cure') out.status = '';
    out.boosts = {}; out.choiceLock = null; out.yawn = 0; out.conf = 0; out.confN = 0; out.focusEnergy = false; if (out.status === 'tox') out.toxN = 0;
    // only touch fields that are set (keeps object shapes stable for speed)
    for (const f of ['taunt', 'encore', 'disabled', 'perish', 'sub', 'seed', 'trap', 'imprison', 'abOverride', 'lastMove', 'lastFailed']) if (out[f]) out[f] = null;
  }
  function doSwitch(st, side, slot, toKey, log, how) {
    const outKey = st.active[side][slot];
    const out = outKey && st.mons[outKey];
    if (out) switchOutReset(st, out);
    st.active[side][slot] = toKey;
    st.bench[side] = st.bench[side].filter((b) => b !== toKey).concat(outKey ? [outKey] : []);
    const inn = st.mons[toKey];
    inn.boosts = {}; inn.fakeOutOK = false; inn._entered = true; inn.choiceLock = null; if (inn.lastMove) inn.lastMove = null; if (inn.lastFailed) inn.lastFailed = false;
    if (log) log.push(`↪ ${inn.name}${out ? ` (za ${out.name})` : ''}${how ? ' · ' + how : ''}`);
    onEntry(st, inn, log);
  }
  // healthiest Pokemon on the bench (used for pivots: the player's choice, approximated)
  function pickBench(st, side) {
    const opts = st.bench[side].filter((k) => alive(st.mons[k]) && !st.active[side].includes(k));
    if (!opts.length) return null;
    return opts.reduce((x, y) => (st.mons[y].hp > st.mons[x].hp ? y : x));
  }
  const isTrappedBy = (st, m) => {
    if (!m.trap) return false;
    const s2 = st.mons[m.trap.by];
    return !!(s2 && alive(s2) && st.active[s2.side].includes(s2.key));
  };
  const imprisoned = (st, m, name) => activeMons(st, other(m.side)).some((x) => alive(x) && x.imprison && x.moves.some((y) => y.name === name));
  function onEntry(st, m, log) {
    const a = ab(m);
    if (hasItem(m, 'Room Service') && st.trLeft > 0) { applyBoosts(st, m, { spe: -1 }, false, null); m.itemGone = true; m.unburdenOn = true; }
    if (a === 'Intimidate') {
      for (const foe of activeMons(st, other(m.side))) {
        if (!alive(foe) || foe.sub > 0) continue;
        const fa = ab(foe);
        if (fa === 'Guard Dog') { foe.boosts.atk = Math.min(6, (foe.boosts.atk || 0) + 1); continue; }
        if (INTIM_IMMUNE.includes(fa)) continue;
        applyBoosts(st, foe, { atk: -1 }, true, null);
      }
      if (log) log.push(`${m.name} Intimidate`);
    }
    if (WEATHER_AB[a]) setWeather(st, m, WEATHER_AB[a], log);
    if (a === 'Special Order') applyBoosts(st, m, { spa: 1 }, false, null);
    if (TERRAIN_AB[a]) { st.terrain = TERRAIN_AB[a]; st.terrainLeft = hasItem(m, 'Terrain Extender') ? 8 : 5; if (log) log.push(`${st.terrain} Terrain`); }
  }

  // ---------- action enumeration ----------
  // opts: { dmg, predictSwitch, stats: {reason: count} }
  function monActions(st, side, slot, opts) {
    const o = opts || {};
    const prune = (reason) => { if (o.stats) o.stats[reason] = (o.stats[reason] || 0) + 1; };
    const key = st.active[side][slot];
    const m = key && st.mons[key];
    if (!alive(m)) return [null];
    const acts = [];
    const foeSide = other(side);
    const foes = activeMons(st, foeSide);
    const foeSlots = [0, 1].filter((i) => alive(foes[i]));
    let megaOpts = st.sides[side].canMega && m.megaForm && !m.mega ? [false, true] : [false];
    // Inside the search (not the turn being decided) skip choices no real player makes, to search deeper:
    // a second Protect in a row, switching out a Pokemon that just came in, holding a Mega that only this
    // Pokemon can use, and more than one switch per side per turn (see jointActions).
    const inner = !!o.inner;
    if (inner && megaOpts.length === 2 && Object.values(st.mons).filter((x) => x.side === side && alive(x) && x.megaForm && !x.mega).length === 1) { megaOpts = [true]; prune('Mega se ne odlaže (unutar pretrage)'); }
    const foeBench = st.bench[foeSide].some((b) => alive(st.mons[b]));
    const prioBlockSide = foes.some((x) => alive(x) && PRIO_BLOCK_AB.includes(ab(x)));
    let megaAtk = null;
    const immune = (mv, t, mega) => {
      if (!o.dmg) return false;
      const r = o.dmg({ atk: !!mega === !!m.mega ? m : (megaAtk || (megaAtk = { ...m, mega: true })), def: t, move: mv, spread: false, hh: false, st, defSide: foeSide });
      return !r || !r.pct;
    };
    const locked = choiceItem(m) && m.choiceLock && m.moves.some((x) => x.name === m.choiceLock) ? m.choiceLock : null;
    const enc = m.encore && m.moves.some((x) => x.name === m.encore.move) ? m.encore.move : null;
    const ally = activeMons(st, side)[1 - slot];
    // An attack into your own partner is an option only when it can change something (kept rare on purpose):
    // (a) it can KO the partner (highest roll, crit included) and someone is left on the bench: a free switch-in
    //     at the end of the turn;
    // (b) the hit triggers something good for the partner that the simulator models (Stamina, Lightning Rod /
    //     Storm Drain, Contrary + a stat-lowering secondary). Other on-hit benefits (Justified, Weakness Policy,
    //     Water/Volt Absorb, Sap Sipper, Steam Engine ...) are not simulated yet, so they are not options yet.
    const allyHitMatters = (mv, mega) => {
      if (!o.dmg) return false;
      const atk = !!mega === !!m.mega ? m : (megaAtk || (megaAtk = { ...m, mega: true }));
      const a2 = ab(ally);
      if (a2 === 'Stamina') return true;
      if (a2 === 'Water Compaction' && mv.type === 'Water') return true;
      if (hasItem(ally, 'Weakness Policy') && !ally.itemGone) { const r = o.dmg({ atk, def: ally, move: mv, spread: false, hh: false, st, defSide: side }); if (r && r.pct && r.eff > 1) return true; }
      if ((a2 === 'Lightning Rod' && mv.type === 'Electric') || (a2 === 'Storm Drain' && mv.type === 'Water')) return true;
      if (a2 === 'Contrary' && (mv.sec || []).some((x) => x.boosts && Object.values(x.boosts).some((v) => v < 0))) return true;
      if (ally.hp >= 100 && hasItem(ally, 'Focus Sash')) return false;
      // a KO of your own partner only helps when someone can come in for free
      if (!st.bench[side].some((b) => alive(st.mons[b]))) return false;
      let best = 0;
      for (const crit of [false, true]) {
        const r = o.dmg({ atk, def: ally, move: mv, spread: false, hh: false, st, defSide: side, crit });
        if (r && r.pct) best = Math.max(best, r.rolls && r.rolls.length ? r.rolls[r.rolls.length - 1] : r.pct);
      }
      return best >= ally.hp;
    };
    const anyImprison = foes.some((x) => alive(x) && x.imprison);
    for (const mv of m.moves) {
      if (locked && mv.name !== locked) { prune('Choice lock'); continue; }
      if (enc && mv.name !== enc) { prune('Encore'); continue; }
      if (m.taunt > 0 && mv.category === 'Status') { prune('Taunt'); continue; }
      if (mv.category === 'Status' && hasItem(m, 'Assault Vest')) { prune('Assault Vest'); continue; }
      if (m.disabled && m.disabled.move === mv.name) { prune('Disable'); continue; }
      if (anyImprison && imprisoned(st, m, mv.name)) { prune('Imprison'); continue; }
      if (mv.name === 'Fake Out' && !m.fakeOutOK) { prune('Fake Out posle prvog turna'); continue; }
      if (inner && PROTECTS.includes(mv.name) && m.protectedLast) { prune('dupli Protect zaredom (unutar pretrage)'); continue; }
      if (mv.name === 'Substitute' && (m.sub > 0 || m.hp <= 25)) { prune('Substitute ne može'); continue; }
      if (ALLY_TARGET.includes(mv.name) && !alive(ally)) { prune('nema partnera'); continue; }
      for (const mega of megaOpts) {
        if (ALLY_TARGET.includes(mv.name)) { acts.push({ kind: 'move', move: mv.name, target: null, ally: true, mega }); continue; }
        if (mv.category !== 'Status' && FOE_T.includes(mv.target)) {
          if (foeSlots.length === 0) continue;
          for (const t of foeSlots) {
            const tm = foes[t];
            let predict = false;
            if ((mv.priority || 0) > 0 && tSideBlocks(st, tm, prioBlockSide)) {
              // blocked now; works only if the blocker or the target leaves the field
              const canChange = prioBlockSide ? foeBench : st.bench[foeSide].some((b) => alive(st.mons[b]) && !grounded(st.mons[b]));
              if (o.predictSwitch && canChange) predict = true;
              else { prune(canChange ? 'priority u blokiranu metu (predikcije isključene)' : 'priority koji ne može da prođe'); continue; }
            }
            if (!predict && immune(mv, tm, mega)) {
              if (o.predictSwitch && foeBench) predict = true;
              else { prune(foeBench ? 'napad u imunu metu (predikcije isključene)' : 'napad u imunu metu bez mogućeg switcha'); continue; }
            }
            acts.push(predict ? { kind: 'move', move: mv.name, target: t, mega, predict: true } : { kind: 'move', move: mv.name, target: t, mega });
          }
          if (ALLY_HIT_T.includes(mv.target) && alive(ally) && allyHitMatters(mv, mega)) acts.push({ kind: 'move', move: mv.name, target: null, ally: true, mega });
        } else if (mv.category !== 'Status' && SPREAD_T.includes(mv.target) && o.dmg && foeSlots.length && foeSlots.every((t) => immune(mv, foes[t], mega)) && !(o.predictSwitch && foeBench)) {
          prune(foeBench ? 'napad u imunu metu (predikcije isključene)' : 'napad u imunu metu bez mogućeg switcha');
        } else if (mv.category === 'Status' && FOE_T.includes(mv.target)) {
          for (const t of foeSlots) acts.push({ kind: 'move', move: mv.name, target: t, mega });
        } else {
          acts.push({ kind: 'move', move: mv.name, target: null, mega });
        }
      }
    }
    const trapped = isTrappedBy(st, m) && !types(m).includes('Ghost') && !hasItem(m, 'Shed Shell');
    if (trapped) prune('zarobljen (ne može switch)');
    else if (inner && m.fakeOutOK) prune('switch odmah posle ulaska (unutar pretrage)');
    else for (const b of st.bench[side]) if (alive(st.mons[b])) acts.push({ kind: 'switch', to: b, mega: false });
    return acts.length ? acts : [null];
  }

  function tSideBlocks(st, t, prioBlockSide) {
    if (prioBlockSide) return true;
    return st.terrain === 'Psychic' && grounded(t);
  }
  function jointActions(st, side, opts) {
    const a0 = monActions(st, side, 0, opts), a1 = monActions(st, side, 1, opts);
    const out = [];
    for (const x of a0) for (const y of a1) {
      if (x && y && x.kind === 'switch' && y.kind === 'switch' && (x.to === y.to || (opts && opts.inner))) continue;
      if (x && y && x.mega && y.mega) continue;
      // an attack into the partner while the partner Protects or switches out hits nothing useful (or the Pokemon
      // coming in): never a real choice
      if ((x && x.ally && x.kind === 'move' && y && (y.kind === 'switch' || PROTECTS.includes(y.move))) || (y && y.ally && y.kind === 'move' && x && (x.kind === 'switch' || PROTECTS.includes(x.move)))) {
        if (!ALLY_TARGET.includes((x.ally ? x : y).move)) continue;
      }
      out.push([x, y]);
    }
    // never leave a side without an option (e.g. both actives can only switch inside the search, or nothing works):
    // allow the double switch, and as a last resort "do nothing"
    if (!out.length) {
      for (const x of a0) for (const y of a1) if (x && y && x.kind === 'switch' && y.kind === 'switch' && x.to !== y.to) out.push([x, y]);
      if (!out.length) out.push([a0.find((x) => x && x.kind !== 'switch') || null, a1.find((x) => x && x.kind !== 'switch') || null]);
    }
    return out;
  }

  function describe(st, side, joint) {
    return joint.map((a, i) => {
      const key = st.active[side][i];
      if (!key || !a) return null;
      const m = st.mons[key];
      if (a.kind === 'switch') return `${m.name} → ${st.mons[a.to].name}`;
      const foe = a.ally ? st.mons[st.active[side][1 - i]] : a.target != null ? st.mons[st.active[other(side)][a.target]] : null;
      const dbl = PROTECTS.includes(a.move) && m.protectedLast ? ' (2. zaredom, 1/3)' : '';
      return `${a.mega ? 'Mega ' : ''}${m.name}: ${a.move}${dbl}${foe ? ' → ' + foe.name : ''}${a.predict ? ' (predikcija switcha)' : ''}`;
    }).filter(Boolean).join(' + ');
  }

  // ---------- simulation ----------
  // dmg({atk, def, move, spread, hh, st, defSide}) -> {pct, eff}  (pct of defender max HP, median roll)
  // tape: { forced: [bool], decisions: [{p, ch}] } — chance events (KO on a roll, speed tie) recorded in order
  function simulate(st0, myJ, oppJ, dmg, missSet, wantLog, tape) {
    const st = clone(st0);
    let di = 0;
    const minorSeen = {};
    // minor = { w: importance } for secondary chance events (crit, flinch, secondary status/drops, full para, confusion, thaw):
    // they default to the likelier result and are branched only for the most important few (tape.minorForced: id -> bool)
    const decide = (p, yes, no, minor) => {
      if (minor) {
        if (p <= 0) return false; if (p >= 1) return true;
        const n = (minorSeen[yes] = (minorSeen[yes] || 0) + 1);
        const id = n > 1 ? `${yes} #${n}` : yes;
        let ch = p >= 0.5;
        if (tape) {
          if (tape.minorForced && tape.minorForced.has(id)) ch = tape.minorForced.get(id);
          if (tape.minor) tape.minor.push({ id, p, ch, yes, no, w: minor.w || 1 });
        }
        return ch;
      }
      let ch = p >= 0.5;
      if (tape) { if (di < tape.forced.length) ch = tape.forced[di]; tape.decisions.push({ p, ch, yes, no }); }
      di++;
      return ch;
    };
    const log = wantLog ? [] : null;
    const chosen = {}; // monKey -> action
    const add = (side, j) => j.forEach((a, i) => { const k = st.active[side][i]; if (k && a) chosen[k] = { ...a, side, slot: i }; });
    add('me', myJ); add('opp', oppJ);
    const prot = {}, wide = { me: false, opp: false }, quick = { me: false, opp: false }, redirect = { me: null, opp: null }, hh = {}, moved = {}, flinch = {}, order = {}, failed = new Set();
    // 1) switches (ordered by speed of the outgoing mon)
    const sw = Object.entries(chosen).filter(([, a]) => a.kind === 'switch').sort((x, y) => speedOf(st, st.mons[y[0]]) - speedOf(st, st.mons[x[0]]));
    for (const [k, a] of sw) {
      doSwitch(st, a.side, a.slot, a.to, log);
      moved[k] = true;
    }
    // 2) mega evolution
    const megas = Object.entries(chosen).filter(([, a]) => a.kind === 'move' && a.mega).sort((x, y) => speedOf(st, st.mons[y[0]]) - speedOf(st, st.mons[x[0]]));
    for (const [k, a] of megas) {
      const m = st.mons[k];
      if (!st.sides[a.side].canMega || !m.megaForm) continue;
      m.mega = true; st.sides[a.side].canMega = false;
      if (log) log.push(`Mega ${m.megaForm.name}`);
      const wa = WEATHER_AB[m.megaForm.ability]; if (wa) setWeather(st, m, wa, null);
      if (m.megaForm.ability === 'Special Order') applyBoosts(st, m, { spa: 1 }, false, null);
    }
    // 3) moves, dynamic order
    const queue = Object.entries(chosen).filter(([, a]) => a.kind === 'move').map(([k, a]) => ({ k, a }));
    const prio = (q) => {
      const m = st.mons[q.k]; const mv = m.moves.find((x) => x.name === q.a.move) || { priority: 0, category: 'Status' };
      let p = mv.priority || 0;
      if (ab(m) === 'Prankster' && mv.category === 'Status') p += 1;
      if (mv.name === 'Grassy Glide' && st.terrain === 'Grassy' && grounded(m)) p += 1;
      if (ab(m) === 'Triage' && DRAIN[mv.name]) p += 3;
      return p;
    };
    while (queue.length) {
      // priority and speed can change during the turn (boosts, terrain, Mega), so they are recomputed each
      // iteration, but once per queued move rather than in every comparison
      for (const q of queue) { q.p = prio(q); q.s = speedOf(st, st.mons[q.k]); q.o = order[q.k] || 0; }
      if (queue.length > 1) queue.sort((x, y) => {
        const o = y.o - x.o;
        if (o) return o;
        const d = y.p - x.p;
        if (d) return d;
        const sx = x.s, sy = y.s;
        if (sx === sy) return x.a.side === 'opp' ? -1 : 1; // tie: opponent first (pessimistic)
        return st.trLeft > 0 ? sx - sy : sy - sx;
      });
      if (queue.length > 1 && !queue[0].o && !queue[1].o && queue[0].a.side !== queue[1].a.side && queue[0].p === queue[1].p && queue[0].s === queue[1].s) {
        const meFirst = decide(0.5, `speed tie: ${st.mons[queue[0].a.side === 'me' ? queue[0].k : queue[1].k].name} prvi`, `speed tie: ${st.mons[queue[0].a.side === 'me' ? queue[1].k : queue[0].k].name} prvi`);
        if (meFirst !== (queue[0].a.side === 'me')) { const t0 = queue[0]; queue[0] = queue[1]; queue[1] = t0; }
        if (log) log.push(`speed tie: ${st.mons[queue[0].k].name} prvi`);
      }
      const q = queue.shift();
      const m = st.mons[q.k];
      if (!alive(m) || flinch[q.k]) { moved[q.k] = true; if (log && flinch[q.k]) log.push(`${m.name} flinch`); continue; }
      if (!st.active[m.side].includes(q.k)) { moved[q.k] = true; continue; } // left the field (pivot, phaze, Emergency Exit)
      if (m.status === 'slp') {
        const wp = WAKE_P[Math.min(3, m.slpAttempts || 0)];
        const wakes = wp >= 1 ? true : wp <= 0 ? false : decide(wp, `${m.name} se budi`, `${m.name} i dalje spava`);
        if (!wakes) { m.slpAttempts = (m.slpAttempts || 0) + 1; moved[q.k] = true; if (log) log.push(`${m.name} spava`); continue; }
        m.status = ''; m.slpAttempts = 0; if (log) log.push(`${m.name} se probudio`);
      }
      const qa = q.a; const qMove = qa && qa.kind === 'move' ? m.moves.find((x) => x.name === qa.move) : null;
      if (m.status === 'frz') {
        if (qMove && THAW_MOVES.includes(qMove.name)) { m.status = ''; if (log) log.push(`${m.name} se odmrzao (${qMove.name})`); }
        else if (decide(0.2, `${m.name} se odmrzava`, `${m.name} ostaje zamrznut`, { w: 2 })) { m.status = ''; if (log) log.push(`${m.name} se odmrzao`); }
        else { moved[q.k] = true; if (log) log.push(`${m.name} zamrznut`); continue; }
      }
      if (m.conf) {
        m.confN = (m.confN || 0) + 1;
        const endP = CONF_END_P[Math.min(4, m.confN - 1)];
        if (endP >= 1 || (endP > 0 && decide(endP, `${m.name} više nije confused`, `${m.name} i dalje confused`, { w: 1 }))) { m.conf = 0; m.confN = 0; if (log) log.push(`${m.name} više nije confused`); }
        else if (decide(1 / 3, `${m.name} udara sebe (confusion)`, `${m.name} prolazi kroz confusion`, { w: 2 })) {
          m.hp = Math.max(0, m.hp - confHitPct(m)); moved[q.k] = true;
          if (log) log.push(`${m.name} udara sebe (confusion) → ${Math.round(m.hp)}%`);
          if (m.hp <= 0 && log) log.push(`✖ ${m.name}`);
          continue;
        }
      }
      if (m.status === 'par' && decide(0.25, `${m.name} full para`, `${m.name} se kreće uprkos paralizi`, { w: 2 })) { moved[q.k] = true; if (log) log.push(`${m.name} full para`); continue; }
      if (m.encore && q.a.kind === 'move' && q.a.move !== m.encore.move) {
        const em = m.moves.find((x) => x.name === m.encore.move);
        if (em) {
          q.a = { ...q.a, move: em.name, target: FOE_T.includes(em.target) ? (q.a.target != null ? q.a.target : 0) : null, ally: false };
          chosen[q.k] = q.a;
          if (log) log.push(`${m.name}: Encore → ${em.name}`);
        }
      }
      const othersLeft = queue.some((x) => x.k !== q.k && alive(st.mons[x.k]) && !moved[x.k]);
      execMove(st, m, q.a, { prot, wide, quick, redirect, hh, moved, flinch, chosen, dmg, missSet, log, prio: prio(q), decide, othersLeft, order, failed });
      moved[q.k] = true;
    }
    // 4) end of turn
    for (const side of ['me', 'opp']) for (const m of activeMons(st, side)) {
      if (!alive(m)) continue;
      const a = ab(m);
      const t = types(m);
      if (st.weather === 'Sand' && !t.some((x) => ['Rock', 'Ground', 'Steel'].includes(x)) && !['Sand Rush', 'Sand Force', 'Sand Veil', 'Overcoat', 'Magic Guard'].includes(a) && !hasItem(m, 'Safety Goggles')) m.hp -= 6.25;
      if (m.status === 'brn') m.hp -= 6.25;
      if (m.yawn > 0) { m.yawn--; if (m.yawn === 0 && !m.status && !(grounded(m) && (st.terrain === 'Electric' || st.terrain === 'Misty')) && !SLEEP_IMMUNE_AB.includes(a)) { m.status = 'slp'; m.slpAttempts = 0; if (log) log.push(`${m.name} zaspao (Yawn)`); } }
      if (m.status && a === 'Hydration' && st.weather === 'Rain') { m.status = ''; if (log) log.push(`${m.name} Hydration`); }
      if (m.status && a === 'Shed Skin' && decide(0.3, `${m.name} Shed Skin leči status`, `${m.name} Shed Skin ne leči`, { w: 1.5 })) { m.status = ''; if (log) log.push(`${m.name} Shed Skin`); }
      if (m.status === 'psn' && a !== 'Poison Heal') m.hp -= 12.5;
      if (m.status === 'tox' && a !== 'Poison Heal') { m.toxN = Math.min(15, (m.toxN || 0) + 1); m.hp -= 6.25 * m.toxN; }
      if ((m.status === 'psn' || m.status === 'tox') && a === 'Poison Heal') m.hp = Math.min(100, m.hp + 12.5);
      if (alive(m) && hasItem(m, 'Leftovers')) m.hp = Math.min(100, m.hp + 6.25);
      for (const [orb, s] of [['Flame Orb', 'brn'], ['Toxic Orb', 'tox']]) if (alive(m) && hasItem(m, orb) && canStatus(st, m, s, null, orb)) inflict(m, s, log, orb);
      if (alive(m) && st.terrain === 'Grassy' && grounded(m)) m.hp = Math.min(100, m.hp + 6.25);
      if (alive(m) && m.seed && a !== 'Magic Guard') {
        const d = Math.min(12.5, m.hp); m.hp -= 12.5;
        const hk = st.active[m.seed.side][m.seed.slot]; const h = hk && st.mons[hk];
        if (alive(h)) h.hp = Math.min(100, h.hp + d * ((m.maxHp || 100) / (h.maxHp || 100)));
        if (log) log.push(`${m.name} Leech Seed`);
      }
      if (alive(m) && m.trap) {
        if (!isTrappedBy(st, m)) m.trap = null;
        else {
          const src = st.mons[m.trap.by];
          const tick = m.trap.left > 1 || decide(0.5, `${m.name}: zamka traje još turn`, `${m.name}: zamka prestaje`, { w: 0.5 });
          if (tick && a !== 'Magic Guard') m.hp -= hasItem(src, 'Binding Band') ? 100 / 6 : 12.5;
          m.trap = m.trap.left > 1 ? { ...m.trap, left: m.trap.left - 1 } : null;
        }
      }
      if (m.hp <= 0) { m.hp = 0; if (log) log.push(`✖ ${m.name}`); }
      sitrus(m);
      if (alive(m) && a === 'Speed Boost') m.boosts.spe = Math.min(6, (m.boosts.spe || 0) + 1);
    }
    for (const side of ['me', 'opp']) for (const m of activeMons(st, side)) {
      if (!m) continue;
      if (m.taunt > 0) m.taunt--;
      if (m.encore) m.encore = m.encore.left > 1 ? { ...m.encore, left: m.encore.left - 1 } : null;
      if (m.disabled) m.disabled = m.disabled.left > 1 ? { ...m.disabled, left: m.disabled.left - 1 } : null;
      if (alive(m) && m.perish > 0) { m.perish--; if (m.perish === 0) { m.hp = 0; if (log) log.push(`✖ ${m.name} (Perish Song)`); } }
    }
    for (const side of ['me', 'opp']) {
      const sd = st.sides[side];
      for (const k of ['tailwind', 'reflect', 'ls', 'veil']) if (sd[k] > 0) sd[k]--;
    }
    if (st.trLeft > 0) st.trLeft--;
    if (st.weather && st.weatherLeft != null) { st.weatherLeft--; if (st.weatherLeft <= 0) { if (log) log.push(`kraj: ${st.weather}`); st.weather = ''; st.weatherLeft = 0; } }
    if (st.terrain && st.terrainLeft != null) { st.terrainLeft--; if (st.terrainLeft <= 0) { if (log) log.push(`kraj: ${st.terrain} Terrain`); st.terrain = ''; st.terrainLeft = 0; } }
    for (const k of Object.keys(st.mons)) { const mm = st.mons[k]; mm.protectedLast = !!prot[k]; mm.fakeOutOK = !!mm._entered; if (mm._entered) mm._entered = false; const lf = failed.has(k); if (lf || mm.lastFailed) mm.lastFailed = lf; }
    st.turn = (st.turn || 0) + 1;
    return { st, log };
  }

  function emergencyExit(st, t, L) {
    const sd = t.side;
    const slot = st.active[sd].indexOf(t.key);
    const nb = st.bench[sd].map((k) => st.mons[k]).find((x) => alive(x) && !st.active[sd].includes(x.key));
    if (slot < 0 || !nb) return;
    doSwitch(st, sd, slot, nb.key, L, ab(t));
  }
  function pivot(st, m, L, why) {
    const slot = st.active[m.side].indexOf(m.key);
    const to = pickBench(st, m.side);
    if (slot < 0 || !to) return;
    doSwitch(st, m.side, slot, to, L, why);
  }
  function phaze(st, t, c, L, why) {
    if (!alive(t) || ['Suction Cups', 'Guard Dog'].includes(ab(t))) { if (L) L.push(`${t.name} ostaje (${ab(t) || why})`); return; }
    const opts = st.bench[t.side].filter((k) => alive(st.mons[k]) && !st.active[t.side].includes(k));
    if (!opts.length) return;
    let pick = opts[opts.length - 1];
    for (let i = 0; i < opts.length - 1; i++) if (c.decide(1 / (opts.length - i), `${why}: izvučen ${st.mons[opts[i]].name}`, `${why}: nije ${st.mons[opts[i]].name}`, { w: 1 })) { pick = opts[i]; break; }
    doSwitch(st, t.side, st.active[t.side].indexOf(t.key), pick, L, why);
  }
  // why a status move aimed at foe t does not work ('' = it works)
  function statusBlocked(st, m, t, c, mv, bypassSub) {
    if (!t || t.side === m.side) return '';
    const pr = c.prot[t.key];
    if (pr && !NO_STATUS_PROTECT.includes(pr)) return pr;
    if (c.prio > 0 && c.quick && c.quick[t.side]) return 'Quick Guard';
    if (ab(m) === 'Prankster' && types(t).includes('Dark')) return 'Dark tip (Prankster)';
    if (t.sub > 0 && !bypassSub && !mv.sound && ab(m) !== 'Infiltrator') return 'Substitute';
    if (ab(t) === 'Good as Gold') return 'Good as Gold';
    return '';
  }
  function protContact(st, m, t, how, L) {
    if (how === 'Spiky Shield') m.hp -= 12.5;
    else if (how === 'Baneful Bunker' && canStatus(st, m, 'psn', t, '')) inflict(m, 'psn', L, how);
    else if (how === 'Burning Bulwark' && canStatus(st, m, 'brn', t, '')) inflict(m, 'brn', L, how);
    else if (how === "King's Shield") applyBoosts(st, m, { atk: -1 }, true, L);
    else if (how === 'Silk Trap') applyBoosts(st, m, { spe: -1 }, true, L);
    else if (how === 'Obstruct') applyBoosts(st, m, { def: -2 }, true, L);
  }
  // can target t receive status s (from mover src, via move mvName)?
  function canStatus(st, t, s, src, mvName) {
    if (!t || !alive(t) || t.status) return false;
    const ty = types(t), a = ab(t);
    if (['Comatose', 'Purifying Salt'].includes(a)) return false;
    if (grounded(t) && st.terrain === 'Misty') return false;
    if (a === 'Leaf Guard' && st.weather === 'Sun') return false;
    if (s === 'brn') return !ty.includes('Fire') && !['Water Veil', 'Water Bubble', 'Thermal Exchange'].includes(a);
    if (s === 'par') return !ty.includes('Electric') && a !== 'Limber' && !(mvName === 'Thunder Wave' && ty.includes('Ground'));
    if (s === 'psn' || s === 'tox') return (!(ty.includes('Poison') || ty.includes('Steel')) || (src && ab(src) === 'Corrosion')) && !['Immunity', 'Pastel Veil'].includes(a);
    if (s === 'frz') return !ty.includes('Ice') && a !== 'Magma Armor' && st.weather !== 'Sun';
    if (s === 'slp') return !(grounded(t) && st.terrain === 'Electric') && !SLEEP_IMMUNE_AB.includes(a);
    return true;
  }
  function inflict(t, s, L, why) {
    t.status = s; if (s === 'tox') t.toxN = 0; if (s === 'slp') { t.slpAttempts = 0; t.yawn = 0; }
    if (L) L.push(`${t.name}: ${STATUS_NAME[s] || s}${why ? ' (' + why + ')' : ''}`);
  }
  function critStage(m, mv) {
    if (mv.willCrit) return 3;
    let s2 = (mv.critRatio || 1) - 1;
    if (ab(m) === 'Super Luck') s2++;
    if (hasItem(m, 'Scope Lens') || hasItem(m, 'Razor Claw')) s2++;
    if (m.focusEnergy) s2 += 2;
    return Math.min(3, s2);
  }
  // confusion self-hit: 40 BP typeless physical with own Atk/Def (boosts included), as % of own max HP
  function confHitPct(m) {
    if (!m.atkStat || !m.defStat || !m.maxHp) return 10;
    const sm = (x) => (x > 0 ? (2 + x) / 2 : 2 / (2 - x));
    const A = m.atkStat * sm((m.boosts && m.boosts.atk) || 0), D = m.defStat * sm((m.boosts && m.boosts.def) || 0);
    let d = Math.floor(Math.floor(Math.floor(2 * 50 / 5 + 2) * 40 * A / D) / 50) + 2;
    d = d * 0.925; if (m.status === 'brn') d *= 0.5;
    return (100 * d) / m.maxHp;
  }
  function secsOf(mv) {
    if (mv.sec) return mv.sec;
    if (SECONDARY_DROP[mv.name]) return [{ chance: 100, boosts: SECONDARY_DROP[mv.name] }];
    return [];
  }
  const boostTxt = (b) => Object.entries(b).map(([k, v]) => `${v > 0 ? '+' : ''}${v} ${k}`).join(', ');
  // moves whose secondary picks a random status (Dire Claw: 50% → poison/paralysis/sleep; Tri Attack: 20% → burn/paralysis/freeze)
  const RANDOM_STATUS = { 'Dire Claw': [50, ['psn', 'par', 'slp']], 'Tri Attack': [20, ['brn', 'par', 'frz']] };
  function secondaryOn(st, m, t, mv, c, L) {
    if (!alive(t)) return;
    const sg = ab(m) === 'Serene Grace' ? 2 : 1;
    const rs = RANDOM_STATUS[mv.name];
    if (rs && !t.status && c.decide(Math.min(100, rs[0] * sg) / 100, `${m.name} ${mv.name}: status na ${t.name}`, `${mv.name} bez statusa (${t.name})`, { w: 2 })) {
      const pick = c.decide(1 / 3, `${mv.name} → ${STATUS_NAME[rs[1][0]]}`, `${mv.name} nije ${STATUS_NAME[rs[1][0]]}`, { w: 1 }) ? rs[1][0]
        : c.decide(1 / 2, `${mv.name} → ${STATUS_NAME[rs[1][1]]}`, `${mv.name} → ${STATUS_NAME[rs[1][2]]}`, { w: 1 }) ? rs[1][1] : rs[1][2];
      if (canStatus(st, t, pick, m, mv.name)) inflict(t, pick, L, mv.name);
    }
    for (const sc of secsOf(mv)) {
      const ch = Math.min(100, (sc.chance || 100) * sg) / 100;
      if (sc.status && canStatus(st, t, sc.status, m, mv.name)) {
        if (ch >= 1 || c.decide(ch, `${m.name} ${mv.name} ${STATUS_NAME[sc.status] || sc.status} na ${t.name}`, `bez ${STATUS_NAME[sc.status] || sc.status} (${mv.name} → ${t.name})`, { w: sc.status === 'frz' || sc.status === 'slp' ? 2.5 : 1.5 })) inflict(t, sc.status, L, mv.name);
      }
      if (sc.flinch && mv.name !== 'Fake Out' && !c.moved[t.key] && ab(t) !== 'Inner Focus') {
        const ta = c.chosen[t.key];
        if (ta && ta.kind === 'move' && (ch >= 1 || c.decide(ch, `${m.name} ${mv.name} flinch na ${t.name}`, `${t.name} bez flincha (${mv.name})`, { w: 2.5 }))) c.flinch[t.key] = true;
      }
      if (sc.conf && !t.conf && ab(t) !== 'Own Tempo' && !(grounded(t) && st.terrain === 'Misty')) {
        if (ch >= 1 || c.decide(ch, `${m.name} ${mv.name} confusion na ${t.name}`, `bez confusiona (${mv.name} → ${t.name})`, { w: 1.5 })) { t.conf = 1; t.confN = 0; if (L) L.push(`${t.name} confused`); }
      }
      if (sc.boosts) {
        if (ch >= 1 || c.decide(ch, `${m.name} ${mv.name}: ${t.name} ${boostTxt(sc.boosts)}`, `${mv.name} bez pada statova (${t.name})`, { w: 1 })) applyBoosts(st, t, sc.boosts, true, L);
      }
    }
  }
  function sitrus(m) {
    if (alive(m) && m.hp <= 50 && hasItem(m, 'Sitrus Berry')) { m.hp = Math.min(100, m.hp + 25); m.itemGone = true; m.unburdenOn = true; }
  }

  function execMove(st, m, a, c) {
    const mv = m.moves.find((x) => x.name === a.move);
    if (!mv) return;
    const side = m.side, foeSide = other(side);
    const L = c.log;
    c.failed.delete(m.key);
    const failMove = (why) => { c.failed.add(m.key); if (L) L.push(`${m.name} ${mv.name}: ${why}`); };
    if (m.taunt > 0 && mv.category === 'Status') return failMove('Taunt ne dozvoljava');
    if (m.disabled && m.disabled.move === mv.name) return failMove('Disable');
    if (imprisoned(st, m, mv.name)) return failMove('Imprison');
    if (choiceItem(m) && !m.choiceLock) m.choiceLock = mv.name;
    m.lastMove = mv.name; m.lastTarget = a.target;
    const ally = activeMons(st, side).find((x) => x && x.key !== m.key);
    if (mv.category === 'Status') {
      const n = mv.name;
      const foeT = () => { const t = a.target != null ? st.mons[st.active[foeSide][a.target]] : null; return alive(t) ? t : activeMons(st, foeSide).find(alive); };
      const missed = () => c.missSet && c.missSet.has(m.key);
      const aromaVeil = (t) => activeMons(st, t.side).some((x) => alive(x) && ab(x) === 'Aroma Veil');
      if (PROTECTS.includes(n)) {
        if (m.protectedLast && c.missSet && c.missSet.has(m.key)) return failMove('2. zaredom nije uspeo');
        // Protect fails when nobody acts after the user (e.g. 1v1 Protect vs Protect: the slower one fails)
        if (!c.othersLeft) return failMove('ne uspeva (poslednji na potezu)');
        c.prot[m.key] = n; if (L) L.push(`${m.name} ${n}`); return;
      }
      if (n === 'Wide Guard') { if (!c.othersLeft) return failMove('ne uspeva (poslednji na potezu)'); c.wide[side] = true; if (L) L.push(`${m.name} Wide Guard`); return; }
      if (n === 'Quick Guard') { if (!c.othersLeft) return failMove('ne uspeva (poslednji na potezu)'); c.quick[side] = true; if (L) L.push(`${m.name} Quick Guard`); return; }
      if (n === 'Taunt') {
        const t = foeT(); if (!t) return failMove('nema mete');
        const why = statusBlocked(st, m, t, c, mv, true); if (why) return failMove(why);
        if (t.taunt > 0 || ab(t) === 'Oblivious' || aromaVeil(t)) return failMove('ne radi');
        t.taunt = c.moved[t.key] ? 4 : 3; if (L) L.push(`${m.name} Taunt → ${t.name}`); return;
      }
      if (n === 'Encore') {
        const t = foeT(); if (!t) return failMove('nema mete');
        const why = statusBlocked(st, m, t, c, mv, true); if (why) return failMove(why);
        if (t.encore || !t.lastMove || ['Encore', 'Transform', 'Mimic', 'Struggle'].includes(t.lastMove) || !t.moves.some((x) => x.name === t.lastMove) || aromaVeil(t)) return failMove('ne radi');
        t.encore = { move: t.lastMove, left: c.moved[t.key] ? 4 : 3 }; if (L) L.push(`${m.name} Encore → ${t.name} (${t.lastMove})`); return;
      }
      if (n === 'Disable') {
        const t = foeT(); if (!t) return failMove('nema mete');
        const why = statusBlocked(st, m, t, c, mv, true); if (why) return failMove(why);
        if (t.disabled || !t.lastMove || aromaVeil(t)) return failMove('ne radi');
        t.disabled = { move: t.lastMove, left: c.moved[t.key] ? 5 : 4 }; if (L) L.push(`${m.name} Disable → ${t.name} (${t.lastMove})`); return;
      }
      if (n === 'Imprison') { m.imprison = true; if (L) L.push(`${m.name} Imprison`); return; }
      if (n === 'Perish Song') {
        for (const x of [...activeMons(st, 'me'), ...activeMons(st, 'opp')]) if (alive(x) && !x.perish && ab(x) !== 'Soundproof') x.perish = 4;
        if (L) L.push(`${m.name} Perish Song`); return;
      }
      if (n === 'Substitute') {
        if (m.sub > 0 || m.hp <= 25) return failMove('ne može');
        m.hp -= 25; m.sub = 25; if (L) L.push(`${m.name} Substitute`); return;
      }
      if (n === 'Leech Seed') {
        const t = foeT(); if (!t) return failMove('nema mete');
        const why = statusBlocked(st, m, t, c, mv, false); if (why) return failMove(why);
        if (missed()) return failMove('promašuje');
        if (types(t).includes('Grass') || t.seed) return failMove('ne radi');
        t.seed = { side, slot: st.active[side].indexOf(m.key) }; if (L) L.push(`${m.name} Leech Seed → ${t.name}`); return;
      }
      if (n === 'Roar' || n === 'Whirlwind') {
        const t = foeT(); if (!t) return failMove('nema mete');
        if (ab(t) === 'Good as Gold' || (ab(m) === 'Prankster' && types(t).includes('Dark'))) return failMove('ne radi');
        phaze(st, t, c, L, n); return;
      }
      if (n === 'Haze') { for (const x of [...activeMons(st, 'me'), ...activeMons(st, 'opp')]) if (x) x.boosts = {}; if (L) L.push(`${m.name} Haze`); return; }
      if (n === 'Skill Swap') {
        const t = a.ally ? ally : foeT(); if (!alive(t)) return failMove('nema mete');
        const why = statusBlocked(st, m, t, c, mv, true); if (why) return failMove(why);
        const ma = ab(m), ta = ab(t);
        if (!ma || !ta || NO_SWAP_AB.includes(ma) || NO_SWAP_AB.includes(ta)) return failMove('ne radi');
        m.abOverride = ta; t.abOverride = ma;
        if (L) L.push(`${m.name} Skill Swap: ${m.name} → ${ta}, ${t.name} → ${ma}`);
        onEntry(st, m, L); onEntry(st, t, L); return;
      }
      if (n === 'Trick' || n === 'Switcheroo') {
        const t = a.ally ? ally : foeT(); if (!alive(t)) return failMove('nema mete');
        const why = statusBlocked(st, m, t, c, mv, false); if (why) return failMove(why);
        const itemOf = (x) => (x.itemGone || x.mega ? '' : x.item || '');
        const holdsStone = (x) => !!x.megaForm || x.mega;
        const mi = itemOf(m), ti = itemOf(t);
        if ((!mi && !ti) || holdsStone(m) || holdsStone(t) || ab(t) === 'Sticky Hold') return failMove('ne radi');
        m.item = ti; m.itemGone = !ti; t.item = mi; t.itemGone = !mi;
        if (!ti) m.unburdenOn = true; if (!mi) t.unburdenOn = true;
        m.choiceLock = null; t.choiceLock = null;
        if (L) L.push(`${m.name} ${n}: ${m.name} dobija ${ti || 'ništa'}, ${t.name} dobija ${mi || 'ništa'}`);
        return;
      }
      if (n === 'Instruct') {
        const t = ally;
        if (!alive(t) || !t.lastMove || NO_INSTRUCT.includes(t.lastMove) || !t.moves.some((x) => x.name === t.lastMove)) return failMove('ne radi');
        if (L) L.push(`${m.name} Instruct → ${t.name} (${t.lastMove})`);
        const save = c.failed.has(t.key);
        execMove(st, t, { kind: 'move', move: t.lastMove, target: t.lastTarget, side: t.side }, { ...c, othersLeft: true, prio: 0 });
        if (save) c.failed.add(t.key); else c.failed.delete(t.key);
        return;
      }
      if (n === 'After You' || n === 'Quash') {
        const t = n === 'After You' ? (a.ally ? ally : foeT()) : foeT();
        if (!alive(t) || c.moved[t.key]) return failMove('ne radi');
        c.order[t.key] = n === 'After You' ? 1000 : -1000; if (L) L.push(`${m.name} ${n} → ${t.name}`); return;
      }
      if (n === 'Ally Switch') {
        if (!alive(ally)) return failMove('nema partnera');
        const i0 = st.active[side].indexOf(m.key), i1 = st.active[side].indexOf(ally.key);
        st.active[side][i0] = ally.key; st.active[side][i1] = m.key;
        if (L) L.push(`${m.name} Ally Switch`); return;
      }
      if (n === 'Teleport') { pivot(st, m, L, 'Teleport'); return; }
      if (n === 'Follow Me' || n === 'Rage Powder') { c.redirect[side] = { key: m.key, powder: n === 'Rage Powder' }; if (L) L.push(`${m.name} ${n}`); return; }
      if (n === 'Helping Hand') { if (alive(ally) && !c.moved[ally.key]) c.hh[ally.key] = true; if (L) L.push(`${m.name} Helping Hand`); return; }
      if (n === 'Tailwind') { if (!st.sides[side].tailwind) st.sides[side].tailwind = 4; if (L) L.push(`${m.name} Tailwind`); return; }
      if (n === 'Trick Room') {
        st.trLeft = st.trLeft > 0 ? 0 : 5; if (L) L.push(`${m.name} Trick Room${st.trLeft ? '' : ' (ukinut)'}`);
        if (st.trLeft) for (const x of [...activeMons(st, 'me'), ...activeMons(st, 'opp')]) if (alive(x) && hasItem(x, 'Room Service')) { applyBoosts(st, x, { spe: -1 }, false, L); x.itemGone = true; x.unburdenOn = true; }
        return;
      }
      if (n === 'Reflect') { st.sides[side].reflect = 5; return; }
      if (n === 'Light Screen') { st.sides[side].ls = 5; return; }
      if (n === 'Aurora Veil') { if (st.weather === 'Snow') st.sides[side].veil = 5; return; }
      if (n === 'Coaching') { if (alive(ally)) applyBoosts(st, ally, { atk: 1, def: 1 }, false, L); return; }
      if (SELF_BOOST_STATUS[n]) { applyBoosts(st, m, SELF_BOOST_STATUS[n], false, L); return; }
      if (SLEEP_MOVES[n] !== undefined || n === 'Yawn') {
        const t = a.target != null ? st.mons[st.active[foeSide][a.target]] : null;
        const tgts = a.target == null && n === 'Dark Void' ? activeMons(st, foeSide).filter(alive) : [alive(t) ? t : activeMons(st, foeSide).find(alive)].filter(Boolean);
        for (const tgt of tgts) {
        const blocked = statusBlocked(st, m, tgt, c, mv, false) || tgt.status || (grounded(tgt) && (st.terrain === 'Electric' || st.terrain === 'Misty')) || SLEEP_IMMUNE_AB.includes(ab(tgt))
          || (SLEEP_MOVES[n] === 1 && (types(tgt).includes('Grass') || ab(tgt) === 'Overcoat' || hasItem(tgt, 'Safety Goggles')));
        if (blocked) { if (L) L.push(`${m.name} ${n} → ${tgt.name}: ne radi`); continue; }
        if (c.missSet && c.missSet.has(m.key)) { if (L) L.push(`${m.name} ${n} promašuje`); continue; }
        if (n === 'Yawn') { if (!tgt.yawn) tgt.yawn = 2; if (L) L.push(`${m.name} Yawn → ${tgt.name} (zaspaće na kraju sledećeg turna)`); continue; }
        tgt.status = 'slp'; tgt.slpAttempts = 0; tgt.yawn = 0;
        if (L) L.push(`${m.name} ${n} → ${tgt.name} zaspao`);
        }
        return;
      }
      if (STATUS_MOVES[n]) {
        const sm = STATUS_MOVES[n];
        const t = a.target != null ? st.mons[st.active[foeSide][a.target]] : null;
        const tgt = alive(t) ? t : activeMons(st, foeSide).find(alive);
        if (!tgt) return;
        const powderImm = sm.powder && (types(tgt).includes('Grass') || ab(tgt) === 'Overcoat' || hasItem(tgt, 'Safety Goggles'));
        if (statusBlocked(st, m, tgt, c, mv, false) || powderImm) { c.failed.add(m.key); if (L) L.push(`${m.name} ${n} → ${tgt.name}: ne radi`); return; }
        if (c.missSet && c.missSet.has(m.key)) { if (L) L.push(`${m.name} ${n} promašuje`); return; }
        if (sm.boosts) applyBoosts(st, tgt, sm.boosts, false, L);
        if (sm.status) { if (canStatus(st, tgt, sm.status, m, n)) inflict(tgt, sm.status, L, n); else if (L) L.push(`${m.name} ${n} → ${tgt.name}: ne radi`); }
        if (sm.conf) { if (!tgt.conf && !(grounded(tgt) && st.terrain === 'Misty') && ab(tgt) !== 'Own Tempo') { tgt.conf = 1; tgt.confN = 0; if (L) L.push(`${tgt.name} confused (${n})`); } }
        return;
      }
      if (n === 'Focus Energy') { m.focusEnergy = true; if (L) L.push(`${m.name} Focus Energy`); return; }
      if (n === 'Parting Shot') {
        const t = foeT(); if (!t) return failMove('nema mete');
        const why = statusBlocked(st, m, t, c, mv, true); if (why) return failMove(why);
        applyBoosts(st, t, { atk: -1, spa: -1 }, true, L);
        pivot(st, m, L, 'Parting Shot');
        return;
      }
      if (n === 'Electro Shot' || n === 'Solar Beam') return;
      if (L) L.push(`${m.name} ${n}`);
      return;
    }
    // damaging move
    if (mv.name === 'Fake Out' && !m.fakeOutOK) return failMove('fail');
    const bpMult = ['Stomping Tantrum', 'Temper Flare'].includes(mv.name) && m.lastFailed ? 2 : 1;
    if (mv.name === 'Electro Shot') {
      applyBoosts(st, m, { spa: 1 }, false, null);
      if (st.weather !== 'Rain') { if (L) L.push(`${m.name} Electro Shot (punjenje)`); return; }
    }
    if (mv.name === 'Solar Beam' && st.weather !== 'Sun') { if (L) L.push(`${m.name} Solar Beam (punjenje)`); return; }
    let targets;
    const foes = activeMons(st, foeSide).filter(alive);
    const isSpreadType = SPREAD_T.includes(mv.target) || (mv.name === 'Expanding Force' && st.terrain === 'Psychic' && grounded(m));
    if (isSpreadType) {
      targets = foes.slice();
      if (mv.target === 'allAdjacent' && alive(ally)) targets.push(ally);
    } else {
      let t = a.ally ? ally || null : a.target != null ? st.mons[st.active[foeSide][a.target]] : null;
      const rd = c.redirect[foeSide];
      if (rd && alive(st.mons[rd.key]) && !(rd.powder && (types(m).includes('Grass') || hasItem(m, 'Safety Goggles')))) t = st.mons[rd.key];
      const rod = activeMons(st, foeSide).concat(alive(ally) ? [ally] : []).find((x) => alive(x) && ((ab(x) === 'Lightning Rod' && mv.type === 'Electric') || (ab(x) === 'Storm Drain' && mv.type === 'Water')));
      if (rod && rod.key !== m.key) { t = rod; applyBoosts(st, rod, { spa: 1 }, false, null); if (L) L.push(`${rod.name} ${ab(rod)} vuče ${mv.name}`); }
      // a fainted foe target is replaced by the other foe; a fainted partner is not (the move fails, as in Showdown)
      if (!alive(t)) t = a.ally && t === ally ? null : foes[0] || null;
      targets = t ? [t] : [];
    }
    if (!targets.length) return failMove('nema mete');
    const spread = isSpreadType && targets.length > 1;
    const p = c.prio;
    let dealtTotal = 0, hitAny = false;
    for (const t of targets) {
      const tSide = t.side;
      if (c.prot[t.key]) { if (mv.contact && alive(m) && t.side !== side) protContact(st, m, t, c.prot[t.key], L); if (L) L.push(`${m.name} ${mv.name} → ${t.name}: ${c.prot[t.key]}`); continue; }
      if (c.wide[tSide] && isSpreadType && tSide !== side) { if (L) L.push(`${m.name} ${mv.name} → ${t.name}: Wide Guard`); continue; }
      if (p > 0 && tSide !== side) {
        if (st.terrain === 'Psychic' && grounded(t)) { if (L) L.push(`${m.name} ${mv.name}: blokiran Psychic Terrainom`); continue; }
        if (activeMons(st, tSide).some((x) => alive(x) && PRIO_BLOCK_AB.includes(ab(x)))) { if (L) L.push(`${m.name} ${mv.name}: blokiran (Armor Tail/Queenly Majesty)`); continue; }
        if (c.quick[tSide]) { if (L) L.push(`${m.name} ${mv.name} → ${t.name}: Quick Guard`); continue; }
      }
      if (mv.name === 'Sucker Punch') {
        const ta = c.chosen[t.key];
        const tMove = ta && ta.kind === 'move' ? st.mons[t.key].moves.find((x) => x.name === ta.move) : null;
        if (c.moved[t.key] || !tMove || tMove.category === 'Status') { if (L) L.push(`${m.name} Sucker Punch fail`); continue; }
      }
      if (c.missSet && c.missSet.has(m.key)) { if (L) L.push(`${m.name} ${mv.name} → ${t.name}: promašaj`); continue; }
      let r = c.dmg({ atk: m, def: t, move: mv, spread, hh: !!c.hh[m.key], st, defSide: tSide, bpMult });
      let critTxt = '';
      if (r && r.pct && !['Battle Armor', 'Shell Armor'].includes(ab(t))) {
        const cp = CRIT_P[Math.max(0, critStage(m, mv))];
        const rc = c.dmg({ atk: m, def: t, move: mv, spread, hh: !!c.hh[m.key], st, defSide: tSide, crit: true, bpMult });
        if (rc && rc.pct) {
          if (cp >= 1) { r = rc; critTxt = ' crit'; }
          else {
            const ko = (x) => (x.rolls ? x.rolls.filter((y) => y >= t.hp).length / x.rolls.length : (x.pct >= t.hp ? 1 : 0));
            const sashSaves = t.hp >= 100 && hasItem(t, 'Focus Sash');
            // branch a crit only where it changes whether the hit KOs
            if (!sashSaves && ko(rc) > ko(r) + 0.01 && c.decide(cp, `${m.name} ${mv.name} crit na ${t.name}`, `bez crita (${m.name} ${mv.name})`, { w: 4 })) { r = rc; critTxt = ' crit'; }
          }
        }
      }
      let pct = r ? r.pct : 0;
      if (!pct) { if (L) L.push(`${m.name} ${mv.name} → ${t.name}: 0%`); continue; }
      hitAny = true;
      if (t.sub > 0 && t.side !== side && !mv.sound && ab(m) !== 'Infiltrator') {
        const d = Math.min(t.sub, pct);
        t.sub = Math.max(0, t.sub - pct);
        dealtTotal += d * ((t.maxHp || 100) / (m.maxHp || 100));
        if (L) L.push(`${m.name} ${mv.name} → ${t.name}: Substitute ${t.sub > 0 ? 'izdržao' : 'pukao'}`);
        continue;
      }
      const before = t.hp;
      const rolls = r.rolls && r.rolls.length ? r.rolls : null;
      const maxRoll = rolls ? rolls[rolls.length - 1] : pct;
      let chance = '';
      const sash = before >= 100 && maxRoll >= 100 && hasItem(t, 'Focus Sash');
      {
        if (rolls) {
          const koN = rolls.filter((x) => x >= before).length;
          if (koN > 0 && koN < rolls.length) {
            const p = koN / rolls.length;
            const ko = c.decide(p, `${m.name} ${mv.name} KO-uje ${t.name}`, `${t.name} preživi ${mv.name}`);
            const surv = rolls.filter((x) => x < before);
            pct = ko ? before : surv.reduce((a2, b2) => a2 + b2, 0) / surv.length;
            chance = ` (${ko ? 'KO' : 'preživeo'}, KO šansa ${Math.round(p * 100)}%)`;
          }
        }
        t.hp = Math.max(0, t.hp - pct);
        if (sash && t.hp <= 0) { t.hp = 0.5; t.itemGone = true; t.unburdenOn = true; chance += ' (Focus Sash)'; }
      }
      const dealt = before - t.hp;
      dealtTotal += dealt * ((t.maxHp || 100) / (m.maxHp || 100));
      if (RESIST_BERRY[t.item] && !t.itemGone && RESIST_BERRY[t.item] === mv.type && (r.eff > 1 || t.item === 'Chilan Berry')) { t.itemGone = true; t.unburdenOn = true; }
      if (L) L.push(`${m.name} ${mv.name}${critTxt} → ${t.name} ${Math.round(before)}→${Math.round(t.hp)}%${chance}`);
      if (t.hp <= 0) { t.hp = 0; if (L) L.push(`✖ ${t.name}`); }
      else {
        sitrus(t);
        if (['Emergency Exit', 'Wimp Out'].includes(ab(t)) && before >= 50 && t.hp < 50 && tSide !== side) emergencyExit(st, t, L);
        if (ab(t) === 'Stamina') applyBoosts(st, t, { def: 1 }, false, null);
        if (ab(t) === 'Water Compaction' && mv.type === 'Water') applyBoosts(st, t, { def: 2 }, false, null);
        if (hasItem(t, 'Weakness Policy') && r.eff > 1) { applyBoosts(st, t, { atk: 2, spa: 2 }, false, null); t.itemGone = true; t.unburdenOn = true; if (L) L.push(`${t.name} Weakness Policy`); }
        if (mv.name === 'Fake Out' && !c.moved[t.key] && ab(t) !== 'Inner Focus' && !hasItem(t, 'Covert Cloak')) c.flinch[t.key] = true;
        if ((tSide !== side || a.ally) && ab(m) !== 'Sheer Force' && !hasItem(t, 'Covert Cloak') && ab(t) !== 'Shield Dust') secondaryOn(st, m, t, mv, c, L);
        if ((mv.type === 'Fire' || mv.name === 'Scald' || mv.name === 'Scorching Sands') && t.status === 'frz') { t.status = ''; if (L) L.push(`${t.name} se odmrzao`); }
        if (mv.name === 'Knock Off' && t.item && !t.itemGone && !t.mega) { t.itemGone = true; t.unburdenOn = true; }
        if (mv.name === 'Clear Smog') t.boosts = {};
        if (TRAP_MOVES.includes(mv.name) && !t.trap) t.trap = { by: m.key, left: hasItem(m, 'Grip Claw') ? 7 : 4 };
        if (ab(t) === 'Cursed Body' && tSide !== side && alive(m) && !m.disabled && c.decide(0.3, `${t.name} Cursed Body: ${mv.name} disable-ovan`, `bez Cursed Body (${mv.name})`, { w: 1.5 })) { m.disabled = { move: mv.name, left: 5 }; if (L) L.push(`${m.name}: ${mv.name} disable-ovan (Cursed Body)`); }
        if (PHAZE_DMG.includes(mv.name) && tSide !== side && st.active[tSide].includes(t.key)) phaze(st, t, c, L, mv.name);
      }
      if (mv.contact) {
        const CS = { Static: 'par', 'Flame Body': 'brn', 'Poison Point': 'psn' }[ab(t)];
        if (CS && alive(m) && canStatus(st, m, CS, t, '') && c.decide(0.3, `${t.name} ${ab(t)}: ${STATUS_NAME[CS]} na ${m.name}`, `bez ${ab(t)} (${m.name})`, { w: 1.5 })) inflict(m, CS, L, ab(t));
        if (ab(t) === 'Effect Spore' && alive(m) && !m.status && !types(m).includes('Grass') && ab(m) !== 'Overcoat' && !hasItem(m, 'Safety Goggles')) {
          for (const [s3, p3] of [['slp', 0.11], ['par', 0.10 / 0.89], ['psn', 0.09 / 0.79]]) {
            if (canStatus(st, m, s3, t, '') && c.decide(p3, `Effect Spore: ${STATUS_NAME[s3]} na ${m.name}`, `bez Effect Spore ${STATUS_NAME[s3]} (${m.name})`, { w: 1.5 })) { inflict(m, s3, L, 'Effect Spore'); break; }
          }
        }
        if (['Rough Skin', 'Iron Barbs'].includes(ab(t))) m.hp -= 12.5;
        if (hasItem(t, 'Rocky Helmet')) m.hp -= 16.67;
      }
    }
    c.hh[m.key] = false;
    if (hitAny) c.failed.delete(m.key); else c.failed.add(m.key);
    if (m.hp <= 0 && !hitAny) { m.hp = 0; if (L) L.push(`✖ ${m.name}`); }
    if (hitAny) {
      if (SELF_DROP[mv.name]) applyBoosts(st, m, SELF_DROP[mv.name], false, null);
      if (ab(m) !== 'Sheer Force') for (const sc of secsOf(mv)) {
        if (!sc.self) continue;
        const ch = Math.min(100, (sc.chance || 100) * (ab(m) === 'Serene Grace' ? 2 : 1)) / 100;
        if (ch >= 1 || c.decide(ch, `${m.name} ${mv.name}: ${boostTxt(sc.self)}`, `${m.name} ${mv.name}: bez boosta`, { w: 1 })) applyBoosts(st, m, sc.self, false, L);
      }
      if (RECOIL[mv.name]) m.hp -= dealtTotal * RECOIL[mv.name];
      if (DRAIN[mv.name]) m.hp = Math.min(100, m.hp + dealtTotal * DRAIN[mv.name]);
      if (hasItem(m, 'Life Orb')) m.hp -= 10;
      if (m.hp <= 0) { m.hp = 0; if (L) L.push(`✖ ${m.name}`); } else sitrus(m);
      if (PIVOT_DMG.includes(mv.name) && alive(m)) pivot(st, m, L, mv.name);
    }
  }

  // ---------- scoring ----------
  const DEFAULT_W = { trThreat: 0.6, speed: 0.08, sub: 0.08, seed: 0.04, trapped: 0.03, sporedne: 2, freeze: 0.4, par: 0.12, burn: 0.25, poison: 0.06, conf: 0.12, sleep: 0.35, alive: 0.6, hp: 0.4, boostOff: 0.08, boostDef: 0.04, boostSpe: 0.05, weather: 0.15, key: 0.4, mega: 0.1 };
  // keyPieces: { mySpeciesBase: [opponent species base names] }
  function score(st, W, keyPieces) {
    const w = { ...DEFAULT_W, ...(W || {}) };
    const base = (n) => String(n).replace(/-Mega.*$/, '');
    const oppAlive = new Set(Object.values(st.mons).filter((m) => m.side === 'opp' && m.inPlay && alive(m)).map((m) => base(m.name)));
    let s = 0;
    for (const m of Object.values(st.mons)) {
      if (!m.inPlay) continue;
      const sign = m.side === 'me' ? 1 : -1;
      if (!alive(m)) continue;
      let v = w.alive + w.hp * (m.hp / 100);
      if (m.status === 'slp') v *= 1 - w.sleep * (1 - (m.slpAttempts || 0) / 3);
      else if (m.status === 'frz') v *= 1 - w.freeze;
      else if (m.yawn > 0) v *= 1 - w.sleep * 0.6;
      if (m.status === 'par') v *= 1 - w.par;
      if (m.status === 'brn' && ab(m) !== 'Guts') { const ph = m.moves.filter((x) => x.category === 'Physical').length, spc = m.moves.filter((x) => x.category === 'Special').length; if (ph > spc) v *= 1 - w.burn; }
      if ((m.status === 'psn' || m.status === 'tox') && ab(m) !== 'Poison Heal') v *= 1 - w.poison;
      if (m.conf) v *= 1 - w.conf;
      if (m.perish > 0) {
        const canOut = st.bench[m.side].some((k) => alive(st.mons[k]) && !st.active[m.side].includes(k));
        v *= (canOut ? [1, 0.8, 0.9, 0.95, 1] : [1, 0.05, 0.4, 0.7, 0.85])[Math.min(4, m.perish)];
      }
      if (m.sub > 0) v += w.sub * (m.sub / 25);
      if (m.seed) v -= w.seed;
      if (m.trap) v -= w.trapped;
      if (m.side === 'me' && keyPieces) {
        const tg = keyPieces[base(m.name)] || [];
        const n = tg.filter((x) => oppAlive.has(base(x))).length;
        v *= 1 + w.key * n;
      }
      const isActive = st.active[m.side].includes(m.key);
      if (isActive) {
        const b = m.boosts || {};
        v += w.boostOff * ((b.atk || 0) + (b.spa || 0)) + w.boostDef * ((b.def || 0) + (b.spd || 0)) + w.boostSpe * (b.spe || 0);
      }
      s += sign * v;
    }
    // speed control (Tailwind / Trick Room): per remaining turn, how much it changes who moves first
    const twM = st.sides.me.tailwind || 0, twO = st.sides.opp.tailwind || 0, trl = st.trLeft || 0;
    const horizon = Math.min(5, Math.max(twM, twO, trl));
    if (horizon > 0 && w.speed) {
      const a0 = speedAdv(st, 0, 0, false);
      let acc = 0, f = 1;
      for (let t = 1; t <= horizon; t++) { acc += f * (speedAdv(st, twM >= t ? 1 : 0, twO >= t ? 1 : 0, trl >= t) - a0); f *= 0.8; }
      s += w.speed * acc;
    }
    // Trick Room threat: TR not up, but a side still has a setter. Each side only sets it if it helps them.
    if (w.speed && w.trThreat && !(trl > 0)) {
      const setterP = (side) => {
        let pr = 0;
        for (const m of Object.values(st.mons)) {
          if (m.side !== side || !m.inPlay || !alive(m) || !m.moves.some((x) => x.name === 'Trick Room')) continue;
          if (imprisoned(st, m, 'Trick Room')) continue;
          let q = st.active[side].includes(m.key) ? 0.7 : 0.35;
          if (m.taunt > 0) q *= 0.2;
          pr = Math.max(pr, q);
        }
        return pr;
      };
      const pO = setterP('opp'), pM = setterP('me');
      if (pO || pM) {
        // TR set next turn (priority -7) is active the 4 turns after it
        let g = 0, f = 0.8;
        for (let t = 2; t <= 5; t++) { const a = twM >= t ? 1 : 0, b = twO >= t ? 1 : 0; g += f * (speedAdv(st, a, b, true) - speedAdv(st, a, b, false)); f *= 0.8; }
        s += w.speed * w.trThreat * (pO * Math.min(g, 0) + pM * Math.max(g, 0));
      }
    }
    if (st.weather) {
      const fav = (side) => Object.values(st.mons).some((m) => m.side === side && alive(m) && m.inPlay && (WEATHER_AB[ab(m)] === st.weather || SPEED_AB[ab(m)] === st.weather || (m.megaForm && WEATHER_AB[m.megaForm.ability] === st.weather)));
      s += w.weather * ((fav('me') ? 1 : 0) - (fav('opp') ? 1 : 0));
    }
    s += w.mega * ((st.sides.me.canMega ? 1 : 0) - (st.sides.opp.canMega ? 1 : 0));
    return s;
  }

  // Who moves first, over all my/their pairs (active pairs count most): +1 all mine first, -1 all theirs.
  function speedAdv(st, twMe, twOpp, tr) {
    const stX = { ...st, sides: { me: { ...st.sides.me, tailwind: twMe }, opp: { ...st.sides.opp, tailwind: twOpp } } };
    const ms = Object.values(st.mons).filter((m) => m.inPlay && alive(m));
    const act = (m) => (st.active[m.side].includes(m.key) ? 1 : 0.4);
    let s2 = 0, n = 0;
    for (const a of ms) if (a.side === 'me') for (const b of ms) if (b.side === 'opp') {
      const w = act(a) * act(b);
      const sa = speedOf(stX, a), sb = speedOf(stX, b);
      let d = sa === sb ? 0 : sa > sb ? 1 : -1;
      if (tr) d = -d;
      s2 += w * d; n += w;
    }
    return n ? s2 / n : 0;
  }

  // ---------- matrix ----------
  function inaccurateActors(st, myJ, oppJ) {
    const out = [];
    const chk = (side, j) => j.forEach((a, i) => {
      if (!a || a.kind !== 'move') return;
      const k = st.active[side][i]; const m = st.mons[k];
      const mv = m.moves.find((x) => x.name === a.move);
      if (mv && PROTECTS.includes(mv.name) && m.protectedLast) { out.push({ k, p: 1 / 3, yes: `${m.name} dupli ${mv.name} uspeva`, no: `${m.name} dupli ${mv.name} ne uspeva` }); return; }
      if (!mv) return;
      if (mv.category === 'Status' && SLEEP_MOVES[mv.name] === undefined && !STATUS_MOVES[mv.name] && mv.name !== 'Leech Seed') return;
      if (mv.accuracy === true) return;
      let acc = mv.accuracy == null ? 100 : mv.accuracy;
      if ((mv.name === 'Hurricane' || mv.name === 'Thunder') && st.weather === 'Rain') acc = 100;
      if (mv.name === 'Blizzard' && st.weather === 'Snow') acc = 100;
      const foeSide = side === 'me' ? 'opp' : 'me';
      const tk = a.target != null ? st.active[foeSide][a.target] : st.active[foeSide].find(Boolean);
      const tm = tk ? st.mons[tk] : null;
      // No Guard (user or target): every move hits (Raichu-Mega-Y Zap Cannon)
      const megaNow = (x) => (x.mega || a.mega) && x.megaForm ? x.megaForm.ability : null;
      if (ab(m) === 'No Guard' || megaNow(m) === 'No Guard' || (tm && ab(tm) === 'No Guard')) return;
      const ev = tm ? (tm.boosts.evasion || 0) : 0;
      const stg = Math.max(-6, Math.min(6, (m.boosts.accuracy || 0) - ev));
      if (stg) acc = Math.min(100, acc * (stg > 0 ? (3 + stg) / 3 : 3 / (3 - stg)));
      const ua = megaNow(m) || ab(m);
      if (ua === 'Compound Eyes') acc = Math.min(100, acc * 1.3);
      else if (ua === 'Hustle' && mv.category === 'Physical') acc *= 0.8;
      if (acc < 100) out.push({ k, p: acc / 100, yes: `${m.name} ${mv.name} pogađa`, no: `${m.name} ${mv.name} promašuje` });
    });
    chk('me', myJ); chk('opp', oppJ);
    return out.slice(0, 3);
  }
  function branches(st, myJ, oppJ) {
    const ia = inaccurateActors(st, myJ, oppJ);
    const out = [];
    const n = 1 << ia.length;
    for (let mask = 0; mask < n; mask++) {
      let prob = 1; const miss = new Set(); const ev = [];
      ia.forEach((x, i) => { if (mask & (1 << i)) { miss.add(x.k); prob *= 1 - x.p; ev.push(x.no); } else { prob *= x.p; ev.push(x.yes); } });
      if (prob >= 1e-6) out.push({ miss, p: prob, ev });
    }
    return out;
  }
  // All end-of-turn states with probabilities: accuracy branches × first D chance events (KO rolls, speed ties).
  // E = how many secondary chance events (crit, flinch, secondary status...) to branch, most important first
  function outcomes(st, myJ, oppJ, dmg, D, ctx, E) {
    const out = [];
    E = E || 0;
    for (const b of branches(st, myJ, oppJ)) {
      // A run takes the likelier side of every chance event it is not told about (forced / minorForced). Forcing
      // the side it already took reproduces the same run exactly, so that branch reuses it instead of simulating
      // the turn again (saves one simulation per branching point).
      const rec = (forced, minorForced, prob, reuse) => {
        let r, tape;
        if (reuse) ({ r, tape } = reuse);
        else {
          tape = { forced, decisions: [], minorForced, minor: [] };
          r = simulate(st, myJ, oppJ, dmg, b.miss, false, tape);
          if (ctx) ctx.sims++;
        }
        const ds = tape.decisions;
        if (forced.length < D && ds.length > forced.length) {
          const p = ds[forced.length].p, ch = ds[forced.length].ch;
          const same = { r, tape: { ...tape, forced: [...forced, ch] } };
          if (p > 1e-6) rec([...forced, true], minorForced, prob * p, ch === true ? same : null);
          if (1 - p > 1e-6) rec([...forced, false], minorForced, prob * (1 - p), ch === false ? same : null);
          return;
        }
        if (minorForced.size < E) {
          const cand = tape.minor.filter((d) => !minorForced.has(d.id));
          if (cand.length) {
            cand.sort((x, y) => y.w * Math.min(y.p, 1 - y.p) - x.w * Math.min(x.p, 1 - x.p));
            const d = cand[0];
            const same = { r, tape };
            rec(forced, new Map([...minorForced, [d.id, true]]), prob * d.p, d.ch === true ? same : null);
            rec(forced, new Map([...minorForced, [d.id, false]]), prob * (1 - d.p), d.ch === false ? same : null);
            return;
          }
        }
        const minorEv = tape.minor.filter((d) => minorForced.has(d.id)).map((d) => (d.ch ? d.yes : d.no));
        out.push({ st: r.st, p: prob, ev: [...b.ev, ...ds.slice(0, forced.length).filter((d) => d.p > 0.001 && d.p < 0.999).map((d) => (d.ch ? d.yes : d.no)), ...minorEv].filter(Boolean) });
      };
      rec([], new Map(), b.p);
    }
    return out;
  }
  function evalCell(st, myJ, oppJ, dmg, W, keyPieces, base, D, E) {
    let total = 0;
    if (E == null) E = D == null ? (W && W.sporedne != null ? W.sporedne : 2) : 0;
    for (const o of outcomes(st, myJ, oppJ, dmg, D == null ? 2 : D, null, E)) total += o.p * (score(o.st, W, keyPieces) - base);
    return total;
  }

  // ---------- multi-turn search ----------
  const WIN = 5;
  const sideAlive = (st, side) => Object.values(st.mons).some((m) => m.side === side && m.inPlay && alive(m));
  function terminal(st) {
    const me = sideAlive(st, 'me'), op = sideAlive(st, 'opp');
    if (me && op) return null;
    if (!me && !op) return 0;
    return me ? WIN : -WIN;
  }
  function emptySlots(st, side) { return [0, 1].filter((i) => { const k = st.active[side][i]; return !k || !alive(st.mons[k]); }); }
  function benchAlive(st, side) { return st.bench[side].filter((k) => alive(st.mons[k]) && !st.active[side].includes(k)); }
  function replOptions(st, side) {
    const slots = emptySlots(st, side), bench = benchAlive(st, side);
    if (!slots.length || !bench.length) return [[]];
    if (slots.length === 1 || bench.length === 1) return bench.map((b) => [[slots[0], b]]);
    const out = [];
    for (const a of bench) for (const b of bench) if (a !== b) out.push([[slots[0], a], [slots[1], b]]);
    return out;
  }
  function applyRepl(st0, chMe, chOpp, log) {
    const st = clone(st0);
    const entered = [];
    for (const [side, ch] of [['me', chMe], ['opp', chOpp]]) for (const [slot, k] of ch) {
      const old = st.active[side][slot];
      st.active[side][slot] = k;
      st.bench[side] = st.bench[side].filter((x) => x !== k).concat(old ? [old] : []);
      const m = st.mons[k]; m.boosts = {}; m.fakeOutOK = true; m.choiceLock = null; m.lastMove = null; m.lastFailed = false;
      entered.push(m);
      if (log) log.push(`↪ ${m.name}`);
    }
    entered.sort((a, b) => speedOf(st, b) - speedOf(st, a)).forEach((m) => onEntry(st, m, log));
    return st;
  }
  function topK(st, side, joints, ctx, k, must) {
    if (joints.length <= k) return joints.map((_, i) => i);
    const w = priorWeights(st, side, joints, ctx.P, ctx.dmg);
    const idx = joints.map((_, i) => i).sort((a, b) => w[b] - w[a]).slice(0, k);
    for (const m of must || []) if (m >= 0 && !idx.includes(m)) idx.push(m);
    return idx;
  }
  function gameValue(A, priorOpp, blend) {
    const R = A.length, Cn = A[0].length;
    if (R === 1 && Cn === 1) return A[0][0];
    const ns = solveNash(A, 200);
    let br = -Infinity;
    if (priorOpp) for (let i = 0; i < R; i++) { let s = 0; for (let j = 0; j < Cn; j++) s += A[i][j] * priorOpp[j]; if (s > br) br = s; }
    return priorOpp ? (1 - blend) * ns.value + blend * br : ns.value;
  }
  // value of the position after a turn: replacements (small simultaneous game), then the remaining depth
  // Leaf/terminal values: score mode (relative score, ±WIN at game end) or win mode (probability of winning, 0..1).
  const winLeaf = (st, ctx) => 1 / (1 + Math.exp(-1.6 * score(st, ctx.W, ctx.keys)));
  const termVal = (st, t, ctx) => (ctx.win ? (t > 0 ? 1 : t < 0 ? 0 : 0.5) : t + 0.1 * (score(st, ctx.W, ctx.keys) - ctx.base));
  // Endgame leaf (exact search): play the position out with a greedy policy for both sides (each Pokemon
  // uses the attack that KOs, otherwise the one that does the most damage; Mega when available; no Protect)
  // and blend the result with the static evaluation. Catches races the HP-based score misjudges
  // (who is faster, who OHKOs whom, a field effect about to end, priority moves).
  // Same choice as scoring every move action of monActions (same order, same filters), but without building the
  // switch actions and with one damage call per action and target instead of two (rollouts call this a lot).
  function greedyJoint(st, side, ctx) {
    const foeSide = other(side);
    const foes = activeMons(st, foeSide);
    const foeSlots = [0, 1].filter((i) => alive(foes[i]));
    const prioBlockSide = foes.some((x) => alive(x) && PRIO_BLOCK_AB.includes(ab(x)));
    const anyImprison = foes.some((x) => alive(x) && x.imprison);
    const foeKeys = st.active[foeSide];
    return [0, 1].map((slot) => {
      const k = st.active[side][slot]; if (!k || !alive(st.mons[k])) return null;
      const m = st.mons[k];
      const megaOpts = st.sides[side].canMega && m.megaForm && !m.mega ? [false, true] : [false];
      const locked = choiceItem(m) && m.choiceLock && m.moves.some((x) => x.name === m.choiceLock) ? m.choiceLock : null;
      const enc = m.encore && m.moves.some((x) => x.name === m.encore.move) ? m.encore.move : null;
      let megaAtk = null;
      const atkOf = (mega) => (!!mega === !!m.mega ? m : (megaAtk || (megaAtk = { ...m, mega: true })));
      const hit = (atk, t, mv, spread) => { const r = ctx.dmg({ atk, def: t, move: mv, spread, hh: false, st, defSide: foeSide }); return (r && r.pct) || 0; };
      const scoreOf = (pct, t, mv) => (pct >= t.hp ? 1000 + (mv.priority || 0) * 10 + t.hp : pct);
      let best = null, bestS = -1;
      for (const mv of m.moves) {
        if (mv.category === 'Status') continue;
        if (locked && mv.name !== locked) continue;
        if (enc && mv.name !== enc) continue;
        if (m.disabled && m.disabled.move === mv.name) continue;
        if (anyImprison && imprisoned(st, m, mv.name)) continue;
        if (mv.name === 'Fake Out' && !m.fakeOutOK) continue;
        if (ALLY_TARGET.includes(mv.name)) continue;
        for (const mega of megaOpts) {
          const atk = atkOf(mega);
          if (FOE_T.includes(mv.target)) {
            for (const t of foeSlots) {
              const tm = foes[t];
              if ((mv.priority || 0) > 0 && tSideBlocks(st, tm, prioBlockSide)) continue;
              const pct = hit(atk, tm, mv, false);
              if (!pct) continue;
              let sc = scoreOf(pct, tm, mv);
              if (mega) sc += 0.5;
              if (sc > bestS) { bestS = sc; best = { kind: 'move', move: mv.name, target: t, mega }; }
            }
            continue;
          }
          if (SPREAD_T.includes(mv.target) && foeSlots.length && foeSlots.every((t) => !hit(atk, foes[t], mv, false))) continue;
          let sc = 0;
          for (const fk of foeKeys) { const t = fk && st.mons[fk]; if (!t || !alive(t)) continue; sc += scoreOf(hit(atk, t, mv, foeKeys.length > 1), t, mv); }
          if (mega) sc += 0.5;
          if (sc > bestS) { bestS = sc; best = { kind: 'move', move: mv.name, target: null, mega }; }
        }
      }
      if (best) return best;
      const any = monActions(st, side, slot, { dmg: ctx.dmg, predictSwitch: false }).find((a) => a && a.kind === 'move');
      return any || null;
    });
  }
  // Memory caps for the tables (long Pozicija runs used to grow them until the browser tab ran out of memory
  // and crashed). Clearing a table only costs recomputation, never correctness.
  const MEMCAP = { memo: 250000, roll: 150000, supp: 100000, trans: 60000 };
  const NOMISS = new Set();
  function rollMiss(st, myJ, oppJ) {
    let miss = null;
    for (const x of inaccurateActors(st, myJ, oppJ)) if (x.p < 0.5) (miss || (miss = new Set())).add(x.k);
    return miss || NOMISS;
  }
  function rolloutVal(st0, ctx) {
    const key = stateKey(st0);
    if (ctx.rollMemo) { const hit = ctx.rollMemo.get(key); if (hit !== undefined) return hit; }
    let st = st0, v = null;
    for (let turn = 0; turn < 7; turn++) {
      // only the most likely course of the turn is needed: one simulation where every move hits (accuracy
      // >= 50%) and every chance event takes its likelier side (simulate's default without a tape)
      const myJ = greedyJoint(st, 'me', ctx), oppJ = greedyJoint(st, 'opp', ctx);
      const miss = rollMiss(st, myJ, oppJ);
      st = simulate(st, myJ, oppJ, ctx.dmg, miss, false, null).st; ctx.rsims = (ctx.rsims || 0) + 1;
      const t = terminal(st);
      if (t !== null) { v = t > 0 ? 1 : t < 0 ? 0 : 0.5; break; }
      const rm = replOptions(st, 'me'), ro = replOptions(st, 'opp');
      if ((rm[0] && rm[0].length) || (ro[0] && ro[0].length)) st = applyRepl(st, rm[0], ro[0], null);
    }
    if (ctx.rollMemo) { if (ctx.rollMemo.size >= MEMCAP.roll * (ctx.capScale || 1)) ctx.rollMemo.clear(); ctx.rollMemo.set(key, v); }
    return v;
  }
  const leafVal = (st, ctx) => {
    if (ctx.bound) return ctx.bound === 'lo' ? 0 : 1;
    if (!ctx.win) return score(st, ctx.W, ctx.keys) - ctx.base;
    const h = winLeaf(st, ctx);
    if (!ctx.exact || ctx.noRollout) return h;
    const r = rolloutVal(st, ctx);
    return r == null ? h : 0.65 * r + 0.35 * h;
  };
  // Bounds (win mode): besides its value, every search function leaves on ctx the interval [ctx.lo, ctx.hi] the
  // value would be in if every line cut at the depth limit were a loss (lo) or a win (hi). hi - lo = how much the
  // lines not searched to the end can still change the result; 0 = solved to the end.
  const OPEN_LO = 0, OPEN_HI = 1;
  const lpVal = (M) => (M.length === 1 && M[0].length === 1 ? M[0][0] : solveLP(M).value);
  function afterTurnValue(st, depth, ctx) {
    const t = terminal(st);
    if (t !== null) { const v = termVal(st, t, ctx); ctx.lo = ctx.hi = v; return v; }
    if (depth <= 0) { ctx.open = true; ctx.lo = OPEN_LO; ctx.hi = OPEN_HI; if (ctx.onOpen) ctx.onOpen(st); return leafVal(st, ctx); }
    const rm = replOptions(st, 'me'), ro = replOptions(st, 'opp');
    const L = [], H = [];
    const R = rm.map((a, x) => { L.push([]); H.push([]); return ro.map((b) => { const v = nodeValue(applyRepl(st, a, b, null), depth, ctx); L[x].push(ctx.lo); H[x].push(ctx.hi); return v; }); });
    const v = gameValue(R, null, 0);
    ctx.lo = lpVal(L); ctx.hi = lpVal(H);
    return v;
  }
  // one (my, his) cell from its one-turn outcomes, with bounds
  function sumOuts(outs, depth, ctx) {
    let v = 0, lo = 0, hi = 0;
    for (const o of outs) { v += o.p * afterTurnValue(o.st, depth, ctx); lo += o.p * ctx.lo; hi += o.p * ctx.hi; }
    ctx.lo = lo; ctx.hi = hi;
    return v;
  }
  // lastMove / lastFailed / item only matter when some Pokemon can use them (Encore, Disable, Instruct / Stomping Tantrum / Trick)
  const LM_MOVES = ['Encore', 'Disable', 'Instruct'], LF_MOVES = ['Stomping Tantrum', 'Temper Flare'], IT_MOVES = ['Trick', 'Switcheroo'];
  const needs = (st, list) => Object.values(st.mons).some((m) => m.moves.some((x) => list.includes(x.name)));
  const volKey = (m, f) => [m.taunt || '', m.encore ? 'e' + m.encore.move + m.encore.left : '', m.disabled ? 'd' + m.disabled.move + m.disabled.left : '', m.perish ? 'p' + m.perish : '', m.sub ? 's' + Math.round(m.sub) : '', m.seed ? 'L' + m.seed.side + m.seed.slot : '', m.trap ? 'T' + m.trap.by + m.trap.left : '', m.imprison ? 'I' : '', m.abOverride || '', f.lf && m.lastFailed ? 'F' : '', f.it ? m.item || '' : '', m.choiceLock || '', f.lm ? m.lastMove || '' : ''].join(',');
  // Compact key of everything the search depends on (for the transposition table).
  // Hot: called for every node and leaf. The "which volatile fields matter" flags depend only on the moves (static),
  // so they are computed once and carried along on the state (clone copies them); Pokemon are listed in the
  // state's own (stable) order; volatile fields are only spelled out when one is set.
  function stateKey(st) {
    const f = st._f || (st._f = { lm: needs(st, LM_MOVES), lf: needs(st, LF_MOVES), it: needs(st, IT_MOVES) });
    let ms = '';
    for (const k in st.mons) {
      const m = st.mons[k];
      let b = '';
      const bo = m.boosts;
      if (bo) for (const a in bo) { const v = bo[a]; if (v) b += a + v + ','; }
      const vol = m.taunt || m.encore || m.disabled || m.perish || m.sub || m.seed || m.trap || m.imprison || m.abOverride || (f.lf && m.lastFailed) || f.it || m.choiceLock || (f.lm && m.lastMove);
      ms += k + ':' + Math.round(m.hp * 10) + ':' + (m.status || '') + (m.slpAttempts || '') + (m.yawn ? 'y' + m.yawn : '') + (m.toxN ? 't' + m.toxN : '') + (m.conf ? 'c' + (m.confN || 0) : '') + ':' + (vol ? volKey(m, f) : '') + ':' + (m.itemGone ? 1 : 0) + (m.mega ? 1 : 0) + (m.protectedLast ? 1 : 0) + (m.fakeOutOK ? 1 : 0) + ':' + b + ';';
    }
    const sd = (x) => `${x.tailwind || 0},${x.reflect || 0},${x.ls || 0},${x.veil || 0},${x.canMega ? 1 : 0}`;
    return `${st.active.me}|${st.active.opp}|${st.weather}${st.weatherLeft || ''}|${st.terrain}${st.terrainLeft || ''}|${st.trLeft}|${sd(st.sides.me)}|${sd(st.sides.opp)}|${ms}`;
  }
  function nodeValue(st, depth, ctx) {
    ctx.nodes++;
    const t = terminal(st);
    if (t !== null) { const v = termVal(st, t, ctx); ctx.lo = ctx.hi = v; return v; }
    if (depth <= 0 || (ctx.deadline && Date.now() > ctx.deadline)) { if (depth > 0) ctx.cut = true; ctx.open = true; ctx.lo = OPEN_LO; ctx.hi = OPEN_HI; if (ctx.onOpen) ctx.onOpen(st); return leafVal(st, ctx); }
    let mk = null, sk = null;
    if (ctx.memo) {
      sk = stateKey(st); mk = (ctx.exact ? 'x' : '') + depth + '#' + sk;
      let hit = ctx.memo.get(mk);
      // solved exactly at some other depth: the same at this one
      if (hit === undefined && ctx.exact) hit = ctx.memo.get('c#' + sk);
      if (hit !== undefined) { ctx.hits = (ctx.hits || 0) + 1; if (hit.open) ctx.open = true; ctx.lo = hit.lo; ctx.hi = hit.hi; return hit.v; }
    }
    const openBefore = ctx.open; ctx.open = false;
    const v = ctx.exact ? nodeValueExactInner(st, depth, ctx, sk) : nodeValueInner(st, depth, ctx);
    if (!ctx.open) ctx.lo = ctx.hi = v;
    if (mk) {
      if (ctx.memo.size >= MEMCAP.memo * (ctx.capScale || 1)) ctx.memo.clear();
      const e = { v, open: ctx.open, lo: ctx.lo, hi: ctx.hi };
      ctx.memo.set(ctx.exact && !ctx.open && !ctx.cut ? 'c#' + sk : mk, e);
    }
    ctx.open = ctx.open || openBefore;
    return v;
  }
  function nodeValueInner(st, depth, ctx) {
    const o = { dmg: ctx.dmg, predictSwitch: false, inner: true };
    const mj = jointActions(st, 'me', o), oj = jointActions(st, 'opp', o);
    const mi = topK(st, 'me', mj, ctx, ctx.K), oi = topK(st, 'opp', oj, ctx, ctx.K);
    const L = [], H = [];
    const A = mi.map((i, x) => { L.push([]); H.push([]); return oi.map((j) => {
      const v = sumOuts(outcomes(st, mj[i], oj[j], ctx.dmg, ctx.Dinner == null ? 1 : ctx.Dinner, ctx, ctx.Einner || 0), depth - 1, ctx);
      L[x].push(ctx.lo); H[x].push(ctx.hi);
      return v;
    }); });
    const pw = priorWeights(st, 'opp', oi.map((j) => oj[j]), ctx.P, ctx.dmg);
    ctx.lo = gameValue(L, pw, ctx.blend); ctx.hi = gameValue(H, pw, ctx.blend);
    return gameValue(A, pw, ctx.blend);
  }
  // Root: value of each (my, opp) pair from candidate lists, searching `depth` turns in total.
  function rootCell(st, myJ, oppJ, depth, ctx) {
    return sumOuts(outcomes(st, myJ, oppJ, ctx.dmg, ctx.Droot == null ? 2 : ctx.Droot, ctx, ctx.Eroot == null ? 1 : ctx.Eroot), depth - 1, ctx);
  }
  // Principal line: best reply sequence for display (my best vs opp most likely), up to depth turns.
  function principalLine(st, myJ, oppJ, depth, ctx) {
    const lines = [];
    let cur = st, mJ = myJ, oJ = oppJ;
    for (let d = 0; d < depth; d++) {
      const r = simulate(cur, mJ, oJ, ctx.dmg, null, true);
      lines.push({ me: describe(cur, 'me', mJ), opp: describe(cur, 'opp', oJ), log: r.log });
      let nx = r.st;
      if (terminal(nx) !== null || d === depth - 1) break;
      const rm = replOptions(nx, 'me'), ro = replOptions(nx, 'opp');
      if (rm[0].length || ro[0].length) {
        let best = null;
        for (const a of rm) { let worst = Infinity; for (const b of ro) { const v = nodeValue(applyRepl(nx, a, b, null), Math.max(0, depth - d - 1), { ...ctx, deadline: 0 }); if (v < worst) worst = v; } if (!best || worst > best.v) best = { a, v: worst }; }
        let bo = null;
        for (const b of ro) { const v = nodeValue(applyRepl(nx, best.a, b, null), Math.max(0, depth - d - 1), { ...ctx, deadline: 0 }); if (!bo || v < bo.v) bo = { b, v }; }
        const lg = [];
        nx = applyRepl(nx, best.a, bo.b, lg);
        lines[lines.length - 1].log.push(...lg);
      }
      const o = { dmg: ctx.dmg, inner: true };
      const mj = jointActions(nx, 'me', o), oj = jointActions(nx, 'opp', o);
      const mi = topK(nx, 'me', mj, ctx, ctx.K), oi = topK(nx, 'opp', oj, ctx, ctx.K);
      const A = mi.map((i) => oi.map((j) => rootCell(nx, mj[i], oj[j], Math.max(1, depth - d - 1), ctx)));
      const ns = solveNash(A, 300);
      mJ = mj[mi[ns.x.indexOf(Math.max(...ns.x))]];
      const pw = priorWeights(nx, 'opp', oi.map((j) => oj[j]), ctx.P, ctx.dmg).map((p, k) => (1 - ctx.blend) * ns.y[k] + ctx.blend * p);
      oJ = oj[oi[pw.indexOf(Math.max(...pw))]];
      cur = nx;
    }
    return lines;
  }
  function buildMatrix(st, dmg, W, keyPieces) {
    const mine = jointActions(st, 'me'), theirs = jointActions(st, 'opp');
    const base = score(st, W, keyPieces);
    const A = mine.map((mj) => theirs.map((oj) => evalCell(st, mj, oj, dmg, W, keyPieces, base)));
    return { mine, theirs, A, base };
  }

  // Zero-sum equilibrium via regret matching (row maximizes A).
  function solveNash(A, iters) {
    const R = A.length, Cn = A[0] ? A[0].length : 0;
    if (!R || !Cn) return { x: [], y: [], value: 0 };
    const rr = new Float64Array(R), rc = new Float64Array(Cn);
    const sx = new Float64Array(R), sy = new Float64Array(Cn);
    const strat = (reg) => { let t = 0; for (const v of reg) t += Math.max(0, v); return Array.from(reg, (v) => (t > 0 ? Math.max(0, v) / t : 1 / reg.length)); };
    const N = iters || 2000;
    for (let it = 0; it < N; it++) {
      const x = strat(rr), y = strat(rc);
      const ur = new Float64Array(R), uc = new Float64Array(Cn);
      for (let i = 0; i < R; i++) { const row = A[i]; let s = 0; for (let j = 0; j < Cn; j++) s += row[j] * y[j]; ur[i] = s; }
      for (let j = 0; j < Cn; j++) { let s = 0; for (let i = 0; i < R; i++) s += A[i][j] * x[i]; uc[j] = -s; }
      let ev = 0; for (let i = 0; i < R; i++) ev += x[i] * ur[i];
      let evc = 0; for (let j = 0; j < Cn; j++) evc += y[j] * uc[j];
      for (let i = 0; i < R; i++) { rr[i] += ur[i] - ev; sx[i] += x[i]; }
      for (let j = 0; j < Cn; j++) { rc[j] += uc[j] - evc; sy[j] += y[j]; }
    }
    const x = Array.from(sx, (v) => v / N), y = Array.from(sy, (v) => v / N);
    let value = 0; for (let i = 0; i < R; i++) for (let j = 0; j < Cn; j++) value += x[i] * A[i][j] * y[j];
    return { x, y, value };
  }

  // Exact zero-sum equilibrium by linear programming (simplex, Bland's rule). Row player maximizes A.
  function solveLP(A) {
    const R = A.length, Cn = A[0] ? A[0].length : 0;
    if (!R || !Cn) return { x: [], y: [], value: 0 };
    if (R === 1 || Cn === 1) {
      if (R === 1) { let j0 = 0; for (let j = 1; j < Cn; j++) if (A[0][j] < A[0][j0]) j0 = j; const y = new Array(Cn).fill(0); y[j0] = 1; return { x: [1], y, value: A[0][j0] }; }
      let i0 = 0; for (let i = 1; i < R; i++) if (A[i][0] > A[i0][0]) i0 = i; const x = new Array(R).fill(0); x[i0] = 1; return { x, y: [1], value: A[i0][0] };
    }
    let mn = Infinity; for (const row of A) for (const v of row) if (v < mn) mn = v;
    const shift = 1 - mn;
    // max sum(w) s.t. B w <= 1, w >= 0  (B = A + shift > 0). Tableau: R constraint rows, Cn + R columns + rhs.
    const W = Cn + R;
    const T = [];
    for (let i = 0; i < R; i++) { const r = new Float64Array(W + 1); for (let j = 0; j < Cn; j++) r[j] = A[i][j] + shift; r[Cn + i] = 1; r[W] = 1; T.push(r); }
    const z = new Float64Array(W + 1); for (let j = 0; j < Cn; j++) z[j] = -1;
    const basis = Array.from({ length: R }, (_, i) => Cn + i);
    for (let it = 0; it < 500; it++) {
      let pc = -1; for (let j = 0; j < W; j++) if (z[j] < -1e-12) { pc = j; break; } // Bland
      if (pc < 0) break;
      let pr = -1, best = Infinity;
      for (let i = 0; i < R; i++) if (T[i][pc] > 1e-12) { const q = T[i][W] / T[i][pc]; if (q < best - 1e-12 || (Math.abs(q - best) <= 1e-12 && basis[i] < basis[pr])) { best = q; pr = i; } }
      if (pr < 0) break;
      const piv = T[pr][pc]; const row = T[pr];
      for (let j = 0; j <= W; j++) row[j] /= piv;
      for (let i = 0; i < R; i++) if (i !== pr) { const f = T[i][pc]; if (f) { const ri = T[i]; for (let j = 0; j <= W; j++) ri[j] -= f * row[j]; } }
      const f = z[pc]; if (f) for (let j = 0; j <= W; j++) z[j] -= f * row[j];
      basis[pr] = pc;
    }
    const w = new Array(Cn).fill(0);
    basis.forEach((b, i) => { if (b < Cn) w[b] = T[i][W]; });
    const sw = w.reduce((a, b) => a + b, 0) || 1;
    const y = w.map((v) => v / sw);
    const u = Array.from({ length: R }, (_, i) => Math.max(0, z[Cn + i]));
    const su = u.reduce((a, b) => a + b, 0) || 1;
    const x = u.map((v) => v / su);
    return { x, y, value: 1 / sw - shift };
  }

  // ---------- exact (double oracle) search ----------
  // Equilibrium of the full simultaneous game at a node without evaluating every (my, his) pair:
  // start from a few likely options per side, solve the small game, then add any option that beats the
  // current equilibrium (best response), until neither side can improve. Candidates for the best-response
  // check are ordered by a cheap 1-turn estimate and the top ctx.brK (default all) are checked at full depth.
  function exactCell(st, myJ, oppJ, depth, ctx) {
    return sumOuts(outcomes(st, myJ, oppJ, ctx.dmg, ctx.Dinner == null ? 1 : ctx.Dinner, ctx, ctx.Einner || 0), depth - 1, ctx);
  }
  function doubleOracle(st, mj, oj, cellFn, ctx, init, brKarg, sk) {
    const cache = new Map(), bnd = new Map();
    const cell = (i, j) => { const k = i * 4096 + j; let v = cache.get(k); if (v === undefined) { ctx.cells = (ctx.cells || 0) + 1; ctx.lo = ctx.hi = undefined; v = cellFn(i, j, outsOf); cache.set(k, v); bnd.set(k, [ctx.lo === undefined ? v : ctx.lo, ctx.hi === undefined ? v : ctx.hi]); } return v; };
    const cellB = (i, j) => { cell(i, j); return bnd.get(i * 4096 + j); };
    let R = init.R.slice(), C = init.C.slice();
    let sol = null;
    const eps = ctx.win ? 1e-4 : 1e-3;
    const brK0 = brKarg === 'leaf' ? (ctx.brKLeaf || 10) : brKarg || Infinity;
    const brKR = ctx.bound === 'hi' ? Infinity : brK0, brKC = ctx.bound === 'lo' ? Infinity : brK0;
    // cheap ordering for best-response candidates: 1-turn leaf value vs current support
    const quick = new Map();
    // at the last level the cheap estimate IS the exact cell value: reuse it and check every option
    // ordering only: one turn + the static evaluation (no rollout), cheap
    // one-turn outcomes of a cell, shared by the ordering estimate and (inner nodes) the exact cell value
    const oc = new Map();
    // the same position and options always give the same outcomes: kept across depths in ctx.trans (if any)
    const tr = sk && ctx.trans ? ctx.trans : null;
    const outsOf = (i, j) => {
      const k = i * 4096 + j; let v = oc.get(k);
      if (v === undefined) {
        const tk = tr ? sk + '#' + k : null;
        v = tr ? tr.get(tk) : undefined;
        if (v === undefined) { v = outcomes(st, mj[i], oj[j], ctx.dmg, 1, ctx, 0); if (tr) { if (tr.size >= MEMCAP.trans * (ctx.capScale || 1)) tr.clear(); tr.set(tk, v); } }
        oc.set(k, v);
      }
      return v;
    };
    // ordering estimate: the outcomes if already computed, otherwise ONE simulation (the likely course of the turn)
    const qOne = (st1) => { const t = terminal(st1); return t !== null ? termVal(st1, t, ctx) : ctx.win ? winLeaf(st1, ctx) : score(st1, ctx.W, ctx.keys) - ctx.base; };
    const q = (i, j) => { const k = i * 4096 + j; let v = quick.get(k); if (v === undefined) { const outs = oc.get(k); if (outs || ctx.qOne === false) { v = 0; for (const o of outs || outsOf(i, j)) v += o.p * qOne(o.st); } else { v = qOne(simulate(st, mj[i], oj[j], ctx.dmg, rollMiss(st, mj[i], oj[j]), false, null).st); ctx.qsims = (ctx.qsims || 0) + 1; } quick.set(k, v); } return v; };
    for (let round = 0; round < 40; round++) {
      if (ctx.deadline && Date.now() > ctx.deadline) { ctx.cut = true; break; }
      const A = R.map((i) => C.map((j) => cell(i, j)));
      sol = solveLP(A);
      const suppC = C.map((j, k) => [j, sol.y[k]]).filter(([, p]) => p > 1e-6);
      const suppR = R.map((i, k) => [i, sol.x[k]]).filter(([, p]) => p > 1e-6);
      let added = false;
      // my best response
      const rowsOut = mj.map((_, i) => i).filter((i) => !R.includes(i));
      if (rowsOut.length) {
        const order = rowsOut.map((i) => [i, suppC.reduce((a, [j, p]) => a + p * q(i, j), 0)]).sort((a, b) => b[1] - a[1]).slice(0, brKR);
        let bi = -1, bv = sol.value + eps;
        // values are win chances in [0, 1]: stop a candidate as soon as even winning every remaining cell can't beat bv
        const sc = suppC.slice().sort((a, b) => b[1] - a[1]);
        for (const [i] of order) {
          let v = 0, rest = 1, pruned = false;
          for (const [j, p] of sc) { v += p * cell(i, j); rest -= p; if (ctx.win && v + rest < bv) { pruned = true; break; } }
          if (!pruned && v > bv) { bv = v; bi = i; }
        }
        if (bi >= 0) { R.push(bi); added = true; }
      }
      // his best response
      const colsOut = oj.map((_, j) => j).filter((j) => !C.includes(j));
      if (colsOut.length) {
        const order = colsOut.map((j) => [j, suppR.reduce((a, [i, p]) => a + p * q(i, j), 0)]).sort((a, b) => a[1] - b[1]).slice(0, brKC);
        let bj = -1, bv = sol.value - eps;
        const sr = suppR.slice().sort((a, b) => b[1] - a[1]);
        for (const [j] of order) {
          let v = 0, pruned = false;
          for (const [i, p] of sr) { v += p * cell(i, j); if (ctx.win && v > bv) { pruned = true; break; } }
          if (!pruned && v < bv) { bv = v; bj = j; }
        }
        if (bj >= 0) { C.push(bj); added = true; }
      }
      if (!added) break;
      if (round === 39) ctx.unconverged = true; // proof mode: a bound from an unfinished oracle is not a proof
    }
    // bounds of the game the oracle settled on (R × C): lo/hi = the same game with every open line lost / won
    const bounds = () => { if (!sol) return [OPEN_LO, OPEN_HI]; const M = R.map((i) => C.map((j) => cellB(i, j))); return [lpVal(M.map((r) => r.map((b) => b[0]))), lpVal(M.map((r) => r.map((b) => b[1])))]; };
    return { R, C, sol, cell, cellB, bounds };
  }
  function nodeValueExactInner(st, depth, ctx, sk) {
    // proof mode: for a lower bound HE keeps every legal option (no "realistic" pruning), for an upper bound I do
    const mj = jointActions(st, 'me', { dmg: ctx.dmg, predictSwitch: false, inner: ctx.bound !== 'hi' });
    const oj = jointActions(st, 'opp', { dmg: ctx.dmg, predictSwitch: false, inner: ctx.bound !== 'lo' });
    const k0 = ctx.K0 || 3;
    // start from the equilibrium support found at the previous search depth (same position), if any
    const prev = sk && ctx.supp ? ctx.supp.get(sk) : null;
    const init = prev ? { R: prev.R.filter((i) => i < mj.length), C: prev.C.filter((j) => j < oj.length) } : { R: topK(st, 'me', mj, ctx, k0), C: topK(st, 'opp', oj, ctx, k0) };
    if (!init.R.length) init.R = [0];
    if (!init.C.length) init.C = [0];
    const leaf = depth === 1 && (ctx.Dinner == null || ctx.Dinner === 1) && !ctx.Einner;
    const shared = (ctx.Dinner == null || ctx.Dinner === 1) && !ctx.Einner;
    const res = doubleOracle(st, mj, oj, (i, j, outsOf) => {
      if (!shared) return exactCell(st, mj[i], oj[j], depth, ctx);
      return sumOuts(outsOf(i, j), depth - 1, ctx);
    }, ctx, init, leaf ? 'leaf' : ctx.brK, sk);
    if (sk && ctx.supp && res.sol && ctx.supp.size >= MEMCAP.supp * (ctx.capScale || 1)) ctx.supp.clear();
    if (sk && ctx.supp && res.sol) ctx.supp.set(sk, { R: res.R.filter((_, k) => res.sol.x[k] > 1e-6), C: res.C.filter((_, k) => res.sol.y[k] > 1e-6) });
    ctx.doNodes = (ctx.doNodes || 0) + 1; ctx.doRows = (ctx.doRows || 0) + res.R.length + res.C.length;
    if (!res.sol) ctx.open = true;
    [ctx.lo, ctx.hi] = res.bounds();
    return res.sol ? res.sol.value : leafVal(st, ctx);
  }
  // Root of the exact search: equilibrium (double oracle) plus every listed option of mine evaluated against
  // the equilibrium support and his most likely options (so all my options can be ranked).
  function solveRootExact(st, mj, oj, depth, ctx, extra) {
    const k0 = ctx.K0 || 3;
    const init = { R: topK(st, 'me', mj, ctx, k0, extra && extra.mine), C: topK(st, 'opp', oj, ctx, k0, extra && extra.opp) };
    let n = 0;
    const cellFn = (i, j) => { const v = sumOuts(outcomes(st, mj[i], oj[j], ctx.dmg, ctx.Droot == null ? 2 : ctx.Droot, ctx, ctx.Eroot == null ? 1 : ctx.Eroot), depth - 1, ctx); n++; if (ctx.onRoot) ctx.onRoot(n); return v; };
    return doubleOracle(st, mj, oj, cellFn, ctx, init, ctx.brKRoot || 16);
  }

  // Exact endgame by iterative deepening of the double-oracle search (synchronous; the page runs it in a worker).
  // Returns values of my options against the equilibrium support plus his most likely options.
  // solved to the end = the lines cut at the depth limit can change the result by at most this much
  const ENDGAME_TOL = 0.001;
  function endgameExact(st, mine, theirs, baseCtx, budgetMs, onProgress, must, allRows, opts) {
    const deadline = Date.now() + budgetMs;
    const memo = new Map(), supp = new Map(), rollMemo = new Map(), trans = new Map();
    let best = null, prev = null;
    must = must || {};
    const mm = (must.mine || []).filter((i) => i >= 0), mo = (must.opp || []).filter((j) => j >= 0);
    for (let d = 1; d <= 14; d++) {
      const ctx = { ...baseCtx, exact: true, memo, supp, rollMemo, trans, open: false, cut: false, nodes: 0, sims: 0, deadline, K0: 3, brK: 6, Dinner: baseCtx.Dinner == null ? 1 : baseCtx.Dinner };
      if (onProgress) { onProgress(d, 0, 1); ctx.onRoot = (n) => onProgress(d, n, 0, 'root'); }
      const res = solveRootExact(st, mine, theirs, d, ctx, { mine: mm, opp: mo });
      ctx.onRoot = null;
      if (ctx.cut || !res.sol) break;
      const eqC = res.C.filter((_, k) => res.sol.y[k] > 1e-6);
      const eqR = res.R.filter((_, k) => res.sol.x[k] > 1e-6);
      const cols = [...new Set([...eqC, ...topK(st, 'opp', theirs, ctx, 6, mo)])];
      let rowsWanted;
      if (allRows) rowsWanted = mine.map((_, i) => i);
      else {
        const quick = mine.map((mj, i) => [i, cols.reduce((a, j) => a + evalCell(st, mj, theirs[j], ctx.dmg, ctx.W, ctx.keys, ctx.base, 1, 0), 0)]).sort((a, b) => b[1] - a[1]).slice(0, 16).map(([i]) => i);
        rowsWanted = [...new Set([...eqR, ...res.R, ...quick, ...mm])];
      }
      // most promising rows first, so a time-out still leaves the important ones
      rowsWanted = [...new Set([...eqR, ...res.R, ...mm, ...rowsWanted])];
      const rows = new Map();
      for (let a = 0; a < rowsWanted.length; a++) {
        const i = rowsWanted[a];
        rows.set(i, cols.map((j) => res.cell(i, j)));
        if (onProgress && (a % 2 === 1 || a === rowsWanted.length - 1)) onProgress(d, a + 1, rowsWanted.length);
        if (ctx.cut) break;
      }
      if (ctx.cut) break;
      const eqY = cols.map((j) => { const k = res.C.indexOf(j); return k >= 0 ? res.sol.y[k] : 0; });
      const stable = prev && d >= 3 && Math.abs(res.sol.value - prev.value) < 0.005;
      const eqX = res.R.map((i, k) => [i, res.sol.x[k]]).filter(([, p]) => p > 1e-6);
      // bounds of the value: lines cut at the depth limit counted as lost / won
      const tol = opts && opts.tol != null ? opts.tol : ENDGAME_TOL;
      const [lo, hi] = ctx.open ? res.bounds() : [res.sol.value, res.sol.value];
      const cand = { d, rows, cols, eqY, eqX, value: res.sol.value, lo, hi, err: hi - lo, ctx, solved: hi - lo <= tol || (!(opts && opts.untilFull) && !!stable), full: hi - lo <= tol, exact: true, sims: ctx.sims };
      if (opts && opts.maximin) {
        // guaranteed result of a move: its worst case over EVERY reply he has this turn (best play afterwards)
        const byEq = [...rows.entries()].map(([i, v]) => [i, v.reduce((a, w, k) => a + w * eqY[k], 0)]).sort((a, b) => b[1] - a[1]).map(([i]) => i);
        const candRows = [...new Set([...eqR, ...byEq.slice(0, 6), ...mm])].slice(0, opts.maximinRows || 8);
        const out = [];
        let gBest = -Infinity;
        const runRows = (list) => {
          for (const i of list) {
            // his replies in order of how bad they look for me (cheap 1-turn estimate): the worst usually comes first,
            // so a move that can't beat the best guarantee found so far is dropped after a few replies (alpha-beta)
            const ord = theirs.map((oj, j) => [j, evalCell(st, mine[i], oj, ctx.dmg, ctx.W, ctx.keys, ctx.base, 1, 0)]).sort((a, b) => a[1] - b[1]).map(([j]) => j);
            const per = [];
            let worst = Infinity, cutoff = false;
            for (const j of ord) {
              const v = res.cell(i, j); per.push([j, v]); if (v < worst) worst = v;
              if (worst < gBest - SAFE_TIE) { cutoff = true; break; }
              if (ctx.cut) return false;
            }
            per.sort((a, b) => a[1] - b[1]);
            let wLo = Infinity, wHi = Infinity;
            for (const [j] of per) { const b = res.cellB(i, j); if (b[0] < wLo) wLo = b[0]; if (b[1] < wHi) wHi = b[1]; }
            out.push({ i, worst: per[0][1], worstJ: per[0][0], per: per.slice(0, 12), bound: cutoff, lo: wLo, hi: wHi });
            if (!cutoff && worst > gBest) gBest = worst;
            if (onProgress) onProgress(d, out.length, candRows.length, 'maximin');
          }
          return true;
        };
        const settle = () => {
          cand.maximin = out.slice().sort((a, b) => b.worst - a.worst || (a.bound ? 1 : 0) - (b.bound ? 1 : 0));
          // the safe move's guarantee must be settled too
          const sf = cand.maximin.find((m) => !m.bound);
          cand.err = Math.max(cand.err0, sf && ctx.open ? sf.hi - sf.lo : 0); cand.full = cand.err <= tol; if (opts.untilFull) cand.solved = cand.full;
        };
        cand.err0 = cand.err;
        // while the root is not solved, only the 2 strongest candidates are checked (a deeper search follows anyway);
        // all candidates once the root is solved — a time-out there keeps the 2-candidate result
        const quick = opts.untilFull && cand.err0 > tol && !opts.allMaximin;
        if (!runRows(quick ? candRows.slice(0, 2) : candRows)) break;
        settle();
        if (quick) cand.maximinPartial = candRows.length > 2;
      }
      best = cand;
      if (opts && opts.onDepth) { if (!opts.noLines) addLines(best, opts.linePerDepthMs || 8000); opts.onDepth(best); }
      if (best.solved) break;
      prev = best;
    }
    if (best && (!opts || opts.line !== false) && !best.line) addLines(best, (opts && opts.lineMs) || 30000);
    return best;

    function addLines(b, ms) {
      try {
        let bi = -1, bv = -Infinity;
        for (const [i, v] of b.rows) { const x = v.reduce((a, w, k) => a + w * b.eqY[k], 0); if (x > bv) { bv = x; bi = i; } }
        const bj = b.cols[b.eqY.indexOf(Math.max(...b.eqY))];
        const lctx = { ...b.ctx, deadline: Date.now() + ms, cut: false };
        b.line = principalLineExact(st, mine[bi], theirs[bj], b.d, lctx, 8);
        b.lineFrom = bi;
        b.plan = planTree(st, mine, theirs, b, b.ctx, { ms: (opts && opts.planMs) || ms });
      } catch (e) { b.line = b.line || null; }
    }
  }
  // Proof of a result instead of an estimate. The same exact search, but an unfinished line counts as a loss
  // ('lo': lower bound) or a win ('hi': upper bound), the bounding opponent keeps every legal option, and every
  // chance event (rolls, crits, misses, secondary effects) is branched at every depth. A move whose lower bound is
  // 100% is a PROVEN forced win (whatever he does, including luck); lo = hi means the position is solved.
  // Returns { lo, hi } (each an endgameExact result, hi only when asked) — rows' maximin 'worst' are proven guarantees.
  function proveExact(st, mine, theirs, baseCtx, budgetMs, must, opts) {
    const o = opts || {};
    const D = o.chance || 8;
    const run = (bound, ms) => endgameExact(st, mine, theirs, { ...baseCtx, bound, Droot: D, Dinner: D, Eroot: D, Einner: D }, ms, null, must, false,
      { maximin: true, untilFull: true, line: false, noLines: true, maximinRows: o.rows || 12, onDepth: o.onDepth ? (b) => o.onDepth(bound, b) : null });
    const t0 = Date.now();
    const lo = run('lo', o.hi ? budgetMs / 2 : budgetMs);
    const hi = o.hi ? run('hi', budgetMs - (Date.now() - t0)) : null;
    return { lo, hi, proven: !!(lo && !lo.ctx.unconverged) };
  }
  // Parallel endgameExact: every root cell (a full search of the position after one turn) is computed by a pool
  // of workers, each with its own transposition table. The root double oracle, move ordering, the option rows
  // and maximin run here with the same rules as endgameExact; candidates are evaluated in parallel batches
  // (no early cut-off inside a batch, so a bit more work, but the same choices).
  // pool: { size, cells(d, pairs, deadline, onDone) -> Promise<[{v, open, cut, sims}]>, line(i, j, depth, ms) -> Promise<lines|null> }
  async function endgameExactPar(st, mine, theirs, baseCtx, budgetMs, onProgress, must, allRows, opts, pool) {
    const deadline = Date.now() + budgetMs;
    let best = null, prev = null;
    must = must || {};
    const mm = (must.mine || []).filter((i) => i >= 0), mo = (must.opp || []).filter((j) => j >= 0);
    const P = Math.max(1, pool.size);
    for (let d = 1; d <= 14; d++) {
      const ctx = { ...baseCtx, exact: true, memo: null, supp: null, rollMemo: null, open: false, cut: false, nodes: 0, sims: 0, deadline, K0: 3, brK: 6, Dinner: baseCtx.Dinner == null ? 1 : baseCtx.Dinner };
      if (onProgress) onProgress(d, 0, 1);
      const cache = new Map(), bnd = new Map();
      let open = false, cut = false, sims = 0, done = 0;
      const need = async (pairs, phase) => {
        const miss = [], seen = new Set();
        for (const [i, j] of pairs) { const k = i * 4096 + j; if (!cache.has(k) && !seen.has(k)) { seen.add(k); miss.push([i, j]); } }
        if (!miss.length || cut) return;
        if (Date.now() > deadline) { cut = true; return; }
        const res = await pool.cells(d, miss, deadline, (n) => { if (!onProgress) return; if (!phase) onProgress(d, done + n, 0, 'root'); else if (phase === 'rows') onProgress(d, n, miss.length); });
        res.forEach((r, n) => { const [i, j] = miss[n]; cache.set(i * 4096 + j, r.v); bnd.set(i * 4096 + j, [r.lo == null ? r.v : r.lo, r.hi == null ? r.v : r.hi]); if (r.open) open = true; if (r.cut) cut = true; sims += r.sims || 0; });
        done += miss.length;
      };
      const cell = (i, j) => cache.get(i * 4096 + j);
      // ---- root double oracle ----
      const quick = new Map();
      const q = (i, j) => { const k = i * 4096 + j; let v = quick.get(k); if (v === undefined) { v = 0; for (const o of outcomes(st, mine[i], theirs[j], ctx.dmg, 1, null, 0)) { const t = terminal(o.st); v += o.p * (t !== null ? termVal(o.st, t, ctx) : ctx.win ? winLeaf(o.st, ctx) : score(o.st, ctx.W, ctx.keys) - ctx.base); } quick.set(k, v); } return v; };
      let R = topK(st, 'me', mine, ctx, 3, mm), C = topK(st, 'opp', theirs, ctx, 3, mo);
      if (!R.length) R = [0];
      if (!C.length) C = [0];
      let sol = null;
      const eps = ctx.win ? 1e-4 : 1e-3, brK = ctx.brKRoot || 16;
      for (let round = 0; round < 40; round++) {
        await need(R.flatMap((i) => C.map((j) => [i, j])));
        if (cut) break;
        sol = solveLP(R.map((i) => C.map((j) => cell(i, j))));
        const suppC = C.map((j, k) => [j, sol.y[k]]).filter(([, p]) => p > 1e-6);
        const suppR = R.map((i, k) => [i, sol.x[k]]).filter(([, p]) => p > 1e-6);
        const rowsOut = mine.map((_, i) => i).filter((i) => !R.includes(i));
        const colsOut = theirs.map((_, j) => j).filter((j) => !C.includes(j));
        const ordR = rowsOut.map((i) => [i, suppC.reduce((a, [j, p]) => a + p * q(i, j), 0)]).sort((a, b) => b[1] - a[1]).slice(0, brK);
        const ordC = colsOut.map((j) => [j, suppR.reduce((a, [i, p]) => a + p * q(i, j), 0)]).sort((a, b) => a[1] - b[1]).slice(0, brK);
        await need([...ordR.flatMap(([i]) => suppC.map(([j]) => [i, j])), ...ordC.flatMap(([j]) => suppR.map(([i]) => [i, j]))]);
        if (cut) break;
        let added = false;
        let bi = -1, bv = sol.value + eps;
        for (const [i] of ordR) { const v = suppC.reduce((a, [j, p]) => a + p * cell(i, j), 0); if (v > bv) { bv = v; bi = i; } }
        if (bi >= 0) { R.push(bi); added = true; }
        let bj = -1, bw = sol.value - eps;
        for (const [j] of ordC) { const v = suppR.reduce((a, [i, p]) => a + p * cell(i, j), 0); if (v < bw) { bw = v; bj = j; } }
        if (bj >= 0) { C.push(bj); added = true; }
        if (!added) break;
      }
      if (cut || !sol) break;
      const eqC = C.filter((_, k) => sol.y[k] > 1e-6);
      const eqR = R.filter((_, k) => sol.x[k] > 1e-6);
      const cols = [...new Set([...eqC, ...topK(st, 'opp', theirs, ctx, 6, mo)])];
      let rowsWanted;
      if (allRows) rowsWanted = mine.map((_, i) => i);
      else {
        const qk = mine.map((mj, i) => [i, cols.reduce((a, j) => a + evalCell(st, mj, theirs[j], ctx.dmg, ctx.W, ctx.keys, ctx.base, 1, 0), 0)]).sort((a, b) => b[1] - a[1]).slice(0, 16).map(([i]) => i);
        rowsWanted = [...new Set([...eqR, ...R, ...qk, ...mm])];
      }
      rowsWanted = [...new Set([...eqR, ...R, ...mm, ...rowsWanted])];
      await need(rowsWanted.flatMap((i) => cols.map((j) => [i, j])), 'rows');
      if (cut) break;
      const rows = new Map(rowsWanted.map((i) => [i, cols.map((j) => cell(i, j))]));
      if (onProgress) onProgress(d, rowsWanted.length, rowsWanted.length);
      const eqY = cols.map((j) => { const k = C.indexOf(j); return k >= 0 ? sol.y[k] : 0; });
      const stable = prev && d >= 3 && Math.abs(sol.value - prev.value) < 0.005;
      const eqX = R.map((i, k) => [i, sol.x[k]]).filter(([, p]) => p > 1e-6);
      const tol = opts && opts.tol != null ? opts.tol : ENDGAME_TOL;
      const cb = (i, j) => bnd.get(i * 4096 + j);
      const lo = open ? lpVal(R.map((i) => C.map((j) => cb(i, j)[0]))) : sol.value, hi = open ? lpVal(R.map((i) => C.map((j) => cb(i, j)[1]))) : sol.value;
      const cand = { d, rows, cols, eqY, eqX, value: sol.value, lo, hi, err: hi - lo, solved: hi - lo <= tol || (!(opts && opts.untilFull) && !!stable), full: hi - lo <= tol, exact: true, sims, par: P };
      if (opts && opts.maximin) {
        const byEq = [...rows.entries()].map(([i, v]) => [i, v.reduce((a, w, k) => a + w * eqY[k], 0)]).sort((a, b) => b[1] - a[1]).map(([i]) => i);
        const candRows = [...new Set([...eqR, ...byEq.slice(0, 6), ...mm])].slice(0, opts.maximinRows || 8);
        const out = [];
        let gBest = -Infinity;
        for (const i of candRows) {
          const ord = theirs.map((oj, j) => [j, evalCell(st, mine[i], oj, ctx.dmg, ctx.W, ctx.keys, ctx.base, 1, 0)]).sort((a, b) => a[1] - b[1]).map(([j]) => j);
          const per = [];
          let worst = Infinity, cutoff = false;
          for (let s0 = 0; s0 < ord.length && !cutoff; s0 += P) {
            const chunk = ord.slice(s0, s0 + P);
            await need(chunk.map((j) => [i, j]), 'maximin');
            if (cut) break;
            for (const j of chunk) {
              const v = cell(i, j); per.push([j, v]); if (v < worst) worst = v;
              if (worst < gBest - SAFE_TIE) { cutoff = true; break; }
            }
          }
          if (cut) break;
          per.sort((a, b) => a[1] - b[1]);
          let wLo = Infinity, wHi = Infinity;
          for (const [j] of per) { const b = cb(i, j); if (b[0] < wLo) wLo = b[0]; if (b[1] < wHi) wHi = b[1]; }
          out.push({ i, worst: per[0][1], worstJ: per[0][0], per: per.slice(0, 12), bound: cutoff, lo: wLo, hi: wHi });
          if (!cutoff && worst > gBest) gBest = worst;
          if (onProgress) onProgress(d, out.length, candRows.length, 'maximin');
        }
        if (cut) break;
        cand.maximin = out.sort((a, b) => b.worst - a.worst || (a.bound ? 1 : 0) - (b.bound ? 1 : 0));
        const sf = cand.maximin.find((m) => !m.bound);
        if (sf && open) { cand.err = Math.max(cand.err, sf.hi - sf.lo); cand.full = cand.err <= tol; if (opts.untilFull) cand.solved = cand.full; }
      }
      best = cand;
      if (opts && opts.onDepth) { await addLines(best, opts.linePerDepthMs || 8000); opts.onDepth(best); }
      if (best.solved) break;
      prev = best;
    }
    if (best && (!opts || opts.line !== false) && !best.line) await addLines(best, (opts && opts.lineMs) || 30000);
    return best;

    async function addLines(b, ms) {
      try {
        let bi = -1, bv = -Infinity;
        for (const [i, v] of b.rows) { const x = v.reduce((a, w, k) => a + w * b.eqY[k], 0); if (x > bv) { bv = x; bi = i; } }
        const bj = b.cols[b.eqY.indexOf(Math.max(...b.eqY))];
        const job = pool.line(bi, bj, b.d, ms);
        // the plan runs here with its own tables while a helper computes the equilibrium line
        const pctx = { ...baseCtx, exact: true, memo: new Map(), supp: new Map(), rollMemo: new Map(), open: false, cut: false, nodes: 0, sims: 0, deadline: 0, K0: 3, brK: 6, Dinner: baseCtx.Dinner == null ? 1 : baseCtx.Dinner };
        b.plan = planTree(st, mine, theirs, b, pctx, { ms: (opts && opts.planMs) || ms });
        b.line = (await job) || null; b.lineFrom = bi;
      } catch (e) { b.line = b.line || null; }
    }
  }
  // Worker side of the pool: one root cell / one principal line with this worker's own tables.
  function makeCellWorker(st, mine, theirs, baseCtx) {
    const memo = new Map(), supp = new Map(), rollMemo = new Map(), trans = new Map();
    const mk = (deadline) => ({ ...baseCtx, capScale: baseCtx.capScale || 0.3, exact: true, memo, supp, rollMemo, trans, open: false, cut: false, nodes: 0, sims: 0, deadline, K0: 3, brK: 6, Dinner: baseCtx.Dinner == null ? 1 : baseCtx.Dinner });
    return {
      cell(i, j, d, deadline) {
        const ctx = mk(deadline);
        const v = sumOuts(outcomes(st, mine[i], theirs[j], ctx.dmg, ctx.Droot == null ? 2 : ctx.Droot, ctx, ctx.Eroot == null ? 1 : ctx.Eroot), d - 1, ctx);
        return { v, open: ctx.open, cut: ctx.cut, sims: ctx.sims, lo: ctx.open ? ctx.lo : v, hi: ctx.open ? ctx.hi : v };
      },
      line(i, j, depth, ms) { return principalLineExact(st, mine[i], theirs[j], depth, mk(Date.now() + ms), 8); },
    };
  }
  // Line of play with both sides choosing their equilibrium move every turn (exact search, no habits).
  // Each turn: what both play, how likely (if mixed), the log, and the win chance before the turn.
  function principalLineExact(st, myJ, oppJ, depth, ctx, maxTurns) {
    const lines = [];
    let cur = st, mJ = myJ, oJ = oppJ, mixMe = [], mixOpp = [], val = null;
    for (let d = 0; d < maxTurns; d++) {
      // follow the most likely accuracy / consecutive-Protect branch (chance events inside the turn: most likely side)
      let bb = null; for (const b of branches(cur, mJ, oJ)) if (!bb || b.p > bb.p) bb = b;
      const r = simulate(cur, mJ, oJ, ctx.dmg, bb ? bb.miss : null, true);
      lines.push({ me: describe(cur, 'me', mJ), opp: describe(cur, 'opp', oJ), log: r.log, value: val, mixMe, mixOpp, chance: bb && bb.p < 0.999 ? { p: bb.p, ev: bb.ev } : null });
      let nx = r.st;
      // HP after the turn: everyone still standing on each side (active first), so the line can be followed
      const after = hpAfter;
      lines[lines.length - 1].after = after(nx);
      if (terminal(nx) !== null) { lines.push({ end: terminal(nx) }); break; }
      const rest = Math.max(1, depth - d - 1);
      const rm = replOptions(nx, 'me'), ro = replOptions(nx, 'opp');
      if ((rm[0] && rm[0].length) || (ro[0] && ro[0].length)) {
        let bestA = null;
        for (const a of rm) { let worst = Infinity; for (const b of ro) { const v = nodeValue(applyRepl(nx, a, b, null), rest, ctx); if (v < worst) worst = v; } if (!bestA || worst > bestA.v) bestA = { a, v: worst }; }
        let bo = null;
        for (const b of ro) { const v = nodeValue(applyRepl(nx, bestA.a, b, null), rest, ctx); if (!bo || v < bo.v) bo = { b, v }; }
        const lg = [];
        nx = applyRepl(nx, bestA.a, bo.b, lg);
        lines[lines.length - 1].log.push(...lg);
        lines[lines.length - 1].after = after(nx);
      }
      if (ctx.deadline && Date.now() > ctx.deadline) { lines.push({ cut: true }); break; }
      const o = { dmg: ctx.dmg, predictSwitch: false, inner: true };
      const mj = jointActions(nx, 'me', o), oj = jointActions(nx, 'opp', o);
      const res = solveRootExact(nx, mj, oj, rest, ctx, {});
      if (!res.sol) break;
      const pick = (idx, w) => { let k = 0; w.forEach((x, n) => { if (x > w[k]) k = n; }); return idx[k]; };
      mJ = mj[pick(res.R, res.sol.x)]; oJ = oj[pick(res.C, res.sol.y)];
      mixMe = res.R.map((i, k) => [describe(nx, 'me', mj[i]), res.sol.x[k]]).filter(([, p]) => p > 0.05 && p < 0.95);
      mixOpp = res.C.map((j, k) => [describe(nx, 'opp', oj[j]), res.sol.y[k]]).filter(([, p]) => p > 0.05 && p < 0.95);
      val = res.sol.value;
      cur = nx;
    }
    return lines;
  }

  // ---------- Pozicija: safe line every turn + tree of his likely replies ----------
  // HP (and status / boosts) of everyone still standing on each side, active Pokemon first.
  function hpAfter(x) {
    return ['me', 'opp'].map((side) => Object.values(x.mons).filter((m) => m.side === side && m.hp > 0).sort((p, q) => (x.active[side].includes(q.key) ? 1 : 0) - (x.active[side].includes(p.key) ? 1 : 0)).map((m) => ({ name: m.name, mega: !!m.mega, hp: Math.max(1, Math.round(m.hp)), status: m.status || '', active: x.active[side].includes(m.key), b: Object.entries(m.boosts || {}).filter(([, v]) => v).map(([k, v]) => (v > 0 ? '+' : '') + v + ' ' + k).join(' ') })));
  }
  const LUCK_MIN = 0.15, SAFE_TIE = 0.005;
  // Chance outcomes of one turn: the most likely one (the line follows it) and the others that change the win
  // chance by more than minDiff ("ako flinch -> ..."), with what happened differently and HP after the turn.
  function turnLuck(cur, mJ, oJ, rest, ctx, minDiff) {
    const outs = outcomes(cur, mJ, oJ, ctx.dmg, 2, ctx, 1);
    if (outs.length < 2) return { luck: [], pMain: 1 };
    const vals = outs.map((o) => afterTurnValue(o.st, rest - 1, ctx));
    let m = 0; outs.forEach((o, k) => { if (o.p > outs[m].p) m = k; });
    const mainEv = new Set(outs[m].ev);
    const luck = outs.map((o, k) => ({ o, v: vals[k], k })).filter((x) => x.k !== m && x.o.p >= 0.01 && Math.abs(x.v - vals[m]) > minDiff)
      .sort((a, b) => b.o.p - a.o.p).slice(0, 3)
      .map((x) => ({ p: x.o.p, v: x.v, ev: x.o.ev.filter((e) => !mainEv.has(e)), after: hpAfter(x.o.st) }));
    return { luck, pMain: outs[m].p, vMain: vals[m], ev: outs.reduce((a, o, k) => a + o.p * vals[k], 0) };
  }
  // How much the turn depends on luck that matters: probability of the outcomes whose win chance differs from
  // the most likely outcome's (a crit that changes nothing is not luck). 0 = the result doesn't depend on luck.
  function luckOf(cur, myJ, oppJ, rest, ctx) {
    const outs = outcomes(cur, myJ, oppJ, ctx.dmg, 2, ctx, 1);
    if (outs.length < 2) return 0;
    const vals = outs.map((o) => afterTurnValue(o.st, rest - 1, ctx));
    let m = 0; outs.forEach((o, k) => { if (o.p > outs[m].p) m = k; });
    return outs.reduce((a, o, k) => a + (Math.abs(vals[k] - vals[m]) > 0.02 ? o.p : 0), 0);
  }
  // From maximin rows ({i, worst, worstJ, bound}): the best guarantee; near-ties (within SAFE_TIE) go to the
  // move whose turn (against his worst reply) depends less on luck, then to the one that makes more progress
  // this turn (so a won position isn't stalled with Protect).
  function pickSafe(cur, mj, oj, list, rest, ctx) {
    const full = list.filter((x) => !x.bound);
    if (!full.length) return list[0] || null;
    const top = Math.max(...full.map((x) => x.worst));
    const ties = full.filter((x) => x.worst >= top - SAFE_TIE);
    if (ties.length > 1) ties.forEach((x) => { x.luck = luckOf(cur, mj[x.i], oj[x.worstJ], rest, ctx); x.prog = evalCell(cur, mj[x.i], oj[x.worstJ], ctx.dmg, ctx.W, ctx.keys, ctx.base, 1, 0); });
    ties.sort((a, b) => (a.luck || 0) - (b.luck || 0) || (b.prog || 0) - (a.prog || 0) || b.worst - a.worst);
    return ties[0];
  }
  // Worst case of each candidate row over every reply of his (cheap ordering: his likely-best replies first,
  // stop a row once it can't reach the best guarantee found so far).
  function maximinRows(cur, mj, oj, cand, cell, ctx) {
    let gBest = -Infinity; const out = [];
    for (const i of cand) {
      const ord = oj.map((x, j) => [j, evalCell(cur, mj[i], x, ctx.dmg, ctx.W, ctx.keys, ctx.base, 1, 0)]).sort((a, b) => a[1] - b[1]).map(([j]) => j);
      let worst = Infinity, wj = -1, cut = false;
      for (const j of ord) { const v = cell(i, j); if (v < worst) { worst = v; wj = j; } if (worst < gBest - SAFE_TIE) { cut = true; break; } }
      out.push({ i, worst, worstJ: wj, bound: cut });
      if (!cut && worst > gBest) gBest = worst;
      if (ctx.deadline && Date.now() > ctx.deadline) break;
    }
    return out;
  }
  const lineOpts = (ctx) => ({ dmg: ctx.dmg, predictSwitch: false, inner: true });
  // Next turn of the safe line: my maximin move (vs his realistic options) and his worst reply for me.
  function safeStep(cur, rest, ctx) {
    const mj = jointActions(cur, 'me', lineOpts(ctx)), oj = jointActions(cur, 'opp', lineOpts(ctx));
    if (!mj.length || !oj.length) return null;
    const res = solveRootExact(cur, mj, oj, rest, ctx, {});
    if (!res.sol) return null;
    const vsEq = new Map(res.R.map((i) => [i, res.C.reduce((a, j, k) => a + res.sol.y[k] * res.cell(i, j), 0)]));
    const cand = [...res.R].sort((a, b) => vsEq.get(b) - vsEq.get(a)).slice(0, 6);
    const s = pickSafe(cur, mj, oj, maximinRows(cur, mj, oj, cand, res.cell, ctx), rest, ctx);
    if (!s) return null;
    return { mJ: mj[s.i], oJ: oj[s.worstJ], guar: s.worst };
  }
  // Next turn of a tree branch: my best move against his likely options (equilibrium blended with habits),
  // and his most likely option.
  function modelStep(cur, rest, ctx) {
    const mj = jointActions(cur, 'me', lineOpts(ctx)), oj = jointActions(cur, 'opp', lineOpts(ctx));
    if (!mj.length || !oj.length) return null;
    const res = solveRootExact(cur, mj, oj, rest, ctx, {});
    if (!res.sol) return null;
    const pw = priorWeights(cur, 'opp', res.C.map((j) => oj[j]), ctx.P, ctx.dmg);
    const bl = ctx.blend == null ? 0.5 : ctx.blend;
    const model = res.C.map((_, k) => (1 - bl) * res.sol.y[k] + bl * pw[k]);
    let bi = res.R[0], bv = -Infinity;
    for (const i of res.R) { const v = res.C.reduce((a, j, k) => a + model[k] * res.cell(i, j), 0); if (v > bv) { bv = v; bi = i; } }
    let kk = 0; model.forEach((p, k) => { if (p > model[kk]) kk = k; });
    return { mJ: mj[bi], oJ: oj[res.C[kk]], value: bv, pOpp: model[kk] };
  }
  // A line of play from st: the given first turn, then each turn chosen by mode ('safe' or 'model').
  // Every turn: moves, log, HP after, chance branches that change the win chance by more than ctx.luckMin.
  function followLine(st, mJ, oJ, depth, ctx, turns, mode, first) {
    const lines = [];
    let cur = st, info = first || {};
    const minDiff = ctx.luckMin == null ? LUCK_MIN : ctx.luckMin;
    for (let d = 0; d < turns; d++) {
      const rest = Math.max(1, depth - d);
      let bb = null; for (const b of branches(cur, mJ, oJ)) if (!bb || b.p > bb.p) bb = b;
      const r = simulate(cur, mJ, oJ, ctx.dmg, bb ? bb.miss : null, true);
      const tl = turnLuck(cur, mJ, oJ, rest, ctx, minDiff);
      lines.push({ me: describe(cur, 'me', mJ), opp: describe(cur, 'opp', oJ), log: r.log, value: info.value != null ? info.value : null, guar: info.guar != null ? info.guar : null, pOpp: info.pOpp != null ? info.pOpp : null, mixMe: [], mixOpp: [], chance: bb && bb.p < 0.999 ? { p: bb.p, ev: bb.ev } : null, luck: tl.luck, after: hpAfter(r.st) });
      let nx = r.st;
      if (terminal(nx) !== null) { lines.push({ end: terminal(nx) }); break; }
      const nrest = Math.max(1, depth - d - 1);
      const rm = replOptions(nx, 'me'), ro = replOptions(nx, 'opp');
      if ((rm[0] && rm[0].length) || (ro[0] && ro[0].length)) {
        let bestA = null;
        for (const a of rm) { let worst = Infinity; for (const b of ro) { const v = nodeValue(applyRepl(nx, a, b, null), nrest, ctx); if (v < worst) worst = v; } if (!bestA || worst > bestA.v) bestA = { a, v: worst }; }
        let bo = null;
        for (const b of ro) { const v = nodeValue(applyRepl(nx, bestA.a, b, null), nrest, ctx); if (!bo || v < bo.v) bo = { b, v }; }
        const lg = [];
        nx = applyRepl(nx, bestA.a, bo.b, lg);
        lines[lines.length - 1].log.push(...lg);
        lines[lines.length - 1].after = hpAfter(nx);
      }
      if (d === turns - 1) break;
      if (ctx.deadline && Date.now() > ctx.deadline) { lines.push({ cut: true }); break; }
      const step = mode === 'safe' ? safeStep(nx, nrest, ctx) : modelStep(nx, nrest, ctx);
      if (!step) break;
      mJ = step.mJ; oJ = step.oJ; info = step;
      cur = nx;
    }
    return lines;
  }
  // The two things Pozicija shows after the search (b = endgameExact result, ctx = search context with dmg):
  //  safe: the safe move (maximin, tie -> less luck) and the line where every turn I play my safe move and he
  //        plays his best reply to it;
  //  tree: my best move against his 2-3 likely replies (or the ones the user picked), and for each reply what
  //        happens this turn and the next 2 turns (my best move vs his most likely), with luck branches.
  function planTree(st, mine, theirs, b, ctx, opts) {
    opts = opts || {};
    const out = {};
    const ms = opts.ms || 30000, t0 = Date.now();
    const sub = (share) => ({ ...ctx, cut: false, open: false, deadline: Math.min(t0 + ms, Date.now() + ms * share) });
    if (!opts.treeOnly && b.maximin && b.maximin.length) {
      const s = pickSafe(st, mine, theirs, b.maximin, b.d, ctx);
      out.safe = { i: s.i, j: s.worstJ, guar: s.worst, luck: s.luck || 0, line: followLine(st, mine[s.i], theirs[s.worstJ], b.d, sub(0.5), opts.safeTurns || 8, 'safe', { guar: s.worst }) };
    }
    const c = sub(1);
    const bl = ctx.blend == null ? 0.5 : ctx.blend;
    const pri = priorWeights(st, 'opp', b.cols.map((j) => theirs[j]), ctx.P, ctx.dmg);
    const model = b.cols.map((_, k) => (1 - bl) * b.eqY[k] + bl * pri[k]);
    let reps;
    if (opts.replies && opts.replies.length) reps = opts.replies.map((j) => ({ j, p: b.cols.includes(j) ? model[b.cols.indexOf(j)] : 0, picked: true }));
    else reps = b.cols.map((j, k) => ({ j, p: model[k] })).sort((x, y) => y.p - x.p).filter((x, n) => n === 0 || x.p > 0.03).slice(0, opts.nReplies || 3);
    const tot = reps.reduce((a, x) => a + x.p, 0);
    reps.forEach((x) => { x.w = opts.replies && opts.replies.length ? 1 / reps.length : tot > 0 ? x.p / tot : 1 / reps.length; });
    const cellAt = (i, j) => {
      const k = b.cols.indexOf(j), r = b.rows.get(i);
      if (r && k >= 0) return r[k];
      let v = 0; for (const o of outcomes(st, mine[i], theirs[j], c.dmg, c.Droot == null ? 2 : c.Droot, c, c.Eroot == null ? 1 : c.Eroot)) v += o.p * afterTurnValue(o.st, b.d - 1, c); return v;
    };
    const rowsIdx = [...new Set([...b.rows.keys(), ...(opts.mine || [])])];
    const evs = [];
    for (const i of rowsIdx) { evs.push([i, reps.reduce((a, x) => a + x.w * cellAt(i, x.j), 0)]); if (c.deadline && Date.now() > c.deadline) break; }
    if (!evs.length) return out;
    // near-ties: the move that makes more progress this turn against his likely replies
    const xvTop = Math.max(...evs.map((e) => e[1]));
    const prog = (i) => reps.reduce((a, x) => a + x.w * evalCell(st, mine[i], theirs[x.j], c.dmg, c.W, c.keys, c.base, 1, 0), 0);
    const ties = evs.filter((e) => e[1] >= xvTop - SAFE_TIE);
    const [X, xv] = ties.length > 1 ? ties.map((e) => [e[0], e[1], prog(e[0])]).sort((a, b) => b[2] - a[2])[0] : ties[0];
    out.tree = { i: X, ev: xv, replies: reps.map((x) => ({ j: x.j, p: x.p, w: x.w, picked: !!x.picked, v: cellAt(X, x.j) })) };
    // every reply gets its share of the remaining time
    for (let n = 0; n < out.tree.replies.length; n++) {
      const x = out.tree.replies[n];
      const left = Math.max(500, (c.deadline || Date.now() + 10000) - Date.now());
      const cc = { ...c, cut: false, deadline: Date.now() + left / (out.tree.replies.length - n) };
      x.line = followLine(st, mine[X], theirs[x.j], b.d, cc, opts.treeTurns || 3, 'model', { value: x.v });
    }
    return out;
  }

  // Rank my options: vs equilibrium mix, worst case, robustness over plausible opponent options.
  // model: opponent distribution to evaluate against (defaults to nash.y); read: explicit opponent options
  function rankOptions(M, nash, read, model) {
    const { A } = M;
    const Cn = A[0].length;
    const base = model || nash.y;
    const weights = read && read.length ? (() => { const w = new Array(Cn).fill(0); read.forEach((j) => { w[j] = 1 / read.length; }); return w; })() : base;
    const plausible = Array.from({ length: Cn }, (_, j) => j).filter((j) => base[j] > 0.01);
    const colBest = plausible.map((j) => Math.max(...A.map((row) => row[j])));
    return A.map((row, i) => {
      let exp = 0; for (let j = 0; j < Cn; j++) exp += row[j] * weights[j];
      let worst = Infinity, worstJ = -1; for (let j = 0; j < Cn; j++) if (row[j] < worst) { worst = row[j]; worstJ = j; }
      const robust = plausible.length ? plausible.filter((j, k) => row[j] >= colBest[k] - 0.25).length / plausible.length : 0;
      let expNash = 0; for (let j = 0; j < Cn; j++) expNash += row[j] * nash.y[j];
      return { i, exp, expNash, worst, worstJ, robust, nashP: nash.x[i] };
    });
  }

  // ---------- opponent tendency model ----------
  const DEFAULT_P = { taunt: 1.5, encore: 1.5, sleep: 2, blend: 0.5, 'protect.ugrozen': 4, 'protect.t1': 2, prag: 50, fakeout: 3, tailwind: 3, trickroom: 3, switch: 0.4, double: 1.3, mega: 3, status: 0.5 };
  function priorWeights(st, side, joints, P, dmg) {
    const p = { ...DEFAULT_P, ...(P || {}) };
    const foeSide = other(side);
    const foes = activeMons(st, foeSide);
    const threatCache = {};
    const threatened = (m) => {
      if (m.key in threatCache) return threatCache[m.key];
      let mx = 0;
      if (dmg) for (const f of foes) if (alive(f)) for (const mv of f.moves) {
        if (mv.category === 'Status') continue;
        const r = dmg({ atk: f, def: m, move: mv, spread: SPREAD_T.includes(mv.target), hh: false, st, defSide: side });
        if (r && r.pct > mx) mx = r.pct;
      }
      return (threatCache[m.key] = mx >= Math.min(p.prag, m.hp));
    };
    const slotW = (a, i) => {
      if (!a) return 1;
      const m = st.mons[st.active[side][i]];
      if (a.kind === 'switch') return p.switch;
      const mv = m.moves.find((x) => x.name === a.move) || {};
      let w = 1;
      if (PROTECTS.includes(a.move)) { w *= threatened(m) ? p['protect.ugrozen'] : 1; if (st.turn === 1) w *= p['protect.t1']; }
      else if (a.move === 'Fake Out') w *= p.fakeout;
      else if (a.move === 'Tailwind') w *= st.sides[side].tailwind > 0 ? 0.1 : p.tailwind;
      else if (a.move === 'Trick Room') w *= st.trLeft > 0 ? 0.1 : p.trickroom;
      else if (SLEEP_MOVES[a.move] !== undefined || a.move === 'Yawn') { const t = a.target != null ? foes[a.target] : foes.find(alive); w *= t && !t.status ? p.sleep : 0.1; }
      else if (a.move === 'Taunt') { const t = a.target != null ? foes[a.target] : null; w *= t && !t.taunt && t.moves.some((x) => x.category === 'Status' && !PROTECTS.includes(x.name)) ? p.taunt : 0.2; }
      else if (a.move === 'Encore') { const t = a.target != null ? foes[a.target] : null; const lm = t && t.lastMove && t.moves.find((x) => x.name === t.lastMove); w *= t && !t.encore && lm ? (lm.category === 'Status' ? p.encore : 0.5) : 0.1; }
      else if (mv.category === 'Status') w *= p.status;
      else if (dmg) {
        const tg = a.target != null ? [foes[a.target]] : foes.filter(alive);
        let tot = 0;
        for (const t of tg) if (alive(t)) { const r = dmg({ atk: { ...m, mega: m.mega || !!a.mega }, def: t, move: mv, spread: tg.length > 1, hh: false, st, defSide: foeSide }); tot += Math.min(r ? r.pct : 0, t.hp); }
        w *= 0.3 + Math.min(tot, 150) / 50;
      }
      if (a.predict) w *= 0.3;
      if (a.mega) w *= p.mega;
      return w;
    };
    const ws = joints.map((j) => {
      let w = slotW(j[0], 0) * slotW(j[1], 1);
      if (j[0] && j[1] && j[0].kind === 'move' && j[1].kind === 'move' && j[0].target != null && j[0].target === j[1].target) w *= p.double;
      return w;
    });
    const tot = ws.reduce((x, y) => x + y, 0) || 1;
    return ws.map((w) => w / tot);
  }

  // Config text: "name = number" lines are weights ("navika.*" = opponent tendencies); "Species: A, B" lines are key pieces.
  function parseConfig(text) {
    const W = {}, keys = {}, P = {};
    for (const raw of String(text || '').split('\n')) {
      const line = raw.replace(/#.*$/, '').trim();
      if (!line) continue;
      let m;
      if ((m = line.match(/^navika\.([A-Za-z.]+)\s*=\s*(-?[\d.]+)$/))) P[m[1]] = parseFloat(m[2]);
      else if ((m = line.match(/^([A-Za-z]+)\s*=\s*(-?[\d.]+)$/))) W[m[1]] = parseFloat(m[2]);
      else if ((m = line.match(/^([^:]+):\s*(.+)$/))) keys[m[1].trim().replace(/-Mega.*$/, '')] = m[2].split(',').map((x) => x.trim()).filter(Boolean);
    }
    return { W, keys, P };
  }
  const NOT_MODELED = ['Unseen Fist', 'Mold Breaker', 'Teravolt', 'Turboblaze', 'Gale Wings', 'Quick Draw', 'Commander', 'Moody', 'Harvest', 'Magic Bounce', 'Shadow Tag', 'Arena Trap', 'Opportunist', 'Costar', 'Electromorphosis', 'Wind Rider', 'Wind Power', 'Sap Sipper', 'Volt Absorb', 'Water Absorb', 'Flash Fire', 'Dry Skin', 'Motor Drive', 'Justified', 'Rattled', 'Weak Armor', 'Anger Point', 'Berserk', 'Steam Engine', 'Seed Sower', 'Sand Spit', 'Perish Body', 'Mummy', 'Wandering Spirit', 'Lingering Aroma', 'Pickpocket', 'Magician', 'Hospitality', 'Supersweet Syrup', 'Toxic Debris', 'Imposter', 'Illusion', 'Zero to Hero', 'Protean', 'Libero', 'Dancer', 'Symbiosis', 'Pastel Veil', 'Aroma Veil', 'Healer', 'Synchronize', 'Trace', 'Download', 'Intrepid Sword', 'Dauntless Shield'];
  function unmodeled(st) {
    const out = [];
    for (const m of Object.values(st.mons)) {
      for (const a of [m.ability, m.megaForm && m.megaForm.ability]) if (a && NOT_MODELED.includes(a) && !out.some((x) => x.a === a && x.name === m.name)) out.push({ a, name: m.name });
    }
    return out;
  }
  // Search breadth that fits the position: fewer Pokemon -> look at more options per side.
  function endgameK(st) {
    const n = (sd) => Object.values(st.mons).filter((m) => m.side === sd && m.inPlay && m.hp > 0).length;
    const tot = n('me') + n('opp');
    return tot <= 2 ? 12 : tot <= 3 ? 8 : tot <= 4 ? 5 : 4;
  }
  return { endgameExact, proveExact, endgameExactPar, makeCellWorker, principalLineExact, planTree, followLine, safeStep, solveLP, doubleOracle, solveRootExact, speedAdv, stateKey, endgameK, outcomes, branches, terminal, replOptions, applyRepl, topK, nodeValue, rootCell, principalLine, afterTurnValue, gameValue, WIN, priorWeights, unmodeled, DEFAULT_P, parseConfig, monActions, jointActions, describe, simulate, score, buildMatrix, solveNash, rankOptions, speedOf, evalCell, DEFAULT_W, onEntry };
})();
// ==SOLVER END==
