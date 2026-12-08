// ---------- Moj tim dril: facts about my team, asked as quiz questions ----------
// Sources: team-facts.txt (in the repo, built in) and the user's own notes (textarea, saved with store -> db).
// A fact with damage ranges ("- variant: min-max", percent of full HP) gives HP questions (does it survive at N%?),
// range questions and "how much HP do I need"; P:/O: lines are flashcards. Open team sheets: the attacker's item is
// always known, so every question states it (Kingambit @ Black Glasses) and the damage follows from it.
const DEFAULT_TEAM_FACTS = /*TEAMFACTS*/;
const TD = { q: null, done: false, session: { n: 0, ok: 0 }, stats: null, facts: [], last: '' };
const tdRnd = (a) => a[Math.floor(Math.random() * a.length)];
const tdInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const tdShuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const tdNum = (x) => (Math.round(x * 10) / 10).toString().replace(/\.0$/, '');

function tdParse(text, src) {
  const out = [];
  let cur = null;
  const blank = (title) => ({ title, def: '', short: '', atk: '', move: '', vars: [], outs: [], qa: [], note: '', src });
  const flush = () => { if (cur && (cur.vars.length || cur.outs.length || cur.qa.length)) out.push(cur); cur = null; };
  for (const raw of String(text || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || (line.startsWith('#') && !line.startsWith('##'))) continue;
    if (line.startsWith('##')) { flush(); cur = blank(line.replace(/^#+\s*/, '')); continue; }
    if (!cur) cur = blank('Činjenica');
    let m;
    if ((m = line.match(/^brani\s*:\s*(.+)$/i))) { const s = m[1].match(/^(.*?)\s*\((.+)\)\s*$/); cur.def = s ? s[1] : m[1]; cur.short = s ? s[2] : m[1]; }
    else if ((m = line.match(/^napada\s*:\s*(.+)$/i))) cur.atk = m[1];
    else if ((m = line.match(/^strana\s*:\s*(.+)$/i))) cur.iAttack = /ja\s+napadam|napadam/i.test(m[1]);
    else if ((m = line.match(/^potez\s*:\s*(.+)$/i))) cur.move = m[1];
    else if ((m = line.match(/^obavezno\s*:\s*(.+)$/i))) cur.must = !/^ne\b/i.test(m[1]);
    else if ((m = line.match(/^[-•]\s*(.+?)\s*:\s*(\d+(?:[.,]\d+)?)\s*%?\s*[-–]\s*(\d+(?:[.,]\d+)?)\s*%?\s*(~?)\s*$/))) {
      const a = +m[2].replace(',', '.'), b = +m[3].replace(',', '.');
      cur.vars.push({ label: m[1], short: m[1].replace(/\s*\(.*\)\s*$/, ''), min: Math.min(a, b), max: Math.max(a, b), approx: !!m[4] });
    }
    else if ((m = line.match(/^[-•]\s*(.+?)\s*=\s*(.+)$/))) cur.outs.push({ label: m[1], text: m[2], verdict: tdVerdict(m[2]) });
    else if ((m = line.match(/^bele[šs]ka\s*:\s*(.+)$/i))) cur.note += (cur.note ? ' ' : '') + m[1];
    else if ((m = line.match(/^p\s*:\s*(.+)$/i))) cur.qa.push({ q: m[1], a: '' });
    else if ((m = line.match(/^o\s*:\s*(.+)$/i)) && cur.qa.length) { const x = cur.qa[cur.qa.length - 1]; x.a += (x.a ? ' ' : '') + m[1]; }
    else cur.note += (cur.note ? ' ' : '') + line;
  }
  flush();
  for (const f of out) { f.id = f.src + ':' + f.title; if (!f.short) f.short = f.def || 'tvoj Pokemon'; }
  return out;
}
// outcome line without numbers ("- +1 Atk = verovatno ubija, osim ako nije jako bulky"): sure KO, likely, or no KO
function tdVerdict(t) {
  t = String(t).toLowerCase();
  if (/^ne\b|ne ubija|ne pada|preživ/.test(t)) return 'no';
  if (/verovatno|zavisi|roll|osim|možda|mozda/.test(t)) return 'maybe';
  return 'yes';
}
const TD_KO = { yes: 'Sigurno ubija', maybe: 'Verovatno ubija (zavisi od spreada / rolla)', no: 'Ne ubija' };
function tdLoad() {
  try { TD.stats = JSON.parse(store.get('team-drill', 'null')); } catch { TD.stats = null; }
  if (!TD.stats || typeof TD.stats.n !== 'number') TD.stats = { n: 0, ok: 0, miss: {}, hist: [] };
  TD.facts = [...tdParse(DEFAULT_TEAM_FACTS, 'repo'), ...tdParse(store.get('team-facts-own', ''), 'moje')];
}
function tdSave() { store.set('team-drill', JSON.stringify(TD.stats)); }

// "Sucker Punch, +2 Atk" -> "+2 Atk Sucker Punch"
function tdMove(f) { const p = String(f.move || 'napad').split(',').map((s) => s.trim()).filter(Boolean); return p.length > 1 ? p.slice(1).join(' ') + ' ' + p[0] : p[0]; }
// "Kingambit @ Black Glasses" when the variant is an item (open team sheet), else "Flamigo (+1 Atk, burn)";
// "Strana: ja napadam" = my Pokemon attacks, the defender is the opponent's
const tdIsItem = (s) => typeof LEGAL_ITEMS_MD !== 'undefined' && LEGAL_ITEMS_MD.has(L.toID(s));
const tdAtk = (f, v) => {
  const a = (f.iAttack ? 'tvoj ' : '') + (f.atk || 'protivnik');
  return !v ? a : tdIsItem(v.short) ? `${a} @ ${v.short}` : `${a} (${v.label})`;
};
const tdDef = (f, cap) => (f.iAttack ? (cap ? 'Protivnikov ' : 'protivnikov ') : (cap ? 'Tvoj ' : 'tvoj ')) + f.short;
const tdRange = (v) => `${tdNum(v.min)}–${tdNum(v.max)}%${v.approx ? ' (procena)' : ''}`;
const tdFate = (hp, v) => (hp > v.max ? 'live' : hp <= v.min ? 'die' : 'roll');
const TD_FATE = { live: 'Preživljava sigurno', roll: 'Zavisi od rolla', die: 'Pada sigurno' };
const tdNeed = (v) => (v.max >= 100 ? 'never' : String(Math.floor(v.max) + 1));
const tdNeedTxt = (x) => (x === 'never' ? 'Ni sa 100% nije siguran' : x + '%');
const TD_SPICE = ['Turn 3, Tailwind je upravo istekao.', 'Treća partija, 2 na 2.', 'Protivnik je kliknuo brzo. Previše brzo.', 'Tajmer: 15 sekundi.', 'Swiss runda 7, ti si X-1.', 'Na streamu si, komentatori su utihnuli.', 'Top cut, sudija stoji iza tebe.', 'Protivnik se smeška. To nikad nije dobar znak.', 'Zadnja runda pred day 2.'];

function tdHpBar(name, hp) {
  return `<div class="hp" style="max-width:420px"><b>${esc(name)}</b><div class="hp-bar"><span style="width:${hp}%;background:${hpColor(hp)}"></span></div><span class="num">${hp}%</span></div>`;
}
function tdFactBox(f) {
  const rows = f.vars.map((v) => `<tr><td>${esc(tdAtk(f, v))}</td><td class="num">${tdRange(v)}</td><td>${esc(tdNeedTxt(tdNeed(v)))}</td></tr>`).join('');
  const outs = f.outs.map((o) => `<tr><td>${esc(f.atk || '')}, ${esc(o.label)}</td><td>${esc(o.text)}</td></tr>`).join('');
  return `${outs ? `<table class="small" style="margin-top:4px"><thead><tr><th>${esc(tdMove(f))} na ${esc(f.def || f.short)}</th><th>ishod</th></tr></thead><tbody>${outs}</tbody></table>` : ''}${rows ?`<table class="small" style="margin-top:4px"><thead><tr><th>${esc(tdMove(f))} na ${esc(f.def || f.short)}</th><th>šteta</th><th>sigurno preživi od</th></tr></thead><tbody>${rows}</tbody></table>` : ''}${f.note ? `<div class="small" style="margin-top:6px">${esc(f.note)}</div>` : ''}`;
}

function tdMake(f) {
  const avail = [...(f.qa.length ? ['qa'] : []), ...(f.outs.length ? ['ko', 'ko'] : []), ...(f.vars.length ? ['num', 'num', 'num'] : [])];
  const pick = tdRnd(avail);
  if (pick === 'ko') {
    const o = tdRnd(f.outs), sp = Math.random() < 0.6 ? `<span class="muted">${esc(tdRnd(TD_SPICE))}</span> ` : '';
    return {
      f, kind: 'ko', key: f.id + '|ko|' + o.label, title: f.title, answer: o.verdict, buttons: Object.entries(TD_KO),
      text: `${sp}<b>${esc(f.atk || 'Napadač')}</b> (${esc(o.label)}) → <b>${esc(f.def || f.short)}</b>, ${esc(tdMove(f))}. Da li ubija?`,
      explain: () => `${esc(o.label)}: <b>${esc(o.text)}</b>.${tdFactBox(f)}`,
    };
  }
  if (pick === 'qa') {
    const c = tdRnd(f.qa);
    return { f, kind: 'qa', key: f.id + '|qa|' + c.q, title: f.title, text: esc(c.q), card: c };
  }
  const kinds = ['hp', 'hp', 'hp', 'range', 'need'];
  const kind = tdRnd(kinds), v = tdRnd(f.vars), spice = Math.random() < 0.6 ? `<span class="muted">${esc(tdRnd(TD_SPICE))}</span> ` : '';
  const mv = tdMove(f), atk = tdAtk(f, v);
  if (kind === 'hp') {
    const opts = [100];
    if (v.max < 99) opts.push(Math.min(100, Math.floor(v.max) + tdInt(1, 4)));
    if (v.min > 2) opts.push(Math.max(1, Math.ceil(v.min) - tdInt(1, 6)));
    const lo = Math.floor(v.min) + 1, hi = Math.min(100, Math.floor(v.max));
    if (hi >= lo) opts.push(tdInt(lo, hi), tdInt(lo, hi));
    const hp = tdRnd(opts), fate = tdFate(hp, v);
    const ko = fate === 'roll' ? Math.round((100 * (v.max - hp)) / Math.max(0.1, v.max - v.min)) : 0;
    return {
      f, kind, key: f.id + '|hp', title: f.title, answer: fate, buttons: Object.entries(TD_FATE),
      text: `${spice}${esc(tdDef(f, true))} ima <b>${hp}% HP</b>. ${esc(atk.charAt(0).toUpperCase() + atk.slice(1))} baca <b>${esc(mv)}</b>. Da li preživljava?${tdHpBar(f.short, hp)}`,
      explain: () => `${esc(atk)}: <b>${tdRange(v)}</b>. Sa ${hp}% HP: ${fate === 'live' ? `preživljava svaki roll (max ${tdNum(v.max)}% &lt; ${hp}%).` : fate === 'die' ? `pada na svaki roll (i min ${tdNum(v.min)}% skida ${hp}%).` : `pada na deo rollova (grubo ~${ko}% šanse da padne; od ${tdNeedTxt(tdNeed(v))} je siguran).`}`,
    };
  }
  if (kind === 'range') {
    let ch = f.vars.map((x) => ({ v: x, t: tdRange(x).replace(' (procena)', '') }));
    for (const k of [0.8, 1.2, 0.65]) { if (ch.length >= 4) break; const t = `${tdNum(v.min * k)}–${tdNum(v.max * k)}%`; if (!ch.some((c) => c.t === t)) ch.push({ v: null, t }); }
    ch = tdShuffle(ch.slice(0, 4));
    if (!ch.some((c) => c.v === v)) ch[0] = { v, t: tdRange(v).replace(' (procena)', '') };
    return {
      f, kind, key: f.id + '|range', title: f.title, answer: String(ch.findIndex((c) => c.v === v)), buttons: ch.map((c, k) => [String(k), c.t]),
      text: `${spice}<b>${esc(atk.charAt(0).toUpperCase() + atk.slice(1))}</b> → ${esc(tdDef(f))}, <b>${esc(mv)}</b>. Koliko radi (od punog HP-a)?`,
      explain: () => tdFactBox(f),
    };
  }
  // need: lowest HP % that survives every roll
  const right = tdNeed(v);
  const pool = new Set([right, ...f.vars.map(tdNeed), 'never']);
  for (const d of [-6, 5, -11, 9]) { if (pool.size >= 4) break; if (right !== 'never') { const n = +right + d; if (n > 0 && n <= 100) pool.add(String(n)); } else pool.add(String(Math.round(v.min) + d)); }
  const ch = tdShuffle([...pool].slice(0, 4)); if (!ch.includes(right)) ch[0] = right;
  return {
    f, kind, key: f.id + '|need', title: f.title, answer: right, buttons: ch.map((c) => [c, tdNeedTxt(c)]),
    text: `${spice}<b>${esc(atk.charAt(0).toUpperCase() + atk.slice(1))}</b> → ${esc(tdDef(f))}, <b>${esc(mv)}</b>. Od koliko HP-a ${esc(tdDef(f))} <b>sigurno</b> preživljava?`,
    explain: () => `${esc(atk)}: <b>${tdRange(v)}</b>, pa je siguran tek iznad ${tdNum(v.max)}%.${tdFactBox(f)}`,
  };
}
function tdNext() {
  if (!TD.facts.length) { TD.q = null; tdRender(); return; }
  const w = TD.facts.map((f) => 1 + Math.min(6, 2 * Object.entries(TD.stats.miss).filter(([k]) => k.startsWith(f.id + '|')).reduce((a, [, n]) => a + n, 0)));
  let r = Math.random() * w.reduce((a, b) => a + b, 0), f = TD.facts[TD.facts.length - 1];
  for (let k = 0; k < w.length; k++) { r -= w[k]; if (r <= 0) { f = TD.facts[k]; break; } }
  // "Obavezno: da": asked at least once every time the page is opened, before the random picks
  TD.mustDone = TD.mustDone || new Set();
  const must = TD.facts.find((x) => x.must && !TD.mustDone.has(x.id));
  if (must) { TD.mustDone.add(must.id); f = must; }
  let q = tdMake(f);
  for (let t = 0; t < 4 && q.text === TD.last; t++) q = tdMake(f);
  TD.last = q.text; TD.q = q; TD.done = false;
  tdRender();
}
function tdGrade(ans) {
  const q = TD.q; if (!q || TD.done) return;
  if (q.kind === 'qa' && ans === 'reveal') { q.revealed = true; tdRender(); return; }
  q.given = ans;
  q.ok = q.kind === 'qa' ? ans === 'yes' : ans === q.answer;
  TD.done = true;
  TD.session.n++; TD.stats.n++;
  if (q.ok) { TD.session.ok++; TD.stats.ok++; if (TD.stats.miss[q.key]) { TD.stats.miss[q.key]--; if (!TD.stats.miss[q.key]) delete TD.stats.miss[q.key]; } }
  else TD.stats.miss[q.key] = (TD.stats.miss[q.key] || 0) + 1;
  TD.stats.hist.push({ d: new Date().toISOString().slice(0, 10), ok: q.ok });
  if (TD.stats.hist.length > 500) TD.stats.hist = TD.stats.hist.slice(-500);
  tdSave(); tdRender();
}
function tdRender() {
  const el = $('td-q'); if (!el) return;
  const q = TD.q;
  if (!q) { el.innerHTML = `<p class="muted">${TD.facts.length ? 'Klikni "Sledeće" za pitanje.' : 'Još nema činjenica. Napiši ih Claudeu u chatu ili dole u "Tvoje beleške".'}</p><div class="row"><button id="td-next" class="primary">Sledeće (N)</button></div>`; tdStats(); return; }
  const head = `<div class="small muted">${esc(q.title)}</div><div style="margin-top:4px">${q.text}</div>`;
  if (q.kind === 'qa') {
    const body = !q.revealed && !TD.done
      ? `<div class="row" style="margin-top:10px"><button class="primary" data-ans="reveal">Otkrij odgovor (razmak)</button><button id="td-next">Preskoči (N)</button></div>`
      : `<div class="card" style="margin-top:10px">${esc(q.card.a || '—')}${q.f.note ? `<div class="small muted" style="margin-top:4px">${esc(q.f.note)}</div>` : ''}</div>` +
        (TD.done ? `<div class="row" style="margin-top:10px"><button id="td-next" class="primary">Sledeće (N)</button><span class="small ${q.ok ? 'good' : 'warn'}">${q.ok ? 'Znao si.' : 'Dolazi ponovo uskoro.'}</span></div>`
          : `<div class="row" style="margin-top:10px"><button data-ans="yes">1. Znao sam</button><button data-ans="no">2. Nisam znao</button></div>`);
    el.innerHTML = head + body; tdStats(); return;
  }
  const ans = `<div class="row" style="margin-top:10px">${q.buttons.map(([v, t], k) => `<button data-ans="${esc(v)}" class="${TD.done && v === q.answer ? 'primary' : ''}" ${TD.done ? 'disabled' : ''}>${k + 1}. ${esc(t)}</button>`).join('')}</div>`;
  const fb = TD.done ? `<div class="card" style="margin-top:10px;border-color:${q.ok ? 'var(--ko1)' : 'var(--bad)'}"><b class="${q.ok ? 'good' : 'bad'}">${q.ok ? 'Tačno.' : 'Netačno.'}</b> ${q.ok ? '' : 'Tačno: <b>' + esc((q.buttons.find((b) => b[0] === q.answer) || ['', ''])[1]) + '</b>. '}<div style="margin-top:4px">${q.explain()}</div></div>` : '';
  el.innerHTML = `${head}${ans}${fb}<div class="row" style="margin-top:10px"><button id="td-next" class="${TD.done ? 'primary' : ''}">Sledeće (N)</button><span class="small muted">Tastatura: 1–4 za odgovor, N ili Enter za sledeće.</span></div>`;
  tdStats();
}
function tdStats() {
  const s = TD.stats, today = new Date().toISOString().slice(0, 10), td = s.hist.filter((h) => h.d === today);
  const weak = Object.entries(s.miss).sort((a, b) => b[1] - a[1]).slice(0, 8);
  const kn = { hp: 'da li preživi', range: 'koliko radi', ko: 'da li ubija', item: 'koji item', need: 'koliko HP treba', qa: 'kartica' };
  $('td-stats').innerHTML = `<div class="kpis"><div class="kpi"><div class="kpi-l">Ova sesija</div><div class="kpi-v">${TD.session.ok}/${TD.session.n}</div></div>
    <div class="kpi"><div class="kpi-l">Danas</div><div class="kpi-v">${td.filter((h) => h.ok).length}/${td.length}</div></div>
    <div class="kpi"><div class="kpi-l">Ukupno</div><div class="kpi-v">${s.n ? Math.round((100 * s.ok) / s.n) + '%' : '—'}</div><div class="kpi-s">${s.n} pitanja</div></div>
    <div class="kpi"><div class="kpi-l">Činjenica</div><div class="kpi-v">${TD.facts.length}</div></div></div>
    ${weak.length ? `<div class="small"><b>Slabe tačke</b> (dolaze češće): ${weak.map(([k, n]) => { const [id, t] = k.split('|'); return `${esc(id.replace(/^[^:]*:/, ''))} <span class="muted">(${kn[t] || t})</span> ×${n}`; }).join(' · ')}</div>` : ''}`;
}
function tdList() {
  const el = $('td-list'); if (!el) return;
  el.innerHTML = TD.facts.length ? TD.facts.map((f) => `<div class="card" style="margin-bottom:8px"><b>${esc(f.title)}</b> <span class="tag">${f.src === 'repo' ? 'upisao Claude' : 'tvoja beleška'}</span>${tdFactBox(f)}${f.qa.map((c) => `<div class="small" style="margin-top:4px"><b>P:</b> ${esc(c.q)} <b>O:</b> ${esc(c.a)}</div>`).join('')}</div>`).join('') : '<p class="muted">Nema činjenica.</p>';
}
function wireTeamDrill() {
  tdLoad();
  $('td-own').value = store.get('team-facts-own', '');
  $('td-save').addEventListener('click', () => {
    store.set('team-facts-own', $('td-own').value);
    tdLoad(); tdList();
    $('td-msg').textContent = `Sačuvano: ${TD.facts.filter((f) => f.src === 'moje').length} tvojih činjenica.`;
    if (!TD.q) tdNext(); else tdStats();
  });
  $('td-reset').addEventListener('click', (e) => {
    if (!e.target.dataset.sure) { e.target.dataset.sure = '1'; e.target.textContent = 'Sigurno?'; return; }
    delete e.target.dataset.sure; e.target.textContent = 'Resetuj statistiku';
    TD.stats = { n: 0, ok: 0, miss: {}, hist: [] }; TD.session = { n: 0, ok: 0 }; tdSave(); tdStats();
  });
  $('td-q').addEventListener('click', (e) => {
    const a = e.target.closest('[data-ans]'); if (a) { tdGrade(a.dataset.ans); return; }
    if (e.target.closest('#td-next')) tdNext();
  });
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || !$('v-timdril').classList.contains('on')) return;
    if (e.target && /TEXTAREA|SELECT|INPUT/.test(e.target.tagName)) return;
    const q = TD.q;
    if (e.key === 'n' || e.key === 'N' || (e.key === 'Enter' && (TD.done || !q))) { e.preventDefault(); tdNext(); return; }
    if (!q || TD.done) return;
    if (q.kind === 'qa') {
      if (!q.revealed && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); tdGrade('reveal'); }
      else if (q.revealed && (e.key === '1' || e.key === '2')) tdGrade(e.key === '1' ? 'yes' : 'no');
      return;
    }
    if (/^[1-4]$/.test(e.key)) { const b = q.buttons[+e.key - 1]; if (b) tdGrade(b[0]); }
  });
}
function renderTeamDrill() { if (!TD.stats) tdLoad(); tdList(); if (!TD.q) tdNext(); else tdRender(); }
