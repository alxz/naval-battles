# AU2-1c: a bot digs its treasure lying still

27 December 2026, decision D189. Finding B6 of the second audit. Arena, Solo, career, LAN.

| It was | It is |
|---|---|
| a bot with a treasure map sent its men ashore and sailed on in the same second; the dig was lost and begun again (496 times in one arena) | while the men dig (or dive) the bot takes in the sails, puts the rudder straight and lies still; an enemy near still ends the work |

**Why:** the place to sail to was no longer given while the dig was on, so the bot chose its next port. Now `isDigging` (`sim/treasure.ts`) is asked first in `cruise` (`sim/bot.ts`).

**Arenas, 90 minutes, warnings 0.** Seed 5150: 2 digs, one of them finished (an empty hole with a clue map), before 496 and none finished. 68 collisions, before 29: more than half came from two merchants that rubbed along each other for a few minutes at a cost of 1 hull point a touch; seen before (ST-2). Seed 777: nobody dug, so the same battle as in AU2-1b. **New baseline:** 5150 `68f9c9b947eeee26`, 777 `fa4aceb993e1fb14`.

2473 tests (1 new in `sim/ls4.test.ts`).
