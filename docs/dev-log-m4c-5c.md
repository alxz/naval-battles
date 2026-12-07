# M4c-5c (7 Dec 2026, version `M4c 5c`): the pause after a boarding, and your phone notes

## The bug: damage during the pause after a failed boarding
Your test of 7 Dec. In the log of 09:43 you were thrown back from BRIGANTINE 7 at 02:47. At 03:00 (13 s later) "collision: YOU (-25) and BRIGANTINE 7 (-29)", and at 03:05 the guns spoke again. The 15 s pause of M4f-2 (`sim/truce.ts`) stopped shots and the bot's fire only; two hulls that touched after the ropes parted still took full collision damage.
- `sim/collide.ts`: a pair in the truce takes no collision damage (they are still pushed apart).
- `data/boarding.json` `wave.truceSeconds`: 15 -> 30, so the bot does not open fire 15 s after the fight.
- Test (`truce.test.ts`): hulls driven together lose hull without a truce and nothing with one. 1035 tests.

## Phone notes
- Ship card: on a phone 16 px letters in up to three pages (a tap goes on, the last tap closes; `TAP: NEXT 1/3`); if the pages would be more, the old 8 px two-column table.
- Boarding sliders (pictograms mode): a short word above each number (ROPES, BOARD, SNIPE, HOLD, L1, L2, CUT).
- Boarding tips: 8 px is the smallest font, so the box is narrower (200 px) and the lines tighter.

## Arena
Two 90 min arenas (5150 / 777): warnings 0.
