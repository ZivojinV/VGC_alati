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

## Kingambit (Black Glasses, Brave, 16 HP / 26 Atk / 24 SpD; Kowtow Cleave, Sucker Punch, Swords Dance, Protect) — još nije čvrst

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

**Odluka (8. dec 2026): Black Glasses za sada.** Posle igranja javljam utiske, pa se vraćamo na ovo (npr. da li su falili baš ti KO-ovi iz tabele).

## Ostali (još nisu objašnjeni)

Milotic, Flamigo, Mega Salamence: razlozi buildova dolaze kasnije.
