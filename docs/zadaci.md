# Zadaci (EUIC 2027)

**Stabilna verzija aplikacije (pre ubrzanja):** v5.12.4, verzija artifakta `1796023369-da7d`; vraćanje na zahtev.

Statusi: **čeka potvrdu** (Claude završio, ti proveriš i "aminuješ"), **otvoreno**, **zakazano** (podsetnik postoji), **potvrđeno** (gotovo zauvek).
Jednokratni zadaci idu dok ih ne potvrdiš; ponavljajući imaju podsetnik.

## Jednokratni

### Aplikacija (VGC alati)
| # | Zadatak | Status | Kako proveriti |
|---|---|---|---|
| A1 | Tačan endgame solver (2v2) + računanje u pozadini (worker) | čeka potvrdu | Endgame trening: par pozicija, da li predlozi imaju smisla i da li stranica ne zamrzava |
| A2 | Pozicija tab (midgame/endgame analiza) | **otvoreno** | Tvoja lista problema (unos, rezultat, brzina) |
| A3 | Partije: biblioteka replay-a + statistika | čeka potvrdu | Učitaj 2–3 replay-a, pogledaj tab Partije |
| A4 | Redizajn izgleda | čeka potvrdu | Opšti utisak, telefon |
| A5 | Procena protivničkog spreada iz štete i brzine | čeka potvrdu (Raichu-Mega-Y slučaj sa spreadom 12 SpA / 32 Atk ostavljen za kasnije) | Replay → provera štete |
| A6 | Dril: brzina | **potvrđeno** (29. nov; v5.12: bez ponavljanja, dodatni faktori TR/±1/±2/Tailwind/para, češće popularni Pokemoni, ponekad curveball) | |
| A7 | Dril: šteta (sa −1/+1/+2, Intimidate, Snarl…) + "Ne slažem se" | čeka potvrdu (sutra; v5.12.2: burn, dodatni setup, Helping Hand, crit, ekrani, boostovi branioca; opis u SP; sand chip posebno) | 20 pitanja, uporedi par sa Showdown calcom (Doubles, ista natura!) |
| A8 | Dril: HP i chip | čeka potvrdu | 20 pitanja |
| A9 | Dril: team preview | čeka potvrdu (pravi M-D timovi stižu 9. dec) | 5 timova |
| A10 | Dril: planovi napamet | čeka potvrdu (radi kad postoje M-D planovi) | posle prvih planova |
| A11 | Expanding Force single-target bez ×0.75 | čeka potvrdu | Dril/analiza: Indeedee vs jedna meta = tvoj Showdown calc u Singles |
| A12 | Šablon za beleške u appu (Planovi) | čeka potvrdu | Preuzmi i odštampaj 1 list |
| A13 | M-D spisak Pokemona + meta setovi u appu | čeka potvrdu (8. dec, artifact `1796738216-fb34`, commit `1fc76e8`): kompletan spisak legalnih M-D Pokemona (253 vrste + 40 formi; Showdown champions v1.3.0) kao podrazumevani "Pokemoni u regulaciji" (stari neizmenjen spisak se sam zamenjuje, ručno menjan ostaje, redovi sa statovima se čuvaju); 93 legalna itema + 85 Mega Stone-ova, set sa nelegalnim itemom dobija upozorenje (tim, meta, OTS); Mega je legalna ako joj je Mega Stone legalan. Ispravljen meta set: Talonflame Covert Cloak → Sharp Beak. Meta setovi (40) i dodatna lista za Brzinu (30) bez upozorenja o legalnosti | Meta setovi → spisak počinje sa "Reg M-D: svi legalni Pokemoni"; stavi u tim npr. Covert Cloak → upozorenje |
| A14 | M-D top timovi u team preview dril | zakazano (9. dec) | Dril → Team preview |

| A15 | Ubrzanje solvera (plan i rezultati u `claude/solver-optimizacija.md`) | **deo urađen (v5.13): 1,4–2,8× brže, iste vrednosti; više jezgara eksperimentalno** — čeka tvoju probu (Pozicija, isto kao pre, plus probaj "više jezgara") | Uporedi vreme na istoj poziciji sa/bez "više jezgara"; javi broj jezgara |
| A16 | Šifre Pokemona u aplikaciji + dril šifra ↔ Pokemon (uz T3) | otvoreno (posle 3. dec) | |

### Turnirska priprema
| # | Zadatak | Status | Kako proveriti |
|---|---|---|---|
| T1 | Sveska za beleške (A5/A4 PDF + legenda), prva verzija | **potvrđeno** (29. nov) | |
| T1b | Testirati svesku u praksi: Bo3 uživo ili sa nekim, beleženje za ~1 min pripreme i tokom meča; šta fali / šta je višak → druga verzija | otvoreno (ti) | Posle 2–3 seta: šta si stigao da zapišeš i šta ti je trebalo |
| T2 | Lekcije iz Stuttgarta + turnirska rutina u planu | čeka potvrdu | Pročitaj `euic-2027-plan.md` |
| T3 | Lista skraćenica (Pokemoni, itemi, moveovi) | otvoreno (posle M-D spiska, 3. dec) | Jedna strana za učenje |
| T4 | Kupiti/proveriti žičane slušalice ili adapter za Switch | otvoreno (ti) | Rade sa Switchom |
| T5 | Rezervisati put za London (let, smeštaj, budžet, prevoz) | zakazano (5. dec, ti) | Rezervacije |
| T6 | Zaključati tim | zakazano (8. i 15. jan) | Tim upisan u plan |
| T7 | Planovi za top M-D arhetipove (lead, pozadi, ne nosi) | otvoreno (od 2. M-D nedelje, nedeljno) | Tab Planovi |
| T8 | Finalna checklista pred put | zakazano (12. feb) | |

### Analiza (čeka tvoj odgovor)
| # | Zadatak | Status |
|---|---|---|
| X1 | Stuttgart R5 G3 (Trick Room): ostatak njegovog tima, pa T1 u Pozicija tabu | otvoreno |
| X2 | Ponovo pokrenuti T4 vs ozymandiasbb i lawrence123 T4 u Poziciji, javiti rezultat | otvoreno |
| X3 | Indeedee nature: Modest (u appu) ili Quiet? | otvoreno |

## Ponavljajući (podsetnici)
- **Svaki dan 17:40 od 3. dec (osim nedelje):** dan igranja / dan analize; od 15. dec + 10 min drila (rotira: brzina → šteta → HP i chip → team preview → planovi).
- **Nedelja 19:41:** nedeljni check-in (partije, analize, lekcije, ritam, dril, planovi, ovaj spisak).
- **Od 2. M-D nedelje, nedeljno:** napisati/osvežiti planove za arhetipove koji se pojavljuju (pita se na check-inu).
- **Posle svakog turnira uživo:** lekcije u plan i replay-log, troškovi puta (pita se na check-inu).
