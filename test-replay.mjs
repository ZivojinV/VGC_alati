import fs from 'fs'; import assert from 'assert';
const src = fs.readFileSync('logic.js','utf8') + fs.readFileSync('replay.js','utf8');
const { L, R } = new Function(src + '\nreturn {L, R};')();
const rp = R.parse(fs.readFileSync('sample-replay.log','utf8'));
assert.equal(rp.players.p1, 'tvoje ime'); assert.equal(rp.winner, 'pechugadepollico');
assert.ok(rp.format.includes('Champions'));
assert.equal(rp.sheets.p2.length, 4); assert.equal(rp.sheets.p2[3].itemId, 'chopleberry');
assert.deepEqual(rp.sheets.p1[1].evs, { hp: 12, atk: 19, def: 3, spa: 0, spd: 0, spe: 32 });
assert.equal(rp.sheets.p2[0].evs, null);
assert.deepEqual(rp.leads.p1, ['Tyranitar', 'Excadrill']);
const t1 = rp.turns[1].events;
const eq = t1.find((e) => e.t === 'move' && e.move === 'Earthquake');
assert.equal(eq.hits[0].before - eq.hits[0].after, 89); assert.deepEqual(eq.immune, ['p1:Salamence']);
assert.equal(eq.ctx.weather, 'Sand'); assert.equal(eq.atk.boosts.atk, -1);
const ih = t1.find((e) => e.move === 'Iron Head'); assert.equal(ih.hits[0].after, 0); assert.equal(ih.ctx.side.p2.tailwind, true);
assert.equal(rp.mons['p1:Tyranitar'].species, 'Tyranitar-Mega');
const sand = t1.find((e) => e.t === 'residual'); assert.equal(sand.from, 'Sandstorm');
const H = R.hints(rp, 'p1');
for (const h of H) console.log(`T${h.turn} [${h.cat}] ${h.text}`);
assert.ok(H.some((h) => /Intimidate \(Salamence\) u Defiant \(Kingambit\)/.test(h.text)));
assert.ok(H.some((h) => /Dupli napad u Protect \(Garchomp\)/.test(h.text)));
assert.ok(H.some((h) => /Excadrill pao od priority napada \(Kingambit Sucker Punch\)/.test(h.text)));
assert.ok(!H.some((h) => /Tyranitar-Mega pao pre nego/.test(h.text)), 'TTar moved before fainting');
assert.ok(H.some((h) => /neto \+1 Atk/.test(h.text)));
assert.ok(H.some((h) => /Salamence Draco Meteor/.test(h.text)) );
assert.ok(!H.some((h) => /Whimsicott/.test(h.text) && /pao/.test(h.text)), 'opp faints not hints');
const S = R.summary(rp, 'p1');
console.log(JSON.stringify(S));
assert.equal(S.won, false); assert.deepEqual(S.ko.opp, ['Whimsicott (T1)']);
assert.ok(S.unused.some((u) => u.species === 'Salamence' && u.moveIds.includes('hypervoice')));
// HTML wrapper
const html = `<html><script type="text/plain" class="battle-log-data">${fs.readFileSync('sample-replay.log','utf8')}</script></html>`;
assert.equal(R.parse(html).winner, 'pechugadepollico');
assert.equal(rp.errors.length, 0, rp.errors.join('\n'));
console.log('replay tests passed');
{
  const base = fs.readFileSync('sample-replay.log', 'utf8').split('\n').slice(0, 22).join('\n');
  const log = base + `
|move|p2a: Whimsicott|Hypnosis|p1a: Tyranitar
|-status|p1a: Tyranitar|slp|[from] move: Hypnosis
|move|p2b: Garchomp|Yawn|p1b: Excadrill
|-start|p1b: Excadrill|move: Yawn|[of] p2b: Garchomp
|turn|2
|cant|p1a: Tyranitar|slp
|turn|3
|cant|p1a: Tyranitar|slp
|turn|4
`;
  const r = R.parse(log);
  const t2 = r.turns.find((t) => t.n === 2), t4 = r.turns.find((t) => t.n === 4);
  const ttar = (t) => Object.values(t.start.mons || t.start).find((m) => m && m.species === 'Tyranitar');
  const find = (t, sp) => { const s = t.start; const all = s.mons ? Object.values(s.mons) : Object.values(s.p1 || {}); return all.find((m) => m && m.species === sp); };
  const a2 = find(t2, 'Tyranitar'), a4 = find(t4, 'Tyranitar');
  assert.equal(a2.status, 'slp'); assert.equal(a2.slpAttempts, 0); assert.equal(a4.slpAttempts, 2);
  assert.equal(find(t2, 'Excadrill').yawn, 1); assert.equal(find(t4, 'Excadrill').yawn, 0);
  console.log('sleep parse ok');
}
{
  const base = fs.readFileSync('sample-replay.log', 'utf8').split('\n').slice(0, 22).join('\n');
  const log = base + `
|move|p2a: Whimsicott|Confuse Ray|p1a: Tyranitar
|-start|p1a: Tyranitar|confusion
|move|p2b: Garchomp|Toxic|p1b: Excadrill
|-status|p1b: Excadrill|tox
|-damage|p1b: Excadrill|94/100 tox|[from] psn
|turn|2
|-activate|p1a: Tyranitar|confusion
|move|p1a: Tyranitar|Rock Slide|p2a: Whimsicott
|-damage|p1b: Excadrill|81/100 tox|[from] psn
|turn|3
`;
  const r = R.parse(log);
  const find = (t, sp) => Object.values(t.start.mons).find((m) => m && m.species === sp);
  const t2 = r.turns.find((t) => t.n === 2), t3 = r.turns.find((t) => t.n === 3);
  assert.equal(find(t2, 'Tyranitar').conf, 1); assert.equal(find(t2, 'Tyranitar').confN, 0); assert.equal(find(t3, 'Tyranitar').confN, 1);
  assert.equal(find(t2, 'Excadrill').toxN, 1); assert.equal(find(t3, 'Excadrill').toxN, 2);
  console.log('confusion/toxic parse ok');
}
{
  // volatiles from a real log: Infestation trap, Stomping Tantrum fail
  const r = R.parse(fs.readFileSync('test-di-g1.log', 'utf8'));
  const find = (t, sp) => Object.values(t.start.mons).find((m) => m && m.species === sp && !m.fainted);
  const T = (n) => r.turns.find((t) => t.n === n);
  const mil2 = Object.entries(T(2).start.mons).find(([k, m]) => m.species === 'Milotic')[1];
  assert.ok(mil2.trap && /Toxapex/.test(mil2.trap.by) && mil2.trap.left === 3, JSON.stringify(mil2.trap));
  const gar6 = Object.values(T(6).start.mons).find((m) => /Garchomp/.test(m.species));
  assert.equal(gar6.lastFailed, true);
  const base = fs.readFileSync('sample-replay.log', 'utf8').split('\n').slice(0, 22).join('\n');
  const log = base + `
|move|p2a: Whimsicott|Taunt|p1a: Tyranitar
|-start|p1a: Tyranitar|move: Taunt
|move|p2b: Garchomp|Substitute|p2b: Garchomp
|-start|p2b: Garchomp|Substitute
|move|p1b: Excadrill|Iron Head|p2a: Whimsicott
|-damage|p2a: Whimsicott|50/100
|turn|2
|move|p2a: Whimsicott|Encore|p1b: Excadrill
|-start|p1b: Excadrill|Encore
|-fieldactivate|move: Perish Song
|-start|p1a: Tyranitar|perish3
|turn|3
`;
  const q = R.parse(log);
  const t2 = q.turns.find((t) => t.n === 2), t3 = q.turns.find((t) => t.n === 3);
  assert.equal(find(t2, 'Tyranitar').taunt, 2); assert.equal(find(t2, 'Garchomp').sub, true);
  assert.deepEqual(find(t3, 'Excadrill').encore, { move: 'Iron Head', left: 2 });
  assert.equal(find(t3, 'Tyranitar').perish, 3);
  console.log('volatiles parse ok');
}
