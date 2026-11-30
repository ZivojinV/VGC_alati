// ---------- Matchup plans (Planovi) ----------
// One plan per opposing archetype: key Pokemon, lead, back, maybe, never, notes.
// Stored in the artifact database (plans/<id>) so they survive and Claude can read them;
// falls back to this browser's storage when the database is not available.
const PL = { db: null, list: [], editing: null, filter: '', loaded: false, src: 'local', msg: '' };
const PLAN_FIELDS = [
  ['name', 'Matchup / arhetip', 'npr. Hard Trick Room'],
  ['keyMons', 'Ključni protivnički Pokemoni', 'Farigiraf, Indeedee-F, Oranguru, Ursaluna...'],
  ['lead', 'Lead', 'Tyranitar + Excadrill'],
  ['back', 'Pozadi', 'Salamence + Indeedee'],
  ['maybe', 'Možda (zavisi od tima)', ''],
  ['never', 'Ne nosi', ''],
  ['why', 'Zašto (plan igre)', 'Ključna ideja u 2-3 rečenice'],
  ['watch', 'Pazi na', 'Opasni setovi, itemi, potezi (sa OTS-a)'],
  ['calcs', 'Bitni calcovi', 'npr. Mega Tyranitar Knock Off vs Farigiraf 80–93%'],
];
const planId = (name) => (name || 'plan').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'plan';
function plLocalLoad() { try { PL.list = JSON.parse(store.get('plans', '[]')) || []; } catch { PL.list = []; } }
function plLocalSave() { store.set('plans', JSON.stringify(PL.list)); }
async function plInit() {
  plLocalLoad();
  renderPlans();
  let db = null;
  try { db = window.claude && window.claude.use ? await window.claude.use('db') : null; } catch { db = null; }
  if (!db) { PL.src = 'local'; PL.loaded = true; renderPlans(); return; }
  PL.db = db;
  const timer = setTimeout(() => { if (!PL.loaded) { PL.msg = 'Baza se još ne javlja; prikazujem kopiju iz browsera.'; renderPlans(); } }, 10000);
  db.collection('plans').onSnapshot((snap) => {
    PL.list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    PL.src = 'db';
    if (!snap.metadata.fromCache) { PL.loaded = true; PL.msg = ''; clearTimeout(timer); }
    plLocalSave();
    if (!PL.editing) renderPlans();
  }, () => { clearTimeout(timer); PL.src = 'local'; PL.loaded = true; PL.msg = 'Baza nije dostupna; izmene se čuvaju samo u ovom browseru.'; renderPlans(); });
}
async function plSave(plan) {
  plan.updated = new Date().toISOString().slice(0, 10);
  const i = PL.list.findIndex((p) => p.id === plan.id);
  if (i >= 0) PL.list[i] = plan; else PL.list.push(plan);
  plLocalSave();
  if (PL.db) {
    const { id, ...body } = plan;
    try { await PL.db.doc('plans/' + id).set(body); PL.msg = 'Sačuvano.'; } catch (e) { PL.msg = 'Nije sačuvano u bazi (' + ((e && e.code) || 'greška') + '); ostaje u ovom browseru.'; }
  } else PL.msg = 'Sačuvano u ovom browseru.';
}
async function plDelete(id) {
  PL.list = PL.list.filter((p) => p.id !== id); plLocalSave();
  if (PL.db) { try { await PL.db.doc('plans/' + id).delete(); } catch {} }
}
// plans of the current regulation, for the current team or for all teams
const plVisible = (p) => (p.reg || 'M-C') === REG.cur && (!p.team || p.team === TEAMS.cur);
const plSorted = () => PL.list.filter(plVisible).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
function plMatches(p, f) { return !f || PLAN_FIELDS.some(([k]) => (p[k] || '').toLowerCase().includes(f)); }
function plCard(p) {
  const row = (k, label) => (p[k] ? `<div class="pl-row"><b>${esc(label)}:</b> ${esc(p[k]).replace(/\n/g, '<br>')}</div>` : '');
  return `<div class="card pl-card"><h3>${esc(p.name || '(bez imena)')}</h3>
    ${p.keyMons ? `<div class="small muted">${esc(p.keyMons)}</div>` : ''}
    <div class="pl-lead"><span class="pill">Lead</span> ${esc(p.lead || '—')} <span class="pill">Pozadi</span> ${esc(p.back || '—')}</div>
    ${row('maybe', 'Možda')}${row('never', 'Ne nosi')}${row('why', 'Plan')}${row('watch', 'Pazi na')}${row('calcs', 'Calcovi')}
    ${p.team ? `<div class="small muted">samo za tim: ${esc((TEAMS.list.find((t) => t.id === p.team) || {}).name || p.team)}</div>` : ''}
    <div class="row noprint" style="margin-top:6px"><button data-edit="${esc(p.id)}">Izmeni</button><label class="small"><input type="checkbox" data-pick="${esc(p.id)}" ${PL.pick && PL.pick.has(p.id) ? 'checked' : ''}> za štampu</label><span class="small muted">${p.updated ? 'ažurirano ' + esc(p.updated) : ''}</span></div></div>`;
}
function plForm(p) {
  return `<div class="panel"><h2>${p.id ? 'Izmeni plan' : 'Novi plan'}</h2>
    ${PLAN_FIELDS.map(([k, label, ph]) => `<label class="pl-f"><span>${esc(label)}</span>${['why', 'watch', 'calcs', 'maybe', 'never'].includes(k) ? `<textarea data-f="${k}" placeholder="${esc(ph)}" style="min-height:${k === 'why' ? 90 : 56}px">${esc(p[k] || '')}</textarea>` : `<input type="text" data-f="${k}" placeholder="${esc(ph)}" value="${esc(p[k] || '')}">`}</label>`).join('')}
    <label class="pl-f"><span>Važi za</span><select data-f="team"><option value="">sve timove</option>${TEAMS.list.map((t) => `<option value="${esc(t.id)}"${p.team === t.id ? ' selected' : ''}>samo tim: ${esc(t.name)}</option>`).join('')}</select></label>
    <p class="small muted">Regulacija: ${esc(p.reg || REG.cur)}</p>
    <div class="row" style="margin-top:8px"><button class="primary" id="pl-save">Sačuvaj</button><button id="pl-cancel">Otkaži</button>${p.id ? '<button id="pl-del" class="bad">Obriši</button>' : ''}</div></div>`;
}
function renderPlans() {
  const out = $('p-out'); if (!out) return;
  if (!PL.pick) PL.pick = new Set();
  const nVis = PL.list.filter(plVisible).length;
  $('p-msg').textContent = [PL.msg, `Reg ${REG.cur}, tim ${curTeam().name}: ${nVis} planova` + (PL.src === 'db' ? ' (baza aplikacije)' : ' (samo ovaj browser)')].filter(Boolean).join(' · ');
  if (PL.editing) { out.innerHTML = plForm(PL.editing); return; }
  const f = PL.filter.trim().toLowerCase();
  const list = plSorted().filter((p) => plMatches(p, f));
  out.innerHTML = list.length ? `<div class="cards pl-cards">${list.map(plCard).join('')}</div>` : `<div class="panel muted">${nVis ? 'Nema planova za ovaj filter.' : `Još nema planova za Reg ${esc(REG.cur)}. Klikni "Novi plan".`}</div>`;
}
// printable page (opens in a new file you print with Ctrl+P)
function plPrintHtml(plans) {
  const row = (p, k, label) => (p[k] ? `<p><b>${esc(label)}:</b> ${esc(p[k]).replace(/\n/g, '<br>')}</p>` : '');
  return `<!DOCTYPE html><html lang="sr"><head><meta charset="utf-8"><title>VGC planovi</title><style>
body{font:12pt/1.35 Georgia,serif;color:#111;margin:14mm}h1{font:600 16pt system-ui,sans-serif;margin:0 0 4mm}
.p{border:1px solid #999;border-radius:4px;padding:3mm 4mm;margin:0 0 4mm;break-inside:avoid}
h2{font:600 13pt system-ui,sans-serif;margin:0 0 1mm}.k{color:#444;font-size:10pt;margin:0 0 2mm}
.l{font:600 11pt system-ui,sans-serif;margin:0 0 2mm}p{margin:1mm 0}@page{margin:12mm}</style></head><body>
<h1>VGC Reg ${esc(REG.cur)} · ${esc(curTeam().name)} · planovi za matchupe</h1>${plans.map((p) => `<div class="p"><h2>${esc(p.name)}</h2>${p.keyMons ? `<div class="k">${esc(p.keyMons)}</div>` : ''}
<div class="l">Lead: ${esc(p.lead || '—')} · Pozadi: ${esc(p.back || '—')}</div>${row(p, 'maybe', 'Možda')}${row(p, 'never', 'Ne nosi')}${row(p, 'why', 'Plan')}${row(p, 'watch', 'Pazi na')}${row(p, 'calcs', 'Calcovi')}</div>`).join('')}
<scr` + `ipt>window.onload=()=>{try{window.print()}catch(e){}}</scr` + `ipt></body></html>`;
}
function plPrintText(plans) {
  return plans.map((p) => [`== ${p.name} ==`, p.keyMons && `(${p.keyMons})`, `Lead: ${p.lead || '—'} | Pozadi: ${p.back || '—'}`, p.maybe && `Možda: ${p.maybe}`, p.never && `Ne nosi: ${p.never}`, p.why && `Plan: ${p.why}`, p.watch && `Pazi na: ${p.watch}`, p.calcs && `Calcovi: ${p.calcs}`].filter(Boolean).join('\n')).join('\n\n');
}
async function plPrint() {
  const chosen = plSorted().filter((p) => PL.pick.has(p.id));
  const plans = chosen.length ? chosen : plSorted();
  if (!plans.length) { PL.msg = 'Nema planova za štampu.'; renderPlans(); return; }
  let dl = null;
  try { dl = window.claude && window.claude.use ? await window.claude.use('downloads') : null; } catch { dl = null; }
  if (dl) {
    try { await dl.save({ filename: 'vgc-planovi.html', data: plPrintHtml(plans) }); PL.msg = 'Preuzeto: otvori vgc-planovi.html i štampaj (otvara se dijalog za štampu).'; }
    catch { PL.msg = 'Preuzimanje odbijeno; koristi "Kopiraj tekst".'; }
  } else PL.msg = 'Preuzimanje nije dostupno ovde; koristi "Kopiraj tekst".';
  renderPlans();
}
// plan for a pasted OTS team: the one with most key Pokemon in common
// Plan that fits a team: most of the plan's key Pokemon must be on it (at least 2, and at least 60% of the
// plan's list), so a plan for another archetype that only shares one or two common Pokemon is not offered.
function planMatch(sets) {
  const names = sets.map((s) => (s.species || '').toLowerCase().trim()).filter(Boolean);
  const hit = (k) => names.some((nm) => nm === k || nm.startsWith(k + '-') || k.startsWith(nm + '-') || nm.includes(k) && k.length >= 4);
  let best = null;
  for (const p of PL.list.filter(plVisible)) {
    const keys = (p.keyMons || '').toLowerCase().split(/[,;/]+/).map((x) => x.trim()).filter(Boolean);
    if (!keys.length) continue;
    const matched = keys.filter(hit), missing = keys.filter((k) => !hit(k));
    const ok = matched.length >= 2 && matched.length >= Math.ceil(0.6 * keys.length);
    if (ok && (!best || matched.length > best.matched.length)) best = { plan: p, matched, missing };
  }
  return best;
}
function planForTeam(sets) { const m = planMatch(sets); return m ? m.plan : null; }
function wirePlans() {
  $('p-new').addEventListener('click', () => { PL.editing = { id: '', name: '' }; renderPlans(); });
  $('p-filter').addEventListener('input', (e) => { PL.filter = e.target.value; renderPlans(); });
  $('p-print').addEventListener('click', plPrint);
  $('p-copy').addEventListener('click', () => copy(plPrintText(plSorted().filter((p) => PL.pick.has(p.id)).length ? plSorted().filter((p) => PL.pick.has(p.id)) : plSorted()), $('p-msg')));
  $('p-out').addEventListener('change', (e) => { const id = e.target.dataset && e.target.dataset.pick; if (id) { if (e.target.checked) PL.pick.add(id); else PL.pick.delete(id); } });
  $('p-out').addEventListener('click', async (e) => {
    const ed = e.target.closest('[data-edit]');
    if (ed) { const p = PL.list.find((x) => x.id === ed.dataset.edit); PL.editing = { ...p }; renderPlans(); return; }
    if (e.target.id === 'pl-cancel') { PL.editing = null; renderPlans(); return; }
    if (e.target.id === 'pl-del') {
      if (e.target.dataset.sure) { await plDelete(PL.editing.id); PL.editing = null; renderPlans(); }
      else { e.target.dataset.sure = '1'; e.target.textContent = 'Sigurno obriši?'; }
      return;
    }
    if (e.target.id === 'pl-save') {
      const p = { ...PL.editing };
      $('p-out').querySelectorAll('[data-f]').forEach((el) => { p[el.dataset.f] = el.value.trim(); });
      if (!p.name) { PL.msg = 'Upiši ime matchupa.'; renderPlans(); return; }
      p.reg = p.reg || REG.cur;
      if (!p.id) { let id = planId(p.name), n = 2; while (PL.list.some((x) => x.id === id)) id = planId(p.name) + '-' + n++; p.id = id; }
      PL.editing = null;
      await plSave(p); renderPlans();
    }
  });
  plInit();
}
