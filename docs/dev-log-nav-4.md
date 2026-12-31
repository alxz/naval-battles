# NAV-4: ships give way

30 December 2026, decision D208. Reason: the developer's arena (NAV-3, 60 minutes) had 71 collisions, one pair 17 times; two thirds between ships on their way, with no fight.

## Why they rubbed
- After a touch both took in sail and turned 50 degrees off their own heading. Without way on her a ship does not answer the helm, and the heading they counted from changed all the time: they lay and rubbed for up to two minutes.
- In a crowd with no clear course a bot went on as she was, at full speed.
- A trader waiting for her escort lay in the fairway of the port and never moved.
- Off a foreign harbour the turn to starboard was tried first: twice a frigate went into a pocket of 60 m beside the quay of Santo Domingo.

## What changed
`partFrom`, `amongShips`, `clearOfShips(.., squeeze)` in `sim/bot/flee.ts`; `holdInPort` and `avoidHarbour` in `sim/bot/ports.ts`.

## Measured on small equal scenes
| Scene | Before | After |
|---|---|---|
| 8 ships crossing, 60 trials: collisions | 17 | 2 |
| the same: hull lost | 916 | 232 |
| the same: mean time on the way | 140 s | 142 s |
| the same: not there after 4 minutes, of 480 | 57 | 66 |
| two ships that touch, 200 trials: collisions | 140 | 94 |
| the same: the longest row | 8 | 2 |

## Whole arenas: no gain proven
Six arenas of 90 minutes: 319 collisions, now 295, with 26 to 82 a seed; those with no fight are not fewer (113 and 120). A version in between gave 198, the next one, nearly the same, 310: noise, one fight changes all that follows. The straits and the roads of the ports, with land all round, are still tight: the place for the next try.

`npm run headless-arena -- --calm --minutes 60`: nobody chooses a target.

## Small decisions
- `contactTurnDeg` stays in `bots.json` unused, so the fingerprint in the logs stays.
- A ship that runs does not ease her sails in a crowd, she only changes her course.
- New fingerprints in `client/tools/baseline.json`, on purpose.
