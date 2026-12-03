# Reg M-D (Pokémon Champions, 2 Dec 2026 – 3 Mar 2027)

Sources: Showdown `config/formats.ts`, `data/pokedex.ts`, `data/abilities.ts`, `data/mods/champions/moves.ts` (master,
read 3 Dec 2026); champteams.gg/reg-m-d, nintendoeverything.com, pokeos.com.

## What changed vs M-C
- Format: "[Gen 9 Champions] VGC 2026 Reg M-D" — doubles, bring 6 pick 4, Lv50, one Mega per battle, Species and Item
  Clause, Open Team Sheets (Bo3: forced). M-C's banlist (24 Pokémon + 12 items) is gone.
- **New Pokémon (24):** Grumpig, Flygon, Zangoose, Seviper, Kecleon, Regirock, Regice, Registeel, Regigigas,
  Regieleki, Regidrago, Latias, Latios, Porygon-Z, Heatran, Cryogonal, Cobalion, Terrakion, Virizion,
  Greninja (Battle Bond, only via a limited special recruit), Grafaiai, Flamigo, Dondozo, Tatsugiri.
- **New Megas:**

  | Mega | Types | HP/Atk/Def/SpA/SpD/Spe | Ability | Stone |
  |---|---|---|---|---|
  | Heatran-Mega | Fire/Steel | 91/120/106/175/141/67 | **Water Compaction** (+2 Def when hit by Water) | Heatranite |
  | Latias-Mega | Dragon/Psychic | 80/100/120/140/150/110 | Levitate | Latiasite |
  | Latios-Mega | Dragon/Psychic | 80/130/100/160/120/110 | Levitate | Latiosite |
  | Tatsugiri-Curly/Droopy/Stretchy-Mega | Dragon/Water | 68/65/90/135/125/92 | **Special Order** (+1 SpA on start) | Tatsugirinite |

- **Newly legal items:** Choice Band, Choice Specs, Assault Vest, Weakness Policy, Mirror Herb, Adrenaline Orb,
  Flame Orb, Toxic Orb (+ the four Mega Stones above).
- **Move changes (game 1.3.0, all regulations):** Rock Slide 95% accuracy, 20% flinch; Screech, Metal Sound,
  Steel Wing, Frost Breath 100% accuracy.

## In the app (3 Dec 2026)
- Regulation M-D without its own list starts from M-C's list plus the 24 new Pokémon (Meta tab → list).
  If an M-D list was already saved, add the names above by hand.
- Mega abilities above are forced (the dex the browser loads may still say Flash Fire / Commander).
- Simulator: Water Compaction, Special Order, Weakness Policy, Flame/Toxic Orb, Assault Vest (no status moves),
  Champions move changes. Choice Band/Specs were already handled (calc + Choice lock).
- Not simulated yet: Mirror Herb, Adrenaline Orb.
- Note: replays from before 1.3.0 (M-C) are now analysed with the new Rock Slide (95% / 20%).
- Meta sets for M-D: to be added once the first tournaments/ladder data exist.
