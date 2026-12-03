# VGC alati — pretraga unapred (solver): vodič za optimizaciju

Sve je čist JavaScript, bez zavisnosti za solver. `solver.js` je jedan IIFE (`const S = (() => { ... })()`), koji se u browseru izvršava u Web Workeru, a u testovima kroz `new Function(...)`.

## Prioritet od 3. dec 2026: samo endgame engine
Plan i kriterijumi: `docs/endgame-plan.md`.
- **Endgame** je pozicija koja može da se reši do kraja partije; broj Pokemona to sam ne određuje.
- **Rešeno** znači da u stablu nema nijednog otvorenog čvora (`full`). Sve ostalo je **procena** (dubina X) i tako se i prikazuje.
- U endgame režimu nema heurističkog lista (rollout + logistička ocena se ne koriste za konačan rezultat).
- Mehanike se proveravaju prema Showdown simulatoru (`pokemon-showdown`, mod `champions`), a pretraga prema brute force-u.
- Ubrzanja ne smeju da promene vrednosti (bench potpis, `test-endgame.mjs`).

## Pokretanje
```
node bench.mjs                 # benchmark: vreme po dubini, broj simulacija
MS=60000 node bench.mjs        # duži budžet za 4v4 poziciju
node --cpu-prof bench.mjs      # CPU profil (.cpuprofile → Chrome DevTools > Performance > Load)
node test-exact.mjs            # ispravnost: double oracle = brute force, LP, regresija lawrence123 T5
node test-solver.mjs           # simulator (mehanike)
node build.mjs                 # app.html + *.js → dist/index.html (ceo app u jednom fajlu)
```
Benchmark i testovi koriste **fiksne tabele štete** umesto pravog calca (`dmg({atk, def, move, spread, ...}) → {pct, eff}`), pa mere samo pretragu i simulator. UI testovi (`t/*.mjs`, `uitest*.mjs`) traže `npm i playwright` i stubove iz `stub/`.

## Tok pretrage (od vrha ka dnu)
| Funkcija | Linija | Šta radi |
|---|---|---|
| `endgameExact` | 1343 | Iterativno produbljivanje d = 1..14 do roka; deli `memo` (transpozicije), `supp` (podrška ravnoteže sa prethodne dubine), `rollMemo`. Na kraju: maximin ("garantovano") i optimalna linija. |
| `solveRootExact` | 1333 | Koren: double oracle nad svim mojim × njegovim zajedničkim akcijama (do ~72×24 u 2v2). Koren ima 2 nivoa šanse (`Droot`) i 1 sporedni događaj (`Eroot`). |
| `doubleOracle` | 1266 | Počne od malog podskupa redova/kolona (topK), reši LP, doda najbolji odgovor svake strane koji popravlja vrednost, ponavlja. Najbolji odgovor: kandidati sortirani jeftinom procenom `q` (1 turn + statička ocena), plus bound pruning (vrednosti su u [0,1], pa se kandidat seče čim ni pobeda u ostatku ne može da prestigne trenutni). `brK` ograničava broj proveravanih kandidata (koren 16, unutra 6, list 10). |
| `nodeValueExactInner` | 1316 | Unutrašnji čvor: isto, sa realističnim odsecanjem akcija (`inner: true`, vidi `monActions`). Pamti podršku za sledeću dubinu. |
| `exactCell` / `afterTurnValue` | ~1261 / 1106 | Vrednost ćelije = Σ verovatnoća ishoda × vrednost posle turna (memo po `depth + stateKey`). Na dubini 0: `leafVal` = 0.65 × rollout + 0.35 × `winLeaf`. |
| `outcomes` | 960 | Svi ishodi turna sa verovatnoćama: grane preciznosti (`branches`, do 3 nepouzdana poteza → do 8 grana) × prvih D "odluka" (KO na rollu, speed tie) × E sporednih (crit, flinch…). |
| `simulate` | 261 | Jedan turn: clone stanja, switchevi, Mega, red poteza (dinamički prioritet/brzina), `execMove` za svaki potez, kraj turna. |
| `execMove` | 535 | Mehanike jednog poteza (~300 linija): Protect, redirect, imuniteti, šteta (poziva `dmg`), sekundarni efekti, itemi, abilityji. |
| `monActions` / `jointActions` | 154 / 229 | Generisanje opcija; `immune()` zove `dmg` za svaku metu da izbaci napade u imunu metu. |
| `rolloutVal` / `greedyJoint` | 1082 / 1055 | Na listu: odigra partiju do 7 turnova pohlepno (najjači napad), memo po stanju. |
| `stateKey` | 1119 | String ključ stanja za transpozicije (HP zaokružen, boostovi, status, polje, volatile…). |
| `solveLP` | 1219 | Simplex (Blandovo pravilo) za matričnu igru; matrice su male (≤ ~20×20 posle double oracle-a). |

U browseru `dmg` je `makeDmg` iz `calc-core.js` (linija 78): poziva `@smogon/calc` i kešira po string ključu (napadač, branilac, boostovi, item, vreme, teren, ekrani, spread, HH, crit…).

## Gde ide vreme (CPU profil bench.mjs, tabele umesto calca)
```
24%  simulate          (bez execMove)
12%  clone             (kopija svih mons na svaki simulate)
 9%  outcomes.rec      (ponovna simulacija za svaku granu šanse)
 7%  immune            (monActions → dmg za svaku akciju/metu, svaki put)
 5%  sort komparator u simulate (prio + speedOf u svakom poređenju)
 5%  execMove
 5%  GC
 3%  monActions
 2%  rolloutVal, stateKey, score, speedOf …
```
U pravom browseru dolazi i `@smogon/calc` na promašaju keša (ključ je string, pravi se na svaki poziv).

Brojevi (ova mašina, Node 22): lawrence123 T5 (2v2, 72×24 opcija) dubina 3 za ~2 s, dubina 4 ~6 s, ~77 000 simulacija. 4v4 (2v2 + 2 pozadi) dubina 2 za ~3 s, dubina 3 za ~18 s.

## Gde bih ja tražio dobit (po proceni odnosa dobit/rad)
1. **Paralelizacija korena.** Ćelije korena su nezavisne (svaka ima svoje podstablo); više Web Workera (`navigator.hardwareConcurrency`) bi delilo redove korena. Gotovo linearno ubrzanje, mali rizik. Memo se ne deli između workera (ili se deli samo za gornje nivoe).
2. **Grane šanse bez ponovne simulacije.** `outcomes.rec` za svaku odluku (KO na rollu, speed tie, promašaj) pokreće `simulate` ispočetka sa "tape" prefiksom. Fork stanja u trenutku odluke (nastavak simulacije iz kopije) uklanja 2^D ponovnih prolaza do te tačke.
3. **clone → make/unmake ili copy-on-write.** Kopira se svaki mon (i oni pozadi) na svaki simulate. Kopirati samo aktivne / one koji se menjaju, ili undo stek kao u šahovskim engine-ima.
4. **Keš za `immune` i `monActions` po čvoru.** Ista pozicija generiše iste akcije više puta (koren, DO runde, rollout).
5. **Red poteza bez sort komparatora koji računa prio/speedOf u svakom poređenju.** Izračunati jednom po iteraciji.
6. **Zobrist hash umesto string `stateKey`**, i numerički ključ za `makeDmg` keš (u browseru).
7. Algoritamski: bolji `q` (ordering) direktno smanjuje broj BR provera; "stable" uslov zaustavljanja (`|Δvalue| < 0.005` od d ≥ 3) se može pooštriti ili olabaviti; za simultane igre postoji i SMAB (alpha-beta za simultane poteze, Saffidine i dr.).

## Plan optimizacije (dogovoreno 30. nov 2026)
Redosled po isplativosti; svaki korak mora da prođe `node test-exact.mjs` i `node test-solver.mjs`, i meri se sa `node bench.mjs` pre/posle.

1. **Više jezgara.** Redovi korena (`solveRootExact` / `endgameExact`) se dele na N Web Workera (`navigator.hardwareConcurrency`). Svaki worker ima svoj memo. Očekivano ~4–8×.
2. **Podela statično / dinamično (hot/cold split).** Statični podaci Pokemona (ime, tipovi, base statovi, potezi, Mega forma, max HP, ability, početni item) idu jednom u tabelu `INFO[id]`; pozicija čuva samo ono što se menja (HP, boostovi, status, Protect prošli turn, Choice lock, taunt/encore…). Ime se čita iz tabele samo za ispis (log, objašnjenja). Pozicija postaje niz brojeva (typed array, ~100 bajtova): kopija = jedan `set`/`slice`, bez objekata i bez GC-a.
3. **Potezi kao brojevi (interning).** `moveId` 0..N−1 (M-C/M-D: < 256, 8 bita). Osobine kao nizovi po id-u: `PRIO[id]`, `BP[id]`, `TYPE[id]`, `CAT[id]` i bitmape `FLAGS[id]` (Protect, kontakt, spread, sound, drain, recoil, self-drop, pivot…) umesto lista imena (`PROTECTS.includes(name)` → `FLAGS[id] & F_PROTECT`). Akcija Pokemona = jedan broj (potez 0–3, meta 0–2, Mega 1 bit, switch na koga) ≈ 6–7 bita; akcija strane ≈ 14 bita.
4. **Red poteza.** U `simulate` prioritet i brzina se računaju jednom po iteraciji, ne u svakom poređenju komparatora; `moves.find(name)` nestaje sa id-evima.
5. **Ključevi kao brojevi.** Keš štete (`makeDmg` u `calc-core.js`): ključ spakovan u broj umesto `join` ~25 stringova. Ključ pozicije: Zobrist hash (XOR slučajnih 32/64-bitnih brojeva po polju; ažurira se pri izmeni) umesto string `stateKey`.
6. **Grananje šanse bez ponovne simulacije.** `outcomes` sada za svaku odluku (KO na rollu, speed tie, crit, promašaj) simulira turn ispočetka sa "tape" prefiksom; umesto toga kopija stanja u trenutku odluke i nastavak u obe grane.
   - **Dopuna (30. nov):** id-evi se dodeljuju **po poziciji**, ne po regulaciji: u jednoj poziciji je najviše 8 Pokemona × 4 poteza = 32 različita poteza → 5 bita. Osobine (bitmape) se ne pišu ručno po regulaciji, nego se izvode iz `@pkmn/dex` podataka ("ALL MOVES" već postoji: `stallingMove` za Protect-tip, `flags.contact`, `flags.sound`, `target`, `priority`, `drain`, `recoil`, `self.boosts`, `secondary`). Tako nema ručnih lista koje mogu da zastare (npr. potez koji nije bio u M-C, a dođe u M-D), a cena provere je ista bez obzira koliko poteza postoji.
7. **Keš opcija po poziciji.** `jointActions` / `monActions` (i `immune`, koji zove štetu za svaku akciju i metu) po ključu pozicije.

Ista tabela Pokemona (id → ime, šifra) služi i za **listu skraćenica** za beleške uživo (zadatak T3, posle M-D spiska): šifre (TTar, Exca, Mence…) u aplikaciji, na listi za učenje i u drilu (šifra ↔ Pokemon).

Ispravnost: svaka promena u pretrazi treba da prođe `node test-exact.mjs` (double oracle mora dati istu vrednost kao brute force na malim pozicijama). Za simulator `node test-solver.mjs`.

## Ostali fajlovi
- `logic.js` — statovi (Champions: stat = base + 20 + SP, × natura; HP = base + 75 + SP), brzina, procene spreadova.
- `calc-core.js` — most ka `@smogon/calc` (SP → EV: EV = 8·SP − 4 daje isti stat), BP izmene za Champions.
- `worker-src.js` — kod Web Workera (učitava calc sa jsDelivr i solver).
- `solver-ui.js`, `position-ui.js`, `trainer-ui.js` — UI oko solvera.
- `app.html` + ostali `*-ui.js` — ostatak aplikacije; `build.mjs` sve spaja u `dist/index.html`.

## Urađeno 30. nov 2026 (v5.13)
**Stabilna verzija pre ovih izmena:** v5.12.4, verzija artifakta `1796023369-da7d` (u istoriji verzija; može se vratiti na zahtev). Lokalno: git tag `baseline-v5.12.4`.

Merenje (`FIXED=1 ROLLS=1 node bench.mjs`, iste dubine, šteta sa 16 rollova kao pravi calc, keš štete kao u browseru):
| Pozicija | Pre | Posle | Ubrzanje |
|---|---|---|---|
| lawrence123 T5 (2v2), dubine 1–4 | 3,3 s | 2,3 s | 1,4× |
| 4v4 (2v2 + 2 pozadi), dubine 1–3 | 25,2 s | 9,1 s | 2,8× |
Vrednosti na svakoj dubini su **identične** pre i posle (proverava se potpisom u benchmarku); `test-exact`, `test-solver` i UI testovi prolaze.

Šta je promenjeno:
1. **Rollout (procena na dnu stabla)** simulira samo najverovatniji tok turna (1 simulacija) umesto svih grana šanse; to je bilo ~60% vremena u 4v4.
2. **Pohlepna politika u rolloutu** bez generisanja switch opcija i sa jednim pozivom štete po akciji (umesto dva).
3. **Keš štete sa brojčanim ključevima** (tri nivoa malih celih brojeva umesto stringa od ~25 delova); id-evi se pamte na objektima (potez, Pokemon).
4. **Red poteza:** prioritet i brzina jednom po iteraciji, ne u svakom poređenju.
5. **Grane šanse:** grana koja je ista kao već odigrana simulacija je ponovo koristi (jedna simulacija manje po tački grananja).
6. **Ishodi jednog turna se dele** između procene za redosled (ordering) i tačne vrednosti ćelije.
7. Sitno: bez `delete` u vrućoj petlji, provera Imprison samo kad postoji, brži `stateKey`, jedna Map pretraga u rollout memou.
8. Ispravka: strana bez ijedne opcije (npr. oba aktivna mogu samo da switchuju) više ne ruši pretragu.

**Više jezgara (eksperimentalno, opt-in u Pozicija tabu):** ćelije korena računa pool pomoćnih workera (najviše 6, broj jezgara − 1), svaki sa svojom tabelom transpozicija; redovi su vezani za workera, besposleni uzima posao od najzauzetijeg. Rezultati isti kao sekvencijalno. Cena: svaki worker ima svoju tabelu (manje deljenja) i nema odsecanja unutar paketa kandidata, pa je ukupnog posla ~1,6× više; na 2 jezgra nema dobitka, na 6–8 se očekuje ~3–4×. Troši više memorije (svaki worker učitava calc i ima svoju tabelu), zato nije podrazumevano.

Sledeći koraci iz plana (nisu rađeni): podela statično/dinamično i pozicija kao niz brojeva (kopija stanja je i dalje ~10% vremena), potezi kao brojevi sa bitmapama, Zobrist hash, odsecanje u paketima kandidata za paralelni koren.
