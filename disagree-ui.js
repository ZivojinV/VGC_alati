// ---------- "I disagree with the solver" log ----------
// Each entry = a position where the user would play something else, with their reasoning.
// Stored in the artifact database (disagree/<id>) so Claude can read them and fix the engine.
const DG = { db: null, tried: false, count: 0 };
async function dgDb() {
  if (DG.tried) return DG.db;
  DG.tried = true;
  try { DG.db = window.claude && window.claude.use ? await window.claude.use('db') : null; } catch { DG.db = null; }
  return DG.db;
}
function dgLocal() { try { return JSON.parse(store.get('disagree', '[]')) || []; } catch { return []; } }
function dgGameLabel(rp) { return `${rp.players.p1 || 'p1'} vs ${rp.players.p2 || 'p2'}${rp.game ? ' G' + rp.game : ''}`; }
// info: { where, rp, turn, side, solverBest, solverVal, mine }
function dgHtml(id, o) {
  o = Object.assign({ title: 'Ne slažem se sa solverom', sub: 'zapiši šta bi ti igrao i zašto; tako popravljamo engine', move: 'Šta bi ti odigrao', why: 'Zašto (šta očekuješ od protivnika, šta solver po tebi ne vidi)' }, o || {});
  return `<details class="card" style="margin-top:8px" id="${id}"><summary class="small"><b>${esc(o.title)}</b> <span class="muted">(${esc(o.sub)})</span></summary>
    <div class="small" style="margin-top:6px"><label>${esc(o.move)} <input type="text" class="dg-move" style="min-width:320px"></label></div>
    <div class="small" style="margin-top:4px"><label>${esc(o.why)}<br><textarea class="dg-why" style="min-height:70px;width:100%"></textarea></label></div>
    <div class="row small" style="margin-top:4px"><button class="dg-save">Sačuvaj</button><span class="muted dg-msg"></span></div></details>`;
}
function dgWire(id, info) {
  const el = $(id); if (!el) return;
  if (info.mine) el.querySelector('.dg-move').value = info.mine;
  el.querySelector('.dg-save').addEventListener('click', async () => {
    const msg = el.querySelector('.dg-msg');
    const entry = {
      when: new Date().toISOString(), where: info.where, game: info.game || dgGameLabel(info.rp), turn: info.turn, side: info.side, reg: REG.cur, team: curTeam().name,
      solverBest: info.solverBest || '', solverVal: info.solverVal || '', myMove: el.querySelector('.dg-move').value.trim(), why: el.querySelector('.dg-why').value.trim(), status: 'novo', ...(info.position ? { position: JSON.stringify(info.position) } : {}),
    };
    if (!entry.myMove && !entry.why) { msg.textContent = 'Upiši bar potez ili razlog.'; return; }
    const local = dgLocal(); local.push(entry); store.set('disagree', JSON.stringify(local.slice(-200)));
    const db = await dgDb();
    const docId = `${entry.when.replace(/[^0-9]/g, '').slice(0, 14)}-${L.toID(entry.game).slice(0, 30)}-t${entry.turn}`;
    if (db) { try { await db.doc('disagree/' + docId).set(entry); msg.textContent = 'Sačuvano. Pogledaću ga sa tobom (ili mi samo reci "pogledaj neslaganja").'; } catch (e) { msg.textContent = 'Sačuvano samo u ovom browseru (baza: ' + ((e && e.code) || 'greška') + ').'; } }
    else msg.textContent = 'Sačuvano u ovom browseru.';
  });
}
