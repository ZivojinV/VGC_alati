# Tim "Kuvanje" (Reg M-D): buildovi i razlozi

Ovde stoji zašto je svaki Pokemon napravljen baš ovako (spread, item, potezi), da bismo kasnije mogli da se vratimo i doradimo ostale buildove. Brojevi su Champions: stat = base + 20 + SP (× nature), Lv50.

Tim (8. dec 2026): Mega Charizard X, Milotic, Rillaboom, Flamigo, Mega Salamence, Kingambit.

## Mega Charizard X (Adamant, 30 HP / 3 Atk / 9 Def / 10 SpD / 14 Spe; Dragon Dance, Flare Blitz, Dragon Claw, Protect)

**Cilj spreada:** da bude dovoljno bulky da preživi par napada i dovoljno brz da posle jednog Dragon Dance-a **uvek** bude brži od Mega Raichu Y.

**Brzina (proveren račun):**
- Mega Charizard X: base 100, Adamant (neutralna za Speed), 14 SP → 100 + 20 + 14 = **134**; posle +1 (Dragon Dance) 134 × 1.5 = **201**.
- Najbrži Mega Raichu Y: base 130, Timid, 32 SP → (130 + 52) × 1.1 = **200**.
- 201 > 200, znači +1 Charizard je brži i od max speed Mega Raichu Y. **134 je minimum**: sa 133 bi posle DD-a bio 199 i bio bi sporiji. Ne spuštati Speed ispod 14 SP (sa Adamantom).
- Pre Dragon Dance-a Raichu je brži (134 < 200), tako da prvi turn ide on prvi.

**Plan (lead Rillaboom + Charizard protiv Mega Raichu Y):**
- Turn 1: Mega Evolucija Charizarda, Charizard **Dragon Dance**, Rillaboom **Wood Hammer** u Raichu.
- Ako Raichu baci **Fake Out** na bilo koga od njih: Charizard je i dalje (ili sledeći turn) brži od njega na +1, ili Rillaboom ubija Raichu.
- Ako Raichu **napadne**: može da burnuje Mega Charizarda X, ali ga i dalje ubijam, a imam Dragon Dance gore. U najgorem slučaju sam dobio +1.

## Rillaboom (Assault Vest, Adamant, 32 HP / 32 Atk / 2 SpD; Fake Out, Grassy Glide, U-turn, Wood Hammer) — otvoreno

Sada je samo 32 HP / 32 Atk / 2 SpD, bez posebnog razloga. Ideja za kasnije: uložiti u Speed da bude brži od većine drugih Rillabooma u Fake Out bitci (isti priority, brži ide prvi), ili nešto drugo. Brojevi za razgovor:
- Rillaboom base 85: Adamant 0 SP = **105**, Adamant 32 SP = **137**, Jolly 32 SP = **150**.
- Treba proveriti koliko Speed-a nose drugi Rillaboomi u meti i šta bi se izgubilo od HP/Atk.
- Iskustvo (8. dec): Fake Out bitke protiv drugih Rillabooma uglavnom dobijam, ali sam igrao mnogo protiv Sassy Rillabooma u Trick Room timovima, pa to ne znači mnogo. I dalje mi je bitno da budem brži od protivničkog Rillabooma.

## Kingambit (Life Orb, Brave, 18 HP / 24 Atk / 24 SpD; Kowtow Cleave, Sucker Punch, Swords Dance, Protect) — još nije čvrst

Sigurniji sam u spread Charizarda X nego u ovaj.

**Cilj spreada:** da **uvek preživi Heatranov Heat Wave** (spread). Atk ne mora na 32, jer će ionako dobiti boost od Swords Dance-a (ili Defianta), pa je deo Atk-a prebačen u HP i SpD, da preživi par specijalnih napada. Fizički je ionako prirodno bulky. Od Close Combata i ostalih Fighting napada pada uvek, od toga se spreadom ne može odbraniti.

**Statovi (proveren račun):** HP 191, Atk 199, Def 140, SpD 129, Spe 63. Sa 32 Atk (Brave) bi Atk bio 205, znači odricanje je samo 6 Atk (~3%).

**Heat Wave na ovaj Kingambit** (Lv50, Doubles, spread ×0.75, calc iz aplikacije):
| Heatran | Šteta | Preživi? |
|---|---|---|
| Modest 32 SpA, bez itema za boost (npr. Scarf) | 63.9–76.4% | uvek |
| Timid 32 SpA | 59.7–70.2% | uvek |
| Modest 32 SpA, Charcoal | 78.5–92.1% | uvek |
| Mega Heatran, Modest 32 SpA | 79.6–95.3% | uvek |
| Modest 32 SpA, Choice Specs | 97.4–116.2% | **ne uvek** (pada na većinu rollova) |
| Modest 32 SpA, u Suncu | 97.4–114.1% | **ne uvek** |

Znači "uvek preživi" važi za Heatrana bez Specs-a i bez Sunca.

**Black Glasses ili Life Orb (račun urađen 8. dec 2026):**
- Life Orb ×1.3, Black Glasses ×1.2 (samo Dark potezi). Posle Swords Dance-a (×2): 2.6 prema 2.4. Razlika je u oba slučaja ista relativno (Life Orb je ~8% jači), ali kako šteta raste, tih 8% može da bude razlika u nekom KO-u.
- Life Orb pojačava i ne-Dark poteze (ovde ih nema; svi napadi su Dark: Kowtow Cleave, Sucker Punch) i košta 10% HP po napadu (19 HP od 191).

Račun: @smogon/calc, Doubles, Lv50, ovaj Kingambit protiv 40 M-D meta setova iz aplikacije, sa "popularnim" spreadom protivnika (napadači 32 u napadni stat + 32 Spe, bez HP-a; support 32 HP / 17 Def / 17 SpD). Bulkiji spreadovi protivnika bi pomerili brojeve na štetu oba itema. Šansa za OHKO: Black Glasses → Life Orb.

| Boost | Potez → meta | BG | LO |
|---|---|---|---|
| 0 | Sucker Punch → Mega Raichu Y | 56% | 94% |
| 0 | Sucker Punch → Indeedee-F (bulky) | 69% | 100% |
| 0 | Sucker Punch → Regieleki / Mega Latias | 13% | 56% |
| 0 | Kowtow Cleave → Farigiraf | 94% | 100% |
| 0 | Kowtow Cleave → Talonflame | 0 | 25% |
| +1 (Intimidate + Defiant) | Sucker Punch → Mega Charizard Y | 56% | 100% |
| +1 | Sucker Punch → Mega Raichu X | 38% | 81% |
| +1 | Kowtow Cleave → Rillaboom / Regidrago | 31% | 75% |
| +1 | Kowtow Cleave → Mega Garchomp Z | 25% | 81% |
| +1 | Kowtow Cleave → Heatran / Mega Heatran | 0 | 31% |
| +1 | Kowtow Cleave → Sableye (bulky) | 88% | 100% |
| +2 (Swords Dance / Defiant) | Sucker Punch → Rillaboom / Regidrago / Mega Garchomp Z | 81% | 100% |
| +2 | Sucker Punch → Heatran / Mega Heatran | 38% | 88% |
| +2 | Sucker Punch → Garchomp | 25% | 81% |
| +2 | Kowtow Cleave → Archaludon | 50% | 94% |
| +2 | Kowtow Cleave → Sneasler | 44% | 88% |
| +2 | Kowtow Cleave → Mega Salamence | 31% | 81% |
| +4 | Sucker Punch → Primarina / Sylveon | 75% | 100% |

Sve ostalo (npr. Kowtow +2 na Sylveon 0 → 6%) se praktično ne menja. Ništa od ovoga Black Glasses ne ubija sigurno, a Life Orb pretvara dosta "coin flip" KO-ova u skoro sigurne.

**Cena Life Orba za ovaj spread:** posle samo jednog napada Kingambit je na 90% i više **ne preživljava uvek** Heat Wave od Charcoal Heatrana (78.5–92.1%) ni od Mega Heatrana (79.6–95.3%). Posle dva napada (80%) pada od oba na većinu rollova. Znači Life Orb direktno ruši glavni cilj spreada. Vraćanje Atk-a na 32 (Brave) ne može da zameni Life Orb (to je ~3%, a Life Orb daje ~8%).

**Zaključak:** razlika je stvarna: Life Orb daje bitne KO-ove (Heatran, Rillaboom, Regidrago, Garchomp, Mega Salamence, Archaludon na +1/+2; Mega Raichu Y Sucker bez boosta). Ali spread je pravljen za bulky Kingambita koji ostaje na terenu, a recoil to kvari već od prvog napada. **Za ovaj spread ostaje Black Glasses.** Life Orb ima smisla samo ako se Kingambit igra kao cleaner sa više Atk-a, a ne kao bulky.

**Odluka (8. dec 2026): Black Glasses za sada, ali Life Orb je verovatno konačni item.** Prvo još malo testiram Black Glasses, pa javljam utiske. (9. dec: sve smo bliže Life Orbu.)

**Promenjeno (9. dec 2026): Kingambit sada nosi Life Orb, a spread je 18 HP / 24 Atk / 24 SpD (2 Atk prebačeno u HP; izmena u aplikaciji).** Razlog iz igre: treći ili više put da Kingambit promaši KO samo zato što nema Life Orb. Cena (recoil i Heat Wave posle prvog napada, gore) je prihvaćena.

Moji razlozi za Life Orb (posle računa):
- Recoil dolazi tek posle napada. Na turnu Swords Dance-a Kingambit je pun, pa Heat Wave (bez Specs-a i Sunca) i dalje preživljava, a posle toga ima Sucker Punch spreman. Bulk ostaje isti.
- U Grassy Terrainu se leči 1/16 po turnu (11 HP), što vraća deo recoila (19 HP).
- Ako padne ispod 10%, ostaje mu još samo jedan napad. To je cena, ali "najbolja odbrana je dobar napad": ako čisti Pokemone, vredi.
- Bez boosta Life Orb već donosi skoro siguran Sucker Punch KO na Mega Raichu Y (94%) i Mega Latias 13% → 56%. Dark tip koji ne ubija Mega Latias nema smisla.
- +2 Sucker Punch na Regidraga: Life Orb skoro uvek ubija, Black Glasses protiv bulky Regidraga ne (32 HP: 69% prema 25%).
- +2 na Mega Glimmoru: Life Orb Sucker Punch uvek ubija (bez HP-a), Black Glasses ~69%. Kowtow Cleave protiv Mega Glimmore sa 32 HP: Life Orb uvek, Black Glasses 75%. (9. dec 2026)

Pretpostavke računa: protivnici su imali "popularni" spread (napadači 32 u napadni stat + 32 Spe, bez HP-a; support 32 HP / 17 Def / 17 SpD). To nije najgori slučaj: protivnik sa više HP-a/Def-a prima manje.

## Milotic (Leftovers, Calm, 30 HP / 11 Def / 5 SpA / 5 SpD / 15 Spe; Muddy Water, Icy Wind, Coil, Hypnosis) — cilj još nije jasan

Spread je preuzet od Josepha Ugartea. Statovi: HP 200, Def 110, SpA 125, SpD 165, Spe 116.

Pažnja: Ugarteovo objašnjenje računa na **Sitrus Berry** ("fizički napad posle Sitrus leka"), a u timu je sada **Leftovers**. Ako je taj fizički benchmark bitan, treba ga proveriti posebno za Leftovers.

Proveren račun (Lv50, Doubles; protivnici 32 u napad, bez HP-a):
| Napad na Milotica | Šteta | Preživi? |
|---|---|---|
| Mega Charizard Y (Modest 32 SpA) Solar Beam u Suncu | 64–76% | uvek |
| Rillaboom AV, −1 (Intimidate), Wood Hammer na +1 Milotica (Coil) | 69–82% | uvek |
| Rillaboom LO, −1, Wood Hammer na +1 Milotica | 89.5–106.5% | ne uvek (37.5% OHKO) |
| Rillaboom AV, Wood Hammer, bez boostova | 156–184% | ne |
| Rillaboom AV, Grassy Glide, bez boostova | 72–85% | uvek |
| Rillaboom LO, Grassy Glide, bez boostova | 93.5–110.5% | ne uvek (56% OHKO) |

Zašto je Intimidate + Rillaboom problem (moje iskustvo): Grass napadi su super effective, a kombinacija "zaustavi partnera + zaustavi Milotica (Fake Out) + Grassy Glide" ga lako skida. Mega Raichu Y takođe preti Miloticu, ali Milotica skoro nikad ne leadujem protiv Raichua (tamo je lead Rillaboom + Charizard).

Otvoreno: ne znam tačno šta još hoću da preživi. Sledeći korak: proći kroz optimizer i odlučiti mete.

## Mega Salamence (Jolly, 3 HP / 31 Atk / 32 Spe; Dragon Dance, Double-Edge, Dragon Claw, Protect)

**Cilj spreada:** max Speed, skoro max Atk, a HP tačno toliko da **uvek** preživi Dragon Claw od Life Orb Garchompa (Jolly 32 Atk) bez Intimidate-a.
- Atk je 31 a ne 32 (ukupno 66 SP): i dalje udara jako, a Speed mora da ostane max.
- **Speed 189** (base 120, Jolly, 32 SP). Mega Froslass (base 120, Timid 32) je takođe 189, kao i Timid/Jolly Mega Salamence u mirroru: **speed tie**, što je minimum koji hoću.

Proveren račun (Lv50, Doubles):
| Mega Salamence | LO Garchomp Dragon Claw | Preživi? |
|---|---|---|
| 2 HP (172 HP) | 83.1–100% | **ne uvek** (6.3% OHKO) |
| 3 HP (173 HP) | 82.6–99.4% | **uvek** |
| 3 HP, Garchomp na −1 (Intimidate) | 55.4–67.6% | uvek |
| 3 HP, Scarf Garchomp | 63.5–76.3% | uvek |

Znači **3 HP je minimum**; sa 2 HP pada na najveći roll.

## Flamigo (Focus Sash, Adamant, 2 HP / 32 Atk / 32 Spe; Close Combat, Throat Chop, Brave Bird, Protect)

**Uloga:** Costar kopira boostove partnera (Dragon Dance, Coil, Swords Dance) i onda udara što jače može. Zato max Atk i max Speed (Speed 156: base 90, Jolly, 32 SP).

**Zašto Sash, a ne bulk:** Flamigo je jako krhak, posebno na SpD strani. Ulaganje u bulk ništa ne menja: čak i kad kopira Coil (+1 Def) pada od dva fizička udarca, a od jednog super effective specijalnog napada uvek. Sash mu garantuje da preživi bar jedan udarac.

**Debata: Adamant ili Jolly (9. dec 2026). Odluka istog dana: Adamant** (Atk 183, Spe 142).

| Flamigo, 32 Atk / 32 Spe | Atk | Spe |
|---|---|---|
| Jolly | 167 | 156 |
| Adamant | 183 | 142 |

Close Combat bez boosta na Heatrana (proveren račun, Lv50, Doubles):
| Heatran | Jolly | Adamant |
|---|---|---|
| bez HP-a | 108.4–127.7%, uvek KO | 119.3–141%, uvek KO |
| 32 HP (bez Def) | 90.9–107.1%, KO 50% | 100–118.2%, **uvek KO** |
| bulky, 32 HP / 17 Def | 79.8–94.9%, nikad | 87.9–104%, KO 31% |

Moji razlozi za Adamant:
- Adamant Close Combat ubija Heatrana skoro sigurno i kad je malo bulky; Jolly skoro sigurno ne.
- Nisam siguran da 156 Speed mnogo vredi:
  - Prestiže Pokemone sa Speedom 143–155 iz meta setova: Modest Mega Charizard Y sa max Speedom (152), Mega Floette (154), Jolly Excadrill (154; u Sandu ga ionako ne prestiže), Timid Venusaur (145), Jolly Basculegion (143) i Adamant Garchomp sa max Speedom (154).
  - Protiv Charizarda Y Close Combat nije super effective. Garchompa prestižeš, ali ne udaraš super effective i ne pretiš OHKO-om.
- Plan je svakako da Flamigo pokupi Speed boost (Costar na Dragon Dance) ili da Milotic baci Icy Wind; tada je brži i sa Adamantom.

- +1 Flamigo na Basculegiona (9. dec): Jolly Brave Bird ubija samo Basculegiona bez HP-a; sa 32 HP Jolly 25%, Adamant 75% (87.7–103.5% prema 96.5–113.7%). Throat Chop je slabiji od Brave Birda.

Šta Adamant košta: ti Pokemoni sa Speedom 143–155 prestižu Flamiga bez boosta. Speed tie sa base 90 (npr. drugi Flamigo sa neutralnom naturom).

## Najteži matchupovi (moja procena, 8. dec)

Osećam da imam šansu protiv svih timova; najviše zavisi od pravih odluka. Najviše problema prave timovi sa **Intimidate-om i Rillaboomom**: lako srede Milotica.

## Matchup planovi

### Sand (M-D) sa Heatranom i Salamenceom — povoljan matchup (beleška 9. dec 2026)

Matchup je povoljan, ali ga često gubim jer **premalo razmišljam** (underthinking). Pre svakog turna stani i promisli.

- **Bring 4:** Milotic, Flamigo, Mega Salamence, Rillaboom.
- **Ne nosim:** Mega Charizard X nikako; Kingambit uglavnom ne.
- **Flamigo slobodno u lead**, ne plašiti se.
- **Čuvaj Milotica.**
- **Igraj agresivno ("go crazy").**

Otvoreno: tačan lead i pozadina, i ostali Pokemoni protivničkog tima.

### Mega Glimmora (beleška 9. dec 2026)

Mega Salamence je ne ubija ni posle dva Dragon Dance-a (sa punog HP-a). Ako mislim da protivnik ide na Mega Glimmoru: **čuvaj Milotica ili Kingambita za nju**. Kingambit na +2 je sređuje (Kowtow Cleave sa oba itema protiv neinvestirane, Sucker Punch sigurno samo sa Life Orbom). Milotic i Kingambit su odgovor i protiv obične Glimmore: ona pada lako, ali verovatno nosi Focus Sash, pa treba dva udarca.

### Dragapult / Mega Staraptor / Rillaboom / Heatran / Mega Glimmora / Primarina (beleška 9. dec 2026)

Analizirano iz Bo3 protiv cigbungus67 (8. dec 2026, Showdown): G1 poraz, G2 pobeda. Tim je malo atipičan, ali plan važi za ovakav arhetip.

Njihov OTS: Dragapult (Life Orb, Modest; Draco Meteor, Shadow Ball, Will-O-Wisp, Light Screen), Mega Staraptor (Intimidate, Adamant; Brave Bird, Close Combat, Tailwind, Protect), Rillaboom (Assault Vest; Fake Out, Grassy Glide, Wood Hammer, High Horsepower), Heatran (Leftovers; Magma Storm, Earth Power, Substitute, Protect), Mega Glimmora (Timid; Sludge Bomb, Power Gem, Earth Power, Spiky Shield), Primarina (Sitrus, Liquid Voice; Hyper Voice, Moonblast, Haze, Protect).

**Bring 4:** Mega Salamence, Milotic i Kingambit sigurno, plus Rillaboom ili Flamigo (pre Rillaboom).
- **Početni plan:** lead **Rillaboom + Kingambit**, pozadi **Mega Salamence + Milotic**. Varijanta: Flamigo umesto Milotica.
- **Kingambit je ključan:** sređuje Dragapulta, a posle Swords Dance-a ubija dosta njihovog tima. Uz Rillaboomov Fake Out relativno lako dobija setup. Ako dovedu Mega Staraptora, Intimidate mu daje Defiant boost.
- **Milotic je ključan i čuva se za kasni deo partije**, posebno ako dovedu Heatrana. Ne leadovati ga protiv Glimmora + Rillaboom (G2 T1: pao odmah).
- **Mega Salamence:** zbog Intimidate-a na njihovog Staraptora i Rillabooma.

Šta se videlo u replayima (brojevi iz igre):
- Mega Glimmora Sludge Bomb → moj Milotic: 47–48%. Sludge Bomb + Wood Hammer (Rillaboom na −1) = Milotic pao u jednom turnu, dok je bacao Coil (G2 T1).
- Mega Glimmora Sludge Bomb → moj Rillaboom: 92.3% posle Fake Outa (G1 T1, pao); 78.7% (G2 T4). Glimmora ciljano skida mog Rillabooma.
- Mega Glimmora Power Gem → moj Mega Salamence: 87.9% (pao, jer ga je Spiky Shield već načeo), 39.9% (pao sa 40% HP-a). Dragon Claw u Spiky Shield košta HP.
- +1 Flamigo Close Combat → Mega Glimmora 89% (G2); +1 Close Combat → Heatran 79% posle Brave Birda od 34% (G1).
- +1 Mega Salamence Double-Edge ubio Primarinu sa punog HP-a (G2 T6).
- Primarina Haze briše Coil i Dragon Dance boostove (G1 T7).

### Perish trap (Mega Gengar i slično) (beleška 9. dec 2026)

**Bring 4:**
- **Rillaboom: obavezno.**
- **Mega Salamence verovatno, a ne Charizard.** Zavisi od vrste perish trapa.
- **Flamigo verovatno, Kingambit verovatno.**
- **Milotic je upitan.**

Iz analize Francy2007k G2 T6 (neslaganje, 9. dec):
- **Mega Gengar je brži od celog tima** (182 Spe; Flamigo 156). Flamigov Sash pokriva samo jedan udarac.
- **1v1 Gengar protiv AV Rillabooma:** Gengar pobeđuje jer udara prvi. Sludge Bomb radi 76–91%, Wood Hammer 53–64%.
- **Throat Chop blokira Perish Song** na 2 turna (zvučni potez) i radi Mega Gengaru 64–75%.
- **Pazi na ritam njegovog Gengara:** ako je Gengar malopre iskoristio Protect, a partner nema U-turn ili Parting Shot, ne može da izbaci Gengara i odmah ga vrati. Tada verovatno hard-switchuje Gengara. **Igraj defanzivno** (npr. dupli Protect): kad Gengar izađe, više nisi pod Shadow Tagom i možeš da menjaš svoje pokemone (reset Perish brojača). Ne juriš Gengara.

### Mega Raichu Y (beleška 9. dec 2026)

- **Lead: Rillaboom + Charizard** (ili Mega Salamence). Milotica ne leadujem protiv Raichua.
- **Plan:** Rillaboom baca **Wood Hammer u Raichua**, a **Charizard ili Mega Salamence baca Dragon Dance**. Detalji za Charizarda su gore, kod Mega Charizarda X (Speed 134 → 201 posle DD-a, brži od max speed Raichua, 200).
- Mega Salamence: 189 Speed bez boosta je sporiji od max speed Raichua (200), a posle Dragon Dance-a je 283, znači brži.

### Dondozo + Tatsugiri (beleška 9. dec 2026)

- **Rillaboom mora da se čuva** za Dondoza (Grass je super effective).
- Wood Hammer na Dondoza (Impish 32 HP / 32 Def): **72–86%** bez boosta, ali samo **37–44%** na +2 Def (Commander). Protiv manje bulky Dondoza (32 HP / 17 Def): 87–103.5% bez boosta, 44–52% na +2.
- Grassy Glide je za Dondoza premalo: 33.5–40.5% bez boosta, ~17–21% na +2.
