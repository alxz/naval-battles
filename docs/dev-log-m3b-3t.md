# Dev log M3b 3t (2 Dec 2026): port counters

Your log of 2 Dec 15:20 (build 3s, 1 h): warnings 0, collisions 26 (269 in 4 h before), sieges given up 1-2, one stay over 10 min (Santiago). 3s works.

## Added (your idea: ports count who they serve)
- `view/portStats.ts` (pure): per port, since the start of the arena: traders that came into the safe water and how many of them had cargo (hold over 5%), warships, offenders (event `offender`) and offenders sunk (a ship sunk while still an offender of that port). Test `portStats.test.ts`.
- `ArenaLog` owns a `PortStats`; the log summary has a line `port service since the start (traders (loaded) / warships / offenders (sunk))` per port.
- Arena screen: a second line under the port name in the world, three lines: `Trade-ships: 3 (1 loaded)`, `Battle-ships: 1`, `Renegades: 1 (0 sunk)` (your wording of 2 Dec 15:57), once a second. Switch: Tuning > Auto-bot > port counters (on by default). Counters start at zero with every new arena.
- Version `M3b 3t`.

## A finding from the first counters
Arena 40 min seed 5150: 12 traders came into ports, none with cargo. Traders are mostly empty (cargo 0 % in 57 of the logged lines; 17 times a trader threw its cargo over the side). Whether traders ever reload at a stop is open: look at it with the counters before the trade work.

## Checks
tsc clean, 707 tests in 99 files, build, build:test, arena 40 min seed 5150 warnings 0. Not checked in a browser (the sandbox has no ship sprites): look at the line under the port names in the arena.
