# M4c-4 (7 Dec 2026, version `M4c 4`): men above the full crew

Your test of 7 Dec (logs 1130 / 1148): bots still did not pick up lifeboats (arena 90 min: 14 boats, 7 men taken). Cause: a ship took men only up to its full crew, and after a fight it is almost always full, so there was no room and the rescue was pointless.

## What changed
- Emergency surplus (your numbers, `data/boarding.json` `surplus`): sloop +3, fluyt +5, caravel +5, brigantine +6, frigate +10. `crewCap(class)` in `sim/data.ts` = full crew + surplus.
- Used for: lifeboat pickup (`menTaken`, so `boatToRescue` and the bot's wish to rescue see the room), men who join after a boarding (`capture`), salvage after a sinking (`salvage`).
- Not changed: hiring in port, prize crews, the effects of crew on speed / turning (they still clamp at the full crew).
- Tests: `lifeboat.test.ts` (room up to the cap, per-class numbers), the old "no room" tests use `crewCap`.

## Arena (90 min, seeds 5150 / 777)
Lifeboats: 19 launched / 49 men taken (was 14 / 7); 17 / 34. Warnings 0.

## Your other questions
- Friends do not help you: not a bug but unfinished. A friend gets the nearest enemy as its target, but it acts only on what it has seen itself (M4b), so it sails its own route until it sights someone. In the 11:30 log your only friend was a trader caravel (heart 0.14) 1.7 km away. Idea for the next step: friends share contacts with you and warship friends sail toward your fight.
- Boarding screen on a phone (small text and icons): design talk, see the next step.
