// Reg M-D meta sets (meta-sets-md.txt): every set resolves without warnings and is the default when M-D is chosen.
import assert from 'assert';
import fs from 'fs';
import { loadApp } from '../tools/app-node.mjs';
const A = loadApp({ reg: 'M-D' });
const want = A.L.parseSets(fs.readFileSync(new URL('../meta-sets-md.txt', import.meta.url), 'utf8')).length;
assert.equal(A.meta.length, want, 'M-D starts from meta-sets-md.txt');
// allowed: abilities the calc itself does not model (the simulator handles Special Order)
const bad = A.meta.filter((i) => !i.ok || i.warnings.some((w) => !/nije modelovana/.test(w)));
for (const i of bad) console.log(i.label, i.ok ? '' : 'NOT OK', i.warnings);
assert.equal(bad.length, 0, 'every M-D set resolves without warnings');
assert.equal(A.meta[0].species.name, 'Rillaboom', 'ordered by usage');
const C = loadApp();
assert.ok(!C.meta.some((i) => i.label.startsWith('Regidrago')), 'M-C meta unchanged');
console.log(`md-meta ok (${A.meta.length} sets)`);
