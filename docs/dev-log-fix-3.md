# FIX-3: a companion off a port, and a bot that dithers

1 January 2027, decision D216. From the developer's log `naval-battle-log-2027-01-01-2005.txt` (Career, BT-1).

A career log keeps the lines of older builds: BT-1 begins at 4:31 in it. "ATTACK, then DONE at once" at 4:21 is an old bug, mended in CR-4b3.

1. **The companion circled off the port.** The captain lay in Santiago with CLOSE 50 M; she sailed round and round at 500-670 m for ten minutes: bots keep out of a harbour, and she could lie to only within 350 (500) m. Now: he lies in a harbour and she is just off it (150 m, `offHarbourM`) = she lies to, whatever distance he chose, and the port serves her. Tried at all ten ports from four sides.
2. **The bot that dithers (F1, 10 Dec).** A ship with a sound hull (90%) and few men (44%) near a strong enemy fled, made for a port, gave chase and fled again, 84 times in this log. A warship in flight made for a port that could do nothing for her hull (a port mends to 90%), and "done" there meant the chase. Now only a hull under 90% makes for a port.
3. **Wounds in the log:** `WOUND: YOU (brigantine) gun of the port side (4 of 5 whole) by ...`, `MENDED`; the captain and his companion only.

## Arenas before and after
Six arenas of an hour, seeds 777, 5150, 101, 202, 303, 404.

| | BT-1 | FIX-3 |
|---|---|---|
| flips "to port, to the chase" within a second | 45 | 0 |
| sunk | 65 | 60 |
| captured | 112 | 114 |
| struck | 64 | 67 |
| round shot hits | 2514 | 2552 |
| grape hits | 1503 | 1025 |
| men lost | 3321 | 2995 |
| guns broken | 401 | 395 |
| ran aground | 72 | 75 |

Less grape: the weak ships run instead of coming back under fire.
