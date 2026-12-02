// Node version of the solver worker: same code (logic + calc bridge + solver), real @smogon/calc 0.11 + @pkmn/dex.
import fs from 'fs';
import * as calc from '@smogon/calc';
import { Dex } from '@pkmn/dex';
const read = (f) => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const src = 'let C = null, Dex = null, GEN = null;\n' + read('logic.js') + read('calc-core.js') + (process.env.SOLVER ? fs.readFileSync(process.env.SOLVER, 'utf8') : read('solver.js')) +
  '\nreturn { S, L, makeDmg, init(c, d) { C = c; Dex = d; GEN = C.Generations.get(9); } };';
export const V = new Function(src)();
V.init(calc.calculate ? calc : calc.default, Dex);
// default settings of the app (Podešavanja), same as the page uses
const cfgText = read('solver-ui.js').match(/const DEFAULT_SOLVER_CFG = `([\s\S]*?)`;/)[1];
export const CFG = V.S.parseConfig(cfgText);
// search context exactly like Pozicija (pzCtx)
export function setup(pos) {
  const { S, makeDmg } = V;
  const st = pos.st, dmg = makeDmg(pos.reg), cfg = CFG;
  const blend = cfg.P.blend != null ? cfg.P.blend : S.DEFAULT_P.blend;
  const mine = S.jointActions(st, 'me', { dmg, predictSwitch: false }), theirs = S.jointActions(st, 'opp', { dmg, predictSwitch: false });
  const ctx = { dmg, W: cfg.W, keys: cfg.keys, P: cfg.P, blend, K: 6, base: S.score(st, cfg.W, cfg.keys), nodes: 0, sims: 0, deadline: 0, Droot: 2, Dinner: 1, win: true, Eroot: cfg.W.sporedneDubina != null ? cfg.W.sporedneDubina : 1, Einner: 0 };
  return { st, dmg, mine, theirs, ctx };
}
export const positions = () => JSON.parse(fs.readFileSync(new URL('./positions.json', import.meta.url), 'utf8')).filter((p) => !p.error);
