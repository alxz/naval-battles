# LS-4: treasure maps, digging, secret places (18 Dec 2026, `LS-4`)

The fourth step of the Living Sea (D110, `docs/living-sea-plan-en.md` section 5): something to look for on the beaches of the small islands, and three places that are found only by sailing close.

## Treasure spots (`sim/treasure.ts`, `data/secrets.json`)
- 16 **spots** made from the map's islands, the same in every game: on each small island (up to 1700 m across, no reefs / rocks / piers) a point on the beach (the X) and a **landing point** 60-90 m off it in open water; not within 1200 m of a port. Richness by hash: poor 300-600, fair 500-900, rich 800-1200 gold. One more spot, **Santa's lost cargo** (900-1400, never empty), lies at the Ice Cove of Acklins and needs no map.

## Maps (`world.treasure`, own dice `rngState`)
- A map = a circle of 300 m on the chart (its centre is open water within 240 m of the X). Chances: a **captured ship** 15%, a **stormed village** 20%, a **bottle** 25% (the letter is then a map, not a rumour), an **empty hole** leaves a clue map, the goal hands you one (`grantMap`). At most 3 maps a ship, no spot twice, a map goes down with its ship.
- The lookout sees the **X** on the beach within 150 m (event `treasureX`, red X on screen and chart).

## Digging (command `dig`, key G / the board button)
- Lie within 90 m of the landing, slower than 1.5 m/s, no enemy warship within 700 m: the party digs **40 s** (ring around the ship, two figures with spades, a pile). Broken off when the ship moves (speed or drift over 80 m) or an enemy comes (`digStop`).
- The chest: gold by the richness, 30% a cask of chain / grape; **20% an ambush**: the nearest enemy warship within 4000 m is sent at the digger (first version: no new ships are born); **10% an empty hole** with a clue map.
- Hint line `G: DIG AT <island>` (or SLOW DOWN / AN ENEMY IS NEAR / THE PARTY IS AT WORK) on the board hint place, touch: the same button as BOARD.

## Secret places (hidden until a ship comes within 400 m, `secretFound`)
- **Smugglers' Cove** (south of Islet 24): lie still within 120 m and the smugglers mend the hull to 60% (2% of full a second), once per 5 minutes.
- **Sunken galleon** (Silver Bank): stop within 60 m and press G: divers work 60 s, 400-900 gold, once per captain.
- **Ice Cove of Acklins** (north tip of the snow island): penguins on the ice that waddle away when a ship comes within 160 m, and Santa's lost cargo.
- Not yet: the smugglers' fence prices and "no port law" at the cove, floes in the season, penguins running from gunfire (parked).

## Goal and bots
- New goal `findTreasure` (seed mod 6 = 4; rest mod 4: 1 rescue, 3 treasure, 0 / 2 survive): a map is handed to you at the start; done by a chest (an empty hole does not count). Solo (`grantMap`) and LAN (`captainGoals`).
- Bots stay honest: a bot holding a map sails to its circle, then to the landing once its lookout saw the X (twice as far as yours), and starts digging by itself; at most `maxBotDiggers` 1 at a time. `treasureToSeek` joins `findToSeek` in `sim/bot.ts`.

## Screen, log, LAN
- `view/treasureUi.ts` (hint, chart marks, messages), `scenes/TreasureView.ts` (X, dig, wreck, cove lantern, penguins), `Chart.setTreasure` (dashed circle, X, place signs), HOW line for G.
- Arena log: `TREASURE:` lines and a summary line `treasure (LS-4)`.
- LAN: `slimWorld` keeps the bots' maps and finds on the host; the command `dig` is allowed for a client's own ship.

## Checks
- 1503 tests (`sim/ls4.test.ts` 17 on the real map, `view/treasureUi.test.ts` 3). tsc, `build`, `build:test`, host and headless builds clean.
- Arenas 90 min: seed 5150: warnings 0, 1 map (captured), 6 places found; seed 777: warnings 0, 0 maps, 11 places found. **No bot dug in the arenas** (captures are rare: one map in 180 min); the step is covered by tests (`a bot lying at the landing starts to dig`).

## Minor decisions (assistant)
Spots derived from the islands (no hand-made list); the ambush calls an existing warship instead of a born ship (no ship creation in the middle of a game yet); Santa's chest has no map; a bot's lookout sees the X at 300 m; digging is allowed for bots at up to 3 m/s.

## Not done
Born ambush ships, fence prices and lawless water at the cove, floes, penguins and gunfire, bots salvaging the wreck, a treasure map changing hands with a prize, a sound for the spades.
