import fs from 'fs';
const src = fs.readFileSync('t/law-toy.mjs', 'utf8').split('const ctx = ')[0];
fs.writeFileSync('t/_lawc.mjs', src + `
console.log('joints', mj.length, oj.length);
const seen = new Map(); for (const a of mj) { const d = S.describe(st, 'me', a); seen.set(d, (seen.get(d) || 0) + 1); }
console.log('dup descr', [...seen.entries()].filter(([, n]) => n > 1).length);
console.log(mj.slice(0, 12).map((a) => S.describe(st, 'me', a)));
`);
