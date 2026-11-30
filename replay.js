// ==REPLAY START==
// Pure Showdown battle-log parser + mistake hints. No DOM, no libraries.
const R = (() => {
  const WEATHER = { SunnyDay: 'Sun', DesolateLand: 'Sun', RainDance: 'Rain', PrimordialSea: 'Rain', Sandstorm: 'Sand', Snowscape: 'Snow', Snow: 'Snow', Hail: 'Snow' };
  const PRIORITY_MOVES = ['Fake Out', 'Sucker Punch', 'Extreme Speed', 'Aqua Jet', 'Grassy Glide', 'Quick Attack', 'Bullet Punch', 'Ice Shard', 'Shadow Sneak', 'Mach Punch', 'Vacuum Wave', 'Jet Punch', 'Accelerock', 'First Impression', 'Thunderclap', 'Upper Hand'];
  const PIVOTS = ['U-turn', 'Flip Turn', 'Volt Switch', 'Parting Shot', 'Teleport', 'Chilly Reception', 'Shed Tail'];
  const PROTECTS = ['Protect', 'Detect', 'Spiky Shield', "King's Shield", 'Baneful Bunker', 'Silk Trap', 'Burning Bulwark', 'Obstruct', 'Max Guard'];

  // "p1a: Name" -> {side:'p1', slot:'a', nick:'Name'}
  function ident(s) {
    const m = String(s || '').match(/^(p[1-4])([a-d])?:\s*(.*)$/);
    if (!m) return null;
    return { side: m[1], slot: m[2] || '', nick: m[3].trim() };
  }
  const key = (id) => `${id.side}:${id.nick}`;
  function parseHp(s) {
    const t = String(s || '').trim();
    if (!t) return null;
    if (/^0(\s|$)/.test(t) || /fnt/.test(t)) return { pct: 0, status: 'fnt' };
    const m = t.match(/^(\d+)\/(\d+)(?:\s+(\w+))?/);
    if (!m) return null;
    const cur = +m[1], max = +m[2];
    return { pct: max === 100 ? cur : Math.round((cur / max) * 1000) / 10, status: m[3] || '', exact: max !== 100, max };
  }
  const speciesOf = (details) => String(details || '').split(',')[0].trim();

  // Packed team format (|showteam|): NICK|SPECIES|ITEM|ABILITY|MOVES|NATURE|EVS|GENDER|IVS|SHINY|LEVEL|MISC ; mons joined by ']'
  function parsePacked(str) {
    return String(str || '').split(']').filter(Boolean).map((p) => {
      const f = p.split('|');
      const nick = f[0] || '';
      const species = f[1] || nick;
      const evsRaw = (f[6] || '').split(',');
      let evs = null;
      if (evsRaw.some((x) => x !== '')) {
        evs = {};
        ['hp', 'atk', 'def', 'spa', 'spd', 'spe'].forEach((s, k) => { evs[s] = evsRaw[k] === '' || evsRaw[k] == null ? 0 : +evsRaw[k]; });
      }
      return {
        nick, species, itemId: f[2] || '', abilityId: f[3] || '', moveIds: (f[4] || '').split(',').filter(Boolean),
        nature: f[5] || '', evs, gender: f[7] || '', level: f[10] ? +f[10] : 50,
      };
    });
  }

  function extractLog(text) {
    const t = String(text || '');
    const m = t.match(/<script[^>]*class="battle-log-data"[^>]*>([\s\S]*?)<\/script>/);
    let log = m ? m[1] : t;
    if (/&quot;|&#39;|&amp;/.test(log) && m) log = log.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    // JSON from replay API: {"log": "..."}
    log = log.replace(/\\\//g, '/');
    if (/^\s*\{/.test(log)) { try { const j = JSON.parse(log); if (j.log) log = j.log; } catch (e) { /* not json */ } }
    return log;
  }

  const TRAPS = ['Infestation', 'Whirlpool', 'Fire Spin', 'Sand Tomb', 'Wrap', 'Bind', 'Magma Storm', 'Snap Trap', 'Thunder Cage', 'Clamp'];
  function parse(text) {
    const lines = extractLog(text).replace(/\r/g, '').split('\n');
    const out = {
      format: '', players: {}, winner: '', preview: { p1: [], p2: [] }, sheets: { p1: [], p2: [] },
      turns: [{ n: 0, events: [] }], mons: {}, leads: { p1: [], p2: [] }, errors: [],
    };
    { const tm = lines.find((l) => l.startsWith('|t:|')); out.time = tm ? +tm.slice(4) || null : null; }
    const st = { weather: '', terrain: '', trickRoom: false, side: { p1: {}, p2: {} }, active: {}, hh: {}, tw: { p1: 0, p2: 0 }, trLeft: 0, scr: { p1: { reflect: 0, ls: 0, veil: 0 }, p2: { reflect: 0, ls: 0, veil: 0 } }, megaUsed: { p1: false, p2: false }, afterUpkeep: false };
    // volatile effects at the start of turn n (turns left estimated from when they started)
    const left = (v, dur, n) => (v ? Math.max(1, v.turn + dur + (v.late ? 1 : 0) - n) : 0);
    const evFailed = (e) => !!e && (e.failed || ((e.target || e.spread) && !e.hits.length && (e.blocked.length + e.missed.length + e.immune.length) > 0));
    const volSnap = (m, n) => ({
      taunt: left(m.vTaunt, 3, n),
      encore: m.vEncore ? { move: m.vEncore.move, left: left(m.vEncore, 3, n) } : null,
      disabled: m.vDisable ? { move: m.vDisable.move, left: left(m.vDisable, 4, n) } : null,
      perish: m.vPerish || 0, sub: !!m.vSub, seed: m.vSeed || null, trap: m.vTrap ? { by: m.vTrap.by, left: Math.max(1, 4 - (n - m.vTrap.turn)) } : null,
      imprison: !!m.vImprison, abOverride: m.vAb || null, lastFailed: m._lastEvTurn === n - 1 && evFailed(m._lastEv),
    });
    const snapshot = (n) => {
      const mons = {};
      for (const m of Object.values(out.mons)) mons[m.key] = { hp: m.hp, boosts: { ...m.boosts }, status: m.status, itemGone: m.itemGone, mega: m.mega, species: m.species, fainted: m.hp === 0, enteredTurn: m.enteredTurn, protectedLast: m._prot === n - 1, exact: !!m.exact, maxHp: m.maxHp || null, lastMove: m.lastMove || null, itemNow: m.itemNow != null ? m.itemNow : null, slpAttempts: m.slpAttempts || 0, yawn: m.yawnTurn === n - 1 && !m.status ? 1 : 0, conf: m.conf ? 1 : 0, confN: m.confN || 0, toxN: m.status === 'tox' ? m.toxN || 0 : 0, ...volSnap(m, n) };
      const active = {};
      for (const [slot, k] of Object.entries(st.active)) active[slot] = mons[k] && !mons[k].fainted ? k : null;
      return { n, weather: st.weather, terrain: st.terrain, weatherSet: st.weatherSet || null, terrainSet: st.terrainSet || null, trLeft: st.trLeft, tw: { ...st.tw }, scr: JSON.parse(JSON.stringify(st.scr)), megaUsed: { ...st.megaUsed }, active, mons };
    };
    let turn = out.turns[0];
    let cur = null; // current move event
    const mon = (id, details) => {
      const k = key(id);
      if (!out.mons[k]) out.mons[k] = { key: k, side: id.side, nick: id.nick, species: details ? speciesOf(details) : id.nick, hp: 100, boosts: {}, status: '', itemGone: false, appeared: null, fainted: null, movesUsed: new Set(), mega: false };
      else if (details) out.mons[k].species = speciesOf(details);
      return out.mons[k];
    };
    const snapBoosts = (m) => ({ ...m.boosts });
    const ctx = () => ({ weather: st.weather, terrain: st.terrain, trickRoom: st.trickRoom, side: JSON.parse(JSON.stringify(st.side)) });
    const push = (ev) => { turn.events.push(ev); return ev; };

    for (const raw of lines) {
      if (!raw.startsWith('|')) continue;
      const p = raw.slice(1).split('|');
      const cmd = p[0];
      try {
        switch (cmd) {
          case 'player': if (p[1] && p[2]) out.players[p[1]] = p[2]; break;
          case 'tier': out.format = p[1] || ''; break;
          case 'uhtml': { const g = (p.slice(2).join('|').match(/Game\s*(\d+)\s*(?:<\/strong>)?\s*of/i) || [])[1]; if (g) out.game = +g; break; }
          case 'poke': if (out.preview[p[1]]) out.preview[p[1]].push(speciesOf(p[2])); break;
          case 'showteam': if (out.sheets[p[1]] !== undefined) out.sheets[p[1]] = parsePacked(p.slice(2).join('|')); break;
          case 'turn': {
            cur = null; st.hh = {}; st.afterUpkeep = false;
            for (const sd of ['p1', 'p2']) {
              if (st.tw[sd] > 0) st.tw[sd]--;
              for (const k of ['reflect', 'ls', 'veil']) if (st.scr[sd][k] > 0) st.scr[sd][k]--;
            }
            if (st.trLeft > 0) st.trLeft--;
            const n = +p[1];
            turn = { n, events: [], start: snapshot(n) }; out.turns.push(turn); break;
          }
          case 'switch': case 'drag': case 'replace': {
            const id = ident(p[1]); if (!id) break;
            const pivot = /\[from\]/.test(p.slice(4).join('|')) || !!(cur && cur.side === id.side && PIVOTS.includes(cur.move));
            cur = null;
            const slot = id.side + id.slot;
            const prevKey = st.active[slot];
            const prev = prevKey && out.mons[prevKey];
            if (prev && prev.hp > 0) { prev.boosts = {}; prev.conf = 0; prev.confN = 0; prev.toxN = 0; }
            if (prev) { prev.vTaunt = prev.vEncore = prev.vDisable = prev.vSeed = prev.vTrap = prev.vAb = null; prev.vPerish = 0; prev.vSub = false; prev.vImprison = false; prev._lastEv = null; }
            for (const o of Object.values(out.mons)) if (o.vTrap && prev && o.vTrap.by === prev.key) o.vTrap = null;
            const m = mon(id, p[2]);
            const hp = parseHp(p[3]); if (hp) { m.hp = hp.pct; if (hp.exact) { m.exact = true; m.maxHp = hp.max; } }
            m.enteredTurn = turn.n; m.lastMove = null;
            if (hp && hp.status && hp.status !== 'fnt') m.status = hp.status;
            m.boosts = {};
            if (m.appeared == null) m.appeared = turn.n;
            st.active[slot] = m.key;
            if (turn.n === 0 && out.leads[id.side] && !out.leads[id.side].includes(m.nick)) out.leads[id.side].push(m.nick);
            push({ t: cmd === 'drag' ? 'drag' : 'switch', side: id.side, slot, mon: m.key, species: m.species, replaced: prev ? prev.key : null, replacedFainted: prev ? prev.hp === 0 : false, pivot, replacement: st.afterUpkeep || turn.n === 0 });
            break;
          }
          case 'detailschange': case '-formechange': {
            const id = ident(p[1]); if (!id) break;
            const m = mon(id); const sp = speciesOf(p[2]);
            if (/-Mega/.test(sp)) { m.mega = true; m.species = sp; st.megaUsed[id.side] = true; push({ t: 'mega', side: id.side, mon: m.key, species: sp }); }
            else if (cmd === 'detailschange') m.species = sp;
            break;
          }
          case '-mega': {
            const id = ident(p[1]); if (!id) break;
            mon(id).mega = true; break;
          }
          case 'move': {
            const id = ident(p[1]); if (!id) break;
            const m = mon(id);
            const tgt = ident(p[3]);
            const tags = p.slice(4).join('|');
            const spreadM = tags.match(/\[spread\]\s*([^|]*)/);
            const spread = spreadM ? spreadM[1].split(',').map((s) => s.trim()).filter(Boolean) : null;
            m.movesUsed.add(p[2]);
            if (!/\[from\]/.test(tags)) m.lastMove = p[2];
            m._movedTurn = turn.n;
            if (PROTECTS.includes(p[2])) m._prot = turn.n;
            cur = push({
              t: 'move', side: id.side, mon: m.key, species: m.species, move: p[2],
              target: tgt ? key({ side: tgt.side, nick: tgt.nick }) : null, targetSlot: tgt ? tgt.side + tgt.slot : null,
              spread, notarget: /\[notarget\]/.test(tags), missTag: /\[miss\]/.test(tags), still: /\[still\]/.test(tags), from: (tags.match(/\[from\]\s*([^|]*)/) || [])[1] || '',
              hits: [], blocked: [], missed: [], immune: [], failed: false, ctx: ctx(),
              atk: { boosts: snapBoosts(m), status: m.status, hh: !!st.hh[m.key], itemGone: m.itemGone, mega: m.mega, species: m.species },
            });
            if (!/\[from\]/.test(tags)) { m._lastEv = cur; m._lastEvTurn = turn.n; }
            break;
          }
          case 'cant': {
            const id = ident(p[1]); if (!id) break;
            if (p[2] === 'slp') { const sm = mon(id); sm.slpAttempts = (sm.slpAttempts || 0) + 1; }
            cur = null;
            push({ t: 'cant', side: id.side, mon: key(id), reason: p[2] || '' });
            break;
          }
          case '-singleturn': {
            const id = ident(p[1]);
            if (id && /Helping Hand/.test(p[2] || '')) st.hh[key(id)] = true;
            break;
          }
          case '-activate': {
            const id = ident(p[1]);
            const what = (p[2] || '').replace(/^move:\s*/, '');
            if (id && what === 'confusion') { const cm = mon(id); cm.confN = (cm.confN || 0) + 1; }
            if (id && TRAPS.includes(what)) { const of = ident((p.slice(3).join('|').match(/\[of\]\s*([^|]*)/) || [])[1]); mon(id).vTrap = { by: of ? key(of) : (cur ? cur.mon : null), turn: turn.n }; }
            if (id && what === 'Skill Swap' && p[3] && p[4]) { const of = ident((p.slice(5).join('|').match(/\[of\]\s*([^|]*)/) || [])[1]); mon(id).vAb = p[3]; if (of) mon(of).vAb = p[4]; }
            if (cur && id && (PROTECTS.includes(what) || ['Wide Guard', 'Quick Guard'].includes(what)) && cur.side !== id.side) { cur.blocked.push(key(id)); (cur.blockedBy = cur.blockedBy || {})[key(id)] = what; }
            break;
          }
          case '-miss': { const t = ident(p[2]); if (cur && t) cur.missed.push(key(t)); break; }
          case '-immune': { const t = ident(p[1]); if (cur && t) cur.immune.push(key(t)); break; }
          case '-fail': { if (cur) { const id = ident(p[1]); if (id && key(id) === cur.mon) { cur.failed = true; if (PROTECTS.includes(cur.move)) out.mons[cur.mon]._prot = null; } } break; }
          case '-crit': { if (cur) { const t = ident(p[1]); if (t) (cur.crits = cur.crits || []).push(key(t)); } break; }
          case '-supereffective': case '-resisted': {
            if (cur) { const t = ident(p[1]); if (t) (cur.eff = cur.eff || {})[key(t)] = cmd === '-supereffective' ? 'se' : 'res'; }
            break;
          }
          case '-damage': case '-heal': case '-sethp': {
            const id = ident(p[1]); if (!id) break;
            const m = mon(id);
            const hp = parseHp(p[2]);
            const from = (p.slice(3).join('|').match(/\[from\]\s*([^|]*)/) || [])[1] || '';
            const before = m.hp;
            if (hp && hp.exact) m.exact = true;
            if (hp) { m.hp = hp.pct; if (hp.status && hp.status !== 'fnt') m.status = hp.status; }
            if (cmd === '-damage' && from === 'psn' && m.status === 'tox') m.toxN = (m.toxN || 0) + 1;
            if (cmd === '-damage') m.lastHitBy = cur && !from && m.key !== cur.mon ? { mon: cur.mon, move: cur.move, side: cur.side } : null;
            if (cmd === '-damage' && cur && !from && m.key !== cur.mon) {
              cur.hits.push({ mon: m.key, species: m.species, mega: m.mega, exact: !!m.exact, before, after: m.hp, boosts: snapBoosts(m), crit: (cur.crits || []).includes(m.key), eff: (cur.eff || {})[m.key] || '' });
            } else {
              push({ t: cmd === '-damage' ? 'residual' : 'heal', side: id.side, mon: m.key, before, after: m.hp, from });
            }
            break;
          }
          case 'faint': {
            const id = ident(p[1]); if (!id) break;
            const m = mon(id); m.hp = 0; m.fainted = turn.n;
            push({ t: 'faint', side: id.side, mon: m.key, species: m.species, byMove: m.lastHitBy || null });
            break;
          }
          case '-boost': case '-unboost': {
            const id = ident(p[1]); if (!id) break;
            const m = mon(id); const stat = p[2]; const n = (+p[3] || 0) * (cmd === '-boost' ? 1 : -1);
            m.boosts[stat] = Math.max(-6, Math.min(6, (m.boosts[stat] || 0) + n));
            const from = (p.slice(4).join('|').match(/\[from\]\s*([^|]*)/) || [])[1] || '';
            push({ t: 'boost', side: id.side, mon: m.key, stat, n, from });
            break;
          }
          case '-setboost': { const id = ident(p[1]); if (id) mon(id).boosts[p[2]] = +p[3]; break; }
          case '-clearboost': case '-clearallboost': {
            if (cmd === '-clearallboost') Object.values(out.mons).forEach((m) => { m.boosts = {}; });
            else { const id = ident(p[1]); if (id) mon(id).boosts = {}; }
            break;
          }
          case '-clearnegativeboost': { const id = ident(p[1]); if (id) { const m = mon(id); for (const s in m.boosts) if (m.boosts[s] < 0) delete m.boosts[s]; } break; }
          case '-ability': {
            const id = ident(p[1]); if (!id) break;
            push({ t: 'ability', side: id.side, mon: key(id), ability: p[2] || '' });
            break;
          }
          case '-start': {
            const id = ident(p[1]); if (!id) break;
            const m = mon(id); const what = (p[2] || '').replace(/^move:\s*/, '');
            const late = m._movedTurn === turn.n; // target already moved this turn: effect lasts one turn longer
            if (/Yawn/.test(what)) m.yawnTurn = turn.n;
            if (/confusion/.test(what)) { m.conf = 1; m.confN = 0; }
            if (what === 'Taunt') m.vTaunt = { turn: turn.n, late };
            if (what === 'Encore') m.vEncore = { turn: turn.n, late, move: m.lastMove };
            if (what === 'Disable') m.vDisable = { turn: turn.n, late, move: p[3] || m.lastMove };
            if (/^perish(\d)/.test(what)) m.vPerish = +what.match(/^perish(\d)/)[1];
            if (what === 'Substitute') m.vSub = true;
            if (what === 'Leech Seed') m.vSeed = cur ? { by: cur.mon } : { by: null };
            if (what === 'Imprison') m.vImprison = true;
            break;
          }
          case '-end': {
            const id = ident(p[1]); if (!id) break;
            const m = mon(id); const what = (p[2] || '').replace(/^move:\s*/, '');
            if (/confusion/.test(what)) { m.conf = 0; m.confN = 0; }
            if (what === 'Taunt') m.vTaunt = null;
            if (what === 'Encore') m.vEncore = null;
            if (what === 'Disable') m.vDisable = null;
            if (what === 'Substitute') m.vSub = false;
            if (TRAPS.includes(what)) m.vTrap = null;
            break;
          }
          case '-status': { const id = ident(p[1]); if (id) { mon(id).status = p[2]; if (p[2] === 'slp') mon(id).slpAttempts = 0; push({ t: 'status', side: id.side, mon: key(id), status: p[2] }); } break; }
          case '-curestatus': { const id = ident(p[1]); if (id) mon(id).status = ''; break; }
          case '-item': {
            const id = ident(p[1]); if (!id) break;
            const m = mon(id); m.itemNow = p[2] || ''; m.itemGone = false;
            push({ t: 'item', side: id.side, mon: m.key, item: p[2] || '', from: (p.slice(3).join('|').match(/\[from\]\s*([^|]*)/) || [])[1] || '' });
            break;
          }
          case '-enditem': {
            const id = ident(p[1]); if (!id) break;
            const m = mon(id); m.itemGone = true; m.itemNow = null;
            push({ t: 'enditem', side: id.side, mon: m.key, item: p[2] || '' });
            break;
          }
          case '-weather': {
            const w = p[1] || '';
            if (/\[upkeep\]/.test(p.slice(2).join('|'))) break;
            st.weather = w === 'none' ? '' : (WEATHER[w] || w);
            { const of = ident((p.slice(2).join('|').match(/\[of\]\s*([^|]*)/) || [])[1]); st.weatherSet = st.weather ? { turn: turn.n, late: st.afterUpkeep || turn.n === 0, by: of ? key(of) : null } : null; }
            push({ t: 'weather', weather: st.weather, from: (p.slice(2).join('|').match(/\[of\]\s*([^|]*)/) || [])[1] || '' });
            break;
          }
          case '-fieldstart': case '-fieldend': {
            const what = (p[1] || '').replace(/^move:\s*/, '');
            const on = cmd === '-fieldstart';
            if (what === 'Trick Room') { st.trickRoom = on; st.trLeft = on ? 5 : 0; }
            else if (/Terrain/.test(what)) {
              st.terrain = on ? what.replace(' Terrain', '') : '';
              const of = ident((p.slice(2).join('|').match(/\[of\]\s*([^|]*)/) || [])[1]);
              st.terrainSet = on ? { turn: turn.n, late: st.afterUpkeep || turn.n === 0, by: of ? key(of) : null } : null;
            }
            push({ t: 'field', what, on });
            break;
          }
          case '-sidestart': case '-sideend': {
            const side = (p[1] || '').slice(0, 2);
            const what = (p[2] || '').replace(/^move:\s*/, '');
            const on = cmd === '-sidestart';
            const k = { 'Tailwind': 'tailwind', 'Reflect': 'reflect', 'Light Screen': 'ls', 'Aurora Veil': 'veil' }[what];
            if (st.side[side] && k) st.side[side][k] = on;
            if (k === 'tailwind' && st.tw[side] !== undefined) st.tw[side] = on ? 4 : 0;
            else if (k && st.scr[side]) st.scr[side][k] = on ? 5 : 0;
            push({ t: 'side', side, what, on });
            break;
          }
          case 'upkeep': cur = null; st.afterUpkeep = true; push({ t: 'upkeep' }); break;
          case 'win': out.winner = p[1] || ''; break;
          case 'tie': out.winner = '(nerešeno)'; break;
          default: break;
        }
      } catch (e) {
        out.errors.push(`${raw.slice(0, 80)}: ${e.message}`);
      }
    }
    return out;
  }

  const nickOf = (k) => String(k || '').split(':').slice(1).join(':');

  // Mistake hints for side `me`. Categories follow replay-log.md.
  function hints(rp, me) {
    const opp = me === 'p1' ? 'p2' : 'p1';
    const H = [];
    const add = (turn, cat, text) => H.push({ turn, cat, text });
    const sp = (k) => (rp.mons[k] ? rp.mons[k].species : nickOf(k));
    for (const tn of rp.turns) {
      const ev = tn.events;
      // R1 Intimidate into Defiant/Competitive
      const myIntim = ev.filter((e) => e.t === 'ability' && e.side === me && e.ability === 'Intimidate');
      if (myIntim.length) {
        for (const e of ev) {
          if (e.t === 'boost' && e.side === opp && /Defiant|Competitive/.test(e.from) && e.n > 0) add(tn.n, 'informacija (OTS)', `Intimidate (${sp(myIntim[0].mon)}) u ${e.from.replace('ability: ', '')} (${sp(e.mon)}): ${/Defiant/.test(e.from) ? 'neto +1 Atk' : '-1 Atk, +2 SpA'} za njega`);
          if (e.t === 'ability' && e.side === opp && /Defiant|Competitive/.test(e.ability) && !ev.some((x) => x.t === 'boost' && x.mon === e.mon && /Defiant|Competitive/.test(x.from))) add(tn.n, 'informacija (OTS)', `Intimidate (${sp(myIntim[0].mon)}) aktivirao ${e.ability} (${sp(e.mon)})`);
        }
      }
      const myMoves = ev.filter((e) => e.t === 'move' && e.side === me);
      // R2 into Protect
      const blockedBy = {};
      for (const m of myMoves) for (const b of m.blocked) (blockedBy[b] = blockedBy[b] || []).push(m);
      for (const [b, ms] of Object.entries(blockedBy)) {
        const names = ms.map((m) => `${sp(m.mon)} ${m.move}`).join(' + ');
        const what = (ms[0].blockedBy || {})[b] || 'Protect';
        if (what === 'Wide Guard' || what === 'Quick Guard') { const t = `${names} blokiran ${what}-om`; if (!H.some((h) => h.turn === tn.n && h.text === t)) add(tn.n, 'informacija (OTS)', t); }
        else add(tn.n, 'predikcija', ms.length >= 2 ? `Dupli napad u ${what} (${sp(b)}): ${names}` : `${names} u ${what} (${sp(b)})`);
      }
      // R3 no target / failed
      for (const m of myMoves) {
        if (m.notarget) add(tn.n, 'pozicioniranje', `${sp(m.mon)} ${m.move} nije imao metu (meta već pala/otišla)`);
        if (m.immune.length) add(tn.n, 'računica', `${sp(m.mon)} ${m.move}: ${m.immune.map(sp).join(', ')} imun`);
        if (m.missed.length) add(tn.n, 'računica', `${sp(m.mon)} ${m.move} promašio (${m.missed.map(sp).join(', ')})`);
      }
      // R4/R5 my faints
      for (const f of ev.filter((e) => e.t === 'faint' && e.side === me)) {
        const by = f.byMove;
        const movedBefore = ev.some((e) => e.t === 'move' && e.mon === f.mon && ev.indexOf(e) < ev.indexOf(f));
        const switchedIn = ev.some((e) => e.t === 'switch' && e.mon === f.mon && ev.indexOf(e) < ev.indexOf(f));
        if (by && PRIORITY_MOVES.includes(by.move)) add(tn.n, 'pozicioniranje', `${sp(f.mon)} pao od priority napada (${sp(by.mon)} ${by.move})`);
        else if (tn.n > 0 && !movedBefore && !switchedIn) add(tn.n, tn.n === 1 ? 'lead' : 'pozicioniranje', `${sp(f.mon)} pao pre nego što se pomerio${by ? ` (${sp(by.mon)} ${by.move})` : ''}`);
        if (switchedIn && by) add(tn.n, 'pozicioniranje', `${sp(f.mon)} ušao i odmah pao (${sp(by.mon)} ${by.move})`);
      }
      // R6 switch-in took heavy damage
      for (const s of ev.filter((e) => e.t === 'switch' && e.side === me && !e.replacedFainted && tn.n > 0)) {
        let dmg = 0; const srcs = [];
        for (const m of ev.filter((e) => e.t === 'move' && e.side === opp && ev.indexOf(e) > ev.indexOf(s))) {
          for (const h of m.hits) if (h.mon === s.mon) { dmg += h.before - h.after; srcs.push(`${sp(m.mon)} ${m.move}`); }
        }
        if (dmg >= 50) add(tn.n, 'pozicioniranje', `${sp(s.mon)} ušao u ${Math.round(dmg)}% štete (${srcs.join(', ')})`);
      }
    }
    return H;
  }

  function summary(rp, me) {
    const opp = me === 'p1' ? 'p2' : 'p1';
    const mons = Object.values(rp.mons);
    const brought = (side) => mons.filter((m) => m.side === side && m.appeared != null).map((m) => m.species);
    const ko = (side) => mons.filter((m) => m.side === side && m.fainted != null).map((m) => `${m.species} (T${m.fainted})`);
    const left = (side) => mons.filter((m) => m.side === side && m.appeared != null && m.fainted == null).map((m) => `${m.species} ${Math.round(m.hp)}%`);
    const unused = mons.filter((m) => m.side === me && m.appeared != null).map((m) => {
      const sheet = (rp.sheets[me] || []).find((s) => s.nick === m.nick || s.species === m.nick || s.species === m.species.replace(/-Mega.*/, ''));
      return sheet ? { species: m.species, moveIds: sheet.moveIds.filter((id) => ![...m.movesUsed].some((u) => u.toLowerCase().replace(/[^a-z0-9]/g, '') === id.toLowerCase().replace(/[^a-z0-9]/g, ''))) } : null;
    }).filter((x) => x && x.moveIds.length);
    const sp = (k) => (rp.mons[k] ? rp.mons[k].species : k);
    return {
      me: rp.players[me] || me, opp: rp.players[opp] || opp, won: rp.winner ? rp.winner === rp.players[me] : null,
      leads: { me: (rp.leads[me] || []).map((n) => sp(`${me}:${n}`)), opp: (rp.leads[opp] || []).map((n) => sp(`${opp}:${n}`)) },
      brought: { me: brought(me), opp: brought(opp) }, ko: { me: ko(me), opp: ko(opp) }, left: { me: left(me), opp: left(opp) },
      turns: rp.turns.length - 1, unused,
    };
  }

  return { parse, parsePacked, hints, summary, ident, parseHp, PRIORITY_MOVES, nickOf, extractLog };
})();
// ==REPLAY END==
