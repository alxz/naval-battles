# NAV-1: the helmsman no longer runs into ships

25 December 2026, decision D164. Part of the build UI-10.

**Before.** In the log of 17:33 the ship of the player hit others 10 times, many of them under the autopilot. The helmsman looked at land only: on a route, on a course and while evading he saw no ships at all. Bots looked at where a ship is NOW.

**The idea: look ahead in time.** As at a crossing: what counts is where the other will be when you get there. He takes every ship that can be reached in 14 s, moves both hulls on second by second, and if they come nearer than 16 m he tries headings 10, 20, 30... degrees to both sides and takes the nearest one clear of ships and shore. He keeps the side for 4 s. No clear heading: he takes sail in (not if you set the sails yourself). A ship you ordered him to attack is no hindrance. Bots do not shy from the ship they hunt, nor while harbour boats tow them.

| | Before | Now |
|---|---|---|
| Collisions in two arenas of 90 minutes | 346 | 89 |
| Hull lost in them | 5899 | 1575 |
| The player on 6 routes of 20 minutes among 25 bots | 4 | 0 |
| Groundings | 39 | 44 |
| Boardings | 49 | 50 |

A first version dodged more (49 collisions) but traders ran aground more often (64) and one arena had half the boardings; so the whole turn is now checked against the shore and a hunter does not shy from its prey.

Numbers: `data/autopilot.json` `clear`. Code: `sim/clearance.ts`, `sim/autopilot.ts`, `sim/bot.ts` (`clearOfShips`). Tests: `sim/clearance.test.ts`, each case with a control without the rule. LAN: the helmsman lives on the host.
