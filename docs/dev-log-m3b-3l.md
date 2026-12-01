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
