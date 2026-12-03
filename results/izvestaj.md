# Noćna analiza replay-a: izveštaj (3. dec 2026)

## Šta je urađeno
- **17 replay-a** (zileu), **137 turna**, svaki rešen tačnim solverom iz aplikacije (isti parser, ista procena spreada iz štete, isti solver; `tools/batch-analyze.mjs`). Trajalo je 2 h 29 min na 10 jezgara. Nijedan turn nije pukao.
- Limit po turnu: 3 min za 2v2 i manje, 12 min za veće pozicije. Uzet je rezultat poslednje završene dubine.
- **ozymandiasbb** je posle toga računat još jednom, **do 6 sati po turnu** (`results/deep/`).
- `di03367-zileu` i `di03367-zileu (2)` su ista partija (dva puta skinuta), pa je u stvari **16 partija**.

### Koliko daleko vidi (dubina = turnova unapred)
| Pozicija | Tipična dubina za 12 min | Pouzdanost |
|---|---|---|
| 4v4, 4v3, 3v4 | 1–2 | **niska**: procenti su previše darežljivi |
| 3v3, 3v2 | 2–3 | srednja |
| 2v3, 2v2 i manje | 4–14 (često do kraja) | **visoka** |

ozymandiasbb za 6 h: 4v4 je stigao samo do dubine 2, 3v4 do 3, 3v3 do 4. **Duže računanje skoro ništa ne dodaje** u velikim pozicijama (T1: 77% → 80%, T6: 83% → 92%). Sledeći veliki korak je brži engine, a ne više vremena.

### Kako čitati brojeve
- **šansa** = šansa za pobedu ako obe strane igraju najbolje (on meša poteze kao u ravnoteži).
- **garantovano** = šansa protiv njegovog *najgoreg* odgovora za tebe (siguran potez = najveća garancija).
- **Δ** = koliko je tvoj potez lošiji, u procentnim poenima. Znak "≤" znači da je pretraga tvoj potez odsekla čim je videla da je lošiji, pa je pravi gubitak bar toliki.
- **Ovo nisu presude "greška"**, nego kandidati za zajedničku analizu.

### Poznate slabosti engine-a (važno za poverenje)
1. **Posle horizonta** pozicija se procenjuje pohlepnim odigravanjem (najjači napad svaki turn), bez Protecta, switcheva i Intimidate-a. Zato je u 4v4 na dubini 1–2 šansa često 70–90% u partijama koje si izgubio.
2. **Sporedni efekti** (crit, flinch, burn, para) granaju se samo u prvom turnu; dublje se gleda samo najverovatniji ishod.
3. **Spread protivnika** se pogađa. Kad šteta i brzina iz partije ne kažu dovoljno, uzima se tipičan spread.

### Greška u modelu nađena ove noći
**voralius T5: pogrešna brzina Mega Golisopoda.**
- Engine je pretpostavio 0 SP u Speed.
- Iz partije se vidi da ima 3–8: pod Tailwind-om je bio sporiji od tvog Indeedee-a (T4), ali brži od tvog Tyranitara (T5).
- Gornju granicu engine izvuče iz redosleda poteza, ali donju ne: Tyranitar je pao pre nego što se pomerio, pa engine nema događaj iz kog bi to video.
- Zato je mislio da Tyranitar udara pre Golisopoda i davao je 93% za Flamethrower + Rock Slide. U stvarnosti je Leech Life ubio Tyranitara prvi.
- **Ispravka:** "Pokemon pao pre nego što je stigao da se pomeri" treba da se računa kao "protivnik je brži". To je isti tip greške kao No Guard: ne vidi se u testovima, vidi se tek na pravim partijama.

## Kandidati za analizu (najveća razlika između tvog i sigurnog poteza)
Poređano po tome koliko verujem engine-u × koliko je razlika velika.

### 1. ovmbaby T6 (2v2): poverenje **visoko**
- **Pozicija:** ti Tyranitar 100% + Mega Salamence 80%, on Kingambit 77% (+2 Atk, Life Orb) + Rillaboom 17%. Sand, **Grassy Terrain još 1 turn**.
- **Igrao si:** Rock Slide + Hyper Voice. **On:** Grassy Glide + Sucker Punch, oba u Tyranitara → Tyranitar pada, a ostaje 1v1 izgubljen (0%).
- **Engine:** **dupli Protect, garantovano 100%** (dubina 13; na dubini 3 je bilo 82%).
- **Zašto:** dupli Protect potroši poslednji turn Grassy Terrain-a. Posle toga Rillaboom nema prioritet. Tyranitar je brži od Kingambita i Low Kick ga ubija (4×), a Sucker Punch od Kingambita Tyranitaru (Dark na Dark) skoro ništa ne radi.
- **Pitanje:** da li si znao da Grassy Terrain ističe tog turna? Da li si razmišljao o tome da obojica gađaju Tyranitara prioritetom?

### 2. chungiechud T7 (3v2): poverenje **srednje-visoko**
- **Pozicija:** ti Milotic 74% + Tyranitar 100% (pozadi Sneasler), on Kingambit 100% + Basculegion 31%.
- **Igrao si:** Tyranitar → Sneasler (switch) + Scald na Kingambita. **On:** Last Respects ubio Milotica, Iron Head na Sneaslera 100→33%. Posle toga je šansa pala na 48%, pa na 0%.
- **Engine:** ostani sa Tyranitarom i **Low Kick → Kingambit**: **garantovano 100%** (tvoj potez ≤42% garantovano; protiv onoga što je on stvarno igrao 65%).
- **Zašto:** Tyranitar je brži od Kingambita i Low Kick ga ubija pre nego što on udari. Sucker Punch na Tyranitara radi ~18%.
- **Pitanje:** zašto si izvukao Tyranitara? Ako je razlog bio njegov Low Kick, engine kaže da Tyranitar udara prvi i da mu to ne stigne.

### 3. ozymandiasbb T6 (3v3, računato 6 h): poverenje **srednje-visoko**. **Ključni turn partije**
- **Pozicija:** ti Mega Salamence 35% (para, −2 Atk, −1 SpA) + Excadrill 100% (−2 Atk), pozadi Tyranitar. On Basculegion 2% + Rillaboom 55%, pozadi Mega Raichu-Y 26%. Grassy Terrain.
- **Igrao si:** Salamence → Tyranitar + High Horsepower → Basculegion. **On:** Fake Out + Flip Turn (crit) u Excadrilla → Excadrill pada.
- **Engine:** **Flamethrower → Basculegion + Excadrill → Tyranitar**: **garantovano 85%**, šansa 92%. Tvoj potez je imao ≤24% garantovano, a on je odigrao baš taj najgori odgovor (24% u proseku, pre nego što se zna da li će biti crit).
- **Zašto:** Basculegion na 2% hoće Flip Turn. Salamence je brži i ubije ga pre toga, a Excadrill izlazi pre Fake Out + Flip Turn fokusa. Šansa je pala sa 92% na 29% (T7).
- Brojevi su stabilni po dubinama (83 → 84 → 88 → 92%). Ipak, to je 3v3, gde se horizont još oseća.
- **Pitanje:** šta si očekivao od Basculegiona na 2%? Da li si računao na Fake Out + Flip Turn u Excadrilla?

### 4. ozymandiasbb T7 (2v3, rešeno do kraja): poverenje **visoko**
- **Igrao si:** Knock Off → Raichu + Protect Salamenceom: **11%**. **On:** Protect Raichu + Grassy Glide Tyranitar 100→4%.
- **Engine:** **Rock Slide + Hyper Voice**: **29%** (19% garantovano).
- **Zašto:** Hyper Voice ubija Raichu (26%) i Basculegion (2%) ako uđe, a Rock Slide pokriva obe mete. Knock Off na Raichu pada na Protect, koji je on igrao u 70% ravnoteže.
- **Pitanje:** da li si očekivao Protect od Raichu-a?

### 5. zerilulu T7 (2v3): poverenje **srednje** (dubina 2)
- **Pozicija:** ti Milotic 58% (+2 SpA) + Excadrill 100%, on Rillaboom 58% + Incineroar 29%, pozadi Basculegion 53%. Grassy Terrain.
- **Igrao si:** dupli Protect: **7%**. **On:** Grassy Glide → Milotic + Parting Shot → Excadrill (oba u Protect), a teren ih je izlečio.
- **Engine:** **Scald → Incineroar + High Horsepower → Incineroar**: **39%**.
- **Zašto:** Incineroar na 29% je jedina meta koju sigurno skidaš. Dupli Protect mu daje besplatan turn i lečenje od terena.
- **Pitanje:** šta je bio plan sa duplim Protectom: čekanje da Grassy prođe ili strah od Fake Out-a?

### 6. chungiechud T8 (2v2): poverenje **srednje-visoko** (dubina 10)
- **Pozicija:** ti Tyranitar 100% + Sneasler 27%, on Kingambit 100% + Basculegion 25%.
- **Igrao si:** Protect Tyranitar + Dire Claw → Basculegion: **39%**, garantovano 0%. **On:** Aqua Jet ubio Sneaslera.
- **Engine:** dupli Protect je **garantovano 44%**, a Low Kick + Close Combat na Kingambita je **48%** u ravnoteži.
- **Zašto:** Sneasler na 27% pada od Aqua Jet-a ili Sucker Punch-a pre nego što udari. Zato ili čuvaš oba, ili oba udaraju Kingambita.
- **Pitanje:** da li si video Aqua Jet kao pretnju Sneasleru?

### 7. lawrence123 T4 → T5 (3v3): poverenje **srednje**, a pitanje je više o engine-u
- Na T4 i ti i engine biraju Indeedee → Salamence (Intimidate). Ali Kingambit ima **Defiant** (+2) i Kowtow Cleave je ubio Salamencea na ulazu. Šansa je pala sa 71% na 0%.
- Engine za ovaj switch računa ~70%. To je verovatno previše optimistično: Life Orb Kingambita se otkrio tek tog turna.
- **Pitanje za oboje:** da li si znao za Defiant? Ovde engine verovatno greši u proceni štete.

### 8. cakoi01 (1) T2 (4v3): poverenje **srednje-nisko** (dubina 2)
- **Igrao si:** Expanding Force → Sneasler + **Rock Slide** (Mega Tyranitar): 50%.
- **Engine:** Expanding Force → Sneasler + **Knock Off → Froslass-Mega**: 65% (garantovano 52% prema tvojih ≤32%).
- **Pitanje:** Rock Slide zbog flinch-a? Engine više voli da skine item / udari Froslass jače.

### 9. iceman5687 T6 (4v3): poverenje **srednje-nisko** (dubina 2)
- **Igrao si:** Tyranitar → Salamence + Scald → Glimmora: 30%.
- **Engine:** Knock Off → Glimmora + Scald → Glimmora: 59%.
- **Pitanje:** zašto switch Tyranitara (Staraptor Close Combat)? Engine kaže da Tyranitar i Milotic zajedno skinu Glimmoru pre toga.

### 10. di03367 (1) T1 (4v4): poverenje **nisko** (dubina 2)
- **Igrao si:** Trick → Toxapex + Protect Salamenceom: 44%. **Engine:** Expanding Force → Toxapex + Flamethrower → Froslass: 77%.
- On je igrao Baneful Bunker + Protect, pa ti Trick nije mnogo koštao. Engine kaže da je Trick u T1 skup jer gubiš tempo.

### 11. di03367 T1 (4v4): poverenje **nisko** (dubina 2)
- **Igrao si:** Icy Wind + Sneasler → Tyranitar: 48%. **Engine:** Ice Beam → Froslass + Coaching: 76% (ili Protect + Coaching, garantovano 66%).
- **Pitanje:** da li je Icy Wind bio za kontrolu brzine protiv Froslass-a? Engine misli da je bolje odmah pritisnuti Froslass pre Aurora Veil-a.

### 12. iceman5687 T1 (4v4): poverenje **nisko** (dubina 1)
- **Igrao si:** Milotic → Tyranitar + Iron Head → Whimsicott (Sash): 28%. **Engine:** Ice Beam → Whimsicott + Excadrill → Tyranitar: 65%.
- On je igrao Tailwind, a Whimsicott je preživeo na Sash-u. Engine hoće da Sash razbije Milotic, a da Tyranitar uđe umesto Excadrilla.

### 13. racka T4 (4v4): poverenje **nisko** (dubina 1)
- **Igrao si:** Protect + Iron Head → Tyranitar (koji je igrao Protect): 32%. Excadrill (3%, burn) je pao od burna.
- **Engine:** Scald/Ice Beam → Milotic + **Excadrill → Tyranitar** (switch): 89%.
- Ovo **verovatno precenjuje** Excadrilla na 3% sa burnom kao "živog" (slabost 1). Gledati samo kao ideju.

### Šta nisu greške
- **seeyouatlaic T5 → T6 (74% → 8%):** crit Dragon Pulse na Salamencea (94→0). Tvoj potez je bio u redu (Δ 1).
- **policho98 T1:** dupli Protect "garantovano 93%", ali tvoj potez je u ravnoteži 91%. Razlika je samo u najgorem slučaju, na dubini 1.
- **voralius T5:** greška engine-a (brzina Golisopoda), vidi gore.

## Po partiji (šansa kroz partiju; * = dubina 1, malo pouzdano)
| Partija | Ishod | Šansa po turnima | Ključni turn |
|---|---|---|---|
| racka | P | 42* 51* 61* 34* 55* 22 9 7 0 | T4: Protect + Iron Head u Protect (slabo pouzdano) |
| seeyouatlaic | P | 51* 81* 87* 82* 74 8 0 0 | T5: crit Dragon Pulse na Salamencea (sreća) |
| zerilulu | P | 68* 72* 66* 55* 41 64 39 18 0 0 | T7: dupli Protect (7% prema 39%) |
| di03367 (1) | **W** | 77 74* 70 89 86 27 56 30 12 20 0 100 | T5 (86% → 27%) i povratak u T11 → T12 |
| di03367 | P | 74 47 38 18 15 12 10 4 2 2 | T1–T2: Icy Wind otvaranje (74% → 47%) |
| ovmbaby | P | 70 53 57 96 80 100 0 0 | **T6**: napad umesto duplog Protect-a (100% → 0%) |
| policho98 (1) | P | 70* 77 38 2 0 0 | T2 (77% → 38%) |
| policho98 | P | 93* 46 23 3 0 | T1 → T2 (Hypnosis/Coil Milotic) |
| voralius | P | 61* 84 61 22 93 0 | T5: engine pogrešio brzinu Golisopoda |
| chungiechud | P | 54 68* 77 86 81 99 100 48 0 | **T7**: switch Tyranitara umesto Low Kick-a |
| cakoi01 (1) | P | 49 65 30 36 25 19 0 | T2: Rock Slide umesto Knock Off-a |
| cakoi01 (2) | **W** | 54 47 14 26 100 100 | T4 → T5: sreća na tvojoj strani (26% → 100%) |
| cakoi01 | **W** | 23* 80 83 | / |
| iceman5687 | P | 65* 75* 80 55 47 59 23 13 15 36 25 0 0 | T6 (59% → 23%) |
| lawrence123 | P | 78* 53 65 71 0 0 0 | T4: Salamence na Defiant Kingambita |
| ozymandiasbb (6 h) | P | 80 91 75 68 43 92 29 0 | **T6**: switch + HH na Basculegion 2% |

## Obrasci kroz partije
1. **Prioritetni potezi na Tyranitara.** Grassy Glide (Rillaboom), Sucker Punch (Kingambit) i Aqua Jet (Basculegion) odlučuju u ovmbaby, ozymandiasbb, chungiechud i zerilulu. Kad je Grassy Terrain gore, tvoj "brži" Tyranitar nije brži. Kad teren ističe, Protect da ga potrošiš često vredi mnogo.
2. **Switch Tyranitara (i ostalih) u završnici.** U chungiechud T7, ozymandiasbb T6 i iceman T6 engine hoće da Tyranitar ostane i udari, a ti si ga izvlačio. U 3v2 i 3v3 tempo vredi više od očuvanja.
3. **Dupli Protect: kada da, kada ne.** Engine ga voli kad nešto ističe (teren, Tailwind) ili kad drugi turn nosi KO (ovmbaby T6, chungiechud T8). Ne voli ga kad protivnik dobija besplatan turn (Parting Shot, lečenje od terena: zerilulu T7).
4. **Mete sa malo HP-a koje hoće da izađu** (Basculegion 2%, Incineroar 29%, Pelipper/Parting Shot). Engine skoro uvek hoće da ih skineš pre nego što se izvuku, i to najbržim napadom.
5. **Defiant / Competitive i Intimidate.** U lawrence123 T4 Intimidate na Kingambita je bio skup. Vredi proveriti protiv Kingambita i Milotica (Competitive, policho98).

## Šta dalje
- Ispraviti procenu brzine: "pao pre nego što se pomerio" znači da je protivnik brži (voralius T5).
- Proveriti štetu Kowtow Cleave + Defiant na Salamencea (lawrence123 T4).
- 4v4 i 3v4 su ograničeni brzinom engine-a, ne vremenom (6 h ≈ 12 min). Ubrzanje engine-a ide na posebnoj grani.
