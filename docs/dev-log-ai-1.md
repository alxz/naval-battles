# AI-1: one brain for the bots, the bosun and the elder

25 December 2026, decision D167. Plan: `vb-2-plan-ru.md`, part 8 (Russian).

## Why
A bot took one of three ready splits in turn; the bosun and the elder had rules of their own. The reports of LOG-1 showed that bots were too careful and the shouts of a village too honest.

## A new idea: the battle in the head
The brain lists the plans the land allows, fights each 24 times in its head with the real rules, and the best three 48 times more with powder, smoke, grenades or fire. What it does not know (men in the bushes, the style of the enemy, the dice) it imagines anew each time. The score is the chance to win, less the price of the losses, plus its nature. It takes one of the best three, the better the likelier, and then as few men as still give a good chance. This is the **Monte Carlo method**: instead of a hard formula, throw the dice many times and count.

## It does not peep
All it knows is gathered in `sim/villageBelief.ts`: the numbers the captain's screen shows. A test changes the secrets of a village and checks that the belief stays the same.

## Natures
| Nature | Who | Likes | Storms from | Goes back below |
|---|---|---|---|---|
| **BRAVE** | a boarder | the gate, RUSH | 40% | 12% |
| **CUNNING** | a gunner | the forest, the sides, deeds by night | 50% | 22% |
| **CAREFUL** | a careful one | numbers, HOLD | 65% | 35% |
| steady | the bosun | the best plan, no whims | when you order | 12% |

The nature is the one the spyglass shows; a captain without one gets it from his ship.

## Shouts, elder, bosun, report
A shout that was believed is 15% less often true the next time. The elder, when he sees where they go, tries five guards and three kinds of arms in his head. The bosun tells his plan before the storm; GOOD / EVEN / BAD mean the share he won in his head: from 75%, from 45%, less. The report shows the nature and the three plans weighed; `tools/fights.py` counts natures and checks the foreseen chances.

## Measured
- The bosun under the same conditions (0.9, 1.1 and 1.35 men to one): 73% won before, about 77% now. A garrison at 0.9: 3% to 18%, a stockade at 0.9: 56% to 75%, the huts of the locals a little worse: 99% to 95%. Measured with `lieShift` 0.1; the game has 0.15, a little harder.
- The forecasts are honest: 91% won where he saw 80-100%, 67% where he saw 60-80% (28 storms of bots in two arenas). Going round by the sides is overrated by about 7%.
- Bots dare more: 28 storms instead of 17, 3 went away without a fight instead of 7; 24 of 28 won.
- Speed: a plan about 8 ms, a round about 0.5 ms on the server.

## Numbers
`client/src/data/assault.json`: `brain`, `lieShift`, `bosun`. Rules: `client/src/sim/assaultBrain.ts`.
