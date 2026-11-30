import fs from 'fs'; import assert from 'assert';
process.chdir('/home/claude/vgc');
const { S } = new Function(fs.readFileSync('solver.js', 'utf8') + '\nreturn {S};')();
// rock paper scissors
let r = S.solveLP([[0, -1, 1], [1, 0, -1], [-1, 1, 0]]);
console.log(r); assert.ok(Math.abs(r.value) < 1e-9 && r.x.every((v) => Math.abs(v - 1 / 3) < 1e-9) && r.y.every((v) => Math.abs(v - 1 / 3) < 1e-9));
// matching pennies skewed
r = S.solveLP([[3, -1], [-2, 1]]); console.log(r); // value: (3*1 - (-1)(-2))/(3+1+2+1)=1/7
assert.ok(Math.abs(r.value - 1 / 7) < 1e-9);
// saddle
r = S.solveLP([[1, 2], [0, 5], [3, 4]]); console.log(r); assert.ok(Math.abs(r.value - 3) < 1e-9 && r.x[2] > 0.999 && r.y[0] > 0.999);
// random vs regret matching
for (let t = 0; t < 200; t++) {
  const R = 2 + (t % 7), C = 2 + ((t * 3) % 8);
  const A = Array.from({ length: R }, () => Array.from({ length: C }, () => Math.random() * 2 - 1));
  const a = S.solveLP(A), b = S.solveNash(A, 20000);
  // verify: x guarantees value, y holds value
  for (let j = 0; j < C; j++) assert.ok(A.reduce((s, row, i) => s + a.x[i] * row[j], 0) >= a.value - 1e-7, 'x guarantee');
  for (let i = 0; i < R; i++) assert.ok(A[i].reduce((s, v, j) => s + v * a.y[j], 0) <= a.value + 1e-7, 'y guarantee');
  assert.ok(Math.abs(a.value - b.value) < 0.02, 'vs regret ' + a.value + ' ' + b.value);
}
console.log('LP ok');
