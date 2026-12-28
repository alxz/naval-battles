# AU2-1b: the shore and the purse

27 December 2026, decision D188. Two repairs of the second audit that change the course of a battle, so the arenas have a new baseline. Solo, career, LAN and arena.

| No. | It was | It is |
|---|---|---|
| **B2** | in a boarding near the shore the defender was set beside the attacker without a look at the land and could end on the beach (12 of 137 tries; 8 of the 12 did not come off in a minute) | beside the attacker is land: both ships stop where they float and the fight goes on there |
| **C7** | gold that came before the first look into the purse replaced the 50-200 pieces the ship was born with | it is added to them |

## Why the arenas changed
The gold a ship is born with is rolled with the dice of the world at the first look. Now some ships are looked at earlier, so every later roll is another one: another battle, the same rules. That is why this step is apart from AU2-1a.

| 90 minutes | 5150 before / after | 777 before / after |
|---|---|---|
| collisions | 41 / 29 | 39 / 24 |
| boardings | 7 / 11 | 12 / 11 |
| villages taken | 7 / 11 | 14 / 14 |
| voyages of merchants | 29 / 36 | 20 / 13 |
| warnings | 0 / 0 | 0 / 0 |

Boardings, villages and voyages go now up, now down. Collisions fell in both arenas; two runs are too few to say whether that is chance. **New baseline:** `84c76b88e97573d1` (5150), `fa4aceb993e1fb14` (777).

## A new word: one place for a rule
`ship.gold = (ship.gold ?? 0) + gold` stood in 14 places, and each could forget the first roll. Now there is one function, `addGold` in `sim/purse.ts`. A rule written once is repaired once.

## Found, not repaired: B6
A bot with a treasure map begins to dig without lying still, loses the dig in the same second ("moved") and tries again: in one arena a sloop did it 496 times in 43 minutes. It was there before (166 times in the arena 777 of `HYD-1`). Waits for the decision of the developer.

## Minor decisions
1. A pair stopped by the shore stays there until the fight is over. 2. `goldOf` moved from `sim/boarding.ts` to `sim/purse.ts`. 3. Nine old tests began with a purse nobody had looked into and expected exactly the pay: they had the error in them; their ships now begin with a known purse.

## Checks
2472 tests (3 new, `sim/au21b.test.ts`: 60 boardings by the shore, nobody on land; the old code fails it). LAN with random orders 16 minutes, a career 12 minutes: the world is whole. Boarding by the shore looked at on PC, phone and iPad.
