import fs from 'fs';
process.chdir('/home/claude/vgc');
const src = fs.readFileSync('t/exact.mjs', 'utf8').replace(/for \(const d of \[1, 2, 3\]\)[\s\S]*?\n}\n/, '').replace('[1, 2, 3, 4]', '[1, 2, 3, 4]');
fs.writeFileSync('t/_prof_run.mjs', src);
