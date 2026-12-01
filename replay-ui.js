// ---------- Replay ----------
let lastReplay = null;
const baseName = (n) => String(n || '').replace(/-Mega.*$/, '');
function packedToSet(sh) {
  const sp = getSpecies(sh.species);
  const it = sh.itemId ? Dex.items.get(sh.itemId) : null;
  const ab = sh.abilityId ? Dex.abilities.get(sh.abilityId) : null;
  const set = {
    nickname: '', species: sp && sp.exists ? sp.name : sh.species, item: it && it.exists ? it.name : (sh.itemId || ''),
    ability: ab && ab.exists ? ab.name : (sh.abilityId || ''), nature: sh.nature || '', level: 50, gender: sh.gender || '',
    moves: sh.moveIds.map((id) => { const m = Dex.moves.get(id); return m && m.exists ? m.name : id; }), sp: null, statUnit: null, notes: [],
  };
  if (sh.evs) {
    const vals = L.STATS.map((s) => sh.evs[s] || 0);
    const isSp = vals.every((v) => v <= 32) && vals.reduce((a, b) => a + b, 0) <= 66;
    set.statUnit = isSp ? 'sp' : 'ev';
    set.sp = {}; L.STATS.forEach((s) => { set.sp[s] = isSp ? (sh.evs[s] || 0) : L.evToSp(sh.evs[s] || 0); });
  }
  return set;
}
// Find the set used for a mon in the replay: my team tab (exact) > OTS sheet > meta set (opponent only)
function replaySetFor(rp, mon, me, opts) {
  const isMe = mon.side === me && !(opts && opts.noTeam);
  const b = baseName(mon.species);
  if (isMe) {
    const t = team.find((i) => i.ok && (baseName(i.species.name) === b || i.species.baseSpecies === b));
    if (t) return { set: t.set, source: 'tim', known: true };
  }
  const sh = (rp.sheets[mon.side] || []).find((s) => s.nick === mon.nick || baseName((getSpecies(s.species) || {}).name || s.species) === b);
  if (sh) { const set = packedToSet(sh); return { set, source: 'OTS', known: !!set.sp }; }
  if (mon.side !== me || (opts && opts.noTeam)) {
    const m = meta.find((i) => i.ok && (baseName(i.species.name) === b || i.species.baseSpecies === b));
    if (m) return { set: { ...m.set, sp: null }, source: 'meta set', known: false };
  }
  return null;
}
const infoCache = new Map();
function infoFor(set, mega) {
  const k = JSON.stringify([set.species, set.item, set.ability, set.nature, set.moves, mega]);
  if (!infoCache.has(k)) infoCache.set(k, resolveSet(set, { noMega: !mega }));
  return infoCache.get(k);
}
function replayCond(ev, defSide) {
  const sd = ev.ctx.side[defSide] || {};
  return {
    weather: ev.ctx.weather, terrain: ev.ctx.terrain, hh: ev.atk.hh, crit: false, fainted: 0,
    reflect: !!sd.reflect, ls: !!sd.ls, veil: !!sd.veil, fg: false, single: !(ev.spread && ev.spread.length > 1),
  };
}
const TOL = 1.5;
function spWith(base, stats) { const sp = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }; return Object.assign(sp, base || {}, stats); }
function damageChecks(rp, me) {
  const rows = [];
  for (const tn of rp.turns) for (const ev of tn.events) {
    if (ev.t !== 'move' || !ev.hits.length) continue;
    const d = Dex.moves.get(ev.move);
    if (!d || !d.exists || d.category === 'Status') continue;
    const aMon = rp.mons[ev.mon];
    const aSrc = replaySetFor(rp, aMon, me);
    if (!aSrc) continue;
    const aInfo = infoFor(aSrc.set, ev.atk.mega);
    if (!aInfo.ok) continue;
    const phys = d.category === 'Physical';
    const aStat = phys ? 'atk' : 'spa', dStat = phys ? 'def' : 'spd';
    for (const h of ev.hits) {
      const dMon = rp.mons[h.mon];
      if (!dMon || dMon.side === aMon.side) continue;
      const dSrc = replaySetFor(rp, dMon, me);
      if (!dSrc) continue;
      const dInfo = infoFor(dSrc.set, h.mega);
      if (!dInfo.ok) continue;
      const cond = { ...replayCond(ev, dMon.side), crit: h.crit };
      const obs = h.before - h.after;
      const ko = h.after === 0;
      const base = { atkInfo: aInfo, defInfo: dInfo, moveName: d.name, cond, aBoosts: { atk: ev.atk.boosts.atk || 0, spa: ev.atk.boosts.spa || 0 }, aStatus: ev.atk.status === 'brn' ? 'brn' : '', dBoosts: { def: h.boosts.def || 0, spd: h.boosts.spd || 0 } };
      const tol = h.exact ? 0.7 : TOL;
      const fits = (r) => r && !r.error && (ko ? r.maxPct >= obs - tol : (obs >= r.minPct - tol && obs <= r.maxPct + tol));
      const fmt = (r) => (r && !r.error ? `${r.minPct.toFixed(1)}–${r.maxPct.toFixed(1)}%` : (r && r.error) || '–');
      let range = '', verdict = '', cls = '', infer = null;
      if (aSrc.known && dSrc.known) {
        const r = calcWith({ ...base, aSp: aSrc.set.sp, dSp: dSrc.set.sp });
        range = fmt(r);
        if (!r || r.error) { verdict = 'calc greška'; cls = 'bad'; } else if (fits(r)) verdict = 'u skladu';
        else { verdict = obs > r.maxPct ? 'jače od calc-a: crit, boost ili efekat koji log ne pokazuje?' : 'slabije od calc-a: Intimidate, screen ili Friend Guard koji nije uračunat?'; cls = 'warn'; }
      } else if (!aSrc.known && dSrc.known) {
        // opponent attacked me: infer their attacking investment
        const res = []; for (let x = 0; x <= 32; x += 4) res.push([x, calcWith({ ...base, aSp: spWith(null, { [aStat]: x }), dSp: dSrc.set.sp })]);
        range = `0 SP: ${fmt(res[0][1])} · 32 SP: ${fmt(res[res.length - 1][1])}`;
        const ok = res.filter(([, r]) => fits(r)).map(([x]) => x);
        if (ok.length && ok.length < res.length) infer = { mon: aMon.key, kind: 'atk', stat: aStat, ok };
        if (res.every(([, r]) => !r || r.error)) { verdict = 'calc greška'; cls = 'bad'; } else if (ko) verdict = ok.length ? `KO; u skladu sa ${ok[0]}+ SP u ${aStat === 'atk' ? 'Atk' : 'SpA'}` : 'KO jači od calc-a (crit/boost?)';
        else if (ok.length) verdict = `${aStat === 'atk' ? 'Atk' : 'SpA'} ulaganje ≈ ${ok[0]}–${ok[ok.length - 1]} SP`;
        else { const r32 = res[res.length - 1][1]; verdict = r32 && obs > r32.maxPct ? 'jače i od 32 SP: crit, boost, Helping Hand ili drugi item?' : 'slabije i od 0 SP: Intimidate, screen ili -nature?'; cls = 'warn'; }
      } else if (aSrc.known && !dSrc.known) {
        // I attacked them: infer their bulk
        const combos = []; for (const hp of [0, 8, 16, 24, 32]) for (const df of [0, 8, 16, 24, 32]) if (hp + df <= 66) combos.push([hp, df]);
        const res = combos.map(([hp, df]) => [hp, df, calcWith({ ...base, aSp: aSrc.set.sp, dSp: spWith(null, { hp, [dStat]: df }) })]);
        range = `bez bulk-a: ${fmt(res[0][2])} · max bulk: ${fmt(res[res.length - 1][2])}`;
        const ok = res.filter(([, , r]) => fits(r));
        if (ok.length && ok.length < res.length) infer = { mon: dMon.key, kind: 'bulk', stat: dStat, ok: ok.map(([a, b]) => [a, b]) };
        if (res.every(([, , r]) => !r || r.error)) { verdict = 'calc greška'; cls = 'bad'; } else if (ko) verdict = ok.length === res.length ? 'KO u svakom spreadu' : `KO; u skladu sa HP/${dStat === 'def' ? 'Def' : 'SpD'}: ${ok.map(([a, b]) => `${a}/${b}`).join(', ') || 'nijednim'}`;
        else if (ok.length) verdict = `HP/${dStat === 'def' ? 'Def' : 'SpD'} SP u skladu: ${ok.map(([a, b]) => `${a}/${b}`).join(', ')}`;
        else { verdict = obs > res[0][2].maxPct ? 'jače i od 0 bulk-a: crit ili boost?' : 'slabije i od max bulk-a: Intimidate/screen/resist berry?'; cls = 'warn'; }
      } else continue;
      rows.push({ turn: tn.n, mine: aMon.side === me, atk: aMon.species, def: dMon.species, move: d.name, obs, ko, before: h.before, range, verdict, cls, crit: h.crit, src: `${aSrc.source} → ${dSrc.source}`, infer });
    }
  }
  return rows;
}
function moveSpeed(rp, ev, me, max) {
  const mon = rp.mons[ev.mon];
  const src = replaySetFor(rp, mon, me);
  if (!src) return null;
  const info = infoFor(src.set, ev.atk.mega);
  if (!info.ok) return null;
  let spe;
  if (mon.side === me && src.known) spe = L.calcStat('spe', info.species.baseStats.spe, src.set.sp.spe || 0, info.nature);
  else spe = L.calcStat('spe', info.species.baseStats.spe, max ? 32 : 0, info.nature);
  const sd = ev.ctx.side[mon.side] || {};
  return L.finalSpeed(spe, info.ability, info.item, { weather: ev.ctx.weather, tailwind: !!sd.tailwind, unburden: ev.atk.itemGone, stage: ev.atk.boosts.spe || 0, paralyzed: ev.atk.status === 'par' });
}
function movePriority(ev, info) {
  const d = Dex.moves.get(ev.move);
  let pr = d && d.exists ? d.priority : 0;
  if (info && info.ability === 'Prankster' && d && d.category === 'Status') pr += 1;
  if (d && d.name === 'Grassy Glide' && ev.ctx.terrain === 'Grassy') pr += 1;
  return pr;
}
function speedChecks(rp, me) {
  const out = [];
  for (const tn of rp.turns) {
    const moves = tn.events.filter((e) => e.t === 'move' && !e.from);
    for (let i = 0; i < moves.length; i++) for (let j = i + 1; j < moves.length; j++) {
      const first = moves[i], second = moves[j];
      if (first.side === me || second.side !== me) continue; // opponent moved before me
      const fMon = rp.mons[first.mon];
      const fSrc = replaySetFor(rp, fMon, me), sSrc = replaySetFor(rp, rp.mons[second.mon], me);
      if (!fSrc || !sSrc) continue;
      const fInfo = infoFor(fSrc.set, first.atk.mega), sInfo = infoFor(sSrc.set, second.atk.mega);
      if (!fInfo.ok || !sInfo.ok || movePriority(first, fInfo) !== movePriority(second, sInfo)) continue;
      const mine = moveSpeed(rp, second, me, true);
      const tr = first.ctx.trickRoom;
      const theirs = moveSpeed(rp, first, me, !tr);
      if (mine == null || theirs == null) continue;
      if (!tr && mine > theirs) out.push({ turn: tn.n, text: `${first.species} (${first.move}) se pomerio pre tvog ${second.species} (${second.move}), iako mu je max brzina ${theirs} < tvojih ${mine}. Scarf, Tailwind, boost ili Quick Claw koji nije u setu?` });
      if (tr && mine < theirs) out.push({ turn: tn.n, text: `U Trick Roomu ${first.species} se pomerio pre tvog ${second.species}, iako mu je min brzina ${theirs} > tvojih ${mine}.` });
    }
  }
  return out;
}
// Opponent's Speed from move order: an opponent that moved before (after) one of your Pokemon with the same
// priority (no Trick Room) is at least (at most) that fast. Returns rows like damageChecks' infer rows.
function speedInfer(rp, me) {
  const cons = {};
  for (const tn of rp.turns) {
    const moves = tn.events.filter((e) => e.t === 'move' && !e.from);
    for (let i = 0; i < moves.length; i++) for (let j = i + 1; j < moves.length; j++) {
      const a = moves[i], b = moves[j];
      if (a.side === b.side) continue;
      const oppEv = a.side === me ? b : a, myEv = a.side === me ? a : b;
      const oppFirst = oppEv === a;
      const oMon = rp.mons[oppEv.mon], mMon = rp.mons[myEv.mon];
      const oSrc = replaySetFor(rp, oMon, me), mSrc = replaySetFor(rp, mMon, me);
      if (!oSrc || !mSrc || oSrc.known || !mSrc.known) continue;
      const oInfo = infoFor(oSrc.set, oppEv.atk.mega), mInfo = infoFor(mSrc.set, myEv.atk.mega);
      if (!oInfo.ok || !mInfo.ok || movePriority(oppEv, oInfo) !== movePriority(myEv, mInfo)) continue;
      if (oppEv.ctx.trickRoom) continue;
      const mine = moveSpeed(rp, myEv, me, true);
      if (mine == null) continue;
      (cons[oMon.key] = cons[oMon.key] || []).push({ ev: oppEv, info: oInfo, mine, oppFirst });
    }
  }
  const rows = [];
  for (const [k, list] of Object.entries(cons)) {
    const ok = [];
    for (let x = 0; x <= 32; x++) {
      const fits = list.every((c) => {
        const sd = c.ev.ctx.side[rp.mons[k].side] || {};
        const s = L.finalSpeed(L.calcStat('spe', c.info.species.baseStats.spe, x, c.info.nature), c.info.ability, c.info.item, { weather: c.ev.ctx.weather, tailwind: !!sd.tailwind, unburden: c.ev.atk.itemGone, stage: c.ev.atk.boosts.spe || 0, paralyzed: c.ev.atk.status === 'par' });
        return c.oppFirst ? s >= c.mine : s <= c.mine;
      });
      if (fits) ok.push(x);
    }
    if (ok.length && ok.length < 33) rows.push({ infer: { mon: k, kind: 'spe', ok }, n: list.length });
  }
  return rows;
}
function evText(rp, e) {
  const sp = (k) => (rp.mons[k] ? rp.mons[k].species : R.nickOf(k));
  switch (e.t) {
    case 'switch': return `↪ ${esc(e.species)}${e.replaced && !e.replacedFainted ? ` <span class="muted">(umesto ${esc(sp(e.replaced))})</span>` : ''}`;
    case 'drag': return `↪ ${esc(e.species)} (izbačen na teren)`;
    case 'mega': return `<b>Mega ${esc(e.species)}</b>`;
    case 'move': {
      const parts = [];
      for (const h of e.hits) parts.push(`${esc(sp(h.mon))} ${Math.round(h.before)}→${Math.round(h.after)}%${h.crit ? ' <span class="pill">crit</span>' : ''}${h.eff === 'se' ? ' <span class="pill">SE</span>' : h.eff === 'res' ? ' <span class="pill">resist</span>' : ''}`);
      for (const b of e.blocked) parts.push(`${esc(sp(b))} <span class="pill">Protect</span>`);
      for (const m of e.missed) parts.push(`${esc(sp(m))} <span class="pill">promašaj</span>`);
      for (const m of e.immune) parts.push(`${esc(sp(m))} <span class="pill">imun</span>`);
      if (e.notarget) parts.push('<span class="pill">nema mete</span>');
      if (e.failed) parts.push('<span class="pill">fail</span>');
      return `<b>${esc(e.species)}</b>: ${esc(e.move)}${parts.length ? ' → ' + parts.join(', ') : ''}`;
    }
    case 'faint': return `<span class="bad">✖ ${esc(e.species)} pao</span>`;
    case 'cant': return `${esc(sp(e.mon))} ne može (${esc(e.reason)})`;
    case 'residual': return `<span class="muted">${esc(sp(e.mon))} ${Math.round(e.before)}→${Math.round(e.after)}% (${esc(e.from || '?')})</span>`;
    case 'heal': return `<span class="muted">${esc(sp(e.mon))} +${Math.round(e.after - e.before)}% (${esc(e.from || '?')})</span>`;
    case 'ability': return `<span class="muted">${esc(sp(e.mon))}: ${esc(e.ability)}</span>`;
    case 'boost': return `<span class="muted">${esc(sp(e.mon))} ${esc(e.stat)} ${e.n > 0 ? '+' : ''}${e.n}${e.from ? ` (${esc(e.from.replace('ability: ', '').replace('item: ', ''))})` : ''}</span>`;
    case 'status': return `${esc(sp(e.mon))} <span class="pill">${esc(e.status)}</span>`;
    case 'enditem': return `<span class="muted">${esc(sp(e.mon))} potrošio ${esc(e.item)}</span>`;
    case 'weather': return `<span class="pill">${esc(e.weather || 'kraj vremena')}</span>`;
    case 'field': return `<span class="pill">${esc(e.what)} ${e.on ? 'start' : 'kraj'}</span>`;
    case 'side': return `<span class="pill">${esc(e.what)} ${e.on ? 'start' : 'kraj'}</span>`;
    default: return '';
  }
}
function replaySide(rp) {
  const forced = $('r-side').value;
  if (forced) return forced;
  const nick = L.toID($('r-nick').value);
  if (nick) for (const s of ['p1', 'p2']) if (L.toID(rp.players[s]) === nick) return s;
  return 'p1';
}
function renderReplay() {
  if (!ready) return;
  const txt = $('r-input').value;
  if (!txt.trim()) { $('r-out').innerHTML = ''; return; }
  store.set('replay', txt); store.set('nick', $('r-nick').value);
  const rp = R.parse(txt);
  if (rp.turns.length < 2 && !Object.keys(rp.players).length) { $('r-msg').textContent = 'Ovo ne liči na Showdown log.'; $('r-out').innerHTML = ''; return; }
  const me = replaySide(rp), opp = me === 'p1' ? 'p2' : 'p1';
  const S = R.summary(rp, me);
  const H = R.hints(rp, me);
  const D = damageChecks(rp, me);
  const SP = speedChecks(rp, me);
  let SPI = []; try { SPI = speedInfer(rp, me); } catch (e) { SPI = []; }
  lastReplay = { rp, me, S, H, D, SP, SPI };
  $('r-msg').textContent = `Ti si ${me} (${S.me}).${!$('r-nick').value && !$('r-side').value ? ' Upiši nick da bih sigurno znao koja si strana.' : ''}`;
  const cats = {};
  for (const h of H) (cats[h.cat] = cats[h.cat] || []).push(h);
  for (const s of SP) (cats['informacija (OTS)'] = cats['informacija (OTS)'] || []).push({ turn: s.turn, text: s.text });
  const unusedTxt = S.unused.map((u) => `${u.species}: ${u.moveIds.map((id) => (Dex.moves.get(id) || {}).name || id).join(', ')}`);
  const timeline = rp.turns.filter((t) => t.events.length).map((t) => {
    const mine = t.events.filter((e) => e.side === me).map((e) => evText(rp, e)).filter(Boolean);
    const theirs = t.events.filter((e) => e.side === opp).map((e) => evText(rp, e)).filter(Boolean);
    const field = t.events.filter((e) => !e.side).map((e) => evText(rp, e)).filter(Boolean);
    return `<tr><td><b>${t.n === 0 ? 'Lead' : 'T' + t.n}</b></td><td class="me">${mine.map((x) => `<span class="ev">${x}</span>`).join('')}</td><td>${theirs.map((x) => `<span class="ev">${x}</span>`).join('')}</td><td class="small">${field.join(' ')}</td></tr>`;
  }).join('');
  const oppSheets = (rp.sheets[opp] || []).map(packedToSet);
  const dmgRows = D.map((r) => `<tr class="${r.mine ? 'mine' : ''}"><td>T${r.turn}</td><td>${esc(r.atk)} → ${esc(r.def)}</td><td>${esc(r.move)}${r.crit ? ' <span class="pill">crit</span>' : ''}</td><td class="dmg">${r.ko ? '≥' : ''}${r.obs.toFixed(0)}%</td><td class="small">${esc(r.range)}</td><td class="small ${r.cls}">${esc(r.verdict)}</td><td class="small muted">${esc(r.src)}</td></tr>`).join('');
  $('r-out').innerHTML = `
 <div class="panel"><h2>${rp.game ? `Game ${rp.game} · ` : ''}${esc(S.me)} vs ${esc(S.opp)} · ${S.won == null ? 'bez rezultata' : S.won ? '<span style="color:var(--ko1)">pobeda</span>' : '<span class="bad">poraz</span>'} · ${S.turns} turnova</h2>
      <div class="small muted">${esc(rp.format)}</div>
      <ul class="small">
        <li>Lead: ti ${esc(S.leads.me.join(' + '))} · oni ${esc(S.leads.opp.join(' + '))}</li>
        <li>Doneli: ti ${esc(S.brought.me.join(', '))} · oni ${esc(S.brought.opp.join(', '))}</li>
        <li>Pali: tvoji ${esc(S.ko.me.join(', ') || 'nijedan')} · njihovi ${esc(S.ko.opp.join(', ') || 'nijedan')}</li>
        <li>Na kraju: ti ${esc(S.left.me.join(', ') || '–')} · oni ${esc(S.left.opp.join(', ') || '–')}</li>
        ${unusedTxt.length ? `<li class="muted">Neiskorišćeni moveovi: ${esc(unusedTxt.join('; '))}</li>` : ''}
      </ul>
      <div class="row">${oppSheets.length ? '<button id="r-tomatch">Protivnički OTS → Matchup</button>' : '<span class="small muted">U logu nema OTS-a (showteam), pa se za protivnika koriste meta setovi.</span>'}<button id="r-copy">Kopiraj sažetak za replay-log</button><span class="small muted" id="r-copymsg"></span></div>
    </div>
    ${turnPanelHtml(rp)}
    <div class="panel"><h2>Zapažanja iz loga</h2>
      ${Object.keys(cats).length ? Object.entries(cats).map(([c, hs]) => `<div class="small"><b>${esc(c)}</b><ul>${hs.map((h) => `<li>T${h.turn}: ${esc(h.text)}</li>`).join('')}</ul></div>`).join('') : '<p class="small muted">Pravila nisu našla ništa sumnjivo.</p>'}
      <p class="small muted">Činjenice iz loga, ne ocena razmišljanja. Da li je potez bio dobar zavisi od toga šta si znao i očekivao: za to služi analiza turna iznad i naš razgovor.</p>
    </div>
    <div class="panel scroll"><h2>Šteta: uočeno vs calc (i procena protivničkog spreada)</h2>
      ${D.length ? `<table><thead><tr><th>Turn</th><th>Ko → koga</th><th>Move</th><th>Uočeno</th><th>Calc</th><th>Zaključak</th><th>Izvor setova</th></tr></thead><tbody>${dmgRows}</tbody></table>` : '<p class="small muted">Nema udaraca koje mogu da proverim.</p>'}
      <p class="small muted">Tvoj HP je u logu tačan (tolerancija ±0.7%), protivnički je u procentima (±${TOL}%). Uslovi (vreme, teren, ekrani, boostovi, Helping Hand, crit, spread) uzeti su iz loga u trenutku napada. Friend Guard i ability koje log ne prikaže nisu uračunati.</p>
    </div>
    <div class="panel scroll"><h2>Tok partije</h2>
      <table class="tl"><thead><tr><th></th><th>Ti</th><th>Protivnik</th><th>Teren</th></tr></thead><tbody>${timeline}</tbody></table>
    </div>
    ${rp.errors.length ? `<div class="panel small warn">Linije koje nisam razumeo: ${rp.errors.map(esc).join('<br>')}</div>` : ''}`;
  wireTurnPanel(rp, me);
  const fname = rFiles.length ? (rFiles[+$('r-game').value || 0] || rFiles[0]).name : '';
  if (typeof lbAutoSave === 'function') lbAutoSave(rp, me, fname).then((m) => { if (m && $('r-copymsg')) $('r-copymsg').textContent = m; }).catch(() => {});
  if ($('r-tomatch')) $('r-tomatch').addEventListener('click', () => { $('m-input').value = oppSheets.map(L.exportSet).join('\n\n'); location.hash = '#matchup'; renderMatchup(); });
  $('r-copy').addEventListener('click', () => copy(replayMarkdown(), $('r-copymsg')));
}
function replayMarkdown() {
  const { rp, me, S, H, D, SP } = lastReplay;
  const opp = me === 'p1' ? 'p2' : 'p1';
  const today = new Date().toISOString().slice(0, 10);
  const oppTeam = (rp.sheets[opp] || []).map((sh) => { const s = packedToSet(sh); return `${s.species} @ ${s.item}`; });
  const lines = [`## ${today} — ${rp.game ? `Game ${rp.game} ` : ''}vs ${S.opp} (${S.won == null ? '?' : S.won ? 'pobeda' : 'poraz'}, ${S.turns} turnova)`];
  if (oppTeam.length) lines.push(`Protivnički tim (OTS): ${oppTeam.join(', ')}`);
  lines.push(`Lead: ${S.leads.me.join(' + ')} vs ${S.leads.opp.join(' + ')}. Bring: ${S.brought.me.join(', ')} vs ${S.brought.opp.join(', ')}.`);
  lines.push(`Pali: tvoji ${S.ko.me.join(', ') || '-'}; njihovi ${S.ko.opp.join(', ') || '-'}.`);
  if (H.length || SP.length) { lines.push('Moguće greške (automatski, proveriti):'); for (const h of H) lines.push(`- T${h.turn} [${h.cat}] ${h.text}`); for (const s of SP) lines.push(`- T${s.turn} [informacija] ${s.text}`); }
  const odd = D.filter((d) => d.cls || /ulaganje|u skladu:/.test(d.verdict));
  if (odd.length) { lines.push('Šteta / spread:'); for (const d of odd) lines.push(`- T${d.turn} ${d.atk} ${d.move} → ${d.def}: ${d.ko ? '≥' : ''}${d.obs.toFixed(0)}%; ${d.verdict}`); }
  return lines.join('\n');
}

let rFiles = [];
function loadReplayFiles(files) {
  const list = [...files];
  Promise.all(list.map((f) => f.text().then((text) => ({ name: f.name, text })))).then((arr) => {
    rFiles = arr.sort((a, b) => a.name.localeCompare(b.name));
    $('r-game').innerHTML = rFiles.map((f, k) => `<option value="${k}">${esc(f.name.replace(/\.html?$/i, ''))}</option>`).join('');
    $('r-game').style.display = rFiles.length > 1 ? '' : 'none';
    $('r-input').value = R.extractLog(rFiles[0].text);
    renderReplay();
  });
}

// Combine damage observations into one estimated spread per opponent Pokemon (intersection of consistent values).
function inferSpreads(rows) {
  const by = {};
  for (const r of rows) {
    if (!r.infer) continue;
    const b = (by[r.infer.mon] = by[r.infer.mon] || { atk: {}, bulk: {}, notes: [] });
    if (r.infer.kind === 'spe') { (b.spe = b.spe || []).push(r.infer.ok); continue; }
    if (r.infer.kind === 'atk') (b.atk[r.infer.stat] = b.atk[r.infer.stat] || []).push(r.infer.ok);
    else (b.bulk[r.infer.stat] = b.bulk[r.infer.stat] || []).push(r.infer.ok.map((c) => c.join('/')));
  }
  const out = {};
  const inter = (lists) => { let cur = lists[0]; for (const l of lists.slice(1)) { const nx = cur.filter((x) => l.includes(x)); if (!nx.length) return [...new Set(lists.flat())]; cur = nx; } return cur; };
  for (const [k, b] of Object.entries(by)) {
    const sp = {}; const txt = [];
    for (const [stat, lists] of Object.entries(b.atk)) {
      const vals = inter(lists).sort((x, y) => x - y);
      // the strongest value that still fits the damage seen (pessimistic for you: his hits are never underestimated)
      sp[stat] = vals[vals.length - 1];
      txt.push(`${stat === 'atk' ? 'Atk' : 'SpA'} ${vals[0] === vals[vals.length - 1] ? vals[0] : vals[0] + '–' + vals[vals.length - 1] + ' (uzeto ' + vals[vals.length - 1] + ')'}`);
    }
    for (const [stat, lists] of Object.entries(b.bulk)) {
      const combos = inter(lists).map((c) => c.split('/').map(Number)).sort((x, y) => x[0] + x[1] - y[0] - y[1]);
      const pick = combos[Math.floor((combos.length - 1) / 2)];
      if (sp.hp == null) sp.hp = pick[0]; sp[stat] = pick[1];
      txt.push(`HP/${stat === 'def' ? 'Def' : 'SpD'} ${combos.map((c) => c.join('/')).join(', ')}`);
    }
    if (b.spe) {
      const vals = inter(b.spe).sort((x, y) => x - y);
      // pick 32 when it fits (most common), otherwise the highest value that fits
      sp.spe = vals.includes(32) ? 32 : vals[vals.length - 1];
      txt.push(`Spe ${vals[0] === vals[vals.length - 1] ? vals[0] : vals[0] + '–' + vals[vals.length - 1]} (iz redosleda poteza)`);
    }
    out[k] = { sp, text: txt.join(' · ') };
  }
  return out;
}
