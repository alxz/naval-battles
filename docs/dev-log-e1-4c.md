# E1-4c: tow after 45 s, the trade wind, Port Royal (15 December 2026)

Your logs: arena `1526` (3 h 34 min) and Solo `1625`; your answers: tow 90 -> 45 s, a playable wind, escorts in a long arena later.

## What the logs said (E1-4b)
- Arena: warnings 1, TOWED FREE 1: the fluyt #16 Mad Gull lay aground at the quay of Port Royal (166 m from the port, `Port Royal quay 1 (brigantine)`) for 6 minutes: she left the port, touched the coast spit, her own working free turned her again and again. The tow of E1-4 put her 49 m from the quay ship, which is still tight for a fluyt.
- 60 voyages in 3.5 h (pace 2.7 m/s; my 90-minute arenas gave 4.6): the long run is slower; alone traders lost 2.3 an hour (0.2-0.4 in my runs), cargo thrown 185 times (53 an hour). Escorts in a long arena: to be checked in the next long run (your order).
- Solo: Dutch merchants are there now (6 of 7 traders), the guild works, the Spanish brigantines are hired. Nothing broken.
- The wind swung 83 degrees in 6 minutes (Solo) and between NNW and W in the arena: the cause of "the far port is against the wind" for a long time.

## Changes
1. `data/bots.json towFreeSeconds` 90 -> 45.
2. The tow puts the ship 60 m from any land (`nearestOpenWater` has a margin parameter, `sim/towFree.ts`; if no such place within 1600 m, the old 10 m margin).
3. **The trade wind** (`data/wind.json tradeCenterBearingDeg 80, tradeHalfWidthDeg 60`, `sim/wind.ts`): the base direction of the wind stays between bearing 20 (NNE) and 140 (SE); a swing that would leave the sector goes to the other side, else to the nearest edge. The drift (up to 25 degrees) is on top. Shifts still come every 2.5-5 minutes, so the wind changes, but there is never a west or south wind for hours. The debug wind of the gears menu may still leave the sector; the next shift brings it back.
4. A bug of mine found in the first arena: I had written the sector as a compass bearing but the world keeps the wind as a sim angle (0 = east), so the wind went up to 205 degrees; the test missed it (it used the same wrong angle). Now the field is named `...BearingDeg`, converted with `bearingDegToHeadingRad`, and a test checks the bearing of the base.

## Checks
`npm test` 1362 passed (184 files), tsc, `npm run build`, `npm run build:test`, headless rebuilt. Two arenas of 90 minutes with the final numbers: warnings 0, TOWED FREE 0, wind 28-119 (5150) and 38-119 (777); voyages 20 and 21, Dutch purse 7853 and 8645.
The arena is chaotic: the same seed with the sector open gave 29 voyages, half width 90 gave 13 and 14, half width 60 gave 20 and 21, so these counts differ by luck as much as by the wind. Caravan followers were closer to their leader without the sector (81% within 700 m) than with it (40-55%): going east against a steady wind the followers tack differently. Open point for the convoy step (the follower stays the same; the leader eases by the sail rule). The tuning knobs: `tradeHalfWidthDeg` (180 = off).

## For you to test
Play Solo for a quarter of an hour: does the wind feel steady enough (east to north-east, swinging)? Is it too easy? Arena: the voyage line, the followers line, TOWED FREE (should be rare).

## Parked
`world-ideas-one-server-*.md`: why LAN does not work from `npm run dev` and how one server can be switched between the modes (admin page).

## Minor decisions
Sector centre 80 degrees (the start wind was 67.5), half width 60; tow margin 60 m; all numbers are in JSON.
