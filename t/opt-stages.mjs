// Spread optimizer with stages (setup boosts and drops), numbers checked by hand (Showdown formulas).
import assert from 'assert';
import { loadApp } from '../tools/app-node.mjs';
const A = loadApp({ reg: 'M-D' }), T = A.T, L = A.L;
const set = (txt) => A.resolveSet(L.parseSets(txt)[0]);
const zard = set('Charizard @ Charizardite X\nAbility: Blaze\nAdamant Nature\n- Dragon Claw\n- Flare Blitz\n- Dragon Dance\n- Protect');
const zardJ = set('Charizard @ Charizardite X\nAbility: Blaze\nJolly Nature\n- Dragon Claw\n- Flare Blitz\n- Dragon Dance\n- Protect');
const inc = set('Incineroar @ Sitrus Berry\nAbility: Intimidate\nEVs: 32 HP\nSassy Nature\n- Fake Out\n- Flare Blitz\n- Parting Shot\n- Knock Off');
const chomp = A.meta.find((i) => i.label === 'Garchomp LO');
const heat = A.meta.find((i) => i.label === 'Heatran-Mega');
const sp = (o) => ({ hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0, ...o });
assert.equal(zard.species.name, 'Charizard-Mega-X'); assert.equal(zard.ability, 'Tough Claws');

// 1) +1 Atk (Dragon Dance) Dragon Claw → 32 HP / 0 Def Sassy Incineroar (HP 95+75+32 = 202, Def 90+20 = 110)
//    Atk 32 Adamant: floor(182*1.1) = 200, +1: 300. BP 80 × Tough Claws 5325/4096 = 104.
//    base = floor(floor(22*104*300/110)/50) + 2 = 126 → rolls 107..126 → STAB ×1.5 (round half down): 160..189
const g1 = T.mkGoal(zard, inc, 'Dragon Claw', 'ohko', 0, 'turn', { aStage: 1 });
const r1 = A.calcWith({ atkInfo: zard, aSp: sp({ atk: 32 }), aBoosts: { atk: 1 }, defInfo: inc, dSp: g1.tSp, dBoosts: {}, moveName: 'Dragon Claw', cond: g1.cond });
assert.deepEqual([r1.min, r1.max, r1.hp], [160, 189, 202], '+1 Dragon Claw 160–189 of 202');
// without the boost: A 200 → base floor(floor(22*104*200/110)/50)+2 = 85 → 72..85 → 108..127
const g0 = T.mkGoal(zard, inc, 'Dragon Claw', 'ohko', 0, 'turn');
const l0 = T.goalLine(zard, g0, sp({ atk: 32 })), l1 = T.goalLine(zard, g1, sp({ atk: 32 }));
assert.ok(l0.text.includes((108 / 202 * 100).toFixed(1) + '–' + (127 / 202 * 100).toFixed(1)), l0.text);
assert.ok(l1.text.startsWith('+1 Atk Dragon Claw → 32 HP / 0 Def Incineroar: 79.2–93.6%'), l1.text);
assert.equal(l1.ok, false); // 189 < 202: not an OHKO even at +1
// 2HKO at +1 with Sitrus (+50 after the first hit): 160 + 160 ≥ 202 + 50 → yes
assert.ok(T.goalCheck(zard, T.mkGoal(zard, inc, 'Dragon Claw', '2hko', 0, 'turn', { aStage: 1 }), sp({ atk: 32 })).ok);
// minOffense uses the stage: +1 needs less Atk than ±0 for "at least 70%"
const need = (st) => T.minOffense(zard, [T.mkGoal(zard, inc, 'Dragon Claw', 'pct', 70, 'turn', { aStage: st })]);
assert.ok(need(0).error, '±0 never reaches 70% (max 62.9%)');
assert.ok(need(1).atk >= 0 && need(1).atk <= 32, '+1 reaches 70% with some Atk');
// a drop on me (Intimidate −1): A floor(200*2/3) = 133 → base floor(floor(22*104*133/110)/50)+2 = 57 → max 57*1.5 = 85.5 → 85
const gm = T.mkGoal(zard, inc, 'Dragon Claw', 'pct', 1, 'turn', { aStage: -1 });
assert.ok(T.goalLine(zard, gm, sp({ atk: 32 })).text.startsWith('-1 Atk Dragon Claw'));
assert.equal(A.calcWith({ atkInfo: zard, aSp: sp({ atk: 32 }), aBoosts: { atk: -1 }, defInfo: inc, dSp: gm.tSp, dBoosts: {}, moveName: 'Dragon Claw', cond: gm.cond }).max, 85);

// 2) speed: Charizard-Mega-X base 100, Adamant (neutral Spe): 120 + SP; Jolly 32: floor(152*1.1) = 167, +1: floor(167*1.5) = 250
const s0 = { tgt: chomp, mode: 'max', his: { st: 0, scarf: true }, my: { st: 1 } };
// his max Scarf Garchomp: Jolly 32 → floor(154*1.1) = 169, ×1.5 (round half down) = 253
assert.equal(T.hisSpeed(s0), 253);
assert.equal(T.mySpeed(zardJ, s0, 32), 250);
assert.equal(T.speNeed(zardJ, s0), null, '+1 Jolly 250 < 253');
assert.equal(T.speLine(zardJ, s0, 32).text, '+1 Spe: 250 < 253 (max Scarf Garchomp LO)');
// +2 (Shell Smash style): floor((120+x)*2) > 253 → 120 + x ≥ 127 → 7 SP (Adamant)
assert.equal(T.speNeed(zard, { ...s0, my: { st: 2 } }), 7);
// Icy Wind on him (−1): floor(169*2/3) = 112, Scarf: 168; me +1 Adamant 0 SP: floor(120*1.5) = 180 > 168
assert.equal(T.hisSpeed({ ...s0, his: { st: -1, scarf: true } }), 168);
assert.equal(T.speNeed(zard, { ...s0, his: { st: -1, scarf: true } }), 0);
// my Tailwind ×2: 120 → 240 > 169 (his max without Scarf)
assert.equal(T.speNeed(zard, { tgt: chomp, mode: 'max', his: { st: 0 }, my: { st: 0, tw: true } }), 0);

// 3) survive: Mega Heatran Earth Power at max SpA (Modest), his −1 SpA (Snarl) and my +1 SpD (Calm Mind) both lower the damage
const b0 = T.mkBench(heat, 'Earth Power'), bS = T.mkBench(heat, 'Earth Power', { hisStage: -1 }), bM = T.mkBench(heat, 'Earth Power', { myStage: 1 });
const d = sp({ hp: 32, spd: 32 });
const [h0, hS, hM] = [b0, bS, bM].map((b) => T.benchHit(b, zard, d));
assert.ok(hS.max < h0.max && hM.max < h0.max, 'drops / boosts change the hit');
assert.ok(T.benchLine(b0, h0).startsWith('Earth Power od Heatran-Mega (max SpA, Modest): '), T.benchLine(b0, h0));
assert.ok(T.benchLine(bS, hS).startsWith('-1 SpA Earth Power od Heatran-Mega'), T.benchLine(bS, hS));
// LO Garchomp at −1 Atk (Intimidate) through the stage, same as the Intimidate checkbox
const c1 = T.benchHit(T.mkBench(chomp, 'Dragon Claw', { hisStage: -1 }), zard, sp({})), c2 = T.benchHit(T.mkBench(chomp, 'Dragon Claw', { intim: true }), zard, sp({}));
assert.deepEqual([c1.min, c1.max], [c2.min, c2.max]);
// the optimizer with these goals: survive +0 Earth Power, +1 Dragon Claw 2HKO, +1 outspeed max Garchomp (no Scarf)
const res = T.optimizeSpread(zard, [b0], { spe: T.speNeed(zard, { tgt: chomp, mode: 'max', his: { st: 0 }, my: { st: 1 } }), minOff: T.minOffense(zard, [g1].map((g) => ({ ...g, kind: '2hko' }))) });
assert.ok(!res.error && T.survives(T.benchHit(b0, zard, res.sp)), JSON.stringify(res));
console.log('opt-stages ok', JSON.stringify(res.sp));

// 4) field per goal: Rillaboom (Grassy Surge) Wood Hammer → Farigiraf; 'auto' = Grassy from the ability, '' = no terrain
const rilla = set('Rillaboom @ Miracle Seed\nAbility: Grassy Surge\nAdamant Nature\n- Fake Out\n- Grassy Glide\n- Wood Hammer\n- High Horsepower');
const far = A.meta.find((i) => i.label === 'Farigiraf');
const gT = T.mkGoal(rilla, far, 'Wood Hammer', '2hko', 0, 'turn'), gN = T.mkGoal(rilla, far, 'Wood Hammer', '2hko', 0, 'turn', { terrain: '' });
const a32 = sp({ atk: 32 }), lT = T.goalLine(rilla, gT, a32).text, lN = T.goalLine(rilla, gN, a32).text;
assert.ok(lT.includes('u Grassy Terrainu: 88.2–104.7%'), lT);
assert.ok(lN.includes('Farigiraf: 67.9–80.7%') && !lN.includes('Grassy'), lN);
// 2HKO in Grassy: Farigiraf (HP 120+75+17 = 212) heals floor(212/16) = 13 between the hits, plus Sitrus
assert.ok(lT.includes('Grassy lečenje'), lT);
const gP = T.mkGoal(rilla, far, 'Wood Hammer', 'ohko', 0, 'turn', { terrain: 'Psychic' });
assert.ok(T.goalLine(rilla, gP, a32).text.includes('u Psychic Terrainu: 67.9–80.7%'));
console.log('field per goal ok');
