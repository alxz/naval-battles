# Dev log VB-1a: the battle for a village, rules and bots (24 Dec 2026)

## What is in it
Only the rules (`sim/`), the bots and the tests. No new screen: your village screen is the old one until VB-1b.

## New ideas, in simple words
- **A rules module.** `sim/assault.ts` knows nothing about the map or the screen. It takes numbers (men on each road, style, a dice roll) and returns what happened. That makes it easy to test.
- **A state that lives between rounds.** The battle is a plain object (`Assault`) kept in the landing. Each command moves it one round on. Plain data can be saved and sent over a LAN.
- **The cry.** The defenders choose their style *before* you choose yours. What their captain shouts is stored next to it and is sometimes a lie. A bot reads only the shout, so it does not cheat.

## The rules as built
| Thing | Rule |
|---|---|
| Roads | left, centre (gate), right; fought at once, one style for all |
| Width | 8 men a side strike on a side road, 10 at the gate, 16 on the square |
| Cover | gate x1.3, barricade x1.15, carts on the square x1.05, strong house x1.4; on top, the defenders keep x1.15 "at home" |
| Break | a road watch at 30% or less: that group goes to the square, the other watches fall back, your other groups arrive a round later |
| Thrown back | a group at 40% or less: help a neighbour (a round on the way) or to the boats; spirit -5 |
| Empty road | its watch runs to the hottest road after the first round |
| Bushes | side roads, round 1: the defenders hit at x0.85 |
| Night | no alarm: the defenders strike at half strength in round 1 |
| Means | fire, smoke, grenades, powder cost one boarding item each; axes are free |
| Fire | burns the cover, and 10% of the loot for each fire |
| Strong house | after the square: terms (once) or storm; on terms the defenders leave with a quarter of the chest |
| Bell | a hamlet calls 3-6 peasants to the square |
| Village guns | each working gun takes one man at the landing |
| Too long | 4 / 6 / 7 rounds (hamlet / pirates / soldiers), then the attack has failed |
| Deeds | spy 40, bribe 80, gate 150 (night only), buy 20 a defender; two at most; a failure raises the village |

All numbers are in `client/src/data/assault.json`.

## Who wins (600 computer battles for each row, attacker answers the cry 3 times of 4)
| Village | Equal numbers | 1.5 times more |
|---|---|---|
| Hamlet (12) | 66-89% | ~100% |
| Pirates (22) | 61-86% | ~100% |
| Soldiers (30) | 8-30% | 72-96% |

The range is over the ways of splitting the men. Hamlets and pirate villages are still easy when you bring as many men as they have.

## Minor decisions
1. The defenders keep the old "home" bonus x1.15; without it equal numbers won 80% against pirates.
2. Axes do not change the cover; grenades halve it in round 1.
3. A side watch has a habit (30/40/30, 20/60/20 or 40/20/40), the same all game for one village, so it can be learned.
4. The terms are answered at once by chance; the 20-second countdown belongs to the screen (VB-1b / VB-1d).
5. In the strong house the storm is one round: you win if they bled at least as much, by share, as you did.
6. A bot uses one secret deed only: a peasant at the gate on a dark night with gold to spare.

## Checks
- `npm test`: 1924 tests, 256 files. New: `assault.test.ts`, `villageAssault.test.ts`.
- `tsc`, `build`, `build:test`, host and headless builds.
- Two 90-minute bot arenas (seeds 5150, 777): warnings 0. Villages: 8 taken in 8 attacks (21 rounds, 13 alarms) and 7 in 7. Bots attack only with good odds and often with 2-3 times more men, so none was thrown back.
- Seen there: a frigate tried a peasant at the gate once.
- Not checked: screens (nothing new to see), LAN.
