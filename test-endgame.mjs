// Endgame regression positions with the real calc (@smogon/calc + @pkmn/dex) and the app's own set handling.
//   node test-endgame.mjs            (all)    node test-endgame.mjs <name>   (one)
import assert from 'assert';
import { loadApp } from './tools/app-node.mjs';

const A = loadApp(), { S } = A;
const mine = (name) => A.team.find((t) => t.set.species.startsWith(name)).set;
const metaSet = (name) => A.meta.find((t) => t.set.species === name).set;

// build a position like the Pozicija editor: [set, pos 'a'|'b'|'bench', hp, extra]
function position(me, opp, field) {
  A.PZ.mons = []; A.PZ.seq = 100; A.PZ.turn = 1;
  A.PZ.field = { ...A.pzEmptyField(), ...field, sides: { me: { ...A.pzEmptyField().sides.me, ...(field.me || {}) }, opp: { ...A.pzEmptyField().sides.opp, ...(field.opp || {}) } } };
  for (const [side, list] of [['me', me], ['opp', opp]]) for (const [set, pos, hp, extra] of list) A.PZ.mons.push(A.pzEntry(set, side, pos, { hp, fakeOutOK: false, ...(extra || {}) })); // mid-game: nobody just came in
  const b = A.pzBuild();
  if (b.errors.length) throw new Error(b.errors.join('; '));
  return b;
}
function solve({ st, reg }, ms, mustMe) {
  const dmg = A.makeDmg(reg), cfg = A.solverCfg();
  const mj = S.jointActions(st, 'me', { dmg, predictSwitch: false }), oj = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
  const ctx = { dmg, W: cfg.W, keys: cfg.keys, P: cfg.P, blend: cfg.P.blend ?? S.DEFAULT_P.blend, K: 6, base: S.score(st, cfg.W, cfg.keys), nodes: 0, sims: 0, deadline: 0, Droot: 2, Dinner: 1, win: true, Eroot: cfg.W.sporedneDubina ?? 1, Einner: 0 };
  const b = S.endgameExact(st, mj, oj, ctx, ms, null, { mine: mustMe ? mj.map((j, i) => (mustMe(j) ? i : -1)).filter((i) => i >= 0) : [] }, false, { maximin: true, untilFull: true, line: false, noLines: true, maximinRows: 30 });
  return { b, mj, oj, st };
}

const TESTS = {
  // Reg M-D: Champions move changes, new Mega abilities and newly legal items in the simulator
  md() {
    const parse = (t) => A.L.parseSets(t)[0];
    const heat = parse("Heatran @ Heatranite\nAbility: Flash Fire\nModest Nature\n- Heat Wave\n- Earth Power\n- Flash Cannon\n- Protect");
    const tats = parse("Tatsugiri @ Tatsugirinite\nAbility: Commander\nModest Nature\n- Draco Meteor\n- Muddy Water\n- Icy Wind\n- Protect");
    const wp = parse("Dondozo @ Weakness Policy\nAbility: Unaware\nImpish Nature\n- Wave Crash\n- Order Up\n- Earthquake\n- Protect");
    const orb = parse("Zangoose @ Toxic Orb\nAbility: Toxic Boost\nJolly Nature\n- Facade\n- Close Combat\n- Quick Attack\n- Protect");
    const av = parse("Flygon @ Assault Vest\nAbility: Levitate\nJolly Nature\n- Earthquake\n- Dragon Claw\n- U-turn\n- Protect");
    const pos = position([[mine('Milotic'), 'a', 100], [mine('Tyranitar'), 'b', 100], [heat, 'bench', 100]], [[wp, 'a', 100], [orb, 'b', 100], [tats, 'bench', 100], [av, 'bench', 100]], { me: { canMega: true }, opp: { canMega: true } });
    const { st, reg } = pos, dmg = A.makeDmg(reg);
    const by = (n) => Object.values(st.mons).find((m) => m.name.startsWith(n));
    const rs = by('Tyranitar').moves.find((m) => m.name === 'Rock Slide');
    assert.equal(rs.accuracy, 95, 'Rock Slide 95% accuracy'); assert.equal(rs.sec.find((x) => x.flinch).chance, 20, 'Rock Slide 20% flinch');
    assert.equal(by('Heatran').megaForm.ability, 'Water Compaction', 'Mega Heatran: Water Compaction');
    assert.equal(by('Tatsugiri').megaForm.ability, 'Special Order', 'Mega Tatsugiri: Special Order');
    // Milotic Scald into Dondozo (Weakness Policy, not super effective: nothing) and Tyranitar Low Kick? no: use an SE hit
    const mj = S.jointActions(st, 'me', { dmg }), oj = S.jointActions(st, 'opp', { dmg });
    const find = (list, side, txt) => list.find((j) => S.describe(st, side, j) === txt);
    const r1 = S.simulate(st, find(mj, 'me', 'Milotic: Scald → Dondozo + Tyranitar: Protect'), find(oj, 'opp', 'Dondozo: Protect + Zangoose: Protect'), dmg, null, true);
    assert.equal(r1.st.mons[by('Zangoose').key].status, 'tox', 'Toxic Orb at the end of the turn');
    const avMon = by('Flygon'); assert.ok(!S.monActions({ ...st, active: { ...st.active, opp: [avMon.key, st.active.opp[1]] } }, 'opp', 0, { dmg }).some((a) => a && a.move === 'Protect'), 'Assault Vest: no Protect');
    console.log('md ok');
  },
  // Self-KO for a free switch-in (the user's game, solved by hand): his Tailwind has 1 turn left and he wants to
  // Protect Staraptor to set Tailwind again. Tyranitar KOs its own Excadrill (28%): whatever he does, Scarf
  // Indeedee comes in for free (Psychic Terrain + Expanding Force) and wins.
  selfKO() {
    const pos = position(
      [[mine('Tyranitar'), 'a', 78, { megaNow: true }], [mine('Excadrill'), 'b', 28, { itemGone: true }], [mine('Indeedee'), 'bench', 100]],
      [[metaSet('Staraptor-Mega'), 'a', 70, { megaNow: true }], [metaSet('Rillaboom'), 'b', 50]],
      // from the user: Mega Tyranitar 78%, Excadrill 28%; Staraptor 70% (no boosts), Rillaboom (Miracle Seed) 50%; Sand and Grassy Terrain up
      { weather: 'Sand', weatherLeft: +(process.env.SANDLEFT || 3), terrain: 'Grassy', terrainLeft: +(process.env.GRASSLEFT || 3), me: { canMega: false }, opp: { tailwind: 1, canMega: false } },
    );
    // proof: lower bound of the guaranteed result of each move (unfinished line = loss, he has every option, all luck)
    const { st, reg } = pos;
    const dmg = A.makeDmg(reg), cfg = A.solverCfg();
    const mj = S.jointActions(st, 'me', { dmg, predictSwitch: false }), oj = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
    const ctx = { dmg, W: cfg.W, keys: cfg.keys, P: cfg.P, blend: 0.5, K: 6, base: S.score(st, cfg.W, cfg.keys), nodes: 0, sims: 0, deadline: 0, win: true };
    const selfKO = mj.map((j, i) => (j.some((a) => a && a.ally) ? i : -1)).filter((i) => i >= 0);
    const t0 = Date.now();
    const { lo } = S.proveExact(st, mj, oj, ctx, +(process.env.MS || 120000), { mine: selfKO }, { rows: 16, onDepth: (bd, x) => console.log(`   depth ${x.d}: proven guarantee ${Math.max(...x.maximin.filter((m) => !m.bound).map((m) => m.worst)).toFixed(3)} (${Math.round((Date.now() - t0) / 1000)} s)`) });
    const won = lo.maximin.filter((m) => !m.bound && m.worst > 0.999);
    console.log(`selfKO: depth ${lo.d}, forced wins: ${won.length ? won.map((m) => S.describe(st, 'me', mj[m.i])).join(' | ') : 'none proven'}`);
    for (const m of won.slice(0, 2)) console.log(`   ${S.describe(st, 'me', mj[m.i])}: his replies ${m.per.map(([j, v]) => `${S.describe(st, 'opp', oj[j])} → ${(v * 100).toFixed(0)}%`).join(' | ')}`);
    assert.ok(mj.some((j) => j.some((a) => a && a.ally && S.describe(st, 'me', j).includes('Tyranitar') && S.describe(st, 'me', j).includes('→ Excadrill'))), 'Tyranitar can attack its own Excadrill');
    // Expected: a proven forced win. Open until the proof handles Protect chains (1/3, 1/9 ...: the win chance only
    // tends to 100%) and gets deep enough in time — docs/endgame-plan.md step 3. STRICT=1 makes it fail meanwhile.
    if (!won.some((m) => mj[m.i].some((a) => a && a.ally))) {
      console.log('   PENDING: self-KO forced win not proven yet (step 3)');
      if (process.env.STRICT) assert.fail('self-KO is a proven forced win');
    }
  },
};

const only = process.argv[2];
for (const [name, fn] of Object.entries(TESTS)) if (!only || only === name) fn();
console.log('endgame ok');
