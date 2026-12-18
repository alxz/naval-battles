# LS-4b + LS-5: fixes from your 18 Dec logs, and the light legends (18 Dec 2026, `LS-5`)

Two parts in one delivery: **LS-4b** (the bot that shot a surrendered merchant, the Ice Cove in the water) and **LS-5** (whirlpool, the Flying Dutchman, the kraken, `docs/living-sea-plan-en.md` section 6).

## LS-4b 1: a bot shot a surrendered merchant (arena log 18 Dec 14:36, seed 637607)
- **Cause (reproduced with the same seed):** the caravan escort #18 chose its target by the *real* ship (a pirate trader under a false flag) but decided to board by the *believed* one (an honest trader, which an escort spares). So it shot, never boarded, and sank the surrendered ship. And the white flag was unseen because `struck` came with perception level 3 (flag level, about 212 m at night) while the contact stayed at level 1-2.
- **Fix:** `sim/arena.ts`: the escort's candidate loop and its "spares" check use `believedShip(...)`; `sim/perception.ts`: `struck` is known from level 2. Bots stay honest (what they see and believe).
- **Log:** `SUNK:` lines say `(LS-4b: she had struck her colours)`, summary `surrender: N struck, M hoisted again, K sunk after striking`. Rerun of seed 637607 (35 min): 5 struck, 0 sunk after striking (was: #20 sunk).
- **Your questions:** a struck ship stands still until her captor is farther than 500 m for 90 s (`rehoistRangeM`, `rehoistSeconds`); if the captor is sunk or struck itself, the 90 s start at once; then she hoists her colours and sails on. Another winner may take a struck ship: any warship with men to spare within 2500 m that is no escort on duty and no honest trader. A struck ship can still be shot by design (the log showed the bug above, not the rule).

## LS-4b 2: the Ice Cove (`sim/treasure.ts`, `view/treasureUi.ts`, `scenes/TreasureView.ts`, `scenes/Chart.ts`)
- **Cause:** the place and Santa's spot were both 70 m in the water: penguins stood in the sea and the party dug the water.
- **Now:** `SecretPlace.beachX/beachY` (the northern vertex of Acklins pushed 28 m inland). Santa's spot: the chest (X, penguins, dig) is on the **beach**, the ship lies at the water point (`landX/landY`) like at every spot. Mechanics unchanged.
- **Season skin** (`world.weather.snow` = the Christmas season): winter: white cove, floes in the water, penguins on the beach that step away from a close ship, chest "SANTA'S LOST CARGO". Other months: **the Wandering Isle of Acklins**: a green raft of palms run aground between ship and beach, parrots over it, chest "THE CASTAWAY KING'S CACHE", a palm sign on the chart instead of the white star, own hint text. Same gold, same rules (`santaName`, `placeNameOf`, `winterOf`).

## LS-5: the light legends (`sim/legends.ts`, `data/legends.json`, `world.legends` with its own dice)
Born once a second by chance (never in front of somebody's eyes, 900-2500 m ahead of a captain, 1500 m from ports); `tuning.seaEvents` switches them off with the other finds.

### Whirlpool
- About 2.5 an hour, at most one alive, deep open water 600 m from land. Warning `THE SEA TURNS!` 20 s before it pulls (the screen shows a faint ring), life 2-4 min.
- Pull radius 260 m: a pull toward the core up to 5 m/s at the core and a swirl of the heading (6 deg/s); core 50 m: hull -1.5%/s, sails -1%/s, a man every 4 s. A ship under sail on a reach leaves it; a drifting one is drawn in.
- Bots keep 420 m away (`legendNear`, in `weatherSeamanship`).

### The Flying Dutchman
- Only at night (daylight below 0.5), about 4 an hour while it is night, one at a time, life 6-9 min, ends at dawn. A pale green frigate with torn sails, glowing mastheads and a breathing green glow (drawn above the night veil), no wake but mist; seen within 900 m.
- **The terror:** every 20 s a line to your messages, 8 lines (the bosun on his knees, a dead brother on her deck, the lookout will not come down...). Bots near her (300 m) gain fear.
- **Omen (half of them):** harmless, balls pass through. Follow her within 500 m for **90 s** and she fades and leaves a treasure map (the longest follower gets it).
- **Cursed (half):** 300 hull, round shot 27 (grape / chain 30%). Within 400 m of her: guns load x1.3 slower, a man leaps overboard every ~11 s, a ghostly salvo every ~15 s at the nearest ship within 500 m (4% hull, 1-3 men). Sunk: **700-1000 gold** to the one who hurt her most, plus a map. Bots avoid a cursed one (450 m).

### The kraken
- Only in the far north (y < -1800, 2000 m from ports, 500 m from land), about once an hour, warning `THE SEA BOILS...` 20 s, life 6 min; dives alone if nobody comes within 600 m for 2 min.
- Six tentacles (60 hp, hit circle 14 m, shots below 10 m high). A tip creeps toward the nearest ship within 450 m (reach 150 m from the body); within 40 m it **grabs**: the ship's speed is held, hull -0.8%/s, a man every 5 s, and the crew's axes wear the arm (1.5 hp/s), so nobody is held for ever. Shot: round 20, grape 10, chain 5.
- **Three arms cut: it dives** and the **800 gold** is shared by the damage each ship dealt. Works in LAN: everyone shares by damage. Bots only keep clear (350 m): fighting it is for people (first version).

### Screen, log, LAN
- `scenes/LegendView.ts` (all drawn by code), pure `view/legendUi.ts` (messages and toasts), `SeaScene` hook. Arena log: `LEGEND:` lines and a summary line `legends (LS-5)`. The state is plain JSON in the snapshot (`world.legends`).
- Parked: chart marks of the legends, sounds (a bell for the Dutchman, a roar), the floating beak trophy of the kraken, bots fighting the kraken, fog as a second condition for the Dutchman.

## Checks
- 1516 + tests: `sim/ls5.test.ts` (whirlpool pull / core / birth, ghost by night, omen fade, cursed effects and chest, cries, kraken grab / shots / purse / lonely dive / birth in the north, bot avoidance, the `struck` sunk event), the ls4 Santa test uses `santaName`.
- tsc, `build`, `build:test`, host and headless builds clean. Screenshots: `docs/art/ls5-ghost.png`, `ls5-whirl.png`, `ls5-kraken.png`.
- Arenas 90 min: see the numbers in the delivery message (seeds 5150 / 777).

## Minor decisions (assistant)
One dev log for LS-4b and LS-5; the Dutchman's follow time 90 s (the night lasts 250 s of the 720 s day, 3 minutes would rarely fit) and 4 births an hour at night; the omen gives a map (not gold) so that luck is not paid twice; kraken gold is shared by damage like the sinking credit; ghost and kraken damage numbers are in the JSON for tuning; the guide (`docs/game-guide-ru.md` and the PDF) is **not** rebuilt yet, at your request: it waits for the next changes.
