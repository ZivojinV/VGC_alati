// ---------- Storage: the artifact's db keeps everything; localStorage is only a cache ----------
// Teams, meta lists, speed lists, settings, drill progress: one doc per key in the db collection "prefs",
// so they survive another browser, another device or cleared site data.
// games / plans / disagree have their own db collections; replay is only the last pasted log; pz-res is the last
// endgame result (a cache; "Sačuvaj analizu trajno" saves analyses to the db). Values over PREF_MAX stay local.
// Load: the db is read before the app starts. A key changed in this browser after its last db save is uploaded;
// otherwise the db wins. Teams are merged (union), so a team that exists only in this browser is never lost.
const LS_PREFIX = 'vgc-tools-v1-';
const PREF_SKIP = /^(games|plans|disagree|replay|pz-res)$/;
const PREF_MAX = 400000;
const PREF_MT = '__mt'; // local modification time per key
const prefId = (k) => 'k_' + encodeURIComponent(k).replace(/[^A-Za-z0-9]/g, (c) => '_' + c.charCodeAt(0).toString(16).padStart(2, '0'));
const lsGet = (k) => { try { return localStorage.getItem(LS_PREFIX + k); } catch { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(LS_PREFIX + k, v); } catch {} };
const PREFS = { db: null, state: 'local', pending: new Map(), timer: 0, flushing: false, mt: {}, failed: 0 };
try { PREFS.mt = JSON.parse(lsGet(PREF_MT) || '{}') || {}; } catch { PREFS.mt = {}; }
const prefSynced = (k, v) => !k.startsWith('__') && !PREF_SKIP.test(k) && (v == null || String(v).length <= PREF_MAX);
const store = {
  get(k, d) { const v = lsGet(k); return v == null ? d : v; },
  set(k, v) {
    v = String(v);
    if (lsGet(k) === v) return;
    lsSet(k, v);
    if (!prefSynced(k, v)) return;
    PREFS.mt[k] = Date.now();
    lsSet(PREF_MT, JSON.stringify(PREFS.mt));
    prefQueue(k, v);
  },
};
function prefQueue(k, v) {
  PREFS.pending.set(k, v);
  if (PREFS.db && PREFS.state !== 'err') prefShow('saving');
  clearTimeout(PREFS.timer);
  PREFS.timer = setTimeout(prefFlush, 500);
}
async function prefFlush() {
  if (!PREFS.db || PREFS.flushing || !PREFS.pending.size) return;
  PREFS.flushing = true;
  let failed = 0, lastErr = null;
  try {
    while (PREFS.pending.size) {
      const batch = [...PREFS.pending];
      PREFS.pending.clear();
      for (const [k, v] of batch) {
        try { await PREFS.db.doc('prefs/' + prefId(k)).set({ k, v, t: PREFS.mt[k] || Date.now() }); }
        catch (e) { failed++; lastErr = e; if (!PREFS.pending.has(k)) PREFS.pending.set(k, v); }
      }
      if (failed) break;
    }
  } finally { PREFS.flushing = false; }
  PREFS.failed = failed;
  if (failed) { prefShow('err', lastErr); clearTimeout(PREFS.timer); PREFS.timer = setTimeout(prefFlush, 20000); }
  else prefShow('db');
}
function prefShow(state, err) {
  PREFS.state = state;
  const el = document.getElementById('sync');
  if (!el) return;
  const T = {
    db: ['Sačuvano u bazi', 'Timovi, liste i podešavanja se čuvaju u bazi artifacta: vide se u svakom browseru gde si ulogovan.'],
    saving: ['Čuvam…', 'Upisujem izmene u bazu.'],
    err: ['Baza: nije sačuvano', 'Upis u bazu nije uspeo (' + ((err && (err.code || err.message)) || 'greška') + '). Izmene su u ovom browseru; pokušavam ponovo na 20 s.'],
    local: ['Samo u ovom browseru', 'Baza nije dostupna (npr. aplikacija pokrenuta lokalno iz gita): izmene se čuvaju samo u ovom browseru.'],
    stale: ['Baza stigla: klikni da osvežiš', 'Baza se javila tek posle učitavanja stranice i ima drugačije podatke (npr. tim iz drugog browsera). Klikni ovde da ih prikažem.'],
  }[state] || ['', ''];
  el.textContent = T[0];
  el.title = T[1];
  el.className = state;
  el.onclick = state === 'stale' ? () => location.reload() : null;
}
// one read of the whole collection. The server's answer is preferred; a cached answer is used when the server one does
// not follow within 2.5 s (a listener gets no second snapshot when the server data equals the cache, so waiting only
// for fromCache=false could time out and leave the page on this browser's old copy).
function prefsFetch(db) {
  return new Promise((resolve, reject) => {
    let unsub = null, done = false, cached = null, cacheTimer = 0;
    const stop = () => { if (typeof unsub === 'function') unsub(); else setTimeout(() => { if (typeof unsub === 'function') unsub(); }, 0); };
    const finish = (docs) => { if (done) return; done = true; clearTimeout(timer); clearTimeout(cacheTimer); stop(); resolve(docs); };
    const fail = (e) => { if (done) return; if (cached) { finish(cached); return; } done = true; clearTimeout(timer); clearTimeout(cacheTimer); stop(); reject(e); };
    const timer = setTimeout(() => fail(new Error('baza se ne javlja')), 10000);
    unsub = db.collection('prefs').onSnapshot((snap) => {
      const docs = snap.docs.map((d) => d.data());
      if (snap.metadata && snap.metadata.fromCache) { cached = docs; if (!cacheTimer) cacheTimer = setTimeout(() => finish(cached), 2500); return; }
      finish(docs);
    }, fail);
  });
}
// union of two team lists; a team with the same id but other content is kept as a copy
function teamsMerge(remote, local) {
  let R, L;
  try { R = JSON.parse(remote); L = JSON.parse(local); } catch { return remote; }
  if (!Array.isArray(R) || !Array.isArray(L)) return remote;
  const out = R.slice();
  for (const t of L) {
    if (!t || !t.id) continue;
    const same = out.find((x) => x.id === t.id);
    if (!same) { out.push(t); continue; }
    if (same.text === t.text && same.name === t.name) continue;
    if (out.some((x) => x.text === t.text)) continue;
    out.push({ ...t, id: t.id + '-' + Date.now().toString(36), name: (t.name || 'Tim') + ' (iz drugog browsera)' });
  }
  return JSON.stringify(out);
}
async function prefsConnect() {
  if (!(window.claude && window.claude.use)) { prefShow('local'); return; }
  let db = null;
  try { db = await Promise.race([window.claude.use('db'), new Promise((r) => setTimeout(() => r(null), 10000))]); } catch { db = null; }
  if (!db) { prefShow('local'); return; }
  let docs;
  try { docs = await prefsFetch(db); } catch (e) { prefShow('err', e); PREFS.db = db; setTimeout(prefsRetry, 20000); return; }
  prefsMerge(docs);
  PREFS.db = db;
  if (PREFS.pending.size) prefFlush(); else prefShow('db');
}
// the first read failed: try again later; this browser's changes are uploaded once the db answers
// The page already started on this browser's copy, so db values that differ are written to the cache and the header
// offers a reload to show them.
async function prefsRetry() {
  try {
    const changed = prefsMerge(await prefsFetch(PREFS.db));
    prefFlush();
    if (changed) prefShow('stale'); else if (!PREFS.pending.size) prefShow('db');
  } catch (e) { prefShow('err', e); setTimeout(prefsRetry, 20000); }
}
// returns true if a value in this browser was replaced with the db's
function prefsMerge(docs) {
  let changed = false;
  const remote = new Map();
  for (const d of docs) if (d && typeof d.k === 'string' && typeof d.v === 'string' && prefSynced(d.k)) remote.set(d.k, d);
  for (const [k, d] of remote) {
    const lv = lsGet(k);
    // teams: a union (nothing lost) only when this browser changed them after the db's last write;
    // otherwise the db already has everything this browser had, so its version simply wins (no "(iz drugog browsera)" copies)
    if (k === 'teams' && lv != null && lv !== d.v && (PREFS.mt[k] || 0) > (d.t || 0)) {
      const merged = teamsMerge(d.v, lv);
      if (merged !== lv) { lsSet(k, merged); changed = true; }
      if (merged !== d.v) { PREFS.mt[k] = Date.now(); prefQueue(k, merged); }
      continue;
    }
    if (lv === d.v) continue;
    const localNewer = lv != null && (PREFS.mt[k] || 0) > (d.t || 0);
    if (localNewer) prefQueue(k, lv);
    else { lsSet(k, d.v); PREFS.mt[k] = d.t || 0; changed = true; }
  }
  // keys that are only in this browser (everything saved before the db was used): upload them
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(LS_PREFIX)) continue;
      const k = key.slice(LS_PREFIX.length);
      if (!prefSynced(k, localStorage.getItem(key)) || remote.has(k)) continue;
      if (!PREFS.mt[k]) PREFS.mt[k] = Date.now();
      PREFS.pending.set(k, localStorage.getItem(key));
    }
  } catch {}
  lsSet(PREF_MT, JSON.stringify(PREFS.mt));
  return changed;
}
window.addEventListener('pagehide', () => { prefFlush(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') prefFlush(); });
await prefsConnect();
