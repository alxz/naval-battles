# Dev log LAN-2: rivals over the network (24 Dec 2026)

## Why
Wish of the developer: boarding and village fights must work in LAN, for example one player defends a village and another attacks. The check showed that the rules were ready, but the lobby had no such side: all people were always one team, and friends can neither be fired at nor boarded.

## What is new
**A new side in the lobby: SIDE: RIVALS** (every captain for himself). The other four sides work as before.

| What | With RIVALS |
|---|---|
| Village | one storms; the holder gets the defence card: guard, arms, AUTO, the answer to terms |
| Two captains at one village | the first fights, the second sees whose turn it is and waits |
| Boarding | both plan in secret; the wave comes when both are ready; after 30 seconds of silence the bosun fights |
| Sea | you can fire at each other; raking and the RAKE plate work the same |
| Start | captains appear far apart (2.5 km or more on the big map) |
| The loser | gets a new sloop after 30 seconds, far from the winner |

## What the winner may do with the ship of a person
| Choice | Result |
|---|---|
| TAKE THE SHIP | he moves over, his old ship is scuttled |
| SEND AS PRIZE | not possible: the number of the ship stays with the person |
| SINK IT | as before |
| LET IT GO | she sails on with at least a sailing crew |

## New idea: the team
Every ship has a number `team`; different numbers may fight. All people had 0. Rivals now have numbers of their own (from 1000), so they never meet the numbers of the bots' nations.

## Minor decisions
1. The enemy's boarding plan does not go to your browser, only that he is ready.
2. A living captain does not cry out (truth or lie) yet.
3. `--side renegade` of the host also means RIVALS.

## Checks
Tests through the real host code: `lanVillage.test.ts`, `lanDuel.test.ts`, `sideChoice.test.ts`. A real host and two pages: a village storm (PC against iPad 1180x820) and a boarding to the end (PC against phone 844x390); the loser came back in a sloop. **Not checked:** real devices and Wi-Fi; three or four rivals in one fight.
