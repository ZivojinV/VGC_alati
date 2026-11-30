# Replay log

Kategorije: lead / bring / predikcija / pozicioniranje / informacija (OTS) / računica.
Način rada (od 2026-11-17): partije analiziramo zajedno. Claude postavlja pitanja o razmišljanju u ključnim turnovima, ti objasniš, Claude proverava brojevima (calc, brzina, OTS) i dopunjuje. Ovde ostaju samo ključni zaključci.
Kako Claude analizira (od 2026-11-20, tvoj zahtev): ne "šta se desilo pa šta je trebalo", nego odluka sa informacijama koje si imao u tom trenutku: šta protivnik realno može da klikne (OTS, njegove navike iz ranijih gameova u setu), tvoje opcije i koja je robusna. Ishod se koristi samo kao podatak o protivniku.

## Tvoje navike (samoprocena, 2026-11-20)
- Kad si u dobroj poziciji, opustiš se i prestaneš da razmišljaš ("ovo je dobijeno"). Isto kad lead izgleda dobro.
- Leadove ponekad odigraš bez dovoljno razmišljanja (vs cakoi01 G2).
- Ne znaš sve calcove napamet (30 sekundi po turnu); često dođeš do dobrog poteza i bez punog razloga — "pravi potez iz pogrešnog razloga" (vs cakoi01 G3 T4).
- **Uživo (Stuttgart, 2026-11-28):** nisi "zaključan" kao kod kuće. Team sheet dobiješ kad se ekran otvori i imaš oko minut; nema vremena da se plan smisli na licu mesta. Lošije odluke posle dobrog prvog turna.

## Ponavljajući obrasci (iz više partija)
- **Mega se troši na Tyranitara pa Salamence ostaje bez Mege** (racka T6, cakoi01 G2 T2). Pre prve Mege u partiji odluči koja Mega ti treba za ovaj matchup.
- **Rillaboom switch briše Psychic Terrain** (policho98 G3 T1, cakoi01 G2 T2, G3 T1, G3 T4): istog turna Expanding Force postaje single-target bez bonusa, a priority (Fake Out, Accelerock, Grassy Glide) opet radi. Kad je Rillaboom pozadi, Expanding Force na switch turnu nije pouzdan.
- **Salamence (Intimidate) ulazi u Defiant Kingambita** (pechugadepollico G2 T3 i T5, lawrence123 G3 T4): svaki put Kingambit neto +1, a u lawrence123 G3 je +1 Kowtow Cleave odmah ubio Salamencea sa punim HP-om. Dok je Kingambit na terenu, Salamence ulazi samo posle KO-a ili kad je Kingambitov +1 nebitan.
- **Milotic ostaje kod kuće protiv Intimidate leada** (Stuttgart R3 G2: Incineroar lead; SeeYouAtLAIC: Salamence u njihovih 6). Ako protivnik ima Intimidate i verovatno ga leaduje, Milotic sa Competitive je kandidat za bring.

## Obrasci razmišljanja (tvoji principi, potvrđeni u analizi)
- Kad su oba protivnička Pokemona u tvom double-KO dometu, a ti si brži, prvo proveri koje opcije protivnik realno ima: Protect (da li je već iskorišćen, da li ga uopšte ima na OTS-u), Protect + switch, ili namerno žrtvovanje Pokemona za free switch. Dupli switch se očekuje tek kad su ostale opcije loše; tada kazni ono što ulazi, a ne prazne slotove. (vs SeeYouAtLAIC, T2)
- Kad nema jasnog reada, "idi na super-effective" je svestan izbor da se ne overthinkuje; vredi samo ako je cena pogrešnog reada mala. (vs SeeYouAtLAIC, T1)
- Mega Evoluciju ne commituješ dok ne donese konkretnu dobit (npr. KO). Ako ni Mega ne menja ishod turna, čuvaš opciju druge Mege. (vs SeeYouAtLAIC, T1)
- Dupli Protect (1/3 šanse) može biti optimalan kad se igra na vreme (npr. potrošiti poslednje turnove Grassy Terraina). (turnir)
- Napad koji trenutno ne može da prođe (u imunu metu, priority u Armor Tail/Psychic Terrain) nije glup potez ako očekuješ switch; to je predikcija.
- Protiv +2 Kingambita sa Sucker Punchom: čuvaj Pokemona koji resistuje Dark i KO-uje ga (Tyranitar). (vs ovm baby)
- Pravilo igre: Protect ne uspeva ako posle tebe niko ne igra. Neuspeli Protect ne računa se kao uzastopni. (vs ovm baby, T7)
- **Terrain war:** switchevi idu po brzini Pokemona koji izlazi; teren postavljen poslednji ostaje. (vs cakoi01 G1 T1)
- **Kontrola vremena protiv Froslass:** vratiti sand je vredno rizika — Blizzard van snowa ima 70% preciznosti, a Aurora Veil traži snow. (vs cakoi01 G2 T5, G3 T2)
- **Pokemon koji padne = besplatan ulaz.** Nekad je bolje pustiti Pokemona da primi udarac i padne nego preventivno switchovati: zamena posle KO-a ulazi bez štete (Indeedee bi preventivno pao od Wood Hammera, ovako ulazi besplatno i najbrži je). (vs cakoi01 G3 T2; ponovo lawrence123 G3 T4: Indeedee na 18% zaključan u Expanding Force protiv dva Dark tipa je fodder, ne vredi Salamencea)
- **Psychic Terrain i dupli Protect:** kad je poslednji turn terena, a tvoj Indeedee je zaključan u napad, protivnikov dupli Protect "pojede" teren i sledeći turn Sucker Punch/Fake Out opet rade. Računaj na to pre nego što ostaneš bez ostalih opcija. (vs lawrence123 G3 T5, tvoja ocena, solver je potvrdio)
- Intimidate pali protivnički White Herb (Unburden Sneasler postaje najbrži); to je cena Intimidate-a protiv WH Sneaslera i svestan si je. (vs cakoi01 G2 T3)
- Najopasniju metu ubij i kad je na 8%: Unburden Sneasler na niskom HP-u je i dalje najbrži i najopasniji. (vs cakoi01 G2 T6, tvoja ocena)
- **Sneasler 170 Spe je namerno:** tačno 1 iznad max speed Jolly Garchompa (169). Mirror Sneasler vs Sneasler nije bitan za brzinu: ne mogu jedan drugom da urade ni neutralnu štetu, pa bi SP u Speed bili bačeni.
- **Low Kick i veličina:** Low Kick/Grass Knot gledaju samo težinu vrste iz Pokédexa; mali (teeny) Pokemon prima isto. Tvoji: Tyranitar i Mega Tyranitar 120 BP, Salamence i Milotic 100 BP, Excadrill, Sneasler i Indeedee 60 BP.
- **Treći game u setu: ponavljanje nije greška samo po sebi, odlučuje cena.** Nivoi razmišljanja ("on misli da ja mislim…") su krug bez kraja, pa je to u suštini 50/50 i ponavljanje je legitiman izbor (tvoja ocena, R5 G3). Pre G3 uporedi: šta gubim ako ponovim, a on se prilagodi, i šta gubim ako promenim, a on ostane isti? Kad je jedna greška kobna, a druga jeftina, igraj protiv kobne. U R5 G3 cena ponavljanja je bila cela partija (Rillaboom → Mawile + Trick Room), pa vredi proveriti da li je postojala opcija sa manjim rizikom. (Stuttgart R5 G3)
- **Mega Tyranitar kao "drugi Sand Stream":** switchevi idu pre Mega Evolucije u istom turnu, a Mega Tyranitar pri Mega Evoluciji ponovo aktivira Sand Stream. Ako Pelipper (Drizzle) ulazi, Mega tog turna vraća sand. Dok Mega nije potrošena, to je tvoj odgovor na weather war. (Stuttgart R3 G3, tvoja ocena)
- **Kad protivnik može da ignoriše jednog tvog Pokemona i dupla drugog, Protect na "pretnji" nije siguran potez.** Zaštiti onog koga realno dupla, ili ga izvuci u Pokemona koji to prima. (Stuttgart R1 G3, tvoja ocena)

---

## 2026-11-28 — turnir u Stuttgartu (uživo, 1-4, drop posle R5)
Lekcije za sledeći turnir (detalji u `euic-2027-plan.md`): slušalice, pisani planovi za matchupe pre turnira, beleške u meču (brzina + šteta), speed tierovi napamet.
- **R1 (poraz 1-2)**, loš matchup: Grassy Terrain, Raichu, Soundproof Kommo-o. G1 pobeda (on igrao defanzivno, čudni switchevi). G2 poraz. G3 tesan poraz; **ključni turn (tvoja ocena):** napao si Indeedeejem i Protect-ovao Excadrilla; on je ignorisao Excadrilla i duplirao Indeedee. Bolje: Indeedee → Salamence + napad Excadrillom (ili i dalje Protect Excadrill, ali uz switch Indeedee → Salamence). To bi dobilo partiju. Protivnik: "najbolji prvi rund koji je imao".
- **R2 (poraz):** promašen Draco Meteor i dupli promašaj Rock Slide-a, ali tvoja ocena: nisi igrao dobro i nisi bio zaključan; zaslužen poraz.
- **R3 (poraz 1-2):** G1 dobijen default-om (njegova greška na team sheetu). G2: očekivao si Incineroar lead, ali si odlučio da ne igraš na to i nisi doneo Milotica (Competitive); on je leadovao Incineroar + Farigiraf. Tvoja ocena: bring greška + nisi bio zaključan. G3: propuštena pobeda: zaboravio si da možeš da megaš Tyranitara i tako vratiš sand protiv Pelippera koji je verovatno ulazio (rain je odlučio partiju).
- **R4 (pobeda 2-1):** sand mirror, protivnik retko Protect. G2 izgubljen, G3 skoro izgubljen; tvoja ocena: igrao si "glupo".
- **R5 (poraz 1-2):** Trick Room, igrač (verovatno iz Japana); dobar, ravan set. G1: dobar T1, pa se raspalo. G2 pobeda grindom (i malo sreće). G3 (tvoja ocena: "underthought", nisi bio u partiji kao u R1): on lead Rillaboom + Farigiraf, ti isti lead sva tri gamea (Tyranitar + Excadrill) i isti T1 kao u G1 i G2: switch u Indeedee + Knock Off u Rillaboom slot (Farigirafa ne možeš da ubiješ). On je Rillabooma switchovao u Mawile, Farigiraf postavio Trick Room → izgubljeno na licu mesta. Posle R5 drop (druženje sa prijateljem).
  - **Lekcija (posle diskusije):** ponavljanje samo po sebi nije bilo greška (50/50, on je mogao i da ostane). Pitanje je cena: ako se on prilagodi, gubiš na licu mesta; šta bi koštala promena da on ostane isti? Tvoja dopuna: lead Farigiraf + Mawile bi bio loš za njega (Excadrill + Tyranitar ubijaju Farigirafa ili, ako ga Protect-uje, duplaš Mawile slot sa High Horsepower + Low Kick).
- (Prema tvom opisu po sećanju; ako neki detalj nije tačan, ispravi.)

---

## 2026-11-26 — vs lawrence123 (Bo3, Game 3, poraz)
OTS: Gengar-Mega, Incineroar (Chople Berry, Fake Out/Parting Shot/Flare Blitz/Snarl), Ninetales-Alola (Scarf), Sneasler (Sash, Fake Out), Garchomp-Mega (Jolly), Kingambit (Life Orb, Defiant, Kowtow Cleave/Sucker Punch/Swords Dance/Protect). Doneo: Garchomp, Sneasler, Incineroar, Kingambit.
Ti: lead Tyranitar + Excadrill, pozadi Indeedee + Salamence.
- T1–T3: Indeedee ulazi (Psychic Terrain), Expanding Force: Garchomp 44%, T3 KO Sneasler (Sash već slomljen sandom). Excadrill pao T2. Indeedee od T2 zaključan Scarfom u Expanding Force.
- **T4 (ključni turn, tvoja i Claudova ocena):** Indeedee 18%, zaključan u Expanding Force, a oba protivnika (Kingambit 85%, Incineroar 24%) su Dark, imuni. Ti: Indeedee → Salamence + Rock Slide (KO Incineroar). Salamence Intimidate → Kingambit Defiant (neto +1) → +1 Kowtow Cleave ubija Salamencea sa punim HP-om. Salamence je bio rešenje za kraj: brži je od Mega Garchompa (167 protiv 158) i bez Mege, a Draco Meteor ga ubija sa 44%.
  - Tvoja dilema: nisi bio siguran da Low Kick posle Intimidate-a ubija Kingambita sa 85%. Računica (procena Kingambitovog bulka iz Rock Slide štete T3/T4): obični Tyranitar na −1 nikad; Mega na −1 samo retko (0–7/16 rollova, zavisno od spreada). Ali ako Kingambit preživi i napadne, Life Orb recoil (10%) ga ubija u većini rollova (za 32 HP spread: KO ili recoil 12/16).
  - Bolje: Expanding Force + (Mega) Low Kick u Kingambita, Indeedee kao fodder. Protiv njegovog stvarnog poteza (Kowtow u Indeedee slot) Kingambit uglavnom pada od Low Kicka ili od recoila, Indeedee pada, Salamence ulazi besplatno bez Defianta. Ako on switchuje u Garchompa, Expanding Force u terenu (spread) ga ubija sa 44%. Jedina loša grana: Kingambit Protect + Incineroar Flare Blitz u Indeedee (Salamence onda ulazi u Defiant), ali i tada je Salamence živ.
- T5–T7: dupli Protect je pojeo poslednji turn Psychic Terraina, pa Sucker Punch KO Indeedee, Garchomp i Kingambit dokrajčili Tyranitara. Od T5 je pozicija bila izgubljena uz tačnu igru (solver: ~10%).

---

## 2026-11-20 — vs cakoi01 (Bo3, 2-1)
OTS: Lycanroc-Dusk (Sash, Accelerock/Rock Slide/Close Combat), Rillaboom (Sitrus, Fake Out/Grassy Glide/Wood Hammer/U-turn), Volcarona (Grassy Seed, Quiver Dance), Sneasler (White Herb, Fake Out), Garchomp-Mega-Z (Modest, Earth Power/Draco/Power Gem), Froslass-Mega (Timid, Blizzard/Shadow Ball/Aurora Veil).
Tvoj bring (G1): Excadrill (dobar u većinu), Tyranitar (ako dođe Froslass), Salamence (Intimidate), Indeedee (terrain war). Milotic je dobar (posle Icy Winda tvoji prestižu sve osim Tyranitara), ali bez Intimidate kod njega nema Competitive, pa ostaje kod kuće.
Navika protivnika u setu: Rillaboom switch protiv tvog Indeedee/Psychic Terraina (G2 T2, G3 T1, G3 T4).

### Game 1 (pobeda)
- T1 (Tyranitar + Excadrill vs Volcarona + Sneasler): ti Tyranitar → Indeedee (Psychic Terrain protiv Fake Outa), High Horsepower u Sneaslera. On Volcarona → Rillaboom; Rillaboom ulazi prvi (Volcarona brža od Tyranitara), tvoj Psychic Terrain ostaje. Excadrill (308 u sandu) ubija Sneaslera pre nego što se pomeri. Tvoja dopuna: Protect Tyranitar + Rock Slide je takođe bila opcija.
- T2: Expanding Force + Rock Slide: Garchomp-Z 9%, Rillaboom 39%. Šansa za bar jedan flinch ~47% (30% × 90% preciznosti po meti).
- T3: dupli Rock Slide, kraj (on forfeit).

### Game 2 (poraz)
- T1 (Sneasler + Tyranitar vs Sneasler + Froslass): Sneasler → Indeedee, Protect Tyranitar — tačno pogođeno.
- T2 (tvoja ocena: greška): Rillaboom ulazi → Expanding Force single-target u Protect. Mega na Tyranitaru → Salamence kasnije bez Aerilate.
- T3: dupli switch (Salamence + Sneasler); Intimidate je upalio White Herb (video si, svesna cena).
- T4: dupli napad u Sneaslera, on Protect + Rillaboom → Froslass.
- T5: Tyranitar ulazi da vrati sand (nužno protiv Froslass); njegov Close Combat je verovatno bio read na taj switch. Partija je već bila teška.
- T6 (tvoja ocena): trebalo je napasti Sneaslera na 8%.

### Game 3 (pobeda)
- Plan pre partije: lead Indeedee + Sneasler, predvideti Sneasler switch, Tyranitar + Coaching. Odustao, kliknuo Expanding Force.
- T1: Rillaboom ulazi → Expanding Force samo u Froslass. Dire Claw paralisao Froslass.
- T2: Indeedee → Tyranitar (vratiti sand), Dire Claw u Rillabooma. Očekivao Fake Out, došao Wood Hammer → Tyranitar pao, ali zato Indeedee ulazi besplatno (preventivno bi pao od istog udarca).
- T3–T6: Mega Salamence + Indeedee: Hyper Voice + Expanding Force. T4: i da je on duplirao Indeedee, Hyper Voice ubija Rillabooma (20%) i Lycanroca (8%) — dupli napad je bio tačan. T5 Protect na Fake Out + Grassy Glide, T6 Hyper Voice KO oba.

---

## 2026-11-18 — vs ovm baby (poraz)
OTS: Rillaboom (Miracle Seed, Fake Out/Grassy Glide), Sneasler (Sash), Incineroar, Floette-Mega, Kingambit (Life Orb, Defiant, Kowtow Cleave/Sucker Punch/Swords Dance/Protect), Garchomp-Mega. Doneo: Sneasler, Floette, Rillaboom, Kingambit.
Ti: lead Sneasler + Indeedee, pozadi Salamence + Tyranitar.
- T1: Indeedee pao; razmena Sneaslera. T3 Dire Claw KO Floette.
- T4: dupli Protect → Kingambit besplatan Swords Dance (+2).
- T5: +2 Sucker KO Sneasler (on je igrao Protect na T4, pa bi drugi Protect bio 1/3).
- **T6 (ključni turn, tvoja ocena: "chokovao"):** Salamence 80% + Tyranitar 100% (prvi turn na terenu) protiv Kingambita +2 77% i Rillabooma 17%. Poslednji turn Grassy Terraina → Grassy Glide još priority; Glide (78%) + Sucker srušili Tyranitara, jedini odgovor na Kingambita. Protect Tyranitar bi bio pun (nije bio na terenu u T5).
- T7–T8: Salamence 74% sam protiv Kingambita 49% +2 → izgubljeno (Sucker svaki turn).

---

## 2026-11-18 — vs policho98 (Bo3, 1-2) — analiza u toku
OTS protivnika: Baxcalibur-Mega, Milotic (Leftovers, Competitive, Coil/Hypnosis/Muddy Water/Protect), Rillaboom (Sitrus, Fake Out/Grassy Glide/High Horsepower/Drum Beating), Arcanine-Hisui (Sash), Excadrill (**Life Orb**, ne Sash), Tyranitar-Mega.
Tvoja procena: Sneasler je najbitniji adut u ovom matchupu (Close Combat 4x na Tyranitara, 2x na Excadrilla/Baxcalibura/Arcanine-H, Dire Claw SE na Rillabooma).

### Game 1 (poraz)
Ti: lead Sneasler + Tyranitar, pozadi Salamence + Indeedee. On: Milotic + Excadrill (LO).
- T1: Tyranitar → Salamence; Intimidate je aktivirao Competitive na Miloticu (+2 SpA), pa Coil. Kategorija: informacija (OTS).
- T2: Sneasler → Indeedee; +2 Muddy Water: Salamence 26/173, Indeedee 53/137; Flamethrower Excadrill → 15%.
- T3: Mega Salamence, ali Sand Rush Excadrill Rock Slide KO Salamence i Indeedee.
- T4–T5: Excadrill pao od Life Orb recoila posle KO Sneaslera; Low Kick promašio (Muddy Water accuracy drop), Milotic KO Tyranitar.

### Game 3 (poraz)
Ti: lead Sneasler + Indeedee, pozadi Tyranitar + Salamence. On: Milotic + Rillaboom, pozadi Excadrill + Tyranitar-Mega.
- T1: Grassy Terrain je pregazio Psychic Terrain; Grassy Glide Indeedee 58/137. Indeedee Trick dao Scarf Miloticu (zaključan u Muddy Water). Dire Claw otrovao Milotica; Muddy Water acc drop potrošio White Herb (Unburden aktivan).
- T2: Sneasler → Tyranitar u Muddy Water + High Horsepower: Tyranitar 187 → 27. Indeedee pao.
- T3: Sneasler vraćen umesto Indeedee; Tyranitar Protect; Sneasler Close Combat KO Milotic, Rillaboom High Horsepower KO Sneasler. Salamence ulazi.
- T4: drugi Protect Tyranitara ne uspeva, Grassy Glide KO. T5–T6: Mega Salamence sam protiv Mega Tyranitara + Rillabooma.

**Tvoje razmišljanje**
- Game 3 je izgubljen kad si vratio Sneaslera i ubacio Salamence; bolje bi bilo npr. Protect Sneasler + ubaciti Salamence.

**Pitanja za analizu**
- G1 T1: da li si video da Milotic ima Competitive kad si ubacio Salamence (Intimidate)?
- G1 T3: zašto Indeedee i Salamence ostaju napolju protiv Sand Rush Excadrilla sa Rock Slide-om (Protect na jednom)?
- G3 T1: šta je bio cilj Tricka na Milotica? Scarf ga je zaključao u Muddy Water, koji je onda pogodio tvog Tyranitara.
- G3 T2: da li bi Sneasler Protect + Indeedee → Salamence (resist Water, imun na High Horsepower, 4x resist Grass) bio tvoj "protect Sneasler + mence" plan?

---

## 2026-11-16 — vs Zeri Lulu (Bo3, poraz) — čeka analizu
Doneo: Basculegion, Floette-Mega (Fairy Aura), Rillaboom (Life Orb, Grassy Surge), Incineroar. Na OTS-u i Sneasler (White Herb).
Ti: lead Milotic + Excadrill, pozadi Salamence + Indeedee (bez Tyranitara, znači bez sanda). Pali svi tvoji; ostali Basculegion 59% i Rillaboom 36%.
Tok: T1 Rillaboom ulazi (Grassy Terrain), Milotic tri puta Icy Wind (T1, T3, T4). T4 Mega Salamence Hyper Voice, pa Basculegion Flip Turn (crit) i Floette Draining Kiss KO Salamence. T5–T6 Incineroar Intimidate daje Milotic +2 SpA (Competitive), Indeedee KO Floette, Incineroar Flare Blitz KO Indeedee. Kraj: Excadrill sam protiv Rillabooma i Basculegiona, Protect T9, drugi Protect u T10 ne uspeva.

**Tvoje razmišljanje**
- Bring/lead: nije bilo sigurno da će doneti Rillabooma, a Salamence je idealan switch-in u Rillabooma, zato pozadi (T2 je ušao u Grassy Glide, 4x resist).

**Pitanja za analizu**
- Bring: zašto Excadrill bez Tyranitara (bez Sand Rusha)?
- T1–T4: šta je bio plan sa tri Icy Winda: da tvoji postanu brži od Basculegiona i Floette, ili samo chip?
- T4: kad si megao Salamence za Hyper Voice, da li si računao da Floette ima Draining Kiss (SE), a Basculegion Flip Turn? Salamence je bio na 128/173.
- T9–T10: Excadrill sam protiv Rillabooma (40%) i Basculegiona (53%) u Grassy Terrainu. Šta si očekivao od Protecta u T9 i ponovo u T10? (Ovo je endgame: u aplikaciji probaj "endgame do kraja" na T9.)

---

## 2026-11-14 — vs racka (Bo3, poraz) — čeka analizu
Sand mirror: oni Milotic + Tyranitar lead, pozadi Excadrill + Mega Staraptor (Intimidate, Tailwind). Ti: lead Milotic + Excadrill, pozadi Tyranitar + Salamence.
Tok: T1 tvoj Excadrill High Horsepower crit na njihovog Milotica, njihov Milotic Scald na tvog Excadrilla (39/185 + burn), njihov Tyranitar Protect. T2 tvoj Excadrill Iron Head flinch-ovao njihovog Tyranitara, tvoj Milotic Scald crit, Tyranitar na 11%. T3 tvoj Excadrill Protect, njihov Tyranitar Rock Slide flinch-ovao tvog Milotica. T4 njihov Tyranitar i tvoj Milotic u Protect, tvoj Iron Head u Protect; burn i sand skinuli njihovog Milotica i tvog Excadrilla. T5 tvoj Mega Tyranitar Low Kick KO njihovog Tyranitara; njihov Excadrill High Horsepower u Salamence (imun). T6 Draco Meteor promašio Staraptora. T7 Staraptor Tailwind, Excadrill Iron Head KO Salamence. T8–T9 Staraptor Close Combat KO Milotic i Tyranitar.

**Tvoje razmišljanje**
- Lead Milotic + Excadrill (Josephov savet za sand mirror): ako on vodi Staraptora, Intimidate daje Miloticu Competitive +2, a Excadrill se switchuje u Salamence pre nego što Staraptor mega-evoluira. Ovde je on vodio Milotic + Tyranitar, pa se taj scenario nije desio.

**Pitanja za analizu**
- T1: da li si očekivao Scald na Excadrilla (burn rizik)? Šta bi Protect na Excadrillu promenio?
- T4: Excadrill na 17/185 sa burnom (umire na kraju turna), a njihov Tyranitar na 11% je Protect-ovao (prethodni Protect mu je bio u T1, pa je ovaj imao punu šansu). Da li si očekivao Protect, i da li je postojala bolja upotreba poslednjeg poteza Excadrilla?
- T6: Draco Meteor (90%) na Staraptora umesto Hyper Voice/Flamethrower, i Salamence bez Mege (Mega je potrošena na Tyranitara). Šta je bio cilj: KO Staraptora pre Tailwinda?
- T7: Salamence na 57/173 ostao napolju protiv Excadrilla i Staraptora sa Tailwindom. Da li je bilo izlaza?

---

## 2026-11-16 — vs SeeYouAtLAIC (Bo3, Game 3, poraz)
OTS: Golisopod-Mega (Iron Head, Sucker Punch, Swords Dance, bez Protecta), Basculegion (Scarf, Jolly), Pelipper (Sitrus, Wide Guard, Tailwind), Archaludon (Leftovers, Stamina, Snarl, Protect), Sneasler, Salamence-Mega. Doneo: Golisopod, Archaludon, Pelipper, Basculegion.
Ti: lead Sneasler + Salamence, pozadi Tyranitar + Indeedee. Pali svi tvoji; Archaludon pod Tailwind-om i sa Stamina boostovima srušio Sneasler, Salamence i Tyranitar (T4–T6).

**Tvoje razmišljanje**
- Bring: Milotic bez Competitive boosta ne radi dovoljno štete, a Scald je resist na Archaludona. Sneasler zbog Coachinga na Tyranitara protiv raina i Close Combata na Archaludona.
- T1: video si opcije duplog targetovanja i izabrao "idi na SE". Retrospektivno: Protect na Archaludonu je bio očekivan. Mega namerno odložena. Tvoja procena kasnije: dupli napad u Golisopoda je bolji od duplog u Archaludona.
- T2 (tvoja ocena: najveća greška): trebalo je igrati Hyper Voice + Sneasler → Indeedee.

**Provera / dopune**
- T2 brzina: Scarf Indeedee (Modest, 30 SP) = 217, Basculegion (Scarf, Jolly, 32 SP) = max 214. Tvoja procena je tačna, ali za 3 poena; od T3 Tailwinda više ne važi.
- Bring: Archaludon ima Snarl (OTS), a Salamence u njihovih 6 ima Intimidate, pa Competitive nije mrtav, ali ga protivnik može izbeći.
- Excadrill je imun na Electro Shot, resist na Dragon Pulse, a High Horsepower je SE na Archaludona. Slab je na Weather Ball u rainu i Wave Crash.

**Otvorena pitanja**
- T4: šta si očekivao kad si vratio Sneasler na 81/175 HP u Archaludona?
- Da li bi Excadrill umesto Sneaslera promenio matchup sa Archaludonom?

---

## 2026-11-01 — vs pechugadepollico (Bo3, lošiji ishod 0-2)
Protivnički tim (OTS): Sneasler, Whimsicott, Charizard-Mega-Y, Kingambit, Garchomp, Froslass-Mega. Oba gamea doneo isti 4: Whimsicott, Garchomp, Froslass, Kingambit. Isti lead oba puta: Whimsicott + Garchomp (Tailwind + Earthquake).

**Tvoja beleška (G1):** zard Y bez terena teško protiv Unburden Sneaslera i Indeedee, bez Intimidate → lead Sneasler + Indeedee. Znao Tailwind + Earthquake, ali mislio da neće (nejasno, razjasniti). Uspešno predvideo double Protect na Salamence.
**Tvoja beleška (G2):** readjust, full sand lead, Salamence + Excadrill pozadi (u logu: lead TTar + Excadrill, Salamence + Indeedee pozadi).

### Game 1 (izgubio)
- T1: Sneasler + Indeedee protiv Whimsicott + Garchomp. Whimsicott Tailwind, Garchomp EQ je KO-ovao oba. Kategorija: **lead** (+ predikcija).
- T2: Salamence Mega + Protect, Milotic Ice Beam KO Garchomp. Dobar read.
- T3-T6: Froslass Mega Blizzard KO Salamence, Milotic KO Whimsicott. T4 Milotic Scald na Kingambit umesto da se čuva, pa Shadow Ball + Kowtow Cleave skinuli Milotic 148 → 5. Light Screen nikad upotrebljen. Kategorija: **pozicioniranje/računica** (pitanje, ne zaključak).
- Rezultat: 2 protivnička Pokemona pala (Whimsicott, Garchomp), tvoja sva 4.

### Game 2 (izgubio)
- T1: TTar → Salamence switch (EQ immune, Intimidate), Excadrill ostao: EQ ga spustio na 21/187, ali Iron Head KO Whimsicott.
- T3: Salamence → TTar switch (reset sand), Excadrill na 21 HP ostao, Kingambit Sucker Punch ga KO. Kategorija: **pozicioniranje**.
- T3 i T5: Salamence ulazio dva puta u Kingambit (Defiant), svaki put neto +1 Atk za njega. Kategorija: **informacija (OTS)**.
- T5: Mega TTar Low Kick na Kingambit sa Chople Berry (na sheet-u), preživeo sa 38%, pa mu Low Kick KO-uje Mega TTar. Kategorija: **informacija (OTS)** / matchup.
- Kraj: Garchomp (23%), Kingambit (38%), Froslass (93%) preostali.

### Pravila / ideje za sledeći put (predlozi, potvrdi)
- Protiv Whimsicott + Garchomp lead: EQ pogađa većinu tvog tima; Salamence je jedini Ground-immune. Razmotri lead sa Salamence.
- Intimidate ne ide u Kingambit (Defiant).
- Kingambit Low Kick/Sucker Punch su problem za TTar i Excadrill.
