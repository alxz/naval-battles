# E1-4d: the trade wind retuned, escorts in a long arena (15 December 2026)

Your logs of 18:51 (arena 1851, LAN 18h27, Solo 1759) and your order: do both points, then check everything.

## What the logs said (E1-5a build)
- Arena (2 h 49 min): warnings 0, TOWED FREE 0, no groundings at Port Royal; cargo over the side 22 an hour (was 53), alone traders lost 0.9 an hour (was 2.3). But only 19 voyages (7 an hour, before 13-17) and the Dutch purse 2.6k an hour (before 5.1k): the economy had halved. The sector of E1-4c (wind only from 20 to 140 degrees) made every way to the east upwind: east 6 voyages at 2.7 m/s, west 13 at 6.0 m/s, Havana - English Harbour 111 minutes.
- LAN 26 min: ping 0-7 ms, 60 fps, 0 stale snapshots, 871 bytes a snapshot; no host error. (The host was started with `--bots 9 --speed 1.5`, so the admin page was not tried in this log.)
- Solo 42 min: goal reached, 2 ships sunk, 3 villages taken, nothing odd; wind 50-114 degrees.

## Measurements (seed 5150, 140 game minutes, headless; same build, only the numbers differ)
| wind sector | upwindWeight | voyages (east / west) | Dutch purse | prizes sold |
|---|---|---|---|---|
| open (no sector) | 0.35 | 45 (17 / 28) | 12.9k | 25 |
| 80 +- 60 (E1-4c) | 0.35 | 23 (8 / 15) | 7.5k | 10 |
| 80 +- 60 | 0.70 | 31 (11 / 20) | 8.3k | 7 |
| **45 +- 90** | **0.70** | **33 (17 / 16)** | 7.8k | 22 |
| 60 +- 90 | 0.70 | 33 (12 / 21) | 6.4k | 18 |
| 45 +- 75 | 0.50 | 32 (17 / 15) | 4.3k | 22 |
A single seed is noisy; the choice is the one with the most even east / west traffic.

## Changes
1. `data/wind.json`: the sector is 45 +- 90 degrees (bearing from NW through N and NE to SE): a trade wind with northerly spells, still no south-west or west wind for hours. With the wind from the north an eastbound way is a reach, so the east is open again part of the time.
2. `data/economy.json upwindWeight` 0.35 -> 0.7: a merchant takes a way dead to windward with 70% of its weight (less shy of the eastern ports).
3. Test of the sector fixed for a sector that crosses north (-45..135).

## Escorts in a long arena (3 h, seeds 5150 and 777, final numbers)
warnings 0, TOWED FREE 0; voyages 40 and 34 (13 and 11 an hour); escorts reached their caravan 20 and 20 times, after 63 s and 50 s on average (longest 615 s and 243 s), so they do not die out; followers within 700 m of the leader 80% and 74%; alone traders lost 0.4 and 0.2 an hour, with an escort 0.1 and 0.0; leaders eased their sails 94 and 164 min in the three hours (the price of keeping the caravan together); cargo thrown 97 and 67 (about 30 an hour); Dutch purse 6.5k and 9.0k; wind 2-359 and 0-359 degrees (sector crosses north).

## Checks
`npm test` 1373 passed, tsc, `npm run build`, `npm run build:test`, headless rebuilt.

## Still open
- The south coast of Cuba near Santiago: 15 groundings of traders in 2.8 h (all worked free).
- Dutch purse still grows (6-9k in 3 h): where the guild's money goes (E1-5 supplies).
- Eastbound ways are still slower than westbound (2.6 against 4.4 m/s): that is the trade wind; ETA by polar is parked in `world-ideas-routes-convoys-*`.

## Minor decisions
Version `E1-4d` (a number tune, no new feature); only the final configuration got the two 3-hour arenas.
