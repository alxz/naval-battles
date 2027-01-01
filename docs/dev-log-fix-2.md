# FIX-2: no twin goals, and an X on the card of a village

1 Jan 2027, decision D214. Bugs of the developer's test (`naval-battle-log-2027-01-01-1241`). Picture: `art/fix-2/fix-2-screens.png`.

## Goals (Solo)
| Was | Why | Now |
|---|---|---|
| the same errand twice (the spy) | one was the goal, one a job of the board; the pirates have two havens, 7 times of 10 they met | `view/nextGoal.ts`: no errand that the board offers now or that you carry as a job; take such a job later and another goal comes at once |
| an old goal came back after a reload | the number of the goal was not kept | `goalNumber` in the session save |
| "earn 4000" with 9945 in the purse | it counts from the moment the goal came | "EARN 4000 MORE GOLD", and a line in the window of the goals |
| no reward to be seen | a goal pays no gold, and nobody said so | the line PAY: NO GOLD: FOR HONOUR |
| some gold did not count | the chest of your own village, gold kept by the terms, finds on board | `goldOfEvent` counts it (LAN goals too) |

## Windows
- The card of an attack (`scenes/DefenceCard.ts`, a window of the kind `alarm`) has an X; ESC does the same. An alarm or a fight: the orders stay, the card comes back only for terms. Terms: **accepted**.
- Silence for 20 seconds accepts the terms too (`silenceAccepts` in `data/assault.json`; the event has `late`). It was the storm: five villages of five were lost so, with their men. Only villages of a living captain; bots and arenas are the same.
- The plunder window has an X: `shutChoice`, to port as a prize, else let her go. ESC there is still the pause.

## Minor decisions
- An old save without the number takes the minutes of the battle.
- At your own pier the button TO THE WALLS goes with the card.
