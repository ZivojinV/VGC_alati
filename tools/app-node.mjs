// The app's own code (replay parser, set resolution, damage-based spread inference, buildSolverState, solver)
// running in Node without a browser: the same sources build.mjs puts into dist/index.html, with a tiny DOM stub.
// Libraries: @smogon/calc 0.11 + @pkmn/dex from node_modules (the browser loads the same from jsDelivr).
import fs from 'fs';
import * as calc from '@smogon/calc';
import { Dex } from '@pkmn/dex';
const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
export function appSource() {
  const html = read('app.html');
  const classic = html.slice(html.indexOf('<script>') + 8, html.indexOf('</script>'));
  let mod = html.slice(html.indexOf('<script type="module">') + 22, html.lastIndexOf('</script>'));
  const cut = mod.indexOf('\ninit();\nloadLibs()');
  if (cut < 0) throw new Error('app.html: init()/loadLibs() not found');
  mod = mod.slice(0, cut);
  const sub = { LOGIC: 'logic.js', REPLAY: 'replay.js', SOLVER: 'solver.js', CALCCORE: 'calc-core.js', REPLAYUI: 'replay-ui.js', SOLVERUI: 'solver-ui.js', TRAINERUI: 'trainer-ui.js', PLANSUI: 'plans-ui.js', TESTERUI: 'tester-ui.js', CHECKLISTUI: 'checklist-ui.js', DISAGREEUI: 'disagree-ui.js', LIBRARYUI: 'library-ui.js', POSITIONUI: 'position-ui.js', DRILLUI: 'drill-ui.js', SHEETUI: 'sheet-ui.js', PREFS: 'prefs.js', TEAMDRILLUI: 'team-drill-ui.js' };
  const data = { TEAM: 'team.txt', META: 'meta-sets.txt', METAMD: 'meta-sets-md.txt', SPEEDXMD: 'speed-extra-md.txt', TEAMFACTS: 'team-facts.txt', ROSTERMD: 'roster-md.txt', ITEMSMD: 'items-md.txt' };
  // same placeholders as build.mjs; code files are filled in turn (team-drill-ui.js holds TEAMFACTS)
  const fill = (s) => s.replace(/\/\*([A-Z]+)\*\//g, (m, k) => k === 'METAMDOLD' ? JSON.stringify(['meta-sets-md-v1.txt', 'meta-sets-md-v2.txt', 'meta-sets-md-v3.txt'].map(read)) : data[k] ? JSON.stringify(read(data[k])) : k === 'WORKERSRC' ? '""' : sub[k] ? fill(read(sub[k])).replace(/^await prefsConnect\(\);$/m, '/* no artifact db in Node */') : m);
  return fill(classic) + '\n' + fill(mod) + `
// ---- Node hook: libraries in, the same flow as loadLibs().then(...) without rendering ----
C = __calc; Dex = __dex; GEN = C.Generations.get(9);
teamsLoad(); regApplyInputs(); $('t-input').value = curTeam().text;
ready = true; loadCustom(); loadTeam(); meta = L.parseSets($('x-input').value).map(resolveSet);
// typical spreads of meta sets (computeTB, which the page runs in the background), synchronously
{ TB.gen++; TB.map.clear(); TB.why.clear(); const pool = meta.filter((i) => i.ok);
  for (const m of pool.filter((m) => !(m.set.sp && L.spTotal(m.set.sp) > 0))) { const fb = L.assumeSp(m.set, 'popular', m.cats); if (fb.hp === 32 && fb.def === 17 && fb.spd === 17) continue; let r = null; try { r = tbFor(m, pool); } catch (e) { r = null; } if (r) TB.map.set(tbKey(m.set), r.sp); }
  TB.done = true; }
// replay → lastReplay exactly like renderReplay() (parser, side by nick, damage + speed checks for inference)
function __load(text, nick) {
  $('r-nick').value = nick; $('r-side').value = '';
  const rp = R.parse(R.extractLog(text));
  const me = replaySide(rp);
  const D = damageChecks(rp, me);
  let SPI = []; try { SPI = speedInfer(rp, me); } catch (e) { SPI = []; }
  lastReplay = { rp, me, D, SPI };
  return lastReplay;
}
return { S, L, R, makeDmg, store, solverCfg, buildSolverState, regForWorker, actualJoint, matchJoint, evText, load: __load, get team() { return team; }, get meta() { return meta; },
  // Pozicija editor: build a position from sets (tests)
  PZ, pzEntry, pzBuild, pzEmptyField,
  // optimizer / tester (tests)
  get T() { return window.VGCT; }, calcWith, resolveSet, getCustom: () => CUSTOM };`;
}
// minimal DOM: every element accepts anything and returns empty values
function domStub() {
  const els = new Map();
  const mk = () => new Proxy({ value: '', textContent: '', innerHTML: '', checked: false, style: {}, dataset: {}, classList: { toggle() {}, add() {}, remove() {}, contains: () => false } }, {
    get: (o, k) => (k in o ? o[k] : typeof k === 'string' ? () => [] : undefined), set: (o, k, v) => { o[k] = v; return true; },
  });
  const document = { getElementById: (id) => { if (!els.has(id)) els.set(id, mk()); return els.get(id); }, querySelectorAll: () => [], querySelector: () => null, addEventListener() {}, createElement: mk, title: '' };
  const mem = new Map();
  const localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const window = { addEventListener() {}, location: { hash: '' } };
  return { document, localStorage, window, location: window.location, navigator: { hardwareConcurrency: 1 } };
}
// opts.reg: start in that regulation (e.g. 'M-D': its roster and meta sets)
export function loadApp(opts = {}) {
  const g = domStub();
  if (opts.reg) g.localStorage.setItem('vgc-tools-v1-reg', opts.reg);
  const fn = new Function('document', 'localStorage', 'window', 'location', 'navigator', '__calc', '__dex', appSource());
  return fn(g.document, g.localStorage, g.window, g.location, g.navigator, calc.calculate ? calc : calc.default, Dex);
}
