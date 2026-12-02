# Pozicija: šta tačno prikazuje (specifikacija u izradi)

Dogovor od 1. dec 2026 (tvoje definicije, prevedene u ono što engine može da računa). Otvorena pitanja su na dnu.

## 1. Siguran potez (sigurna linija)
Tvoje reči: ostavlja što manje sreći; sprečava da protivnik dobije jako dobru poziciju (dupli KO, KO ključnog Pokemona, slomljen Sash); pokriva više njegovih dobrih poteza; ide na sreću samo kad drugog puta nema.

Kako se računa:
- **Svaki turn** (ne samo prvi) biraš potez koji ima najveću šansu za pobedu **i kad on pogodi šta igraš** i odgovori najjače (maximin). Sreća (crit, flinch, promašaj, rollovi) se računa kao očekivana vrednost.
- Garantovana pobeda za 4 turna (100%) je uvek ispred flincha sada (30% + ostatak), jer je ukupna šansa veća. Kad dva poteza imaju istu šansu: prednost ima onaj sa manje sreće u liniji (manje grana).
- Prikaz: linija turn po turn; gde sreća bitno menja ishod, grana "ako flinch → … / ako ne → …".

## 2. Optimalan potez
Tvoje reči: pogledaj 2–3 njegova najverovatnija poteza i nađi potez (i nastavak 3 turna) koji radi protiv svih, protiv većine ili jako dobro protiv jednog.

Kako se računa:
- Njegovi verovatni potezi = model protivnika (ravnoteža + navike), ili ih ti izabereš ručno.
- Tvoj potez = najveća očekivana šansa protiv te raspodele; uz to tabela kako prolazi protiv svakog od ta 2–3 poteza.
- Prikaz: stablo kao u šahovskom engine-u. T1 tvoj potez; za svaki njegov verovatan odgovor (A 40% / B 30% / C 20%) šta se desi (HP posle turna), pa T2 i T3 za svaku granu.

## 3. Statusi i sporedni efekti (Dire Claw vs Close Combat)
Tvoje reči: kad partija traje još više turnova i tvoj Pokemon verovatno preživljava, potezi sa sporednim efektom (para, sleep, poison, burn, flinch) vrede više, osim kad postoji siguran KO.
- Poznato ograničenje sada: sporedni efekti se granaju samo u prvom turnu; dublje u pretrazi uzima se verovatnija strana (npr. Dire Claw "bez statusa"), a procena posle poslednjeg turna statuse vidi slabo. Zato engine **potcenjuje** Dire Claw i slične poteze.
- Ispravka: očekivana vrednost statusa i dublje u stablu i bolja procena na kraju (status, para brzina, sleep turnovi, poison/burn chip kroz preostale turnove).

## Odluke (1. dec 2026)
1. **Siguran = protiv njegovih realnih opcija**, ne protiv svake moguće (bez očiglednih gluposti: napad u imunu metu bez razloga, Protect bez razloga dvaput, itd.).
2. **Izjednačenje:** kad dva poteza imaju istu šansu, prednost ima onaj sa manje sreće.
3. **Sporedni efekti:** zavisi od partije. Podrazumevano se računaju pošteno (očekivana vrednost, i kroz više turnova; što više turnova ostaje, to status vredi više). Uz to podešavanje "sklonost ka sporednim efektima" (podrazumevano 0) za kasnije štelovanje.
4. **Njegove verovatne opcije:** oba. Engine predlaže 2–3 (ravnoteža + navike), ti možeš da dodaš/skloniš ("mislim da će ovo").
5. Stablo: vidi predlog dole (čeka potvrdu).
6. Vreme: koliko treba; uz to nastavljamo optimizaciju.

## Predlog stabla (čeka potvrdu)
T1: tvoj potez X.
- Ako on igra A (40%): šta se desi, HP posle turna → T2 tvoj najbolji potez i njegov najverovatniji odgovor → T3 isto.
- Ako on igra B (30%): isto, svoja linija.
- Ako on igra C (20%): isto.
Grananje na sreću (flinch, crit, promašaj, roll za KO) samo kad menja šansu za pobedu za više od ~15 procentnih poena: "ako flinch → … / ako ne → …".
Ukupno 3 linije od po 3 turna (+ poneka grana na sreću), umesto 27.

## Urađeno (1. dec 2026, v5.14)
- **Sigurna linija svaki turn:** u svakom turnu tvoj maximin potez (najbolji i kad on pogodi šta igraš, protiv njegovih realnih opcija), on igra najbolji odgovor na njega; do 8 turnova. Izjednačenje (razlika < 0,5 poena): manje sreće koja menja ishod (crit koji ništa ne menja se ne računa), pa potez koji više napreduje (da se dobijena pozicija ne odugovlači Protectom).
- **Stablo:** T1 tvoj najbolji potez protiv njegova 3 najverovatnija odgovora (ravnoteža + navike); za svaki odgovor 3 turna (T2/T3: tvoj najbolji potez protiv njegovih verovatnih, on najverovatniji), HP posle svakog turna. Tabela: kako taj potez prolazi protiv svakog odgovora.
- **Ručni izbor:** "Izaberi sam njegove odgovore" (1–3, jednaka težina) → stablo se preračunava.
- **Grane sreće** (u obe linije): "↳ ako X (p%) → šansa Y" sa HP posle turna, samo kad ishod menja šansu za više od 15 poena (najviše 3 po turnu).
- Kod: `planTree`, `followLine`, `safeStep`, `modelStep`, `turnLuck` u `solver.js`; test u `test-exact.mjs` i `t/t42.mjs`.

## Sledeće
- Sporedni efekti kao očekivana vrednost i dublje u stablu (sada samo prvi turn) + bolja procena lista (status, Protect, switch, Intimidate).
