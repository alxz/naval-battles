# CR-4a: one companion

28 December 2026, decision D193. Career only. LAN, plain Solo and the arena play as before. Plan: `cr-4-plan-ru.md` (the developer chose answer A to all four questions).

![screens](art/cr-4/cr-4a-screens.png)

## For the player

| What | How |
|---|---|
| take her | the plunder window has a fifth answer: `5 KEEP HER WITH ME`. From captain level 3, warships only. A third of the men go over, at least the men she needs to sail |
| she sails with you | astern and to the side; more than 800 m away she drops a chase and comes back |
| on a route | your helmsman eases the sails for the slower one, or waits |
| at the helm | the game only warns: `FALLS BEHIND: HOPE` |
| she fights | whoever fires on you or on her, whom you fire on, and your enemies by name who are near you. She does not begin on peaceful ships, and she boards nobody |
| she mends | when you lie to, away from enemies, so does she |
| on your name | her shots, wins, witnesses and jobs count as yours |
| on the screen | her name in green, a plate (hull, men, distance, what she does), a pin with `+` when she is more than 450 m away |
| lost | she and her men are gone; the place is free. Below 30% hull she runs by herself |

## A new idea: one account

The rules used to ask "did ship number 1 do this?" in more than ten places. Now they ask one small function: whose deed is it?

```
doerOf(world, 7)  ->  7 is in the squad   ->  the captain
doerOf(world, 9)  ->  9 is a stranger     ->  9 herself
```

It is like the account of a firm: any worker may pay, the account is one. Name, fame, jobs, witnesses and rewards ask it.

## Where it is

- `sim/squad.ts`: `doerOf`, `matesOf`, `placesFor`, `keepOffer`, `keepPrize`, `mateFights`, `sailsTogether`, `stepSquad`. Numbers: `data/squad.json`.
- `World.career.squad` (who sails with him) and `.quarrels` (who has fired on him). The career was already `host` in `FIELDS`; the event `squadNews` has a row in `EARS`.
- `view/squadView.ts` (words and places, tested), `scenes/SquadPlate.ts` (draws them).
- `net/commandCheck.ts` refuses the answer `keep` from a page of the LAN.

## Measured

Keeping together on a route, five pairs of classes, three seas of 15 minutes each:

| | Before (the plan) | Now |
|---|---|---|
| time within 800 m | 13-100% | 100% in all 15 runs |
| usual distance | 50-1854 m | 180-334 m |

Fights in the open sea, 24 for each line, a bot at the helm of the captain (won / lost / undecided):

| You against | Alone | With a companion |
|---|---|---|
| sloop against sloop | 6 / 13 / 5 | with a sloop 18 / 6 / 0 |
| sloop against brigantine | 1 / 6 / 17 | with a sloop 6 / 13 / 5 |
| brigantine against frigate | 0 / 13 / 11 | with a sloop 2 / 17 / 5, with a brigantine 6 / 16 / 2 |

She helps much against an equal, a little against a stronger one. No ball of hers hit her captain.

## Small decisions

- Her gold goes into your purse; she has none of her own.
- She keeps the character of her old captain. Her lanterns follow yours.
- She leaves treasure and barrels alone, but picks up lifeboats near her, and spares a captain who is "wanted alive".
- She joins a quarrel after 3 hits by you, or at once when somebody fires on you or on her; it lasts 60 s.
- Key C points her at your enemy already now. The real orders come with CR-4b.
- On a route there is no switch KEEP TOGETHER yet: touch the sails and the waiting ends.
- After the loss of your ship she sails to the new one by herself.
- On a touch screen her plate stands under the small map (the strip beside the ship panel belongs to the short messages). It hides while the map is big.

## Checks

2536 tests, before 2504 (`sim/squad.test.ts`, `view/squadView.test.ts`). Both arenas give the same play (5150 `68f9c9b947eeee26`, 777 `fa4aceb993e1fb14`), warnings 0. `npm run fuzz`: 12 minutes, seeds 1, 2, 3, LAN and career; the career now gets beaten warships alongside, so a companion was at sea nearly all the time, saves included.
