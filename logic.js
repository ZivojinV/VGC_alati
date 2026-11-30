// ==LOGIC START==
// Pure logic: no DOM, no libraries. Tested in node (test.mjs).
const L = (() => {
  const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
  const STAT_ALIASES = { hp: 'hp', atk: 'atk', def: 'def', spa: 'spa', spd: 'spd', spe: 'spe' };
  const NATURES = {
    Hardy: [], Docile: [], Serious: [], Bashful: [], Quirky: [],
    Lonely: ['atk', 'def'], Brave: ['atk', 'spe'], Adamant: ['atk', 'spa'], Naughty: ['atk', 'spd'],
    Bold: ['def', 'atk'], Relaxed: ['def', 'spe'], Impish: ['def', 'spa'], Lax: ['def', 'spd'],
    Timid: ['spe', 'atk'], Hasty: ['spe', 'def'], Jolly: ['spe', 'spa'], Naive: ['spe', 'spd'],
    Modest: ['spa', 'atk'], Mild: ['spa', 'def'], Quiet: ['spa', 'spe'], Rash: ['spa', 'spd'],
    Calm: ['spd', 'atk'], Gentle: ['spd', 'def'], Sassy: ['spd', 'spe'], Careful: ['spd', 'spa'],
  };
  const toID = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  function natureMult(nature, stat) {
    const n = NATURES[nature];
    if (!n || !n.length) return 1;
    if (n[0] === stat) return 1.1;
    if (n[1] === stat) return 0.9;
    return 1;
  }

  // Champions: level 50, IV 31, stat points (SP) 0-32 per stat, 66 total. Each SP = +1 stat.
  // Exact EV equivalent at Lv50/IV31: 0 SP = 0 EV, n SP = 8n-4 EV.
  const spToEv = (sp) => (sp > 0 ? 8 * sp - 4 : 0);
  const evToSp = (ev) => (ev >= 4 ? Math.min(32, Math.floor((ev - 4) / 8) + 1) : 0);

  function calcStat(stat, base, sp, nature) {
    if (stat === 'hp') return base === 1 ? 1 : base + 75 + sp;
    return Math.floor((base + 20 + sp) * natureMult(nature, stat));
  }

  // ---------- Showdown export parser ----------
  function parseStatLine(str) {
    const out = {};
    for (const part of str.split('/')) {
      const m = part.trim().match(/^(\d+)\s+([A-Za-z]+)$/);
      if (!m) continue;
      const key = { hp: 'hp', atk: 'atk', def: 'def', spa: 'spa', spd: 'spd', spe: 'spe' }[m[2].toLowerCase()];
      if (key) out[key] = parseInt(m[1], 10);
    }
    return out;
  }

  function parseHeader(line) {
    let item = '';
    let head = line;
    const at = line.lastIndexOf(' @ ');
    if (at >= 0) { item = line.slice(at + 3).trim(); head = line.slice(0, at).trim(); }
    let gender = '';
    const g = head.match(/\s\((M|F)\)$/);
    if (g) { gender = g[1]; head = head.slice(0, g.index).trim(); }
    let nickname = '';
    let species = head;
    const p = head.match(/^(.*)\s\(([^()]+)\)$/);
    if (p) { nickname = p[1].trim(); species = p[2].trim(); }
    // Champions/OTS forms like "Basculegion [Female]" / "Sinistcha [Unremarkable Form]"
    species = species.replace(/\s*\[Female\]/i, '-F').replace(/\s*\[Male\]/i, '').replace(/\s*\[[^\]]*\]/g, '').trim();
    return { nickname, species, item, gender };
  }

  function parseSets(text) {
    const blocks = String(text || '').replace(/\r/g, '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
    const sets = [];
    for (const block of blocks) {
      const lines = block.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && !l.startsWith('==='));
      if (!lines.length) continue;
      const h = parseHeader(lines[0]);
      const set = {
        ...h, ability: '', nature: '', level: 50, moves: [], rawStats: null, statUnit: null, sp: null, notes: [],
      };
      for (const line of lines.slice(1)) {
        let m;
        if ((m = line.match(/^Ability:\s*(.+)$/i))) set.ability = m[1].trim();
        else if ((m = line.match(/^Level:\s*(\d+)/i))) set.level = parseInt(m[1], 10);
        else if ((m = line.match(/^(EVs|SPs|Stat Points):\s*(.+)$/i))) set.rawStats = parseStatLine(m[2]);
        else if ((m = line.match(/^([A-Za-z]+) Nature/))) set.nature = m[1];
        else if ((m = line.match(/^[-~]\s*(.+)$/))) set.moves.push(m[1].replace(/\s*\[.*\]$/, '').trim());
        else if ((m = line.match(/^Note:\s*(.+)$/i))) set.notes.push(m[1].trim());
      }
      if (set.rawStats) {
        const vals = STATS.map((s) => set.rawStats[s] || 0);
        const total = vals.reduce((a, b) => a + b, 0);
        const isSp = vals.every((v) => v <= 32) && total <= 66;
        set.statUnit = isSp ? 'sp' : 'ev';
        set.sp = {};
        for (const s of STATS) set.sp[s] = isSp ? (set.rawStats[s] || 0) : evToSp(set.rawStats[s] || 0);
      }
      sets.push(set);
    }
    return sets;
  }

  function spTotal(sp) { return STATS.reduce((a, s) => a + (sp ? sp[s] || 0 : 0), 0); }

  function exportSet(set) {
    const lines = [];
    lines.push(`${set.nickname ? set.nickname + ' (' + set.species + ')' : set.species}${set.gender ? ' (' + set.gender + ')' : ''}${set.item ? ' @ ' + set.item : ''}`);
    if (set.ability) lines.push(`Ability: ${set.ability}`);
    if (set.sp) lines.push('EVs: ' + STATS.filter((s) => set.sp[s]).map((s) => `${set.sp[s]} ${{ hp: 'HP', atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe' }[s]}`).join(' / '));
    if (set.nature) lines.push(`${set.nature} Nature`);
    for (const mv of set.moves) lines.push(`- ${mv}`);
    return lines.join('\n');
  }

  // ---------- Spread assumptions for opponents ----------
  // mode 'popular': the set's own SP if given, else standard (2 HP / 32 attacking stats / 32 Spe or HP).
  // 'worst-off': opponent attacking: 32 Atk + 32 SpA (+2 HP). Legal (66).
  // 'worst-def-phys' / 'worst-def-spec': opponent defending: 32 HP + 32 Def/SpD + 2 other.
  // optional hook: tournament-style spread computed by the app (survive the strongest common hit)
  let tbHook = null;
  function setTbHook(f) { tbHook = f; }
  function assumeSp(set, mode, cats) {
    if (mode === 'popular' && set.sp && spTotal(set.sp) > 0) return { ...set.sp };
    if (mode === 'popular' && tbHook) { const t = tbHook(set); if (t) return { ...t }; }
    const sp = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 };
    if (mode === 'worst-off') { sp.atk = 32; sp.spa = 32; sp.hp = 2; return sp; }
    if (mode === 'worst-def-phys') { sp.hp = 32; sp.def = 32; sp.spd = 2; return sp; }
    if (mode === 'worst-def-spec') { sp.hp = 32; sp.spd = 32; sp.def = 2; return sp; }
    // standard popular guess
    const phys = cats && cats.physical; const spec = cats && cats.special;
    // support / Trick Room setters are bulky in tournament play (e.g. Farigiraf, Incineroar), not offensive
    const SUPPORT = ['Trick Room', 'Follow Me', 'Rage Powder', 'Tailwind', 'Helping Hand', 'Spore', 'Sleep Powder', 'Wide Guard', 'Aurora Veil', 'Reflect', 'Light Screen', 'Fake Out', 'Parting Shot', 'Will-O-Wisp', 'Thunder Wave', 'Snarl', 'Instruct', 'After You', 'Taunt', 'Encore', 'Haze', 'Yawn', 'Ally Switch', 'Quick Guard'];
    const nSup = (set.moves || []).filter((m) => SUPPORT.includes(m)).length;
    const keySetter = (set.moves || []).some((m) => ['Trick Room', 'Follow Me', 'Rage Powder'].includes(m));
    const attacks = cats && cats.attacks != null ? cats.attacks : 4;
    if (nSup >= 2 || (keySetter && attacks <= 2)) { sp.hp = 32; sp.def = 17; sp.spd = 17; return sp; }
    const n = NATURES[set.nature] || [];
    const slowNature = n[1] === 'spe';
    if (!phys && !spec) { sp.hp = 32; sp.def = 17; sp.spd = 17; return sp; }
    // Fake Out alone doesn't make a special attacker mixed (Raichu: Fake Out + Zap Cannon / Focus Blast).
    // Mixed sets: the nature decides (+Atk/−SpA → physical, +SpA/−Atk → special), otherwise split.
    let usePhys = phys && !(cats && cats.physOnlyFakeOut && spec), useSpec = spec;
    if (usePhys && useSpec) {
      if (n[0] === 'spa' || n[1] === 'atk') usePhys = false;
      else if (n[0] === 'atk' || n[1] === 'spa') useSpec = false;
    }
    if (usePhys && useSpec) { sp.atk = 16; sp.spa = 16; } else if (usePhys) sp.atk = 32; else sp.spa = 32;
    if (slowNature) { sp.hp = 32; sp.def = 2; } else { sp.spe = 32; sp.hp = 2; }
    return sp;
  }

  // ---------- Speed ----------
  // Game-style modifier chain (4096 base, round half down).
  const pokeRound = (x) => (x % 1 > 0.5 ? Math.ceil(x) : Math.floor(x));
  function chainMods(mods) {
    let c = 4096;
    for (const m of mods) c = (c * Math.round(m * 4096) + 2048) >> 12;
    return c;
  }
  const SPEED_WEATHER_ABIL = { 'Sand Rush': 'Sand', 'Swift Swim': 'Rain', 'Chlorophyll': 'Sun', 'Slush Rush': 'Snow' };
  // opts: {weather, tailwind, unburden, paralyzed, stage}
  function finalSpeed(stat, ability, item, opts) {
    const o = opts || {};
    let s = stat;
    const st = o.stage || 0;
    if (st) s = Math.floor(s * (st > 0 ? (2 + st) / 2 : 2 / (2 - st)));
    const mods = [];
    if (SPEED_WEATHER_ABIL[ability] && SPEED_WEATHER_ABIL[ability] === o.weather) mods.push(2);
    if (ability === 'Unburden' && o.unburden) mods.push(2);
    if (item === 'Choice Scarf') mods.push(1.5);
    if (o.tailwind) mods.push(2);
    if (mods.length) s = pokeRound((s * chainMods(mods)) / 4096);
    if (o.paralyzed) s = Math.floor(s / 2);
    return s;
  }

  // ---------- Threat flags (data in, strings out) ----------
  const RESIST_BERRIES = {
    'Chople Berry': 'Fighting', 'Occa Berry': 'Fire', 'Passho Berry': 'Water', 'Wacan Berry': 'Electric',
    'Rindo Berry': 'Grass', 'Yache Berry': 'Ice', 'Kebia Berry': 'Poison', 'Shuca Berry': 'Ground',
    'Coba Berry': 'Flying', 'Payapa Berry': 'Psychic', 'Tanga Berry': 'Bug', 'Charti Berry': 'Rock',
    'Kasib Berry': 'Ghost', 'Haban Berry': 'Dragon', 'Colbur Berry': 'Dark', 'Babiri Berry': 'Steel',
    'Roseli Berry': 'Fairy', 'Chilan Berry': 'Normal',
  };
  const ABSORB = {
    'Storm Drain': 'Water', 'Water Absorb': 'Water', 'Dry Skin': 'Water', 'Lightning Rod': 'Electric',
    'Volt Absorb': 'Electric', 'Motor Drive': 'Electric', 'Flash Fire': 'Fire', 'Well-Baked Body': 'Fire',
    'Sap Sipper': 'Grass', 'Levitate': 'Ground', 'Earth Eater': 'Ground', 'Eelevate': 'Ground',
  };
  const INTIM_BLOCK = ['Clear Body', 'White Smoke', 'Full Metal Body', 'Hyper Cutter', 'Inner Focus', 'Oblivious', 'Own Tempo', 'Scrappy', 'Mirror Armor'];
  const MOVE_FLAGS = {
    'Fake Out': ['Fake Out', 'flinch T1: Protect ili Psychic Terrain / Armor Tail'],
    'Tailwind': ['Tailwind', 'brzina ×2 na 4 turna'],
    'Trick Room': ['Trick Room', 'spori idu prvi 5 turnova'],
    'Follow Me': ['Redirekcija', 'Follow Me vuče single-target napade'],
    'Rage Powder': ['Redirekcija', 'Rage Powder (Grass tipovi i Safety Goggles imuni)'],
    'Wide Guard': ['Wide Guard', 'blokira spread napade (Rock Slide, EQ, Hyper Voice...)'],
    'Quick Guard': ['Quick Guard', 'blokira priority'],
    'Sucker Punch': ['Sucker Punch', 'priority ako napadaš'],
    'Extreme Speed': ['Priority', 'Extreme Speed +2'],
    'Aqua Jet': ['Priority', 'Aqua Jet'],
    'Grassy Glide': ['Priority', 'Grassy Glide u Grassy Terrain'],
    'Quick Attack': ['Priority', 'Quick Attack'],
    'Encore': ['Encore', 'kazni Protect/setup'],
    'Perish Song': ['Perish Song', 'pazi na trap (Shadow Tag)'],
    'Spore': ['Sleep', 'Spore'], 'Sleep Powder': ['Sleep', 'Sleep Powder (Grass/Safety Goggles imuni)'], 'Yawn': ['Sleep', 'Yawn (zaspi na kraju sledećeg turna, switch ga skida)'], 'Hypnosis': ['Sleep', 'Hypnosis (60%)'], 'Sing': ['Sleep', 'Sing (55%)'], 'Lovely Kiss': ['Sleep', 'Lovely Kiss (75%)'],
    'Icy Wind': ['Speed control', 'Icy Wind -1 Spe'], 'Electroweb': ['Speed control', 'Electroweb -1 Spe'],
    'Rock Tomb': ['Speed control', 'Rock Tomb -1 Spe'], 'Thunder Wave': ['Speed control', 'Thunder Wave'],
    'Parting Shot': ['Pivot', 'Parting Shot -1 Atk/SpA'], 'U-turn': ['Pivot', 'U-turn'], 'Flip Turn': ['Pivot', 'Flip Turn'],
    'Taunt': ['Taunt', 'blokira tvoje status moveove (TR, Tailwind, Trick...)'],
    'Imprison': ['Imprison', 'blokira zajedničke moveove (Protect, TR)'],
    'Helping Hand': ['Helping Hand', '×1.5 partneru'],
    'Aurora Veil': ['Screens', 'Aurora Veil (samo u snow)'], 'Reflect': ['Screens', 'Reflect'], 'Light Screen': ['Screens', 'Light Screen'],
    'Snarl': ['SpA drop', 'Snarl -1 SpA spread'],
    'Haze': ['Haze', 'briše boostove'], 'Clear Smog': ['Haze', 'Clear Smog'],
    'Ally Switch': ['Ally Switch', 'menja pozicije'],
    'Last Respects': ['Last Respects', '+50 BP po palom savezniku'],
    'Coaching': ['Coaching', '+1 Atk/Def partneru'],
    'Trick': ['Trick', 'može ti dati Choice item'],
    'Will-O-Wisp': ['Burn', 'Will-O-Wisp'],
    'Nasty Plot': ['Setup', 'Nasty Plot +2 SpA'], 'Swords Dance': ['Setup', 'Swords Dance'], 'Dragon Dance': ['Setup', 'Dragon Dance'],
    'Calm Mind': ['Setup', 'Calm Mind'], 'Quiver Dance': ['Setup', 'Quiver Dance'],
  };
  const ITEM_FLAGS = {
    'Focus Sash': 'Focus Sash: OHKO ne prolazi iz punog HP-a (spread/multi-hit, sand chip ga skida)',
    'Choice Scarf': 'Choice Scarf: brzina ×1.5, zaključan u jedan move',
    'Choice Band': 'Choice Band: Atk ×1.5, zaključan', 'Choice Specs': 'Choice Specs: SpA ×1.5, zaključan',
    'Safety Goggles': 'Safety Goggles: imun na sand/powder (Spore, Rage Powder)',
    'Covert Cloak': 'Covert Cloak: imun na sekundarne efekte (flinch, Icy Wind drop...)',
    'Clear Amulet': 'Clear Amulet: Intimidate/stat dropovi ne rade',
    'Weakness Policy': 'Weakness Policy: ne udaraj ga super-effective bez KO-a',
    'Assault Vest': 'Assault Vest: SpD ×1.5', 'Rocky Helmet': 'Rocky Helmet: kontakt boli',
    'White Herb': 'White Herb: poništi drop jednom (CC Def/SpD)',
    'Eject Button': 'Eject Button', 'Eject Pack': 'Eject Pack', 'Booster Energy': 'Booster Energy',
    'Life Orb': 'Life Orb: ×1.3, gubi 10% po napadu', 'Sitrus Berry': 'Sitrus Berry: +25% ispod 50%',
    'Mental Herb': 'Mental Herb: jednom ignoriše Taunt/Encore',
  };
  const WEATHER_SETTERS = { 'Drought': 'Sun', 'Drizzle': 'Rain', 'Sand Stream': 'Sand', 'Snow Warning': 'Snow', 'Orichalcum Pulse': 'Sun', 'Mega Sol': 'Sun (samo za njegove napade)' };

  // opp: {species, ability, item, moves, types, moveTypes{move:type}}; mine: list of same shape (+ moveTypes)
  function threatFlags(opp, mine) {
    const flags = [];
    const add = (sev, text) => flags.push({ sev, text });
    const myAbils = new Set(mine.flatMap((m) => [m.ability, m.baseAbility].filter(Boolean)));
    const myWeather = mine.map((m) => WEATHER_SETTERS[m.ability] || WEATHER_SETTERS[m.baseAbility]).filter(Boolean);

    if (['Defiant', 'Competitive'].includes(opp.ability) && myAbils.has('Intimidate')) add(3, `${opp.ability}: NE ulazi Intimidate-om u njega (dobija +2)`);
    if (opp.ability === 'Guard Dog' && myAbils.has('Intimidate')) add(2, 'Guard Dog: Intimidate mu daje +1 Atk');
    if ((INTIM_BLOCK.includes(opp.ability) || opp.item === 'Clear Amulet') && myAbils.has('Intimidate')) add(1, `Intimidate ne radi na njega (${opp.item === 'Clear Amulet' ? 'Clear Amulet' : opp.ability})`);
    if (opp.ability === 'Intimidate') add(2, 'Intimidate: tvoji fizički napadači -1 Atk' + (myAbils.has('Defiant') || myAbils.has('Competitive') ? ' (tvoj Defiant/Competitive profitira)' : ''));
    if (opp.ability === 'Prankster') add(2, 'Prankster: status moveovi idu prvi (+1)' + (opp.moves.some((m) => ['Tailwind', 'Encore', 'Taunt'].includes(m)) ? ': ' + opp.moves.filter((m) => ['Tailwind', 'Encore', 'Taunt', 'Reflect', 'Light Screen', 'Fake Tears'].includes(m)).join(', ') : ''));
    if (opp.ability === 'Unburden') add(2, 'Unburden: brzina ×2 kad potroši item');
    if (opp.ability === 'Good as Gold') add(2, 'Good as Gold: imun na tvoje status moveove (Trick, Taunt, Encore...)');
    if (['Armor Tail', 'Queenly Majesty', 'Dazzling'].includes(opp.ability)) add(2, `${opp.ability}: blokira priority (Fake Out, Sucker Punch...) na njihovu stranu`);
    if (opp.ability === 'Psychic Surge') add(1, 'Psychic Surge: nema priority na grounded mete, Expanding Force pojačan');
    if (opp.ability === 'Shadow Tag') add(3, 'Shadow Tag: ne možeš da switchuješ (pazi Perish Song)');
    if (opp.ability === 'Friend Guard') add(1, 'Friend Guard: partner prima 25% manje');
    if (WEATHER_SETTERS[opp.ability]) {
      const w = WEATHER_SETTERS[opp.ability];
      add(myWeather.length ? 3 : 1, `Weather: postavlja ${w}` + (myWeather.length ? ` (rat vremena sa tvojim ${myWeather.join('/')}: poslednji koji uđe pobeđuje)` : ''));
    }
    if (ABSORB[opp.ability]) {
      const t = ABSORB[opp.ability];
      const hit = mine.flatMap((m) => m.moves.filter((mv) => (m.moveTypes || {})[mv] === t).map((mv) => `${m.species} ${mv}`));
      add(hit.length ? 3 : 1, `${opp.ability}: imun na ${t}` + (hit.length ? ` (tvoji: ${hit.join(', ')})` : ''));
    }
    if (RESIST_BERRIES[opp.item]) {
      const t = RESIST_BERRIES[opp.item];
      const hit = mine.flatMap((m) => m.moves.filter((mv) => (m.moveTypes || {})[mv] === t).map((mv) => `${m.species} ${mv}`));
      add(hit.length ? 3 : 1, `${opp.item}: prvi ${t} napad ×0.5` + (hit.length ? ` (tvoji: ${hit.join(', ')})` : ''));
    }
    if (ITEM_FLAGS[opp.item]) add(['Focus Sash', 'Choice Scarf', 'Weakness Policy', 'Clear Amulet', 'Covert Cloak', 'Safety Goggles'].includes(opp.item) ? 2 : 1, ITEM_FLAGS[opp.item]);
    for (const mv of opp.moves) {
      const f = MOVE_FLAGS[mv];
      if (!f) continue;
      const sev = ['Fake Out', 'Tailwind', 'Trick Room', 'Follow Me', 'Rage Powder', 'Wide Guard', 'Sucker Punch', 'Perish Song', 'Spore', 'Hypnosis', 'Sleep Powder', 'Yawn'].includes(mv) ? 2 : 1;
      add(sev, `${mv}: ${f[1]}`);
    }
    // Wide Guard vs my spread moves
    if (opp.moves.includes('Wide Guard')) {
      const spreads = mine.flatMap((m) => (m.spreadMoves || []).map((mv) => `${m.species} ${mv}`));
      if (spreads.length) add(3, `Wide Guard blokira tvoje: ${spreads.join(', ')}`);
    }
    return flags.sort((a, b) => b.sev - a.sev);
  }

  function teamFlags(opps) {
    const out = [];
    const count = (pred) => opps.filter(pred).length;
    const tr = opps.filter((o) => o.moves.includes('Trick Room')).map((o) => o.species);
    const tw = opps.filter((o) => o.moves.includes('Tailwind')).map((o) => o.species);
    const fo = opps.filter((o) => o.moves.includes('Fake Out')).map((o) => o.species);
    const red = opps.filter((o) => o.moves.includes('Follow Me') || o.moves.includes('Rage Powder')).map((o) => o.species);
    const megas = opps.filter((o) => o.isMega).map((o) => o.species);
    const w = opps.map((o) => WEATHER_SETTERS[o.ability] && `${WEATHER_SETTERS[o.ability]} (${o.species})`).filter(Boolean);
    if (tr.length) out.push(`Trick Room: ${tr.join(', ')}${tr.length >= 2 ? ' → verovatno hard TR' : ''}`);
    if (tw.length) out.push(`Tailwind: ${tw.join(', ')}`);
    if (fo.length) out.push(`Fake Out: ${fo.join(', ')}`);
    if (red.length) out.push(`Redirekcija: ${red.join(', ')}`);
    if (w.length) out.push(`Weather: ${w.join(', ')}`);
    if (megas.length) out.push(`Mega opcije: ${megas.join(', ')} (samo jedna po partiji)`);
    if (count((o) => o.ability === 'Intimidate')) out.push(`Intimidate: ${opps.filter((o) => o.ability === 'Intimidate').map((o) => o.species).join(', ')}`);
    return out;
  }

  function koClass(minPct, maxPct) {
    if (minPct >= 100) return 'ko1';
    if (maxPct >= 100) return 'ko1p';
    if (minPct >= 50) return 'ko2';
    if (maxPct >= 50) return 'ko2p';
    if (maxPct > 0) return 'chip';
    return 'none';
  }

  return {
    STATS, NATURES, toID, natureMult, spToEv, evToSp, calcStat, parseSets, exportSet, spTotal, assumeSp, setTbHook,
    finalSpeed, chainMods, pokeRound, threatFlags, teamFlags, koClass, RESIST_BERRIES, WEATHER_SETTERS,
  };
})();
// ==LOGIC END==
