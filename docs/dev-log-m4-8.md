# Dev log: M4 step 8 (3 Dec 2026), closing M4: 4 h arena and surrender counter

**Version `M4 8`.** 801 tests, build and `build:test` ok. Only the log changed in code: the arena summary now has a line per class, `lost fights <class>: N (sunk, taken); struck X% of them`.

## 4 h arena (seed 5150, 240 game minutes, 7.7 min real)
Warnings 0, 133 wins, 67 grapples = 67 captures, **0 repelled**, 60 strikes (4 re-hoisted), plunder 44 418 gold, 26 prizes sold, 8 prizes lost, 34 boats launched, 7 men rescued by passing ships, 179 collisions.

| Class | Lost fights | Struck | Target |
|---|---|---|---|
| fluyt (trader) | 33 | 39% | 40-60% |
| caravel (trader) | 44 | 82% | 40-60% |
| sloop | 28 | 29% | 10-25% |
| brigantine | 13 | 23% | 10-25% |
| frigate | 18 | 0% | 10-25% |

## Reading
- Traders together: 49 of 77 lost fights went through a strike (64%), a little above the target; **the caravel is the outlier (82%)**, the fluyt is on target.
- Warships: sloop and brigantine are near the upper edge, the frigate never strikes (only 18 lost fights, so a small sample).
- **No boarding was repelled**: bots board only weak or struck targets, so attackers always win. The M4 criterion "some repelled boardings" is not met by bots (the player's repelled boarding works, seen in your Solo log).
- Prizes: 26 sold, 25 retaken, 8 lost by time: the voyage works.

## Decision for you
I did not tune strikes blindly (one seed, one run). Proposal for M4c: lower the caravel's `traderFactor` a little (a caravel carries more men than a fluyt, so its strikes come from fear, not from losses) and let a pirate with a close crew ratio sometimes board a sound target, so some boardings are repelled. Say yes or no.
