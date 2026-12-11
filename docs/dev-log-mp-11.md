# Dev log MP 11 (11 Dec 2026): bots look before they fire (fix list F10)

**Version `MP 11`.** Problem from the LAN log: bots of one side shot through their own ships (convoys, allies). Balls hit any ship but the shooter, so a friend takes damage.

## What was built
- `sim/fireLine.ts` (pure, no RNG): `friendOnLine` finds the nearest same-team afloat ship (not the shooter, not the target) that stands within `0.35 x length + 4 m` of the segment shooter -> aim point and between 8 m and the aim distance. `recklessness` = min(0.9, courage x (1 - care)); care comes 60% from the gunner skill (`aimErrorSigmaDeg`) and 40% from a stable hash of the ship id. `firesThrough` rolls a stable hash once per 3 s window against the risk; a human friend halves the risk.
- `sim/bot.ts`: a ready broadside with a clear shot checks the line first. A bot that holds fire keeps its course; after 6 s of being blocked it turns 0.35 rad away from the friend. The other options (leave, wait, board, ram) stay as they were: the bot just does not fire this think step.
- `data/friendFire.json` holds all numbers; `FriendFireParams` in `types.ts`; new SimEvent `holdFire`.
- Log (`view/arenaLog.ts`): `HOLDS FIRE` / `FIRES THROUGH` (one line per ship per 10 s), `FRIENDLY FIRE: X hits Y`, summary line `friendly fire: N hits on a friend (H hull points); shots held back A, fired through B`.
- Tests: `fireLine.test.ts`, 8 tests (1202 in all).

## Measured (90-min arenas, 30 bots)
| seed | before: hits on a friend (hull) | after |
|---|---|---|
| 5150 | 33 (189) | 5 (5) |
| 777 | 22 (181) | 13 (154) |

Collisions 194 / 186, warnings 0. In seed 777 most remaining friendly hits are not shots through a seen friend: the ball flies about 1-2 s and a friend sails into the lane after the shot. That is left as is (a real captain has the same problem); a longer look-ahead is parked.

## Next
By the developer's decisions of 11 Dec (`world-ideas-battle-credit-en.md`): MP-12 winning points by contribution, MP-13 goals in multiplayer with a message to all players.
