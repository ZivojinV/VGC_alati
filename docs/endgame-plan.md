# Endgame engine: plan (from 3 Dec 2026)

**The only focus** until the endgame engine can be trusted. Pozicija option A, midgame and early game are frozen.
Goal: an engine you can trust and learn endgames from.

## Definition of "endgame"
A position that **can be solved to the end of the game**. Pokémon count alone does not decide it. Targets on this PC (i5-1334U, 12 threads):

| Position | Target |
|---|---|
| ≤2v2 (any HP) | always solved to the end, up to ~2 min (correct and well explained beats fast) |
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
  - ≤2v2 any HP: max < 2 min (agreed 3 Dec: correctness and clear output come first);
  - 3v2/2v3: max < 5 min;
  - 3v3 with most Pokémon in 1–2-hit range: < 5 min.

### Step 6: display (Endgame training and "endgame to the end")
- Verdict (forced win / forced loss / X% with best play) and a **SOLVED / ESTIMATE** badge.
- My move.
- His realistic replies and what happens after each.
- The full line to the end with HP after every turn.
- The points where luck changes the outcome.
- **Done:** a Playwright UI test passes, and you check 5 positions by hand.

## Order (agreed 3 Dec)
0 → 1 → 3 → 2 → 4 → 5 → 6. Brute-force comparison makes sense only once the engine solves to the end. Going through the overnight candidates together waits until the engine is trustworthy.

## Way of working
For every step: tests → commit → push → a short report (what was found and fixed).

## Status 3 Dec 2026
- **Step 0 done:** `bench-endgame.mjs` + `endgame/suite.mjs` (254 positions: 54 from replays + 200 generated, seed 20261203).
  Baseline (60 s per position, before the ally change, `endgame/out-before.md`):

  | Class | Positions | Solved to the end | Median to solved |
  |---|---|---|---|
  | ≤2v2 | 134 | 28 (21%) | 1.7 s |
  | 3v2/2v3 | 61 | 3 (5%) | 5.4 s |
  | 3v3 low HP | 59 | 0 | – |

  Most unsolved ≤2v2 reach depth 14: lines that cannot change the result (Protect chains 1/3, 1/9 …) stay open.
- **Ally attacks (self-KO for a free switch-in)** are an option when they can KO the partner and someone is on the
  bench, or trigger a modeled benefit (Stamina, Lightning Rod / Storm Drain, Contrary + stat-lowering secondary).
  Never into a partner that Protects or switches. Values changed only in positions where ally attacks are options
  (10 of 254, `endgame/compare.mjs before after2`). Not modeled yet (so not options yet): Justified, Weakness
  Policy, Water/Volt Absorb, Sap Sipper, Steam Engine, Flash Fire, Anger Point, Weak Armor, Rattled, Kee/Maranga.
- **Proof mode** (`S.proveExact`): unfinished line = loss (lower bound) / win (upper bound), the bounding side keeps
  every option, all chance branched at every depth. Lower bound 100% = proven forced win.
- **Open:** the self-KO regression (`test-endgame.mjs selfKO`) is PENDING. The proof reaches depth 2 in ~35 s and
  needs ~3+ turns; Protect chains make the win chance only tend to 100%. Next: handle Protect chains (repeated
  position) and speed, then the test must pass with STRICT=1.
- Found on the way: a self-KO with nobody on the bench changed values (g:19: 0% → 21%), although it can never help.
  Now excluded; why it changed the value is to be checked against brute force (step 2).
