// ---------- Pre-turn checklist (turn analysis + endgame trainer) ----------
const CL_INTIM_REACT = { 'Defiant': '+2 Atk', 'Competitive': '+2 SpA', 'Guard Dog': '+1 Atk umesto pada', 'Rattled': '+1 Spe', 'Contrary': '+1 Atk', 'Mirror Armor': 'vraća pad na Intimidatora', 'Clear Body': 'imun', 'White Smoke': 'imun', 'Full Metal Body': 'imun', 'Hyper Cutter': 'imun', 'Inner Focus': 'imun', 'Oblivious': 'imun', 'Own Tempo': 'imun', 'Scrappy': 'imun' };
const CL_ITEM_REACT = { 'White Herb': 'White Herb poništi pad (pa ga više nema)', 'Clear Amulet': 'imun (Clear Amulet)', 'Adrenaline Orb': '+1 Spe (Adrenaline Orb)' };
const CL_SPEED_AB = { 'Swift Swim': 'Rain', 'Chlorophyll': 'Sun', 'Sand Rush': 'Sand', 'Slush Rush': 'Snow' };
function clAbility(m) { return m.abOverride || (m.mega && m.megaForm ? m.megaForm.ability : m.ability); }
function clName(m) { return m.mega && m.megaForm ? m.megaForm.name : m.name; }
function clHasMove(m, name) { return (m.moves || []).some((x) => x.name === name); }
function clItem(m) { return m.itemGone || m.mega ? '' : (m.item || ''); }
function preTurnChecklist(st) {
  const items = []; // { cat, text, warn }
  const add = (cat, text, warn) => items.push({ cat, text, warn: !!warn });
  const act = (sd) => st.active[sd].map((k) => k && st.mons[k]).filter((m) => m && m.hp > 0);
  const bench = (sd) => (st.bench[sd] || []).map((k) => st.mons[k]).filter((m) => m && m.hp > 0);
  const who = (sd) => (sd === 'me' ? 'Ti' : 'Protivnik');
  const foe = (sd) => (sd === 'me' ? 'opp' : 'me');
  // 1. Mega
  for (const sd of ['me', 'opp']) {
    if (!st.sides[sd].canMega) { add('Mega', `${who(sd)}: Mega iskorišćena.`); continue; }
    const can = [...act(sd), ...bench(sd)].filter((m) => m.megaForm && !m.mega);
    if (!can.length) { add('Mega', `${who(sd)}: Mega nije iskorišćena, a nijedan dosad viđen Pokemon nema Mega Stone: proveri preview/OTS ko od ostalih može da megauje.`); continue; }
    add('Mega', `${who(sd)}: Mega još dostupna: ${can.map((m) => `${m.name}${act(sd).includes(m) ? ' (na terenu' : ' (pozadi'} → ${m.megaForm.name}, ${m.megaForm.ability})`).join(', ')}.`, sd === 'opp');
  }
  // 2. Fake Out
  for (const sd of ['me', 'opp']) {
    for (const m of act(sd)) if (clHasMove(m, 'Fake Out')) add('Fake Out', m.fakeOutOK ? `${who(sd)}: ${clName(m)} može Fake Out ovaj turn.` : `${who(sd)}: ${clName(m)} više nema Fake Out (nije prvi turn na terenu).`, m.fakeOutOK && sd === 'opp');
    for (const m of bench(sd)) if (clHasMove(m, 'Fake Out')) add('Fake Out', `${who(sd)}: ${m.name} pozadi ima Fake Out (ako uđe, preti sledeći turn).`);
  }
  // 3. Intimidate / switch-in abilities from the bench (and Mega abilities)
  for (const sd of ['me', 'opp']) {
    const swIns = bench(sd).map((m) => ({ m, ab: m.ability, how: 'ulazak' }));
    for (const m of act(sd)) if (m.megaForm && !m.mega && st.sides[sd].canMega) swIns.push({ m, ab: m.megaForm.ability, how: 'Mega' });
    for (const { m, ab, how } of swIns) {
      if (ab === 'Intimidate') {
        const reacts = act(foe(sd)).map((t) => {
          const a = clAbility(t), it = clItem(t);
          const r = CL_INTIM_REACT[a] ? `${a}: ${CL_INTIM_REACT[a]}` : CL_ITEM_REACT[it] || '-1 Atk';
          return `${clName(t)} ${r}`;
        });
        add('Ulasci', `${who(sd)}: ${m.name} (${how}) ima Intimidate → ${reacts.join('; ') || 'nema mete'}.`, reacts.some((r) => /\+|White Herb/.test(r)));
      }
      const AB_W = { 'Sand Stream': 'Sand', 'Drought': 'Sun', 'Drizzle': 'Rain', 'Snow Warning': 'Snow', 'Mega Sol': 'Sun', 'Orichalcum Pulse': 'Sun' };
      const AB_T = { 'Grassy Surge': 'Grassy', 'Psychic Surge': 'Psychic', 'Electric Surge': 'Electric', 'Misty Surge': 'Misty', 'Hadron Engine': 'Electric' };
      if (AB_W[ab] && AB_W[ab] !== st.weather) add('Vreme/teren', `${who(sd)}: ${m.name} (${how}) menja vreme u ${AB_W[ab]}${st.weather ? ` (sad ${st.weather})` : ''}.`, true);
      if (AB_T[ab] && AB_T[ab] !== st.terrain) add('Vreme/teren', `${who(sd)}: ${m.name} (${how}) menja teren u ${AB_T[ab]}${st.terrain ? ` (sad ${st.terrain})` : ''}.`, true);
    }
  }
  // 4. Field
  const fld = [];
  if (st.weather) fld.push(`${st.weather}${st.weatherLeft ? ` još ${st.weatherLeft}` : ''}`);
  if (st.terrain) fld.push(`${st.terrain} Terrain${st.terrainLeft ? ` još ${st.terrainLeft}` : ''}`);
  if (st.trLeft > 0) fld.push(`Trick Room još ${st.trLeft} (uklj. ovaj)`);
  for (const sd of ['me', 'opp']) {
    const s = st.sides[sd];
    if (s.tailwind > 0) fld.push(`Tailwind (${sd === 'me' ? 'ti' : 'on'}) još ${s.tailwind}`);
    for (const [k, n] of [['reflect', 'Reflect'], ['ls', 'Light Screen'], ['veil', 'Aurora Veil']]) if (s[k] > 0) fld.push(`${n} (${sd === 'me' ? 'ti' : 'on'}) još ${s[k]}`);
  }
  add('Teren', fld.length ? fld.join(' · ') : 'Ništa aktivno (bez vremena, terena, TR, Tailwinda, ekrana).');
  // TR setters / Tailwind users still around
  for (const sd of ['me', 'opp']) {
    const tr = [...act(sd), ...bench(sd)].filter((m) => clHasMove(m, 'Trick Room'));
    if (tr.length) add('Teren', `${who(sd)}: Trick Room ima ${tr.map((m) => clName(m) + (act(sd).includes(m) ? '' : ' (pozadi)')).join(', ')}${st.trLeft > 0 ? ' (može da ga ugasi ponovnim korišćenjem)' : ''}.`, sd === 'opp');
    const tw = [...act(sd), ...bench(sd)].filter((m) => clHasMove(m, 'Tailwind'));
    if (tw.length && !(st.sides[sd].tailwind > 0)) add('Teren', `${who(sd)}: Tailwind ima ${tw.map((m) => clName(m) + (act(sd).includes(m) ? '' : ' (pozadi)')).join(', ')}.`);
  }
  // 5. Speed order of the actives
  const sp = [...act('me'), ...act('opp')].map((m) => {
    const now = S.speedOf(st, m);
    const notes = [];
    const a = clAbility(m);
    if (st.sides[m.side].tailwind > 0) notes.push('Tailwind');
    if (m.status === 'par') notes.push('par');
    if (m.boosts && m.boosts.spe) notes.push(`${m.boosts.spe > 0 ? '+' : ''}${m.boosts.spe} Spe`);
    if (a === 'Unburden' && m.itemGone) notes.push('Unburden');
    if (CL_SPEED_AB[a] && CL_SPEED_AB[a] === st.weather) notes.push(a);
    if (clItem(m) === 'Choice Scarf') notes.push('Scarf');
    let afterMega = null;
    if (m.megaForm && !m.mega && st.sides[m.side].canMega) afterMega = S.speedOf(st, { ...m, mega: true });
    return { m, now, notes, afterMega };
  });
  const tr = st.trLeft > 0;
  sp.sort((x, y) => (tr ? x.now - y.now : y.now - x.now));
  add('Brzina', `${tr ? 'Trick Room (sporiji prvi): ' : ''}${sp.map((x) => `${x.m.side === 'me' ? '<b>' : ''}${esc(clName(x.m))} ${x.now}${x.notes.length ? ' (' + esc(x.notes.join(', ')) + ')' : ''}${x.afterMega != null && x.afterMega !== x.now ? ` → ${x.afterMega} posle Mege` : ''}${x.m.side === 'me' ? '</b>' : ''}`).join(' > ')}`);
  const ties = sp.filter((x, i) => i && sp[i - 1].now === x.now && sp[i - 1].m.side !== x.m.side);
  if (ties.length) add('Brzina', `Speed tie: ${ties.map((x) => clName(x.m)).join(', ')} (50/50).`, true);
  // 6. Locks, Protect, items, volatiles
  for (const m of [...act('me'), ...act('opp')]) {
    const it = clItem(m), side = m.side === 'me' ? 'tvoj' : 'njegov';
    if (/^Choice /.test(it) && m.choiceLock) add('Stanje', `${clName(m)} (${side}) je zaključan na ${m.choiceLock} (${it}).`, m.side === 'me');
    if (m.protectedLast) add('Stanje', `${clName(m)} (${side}) je koristio Protect prošli turn: drugi uzastopni uspeva samo 1/3.`, true);
    if (it === 'Focus Sash' && m.hp >= 100) add('Stanje', `${clName(m)} (${side}): Focus Sash netaknut (preživi jedan udarac na 1 HP).`, m.side === 'opp');
    if (it === 'White Herb') add('Stanje', `${clName(m)} (${side}): White Herb još tu.`);
    if (m.side === 'opp' && it && /Berry$/.test(it) && m.hp >= 50) add('Stanje', `${clName(m)}: ${it} još tu.`);
    const v = volTxt(m);
    if (v.length) add('Stanje', `${clName(m)} (${side}): ${v.join(', ')}.`);
    if (m.status && m.status !== 'par') add('Stanje', `${clName(m)} (${side}): status ${m.status}${m.status === 'slp' ? ` (pokušaja buđenja: ${m.slpAttempts || 0})` : ''}.`);
  }
  return items;
}
function checklistHtml(st, opts = {}) {
  let items;
  try { items = preTurnChecklist(st); } catch (e) { return `<p class="small warn">Checklista nije uspela: ${esc(String(e.message || e))}</p>`; }
  const cats = {};
  for (const it of items) (cats[it.cat] = cats[it.cat] || []).push(it);
  const body = Object.entries(cats).map(([c, xs]) => `<div class="small"><b>${esc(c)}</b><ul style="margin:2px 0 4px">${xs.map((x) => `<li${x.warn ? ' class="warn"' : ''}>${x.cat === 'Brzina' && !/Speed tie/.test(x.text) ? x.text : esc(x.text)}</li>`).join('')}</ul></div>`).join('');
  return `<details class="panel" ${opts.open ? 'open' : ''} style="margin:8px 0"><summary><b>Checklista pre poteza</b> <span class="small muted">${opts.hint || ''}</span></summary>${body}</details>`;
}
