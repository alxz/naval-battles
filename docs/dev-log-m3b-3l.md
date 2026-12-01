# M3b 3l (1 Dec 2026)

## Test of 3k (your 1 Dec run, log `naval-arena-log-2026-12-01-1734`)
- Port-law cascades: 10 offences in 2 h, no clusters. Looks solved; the rest are single "hit a ship in safe water" cases. Needs a few more runs to be sure.
- Renegade circling at Port Royal ("Black Gull 2"): cause found. Targets that slip in and out of safe water made the bot flip between chase and idle with two targets. A renegade has no ordinary port, so it mends at sea (the 6-minute standing after the pardon is by design). A pirate haven (proposed D86) is the proper fix, not in the plan yet.
- Fights near the coast: about 3 groundings in 2 h in engage / chase: the shore guard works.
- Dominant groundings: ships coming into a port (the bend east of Leogane, fluyt and frigate). Reproduced in simulation.

## Fixes
- `inSafeFringe` (sim/law.ts) and `bots.json targetFringeM 150`: `chooseTargets` skips a ship in the fringe of a port's safe water unless it is already the current enemy.
- `shoreGuard` now also steers ships on a route (thinkBot) and ships on the way into a port (`sailToPort`, only outside `nearPort`).
- 4 arenas x 60 min (seeds 5150, 4242, 777, 31337): separate grounding incidents 41 (3k) -> 25 (3l), 0 warnings.

## New (outside M3b, D37): Christmas look
- `view/season.ts` (pure): on from 1 Dec to 7 Jan by the local date; 10% of ships (at least 1) chosen by the seed with an integer hash; garland and twinkle helpers. Look only: the simulation never reads it.
- `scenes/Christmas.ts`: snow drifts, flakes and baubles on the HUD plates, the minimap frame and the open chart; a garland of twinkling lights round PAUSED and ARENA RESULTS; snow pixels on the chosen ships; a wreath picture beside the flag (ShipBars).
- Tuning > View: "Christmas look (1 Dec - 7 Jan)", on by default; outside the dates it shows nothing.
- Tests: `view/season.test.ts`, `sim/safeFringe3l.test.ts`.

## 3m (1 Dec, evening): Christmas look 2 (your test 1 Dec, logs `naval-battle-log-2026-12-01-1757`, `naval-arena-log-2026-12-01-1822`)
- Why no decorated ship was seen: the choice worked (2 of 20 ships), but the snow was a few 1-pixel dots under the sails and the wreath was a small picture; both were lost at normal zoom. Now: a white snow layer cut from the ship's own hull and cloth pictures (same frame, so it also lies on sails and yards), two elves (green coat, red hat) on the stern, a Santa hat beside the wreath (3 marks), and the same Santa hat after the name in the foes list (Roster).
- Panels: baubles are 6 / 8 / 12 px (some bigger), rest on the top edge in the snow (nothing hangs over numbers any more), with pixel-art fir sprigs.
- The Christmas island: Acklins (`SNOW_ISLAND` in `view/season.ts`) is drawn under snow while the look is on: white and blue-white ground, firs and pines with snow caps, snowy bushes and peaks, frozen lakes, ice floes and penguins on the northern shore (`scenes/WinterIsland.ts`, used by `MapTiles`). Look only (collisions still use the polygon). Switching the Tuning box redraws the tiles.
- Not done / parked (D37, not in the plan): a navigable water route across western Cuba (your proposal, for a later version: a map change with its own D-number).

## 3n (1 Dec, 19:00): Christmas look 3 (your test 1 Dec, log `naval-arena-log-2026-12-01-1847`)
- Log: 1 h 31 min, 20 bots, 0 warnings, 27 groundings. 24 of them are one fluyt ("Mad Gull") in mode flee inside Port Royal's harbour (6 separate incidents, 34 s in all, no deaths): a fleeing ship near a port is outside the shore guard (`nearPort`), so it pushes against the Jamaica shore. Parked, as before: fleeing bots in a harbour (M3b "groundings of fleeing bots"); the other 3 are single cases.
- Ship snow: only on the deck rail and the top of the sides (pixels within a few steps of the picture's edge), a light dusting on the spars, never under a sail (the cloth picture masks it out). Elves and the wreath are gone (elves in the sprites would mean redrawing every sprite: noted for later).
- Marks: the Santa hat is drawn to the right of the hull / sails / crew bars; a `*` after the name in the foes list and a `*` in the arena table (a second prefix column, so the table is one character wider).
- Acklins: frozen lakes 18-44 m across (drawn from one hash grid, so tiles agree); two snow mountain ranges (`view/winter.ts`, peaks 10-26 px high, higher in the middle) with no trees on them; penguins redrawn (front view, white belly and face patch, orange beak and feet, flippers out). Tests: `view/winter.test.ts`.
