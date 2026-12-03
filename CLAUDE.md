# VGC alati — notes for Claude

Pokémon VGC helper app (Pokémon Champions, Lv50, Stat Points) for EUIC 2027 prep. The user is Serbian: reply in the language of their latest message; in Serbian use informal "ti". UI text is Serbian; Pokémon / move / item names stay in English. When listing open points, phrase each as a question.

## Build and run
- `node build.mjs` → `dist/index.html` (whole app in one file; placeholders in `app.html` like `/*SOLVER*/`, `/*DRILLUI*/` are filled from the `*.js` files; the solver Web Worker source is embedded via `/*WORKERSRC*/`).
- The app is published as a claude.ai artifact (slug `9862823f-a055-4138-b442-0e8832f34315`, has a database: collections `games`, `disagree`, `plans`, `analyses`, `tpteams`). Republishing must go to the same slug so the database is kept. Stable fallback version: artifact version `1796023369-da7d` (v5.12.4).
- Calc: `@smogon/calc` 0.11 + `@pkmn/dex` loaded from jsDelivr in the browser. Champions stats: stat = base + 20 + SP (× nature), HP = base + 75 + SP; 66 SP total, 32 max per stat. The npm calc gets EV = 8·SP − 4 (exactly the same stat); descriptions are rewritten back to SP (`spDesc`).

## Tests (run from repo root)
- `node test-exact.mjs` — exact search = brute force, LP, regression (lawrence123 T5). Must pass after any search change.
- `node test-solver.mjs` — simulator mechanics. `node test.mjs` — stats/logic. `node test-replay.mjs` — replay parser.
- `FIXED=1 ROLLS=1 DMGKEY=2 node bench.mjs` — deterministic benchmark; prints a SIGNATURE (value/sims per depth). Values must not change unless the change is meant to change them. `node --cpu-prof bench.mjs` for profiles.
- `t/*.mjs` — Playwright UI tests with stub calc/dex from `stub/` (`npm i playwright`).
- `t/par-check.mjs` — parallel root vs sequential.

## Files
- `solver.js` — simulator (`simulate`, `execMove`), options (`monActions`, `jointActions`), exact search (`endgameExact`, `doubleOracle`, `solveRootExact`, `nodeValueExactInner`), parallel root (`endgameExactPar`, `makeCellWorker`), lines (`principalLineExact`).
- `calc-core.js` — bridge to the calc, damage cache (`dmgCache`, numeric keys).
- `logic.js` — stats, speed, spread assumptions. `worker-src.js` — solver worker + helper pool.
- UI: `position-ui.js` (Pozicija), `drill-ui.js` (Dril), `sheet-ui.js` (note sheet), `trainer-ui.js`, `solver-ui.js`, `replay-ui.js`, `library-ui.js`, `plans-ui.js`, `tester-ui.js`, `checklist-ui.js`, `disagree-ui.js`.
- `DEV.md` — how the search works, profile, optimization plan and results.

## Project docs (claude.ai Project "Pokemon VGC")
Plans and decisions live there: `claude/zadaci.md` (task list), `claude/pozicija-spec.md` (what Pozicija should show: safe line, optimal tree, secondary effects), `claude/solver-optimizacija.md`, `claude/euic-2027-plan.md`, `claude/replay-log.md`.

## Current work (from 3 Dec 2026): ONLY the endgame engine
Plan, steps and "done" criteria: `docs/endgame-plan.md`. Pozicija option A, midgame and early game are frozen until the endgame engine can be trusted.
- **Endgame** = a position that can be solved to the end of the game, not a Pokémon count. Targets on this PC: ≤2v2 any HP solved to the end in seconds to ~1 min; 3v2/2v3 in ~1–few min; 3v3 with most Pokémon in 1–2-hit range in a few min; larger positions within a budget, otherwise clearly labeled as an estimate.
- **Correct** = forced win shown with the full line and all his replies; otherwise maximin (guaranteed) + equilibrium value + continuation to the end, ties → less luck. Search to the end with no heuristic leaf; an unfinished search is shown as "estimate, depth X", never as certain.
- Trust comes from: mechanics vs Showdown (`pokemon-showdown`, `champions` mod), search vs brute force, regression positions, a list of unmodeled mechanics with UI warnings, then speed (values must not change).
- Big engine rewrites go on a separate branch; small tested fixes go to `main`.
