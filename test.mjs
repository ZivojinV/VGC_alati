import fs from 'fs';
import assert from 'assert';
const src = fs.readFileSync(new URL('./logic.js', import.meta.url), 'utf8');
const L = new Function(src + '\nreturn L;')();

const team = `Excadrill @ Focus Sash
Ability: Sand Rush
EVs: 32 Atk / 2 Def / 32 Spe
Jolly Nature
- High Horsepower
- Iron Head
- Rock Slide
- Protect

Tyranitar-Mega @ Tyranitarite
Ability: Sand Stream
Level: 50
EVs: 12 HP / 19 Atk / 3 Def / 32 Spe
Jolly Nature
- Rock Slide
- Knock Off
- Low Kick
- Protect

Sneasler @ White Herb
Ability: Unburden
Level: 50
EVs: 20 HP / 11 Def / 5 SpD / 30 Spe
Adamant Nature
- Dire Claw
- Close Combat
- Coaching
- Protect

Indeedee (M) @ Choice Scarf
Ability: Psychic Surge
Level: 50
EVs: 2 HP / 6 Def / 28 SpA / 30 Spe
Modest Nature
- Expanding Force
- Trick
- Mystical Fire
- Protect

Salamence-Mega @ Salamencite
Ability: Intimidate
Level: 50
EVs: 3 HP / 31 SpA / 32 Spe
Timid Nature
- Hyper Voice
- Flamethrower
- Draco Meteor
- Protect

Milotic @ Sitrus Berry
Ability: Competitive
Level: 50
EVs: 30 HP / 11 Def / 5 SpA / 5 SpD / 15 Spe
Calm Nature
- Scald
- Ice Beam
- Icy Wind
- Protect`;

const sets = L.parseSets(team);
assert.equal(sets.length, 6);
assert.equal(sets[0].species, 'Excadrill');
assert.equal(sets[0].item, 'Focus Sash');
assert.equal(sets[0].statUnit, 'sp');
assert.deepEqual(sets[1].sp, { hp: 12, atk: 19, def: 3, spa: 0, spd: 0, spe: 32 });
assert.equal(sets[3].species, 'Indeedee');
assert.equal(sets[3].gender, 'M');
assert.deepEqual(sets[2].moves, ['Dire Claw', 'Close Combat', 'Coaching', 'Protect']);
for (const s of sets) assert.ok(L.spTotal(s.sp) <= 66, s.species);

// Real-game check: old Excadrill (2 HP) had 187 HP in the replay log. Base HP 110.
assert.equal(L.calcStat('hp', 110, 2, 'Adamant'), 187);
// Mega Tyranitar (base 100/164/150/95/120/71), Jolly 12 HP / 19 Atk / 32 Spe
assert.equal(L.calcStat('hp', 100, 12, 'Jolly'), 187);
assert.equal(L.calcStat('atk', 164, 19, 'Jolly'), 203);
assert.equal(L.calcStat('spe', 71, 32, 'Jolly'), 135);
// SP <-> EV equivalence vs mainline formula at Lv50, IV31
for (const base of [45, 71, 100, 130]) for (let sp = 0; sp <= 32; sp++) {
  const ev = L.spToEv(sp);
  const main = Math.floor((Math.floor(((2 * base + 31 + Math.floor(ev / 4)) * 50) / 100) + 5) * 1.1);
  assert.equal(L.calcStat('spe', base, sp, 'Jolly'), main, `spe base ${base} sp ${sp}`);
  const hpMain = Math.floor(((2 * base + 31 + Math.floor(ev / 4)) * 50) / 100) + 60;
  assert.equal(L.calcStat('hp', base, sp, 'Hardy'), hpMain);
  assert.equal(L.evToSp(ev), sp);
}
// EV export converts
const evSet = L.parseSets('Garchomp @ Life Orb\nEVs: 4 HP / 252 Atk / 252 Spe\nJolly Nature\n- Earthquake')[0];
assert.equal(evSet.statUnit, 'ev');
assert.deepEqual(evSet.sp, { hp: 1, atk: 32, def: 0, spa: 0, spd: 0, spe: 32 });
// nickname + form tags
const nk = L.parseSets('Bob (Basculegion [Female]) (F) @ Focus Sash\nAbility: Adaptability\n- Shadow Ball')[0];
assert.equal(nk.species, 'Basculegion-F'); assert.equal(nk.nickname, 'Bob');
assert.equal(L.parseSets('Sinistcha [Unremarkable Form] @ Sitrus Berry\n- Matcha Gotcha')[0].species, 'Sinistcha');

// Speed: Excadrill Jolly 32 Spe base 88 -> 154, sand -> 308
const exSpe = L.calcStat('spe', 88, 32, 'Jolly');
assert.equal(exSpe, 154);
assert.equal(L.finalSpeed(exSpe, 'Sand Rush', 'Focus Sash', { weather: 'Sand' }), 308);
assert.equal(L.finalSpeed(exSpe, 'Sand Rush', 'Focus Sash', { weather: 'Sand', tailwind: true }), 616);
assert.equal(L.finalSpeed(101, '', 'Choice Scarf', {}), 151); // 151.5 -> rounds half down
assert.equal(L.finalSpeed(100, '', '', { stage: -1 }), 66);
assert.equal(L.finalSpeed(100, '', '', { paralyzed: true }), 50);

// Assumptions
assert.deepEqual(L.assumeSp({ nature: 'Adamant' }, 'worst-off'), { hp: 2, atk: 32, def: 0, spa: 32, spd: 0, spe: 0 });
assert.equal(L.spTotal(L.assumeSp({ nature: 'Quiet' }, 'popular', { special: true })), 66);
assert.deepEqual(L.assumeSp({ nature: 'Brave' }, 'popular', { physical: true }), { hp: 32, atk: 32, def: 2, spa: 0, spd: 0, spe: 0 });
for (const mode of ['worst-off', 'worst-def-phys', 'worst-def-spec', 'popular']) {
  for (const c of [{ physical: true }, { special: true }, { physical: true, special: true }, {}]) {
    assert.ok(L.spTotal(L.assumeSp({ nature: 'Jolly' }, mode, c)) <= 66, mode);
  }
}

// Flags
const mine = sets.map((s) => ({ ...s, baseAbility: s.ability, moveTypes: { 'High Horsepower': 'Ground', 'Close Combat': 'Fighting', 'Low Kick': 'Fighting', 'Scald': 'Water' }, spreadMoves: s.moves.filter((m) => ['Rock Slide', 'Hyper Voice', 'Icy Wind'].includes(m)) }));
const gambit = { species: 'Kingambit', ability: 'Defiant', item: 'Chople Berry', moves: ['Sucker Punch', 'Iron Head', 'Kowtow Cleave', 'Low Kick'] };
const f = L.threatFlags(gambit, mine).map((x) => x.text).join('\n');
assert.ok(/Defiant: NE ulazi Intimidate/.test(f), f);
assert.ok(/Chople Berry: prvi Fighting napad.*Tyranitar-Mega Low Kick.*Sneasler Close Combat/.test(f), f);
assert.ok(/Sucker Punch/.test(f));
const pel = L.threatFlags({ species: 'Pelipper', ability: 'Drizzle', item: 'Damp Rock', moves: ['Wide Guard', 'Hurricane'] }, mine).map((x) => x.text).join('\n');
assert.ok(/rat vremena.*Sand/.test(pel), pel);
assert.ok(/Wide Guard blokira tvoje:.*Excadrill Rock Slide/.test(pel), pel);
const tf = L.teamFlags([{ species: 'Farigiraf', moves: ['Trick Room'], ability: 'Armor Tail' }, { species: 'Indeedee-F', moves: ['Trick Room', 'Follow Me'], ability: 'Psychic Surge' }]);
assert.ok(tf[0].includes('hard TR'));
assert.equal(L.koClass(100, 120), 'ko1');
assert.equal(L.koClass(90, 105), 'ko1p');
// export round trip
assert.deepEqual(L.parseSets(L.exportSet(sets[1]))[0].sp, sets[1].sp);
console.log('all logic tests passed');
