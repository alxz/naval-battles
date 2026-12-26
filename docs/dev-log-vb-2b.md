# VB-2b: the land of the villages and the path through the forest

25 December 2026, decision D166. Plan: `vb-2-plan-ru.md` (Russian).

## Why
All villages were alike. Now each of the 27 has a land of its own, always the same, so it can be learned.

## The sides
| Side | Meaning |
|---|---|
| **OPEN** | both sides see about how many men there are |
| **BUSHES** | nobody sees how many until the first shots; in round 1 those who come are shot at less |
| **FOREST** | no road for a crowd: a third of the men at most, never more than 15, go by a path, without powder or pots |
| **CLIFFS** | no way, and nothing to guard: the watch stands on two roads |
| **LAKE** | Samana only: a narrow bank, 5 men abreast instead of 8 |

The gate is open or in the bushes. Cliffs at a side and behind = a **fortress** (Jamaica south, Tortuga north): harder to take, a quarter less gold a minute.

## The path
Round 1 the party walks and the others fight without it. Then one roll: seen or not. **Unseen**: it comes out in the back of the hottest post; for one round barricade and style do not help the guard, its blows are weaker, its spirit falls. **Seen**: a plain fight with the sentries, past the barricade.

The chance: 65%, night +25, fog up to +20, each man above six -1.5, each sentry -3, alarm -25. The answer of the defender uses the old buttons: sentries are the men on the forest side; 40% of the guard there fell trees over the path, one round more.

## A new idea: hidden information
In chess all is seen, in poker not. No button was added: a part of the knowledge was taken away, and bluff appeared. A spy is worth his price where there are bushes and a forest.

## Riches
Fish, sheep, orchard, field: one or two for a village, seen in the picture. Each gives +15% gold a minute; a village of the locals gives 25 gold more for each when taken. The game has no store of provisions, so sheep and fish are gold only. Burning fields: VB-2c.

## Who can do it
The bosun and the bots keep off the cliffs and send 15% of the men by the path when the chance is a half or better. The elder does not see the forest party and sees a crowd in the bushes half as often. LAN: the host counts all; hidden posts are not sent to the attacker. Limit: that a party walks in the forest is in the game data, for somebody who opens the debugger of the browser.

## The villages
| Village | Left | Gate | Right | Lives by |
|---|---|---|---|---|
| Gonave south | open | open | **forest** | fish |
| Great Inagua south | open | open | open | fish |
| Acklins north | bushes | open | open | fish |
| Caicos south | open | open | bushes | fish |
| Ile-a-Vache north | **forest** | open | open | orchard |
| Beata north | **cliffs** | open | open | sheep |
| Vieques south | open | bushes | **forest** | field |
| Jamaica north | **forest** | open | **cliffs** | field |
| Cuba south | bushes | open | **forest** | field, sheep |
| Hispaniola south | open | bushes | open | field |
| Puerto Rico south | open | open | bushes | field, orchard |
| Juventud north | **forest** | bushes | open | orchard |
| Cuba north west | bushes | bushes | bushes | field |
| Cuba north east | open | open | **forest** | sheep |
| Cuba south west | **cliffs** | open | bushes | fish |
| Grand Cayman north | open | open | open | fish |
| Juventud south | open | bushes | **cliffs** | fish |
| Jamaica south (fortress) | **cliffs** | bushes | **forest** | field |
| Saona north | open | open | open | fish |
| Turks south | bushes | open | open | fish |
| Tortuga north (fortress) | **forest** | open | **cliffs** | fish |
| Cuba north centre | open | open | bushes | sheep |
| Cuba west | **forest** | open | open | orchard |
| Antigua north | bushes | open | **cliffs** | field |
| Monte Cristi | **cliffs** | open | bushes | field, sheep |
| Puerto Plata | **forest** | bushes | open | orchard, field |
| Samana | **lake** | open | **forest** | fish |

## Measured
2430 quick storms of the bosun before and after: 73% and 72% won. Tortuga north 69% to 58%, Jamaica south 80% to 74%. Equal forces with random styles at a forest: a small party by night 57% against 44% without it, by day 51% against 46%.

## Numbers
`client/src/data/villageLand.json` (`rules`, `villages`). Rules: `client/src/sim/villageLand.ts`, `assault.ts`. Pictures: `client/src/view/villageScenery.ts`, sprites by `tools/make_village_field.py`.
