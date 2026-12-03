# Endgame engine: plan (from 3 Dec 2026)

**The only focus** until the endgame engine can be trusted. Pozicija option A, midgame and early game are frozen.
Goal: an engine you can trust and learn endgames from.

## Definition of "endgame"
A position that **can be solved to the end of the game**. Pokémon count alone does not decide it. Targets on this PC (i5-1334U, 12 threads):

| Position | Target |
|---|---|
| ≤2v2 (any HP) | always solved to the end, seconds to ~1 min |
| 3v2 / 2v3 | solved to the end, ~1–few min |
| 3v3, most Pokémon in 1–2-hit range | solved to the end within a few min |
| larger (3v3 full HP, 4v2, 2v4 with chip) | try within the time budget; if not finished, labeled as an **estimate** |

Before solving: an estimate of the maximum remaining game length (turns until everyone is KO'd given HP and damage ranges) → "likely solvable / not solvable in time".

## What "correct" means
- A move that wins 100% whatever he does (including luck) is shown as a **forced win**, with the full line to the end and all of his replies.
- Otherwise:
  - the move with the highest guaranteed chance (maximin);
  - the value with best play from both sides (equilibrium);
  - the continuation to the end.
  - Ties: the move that needs less luck.
- Search to the **end of the game**, with no heuristic leaf. If time runs out: "not solved to the end, estimate, depth X". An estimate is never shown as certain.

## Starting point (measured 3 Dec 2026, overnight run over 17 replays)
| Class | Positions | Solved to the end |
|---|---|---|
| ≤2v2 | 19 | **2** (most reach depth 14 and still don't end) |
| 3v2 / 2v3 | 24 | **1** |
| 3v3 | 11 | 0 (depth 1–3) |
| larger | 83 | 0 (depth 1–3) |

So the first problem is not only speed: even a 2v2 at depth 14 does not count as finished. Step 3 finds out why.

## Steps and "done" criteria

### Step 0: freeze, docs, endgame suite
- New priority and definition in CLAUDE.md and DEV.md (this file).
- `bench-endgame.mjs` with a fixed set of positions:
  - every ≤3v3 position from the replays (54);
  - generated endgames (sets from the replays and the meta list, random HP, status, boosts and field), about 200.
  - Per class it prints: % solved to the end, median and max time, value.
- **Done:** the suite and baseline numbers committed.

### Step 1: mechanics against Showdown (`pokemon-showdown` 0.11.11, `champions` mod, "[Gen 9 Champions] Doubles Custom Game")
- Converter from our state to a Showdown battle:
  - sets with SP → EV;
  - HP, status, boosts;
  - weather, terrain and remaining turns, Tailwind, TR;
  - items consumed, Protect last turn, Mega used.
- For each random position and move pair:
  - Showdown with N different seeds;
  - every Showdown outcome must exist in our outcome distribution (same move order, same KOs and switches, HP within our rolls);
  - frequencies are compared statistically (accuracy, crits, rolls, speed ties).
- Checked first: move order (speed, priority, TR, Tailwind), damage and rolls, Protect, KOs and replacements, end of turn (weather/terrain, Leftovers, Sitrus, Life Orb, status; no weather damage on the turn the weather ends).
- Input that is not mechanics but matters: speed inference from turn order also counts "fainted before it could move" (voralius T5).
- **Done:** 10,000 random endgame turns with **0 unexplained mismatches**. Every remaining difference is either fixed or a documented limitation with a test.

### Step 2: search against brute force
- Brute force with no pruning: every option, a full matrix game at every node, terminal states only.
- Run on tiny positions (1v1, 2v1, 1v2, 2v2 at low HP).
- Endgame mode either does not use "realistic" option pruning (`inner: true`), or it is proven harmless.
- **Done:** 300 random tiny positions match brute force to 1e-6 (value and maximin).

### Step 3: solve-to-the-end mode
- No heuristic leaf: a node at the depth limit is marked **open**, and the result is SOLVED only if no open node is left.
- Find out why 2v2 at depth 14 still has open lines (Protect/switch stalling, depth limit, pruning) and fix it.
- Forced win / forced loss; ties → less luck.
- Game-length estimate and "likely solvable".
- **Done:**
  - **100%** of ≤2v2 positions in the suite SOLVED;
  - the estimate correctly predicts solvable / not in time for ≥90% of the suite.

### Step 4: regression and limitations
- `test-endgame.mjs`: lawrence123 G3 T5, positions from the `disagree` database, replay positions solved to the end, each with its expected result.
- A list of mechanics the engine does NOT model (`S.unmodeled`). A position that contains one gets a clear warning.
- **Done:** ≥30 regression positions pass, and every limitation in the list has a detection test.

### Step 5: speed (on a separate branch `engine-speed`, merged when the signature is the same)
- Profile first.
- Then:
  - larger transposition table (a 10× experiment is running);
  - parallel root on all cores in endgame mode;
  - compact state key (Zobrist);
  - move ordering;
  - chance branches without re-simulation.
- Values never change from speed work (bench signature + `test-endgame.mjs`).
- **Done:**
  - ≤2v2 any HP: median < 10 s, max < 60 s;
  - 3v2/2v3: max < 5 min;
  - 3v3 with most Pokémon in 1–2-hit range: < 5 min.

### Step 6: display (Endgame training and "endgame to the end")
- Verdict (forced win / forced loss / X% with best play) and a **SOLVED / ESTIMATE** badge.
- My move.
- His realistic replies and what happens after each.
- The full line to the end with HP after every turn.
- The points where luck changes the outcome.
- **Done:** a Playwright UI test passes, and you check 5 positions by hand.

## Way of working
For every step: tests → commit → push → a short report (what was found and fixed).
