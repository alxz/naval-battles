# FUN-2: sirens, St Elmo's fire, requests of passing ships

27 December 2026, decision D185. Third step of the milestone "Reputation and myths" (`rep-myths-plan-ru.md`). Career, Solo and LAN.

## The sirens
Night, a small island with no port and no village. Two sirens sit on a rock.

| Step | What happens |
|---|---|
| 1. Singing is heard | SINGING IN THE DARK tells where; a note on the chart. The song is still 200 m away or more: you can go round |
| 2. The song (a circle of 450 m) | speed x0.75, the wheel drifts to the rock. A helmsman (route, course) steers right for it: red dots |
| 3. The way out | take the wheel yourself and leave, or fire: thunder breaks the song |
| 4. The reward | wreckage by the shore, marked on the chart, for a shot, or for 12 seconds in the song and out of it |
| Too late | aground or on the rock: a leak, no reward |

The hand is stronger than the song on every ship: the song takes 40% of the rudder, 20% while somebody holds the wheel. A trial at 22 places with 4 classes: with no captain all were on the rocks after 40-50 seconds, with a hand on the wheel none. No more than one song in 25 minutes. Bots keep away (`legendNear`).

## St Elmo's fire
Only in the heart of a squall. One roll for each squall: 80% for a captain, 20% for a bot, half and half for the two signs.

| Sign | What follows |
|---|---|
| **two lights** | the squall leaves within a minute, guns load 10% faster for 5 minutes |
| **one light** | a count from 30 over the ship. Sails furled (10% at most): the lightning strikes the water. Out of the squall: a miss too. Else the wound "mast" or "fire" |

The number is green while the sails are furled. Bots furl 8 seconds before the strike.

## Requests
A peaceful merchant within 900 m: of your side, a Dutch one (not for a pirate), or one a free captain is at peace with. The card is that of the incidents on board.

| Request | Answer | What follows |
|---|---|---|
| **Water** | give | your name with her side +1 |
| | sell | +15 gold |
| **A letter** | take | a pin "?" on the port; within 25 minutes: 25 gold and your name +1 |
| **A brother** | look | a pin "?" on a beach; his men aboard: 40 gold and your name +1 |
| any | no time | costs nothing |

The first not before 4-7 minutes, then at most one in 10-15 minutes, and only with a merchant near. Too late costs nothing. The main task stays free.

## Small decisions
1. Sirens sing for people only, never in the arena. 2. The gun of any ship in the circle drives them away. 3. The rock gives a leak of 60%. 4. Water can be given or sold, so there is a choice. 5. Solo goes at x1 in the song and under one light. 6. Near the sirens and under one light there are no incidents, requests or dice; the stake comes back. 7. After the lightning the captain sets the sails himself. 8. An incident and a request are at least 2.5 minutes apart. 9. On a phone the answers of the card stand at the top, the clock beside the button of the letters, a smaller portrait with large letters.

## Code
New: `sim/sirens.ts`, `sim/elmo.ts`, `sim/types/myths.ts`, `data/myths.json`, `view/myths.ts`, `scenes/MythView.ts`, `tools/make_myth_sounds.py` (song and thunder by code). Requests in `sim/aboard.ts` (`askerNear`, `Errand`), words and pins in `view/aboard.ts` (`errandPins`), portraits in `view/crewPicture.ts`. World: `sirens`, `elmo`. `stepShip` gets the song (`songTurn`), the autopilot listens to `lureOf`. Their own dice; the others are not moved.

## Arenas
Two of 90 minutes (seeds 5150 and 777): 0 warnings, both strikes at bots went into the water. 2471 tests (2449 before).
