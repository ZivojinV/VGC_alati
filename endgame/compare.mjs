// Compare two endgame bench runs value by value at every depth both finished (finished depths do not depend on
// the time limit or CPU load). Lists positions whose values changed and whether an ally attack is an option there.
//   node endgame/compare.mjs before after
import fs from 'fs';
import { loadApp } from '../tools/app-node.mjs';
import { buildSuite, materialize } from './suite.mjs';
const [a, b] = process.argv.slice(2);
const load = (l) => Object.fromEntries(JSON.parse(fs.readFileSync(`endgame/out-${l}.json`, 'utf8')).res.map((r) => [r.id, r]));
const A0 = load(a), B0 = load(b);
const App = loadApp();
const suite = Object.fromEntries(buildSuite(App).map((e) => [e.id, e]));
let same = 0, changed = [], noCommon = 0;
for (const id of Object.keys(A0)) {
  const x = A0[id], y = B0[id];
  if (!y || x.error || y.error) continue;
  const dx = Object.fromEntries((x.depths || []).map((d) => [d[0], d[1]])), dy = Object.fromEntries((y.depths || []).map((d) => [d[0], d[1]]));
  const common = Object.keys(dx).filter((d) => d in dy);
  if (!common.length) { noCommon++; continue; }
  const diff = common.filter((d) => Math.abs(dx[d] - dy[d]) > 1e-4);
  if (!diff.length) { same++; continue; }
  const { st, reg } = materialize(App, suite[id]);
  const dmg = App.makeDmg(reg);
  const ally = ['me', 'opp'].map((sd) => App.S.jointActions(st, sd, { dmg, predictSwitch: false }).filter((j) => j.some((q) => q && q.ally)).length);
  changed.push({ id, cls: x.cls, size: x.size, depths: diff.map((d) => `d${d}: ${dx[d]} → ${dy[d]}`).join(', '), allyRoot: ally });
}
console.log(`isti na svim zajedničkim dubinama: ${same}, promenjeni: ${changed.length}, bez zajedničke dubine: ${noCommon}`);
for (const c of changed) console.log(`${c.id} (${c.cls} ${c.size}) ${c.depths} | napad u partnera u korenu: ja ${c.allyRoot[0]}, on ${c.allyRoot[1]}`);
