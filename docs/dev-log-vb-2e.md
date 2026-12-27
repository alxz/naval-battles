# VB-2e: relief and siege

26 December 2026, decision D177. Plan: `vb-2-plan-ru.md`, parts 5, 6 and 10 (Russian).

## A new idea: time as a resource
In a storm the clock runs against the attackers (help is coming); in a siege first against the village (food), then against both (the ships of the holder, the melting chest).

## The relief
- With the first shot somebody runs for help. Real men come, 8 at most: from a ship of the holder within 900 m, else from his nearest village within 2 km; there are fewer there meanwhile. Too late: they go home.
- Both sides see `RELIEF: 8 IN 2 ROUNDS` (a ship or a near village 2, a far one 3; by night, unseen, a round later).
- The answer: a tap sends a party (as many, a third of all at most) to block the road. About half of the relief falls, the rest comes a round later; 3 or fewer run home.

## The siege
The button `SIEGE` before a storm; the men ashore must be 80% of the garrison by your guess, and 8 at least. A watch is 15 s, 12 watches at most. Food: 3 watches and one for each of the riches. Courage -3 a watch, -6 when hungry; then 5% slip away each watch and a white flag may go up. The chest loses 4% a watch.

Against it: a relief (a watch later than in a storm; `BLOCK ROAD`), a sortie of a third of the men (a living captain on the walls orders it, once in 3 watches), the guns of the village, the ships that answer the alarm. `TO THE SHIP` shows the sea with a small card; leaving the pier ends the siege. A living captain never gives up by the dice. One siege for a landing. Solo: the time runs on the siege screen and stands on the plan.

## Bots
They count with the relief and block the road when it helps; they besiege when a storm is too risky and hunger may do it, think again every watch, and storm or leave when an enemy comes within 900 m.

## LAN
Both sides see the siege, the food and the relief. Commands `villageSiege`, `villageBlock`, `villageSortie`.

## Measured
60 sieges a row, garrison of 26, you have 58 men, 36 storm the gate; the chance of the storm after 0 / 4 / 6 / 8 / 10 watches: no relief 46 / 62 / 87 / 97 / 99%, the relief got in 14 / 18 / 45 / 71 / 89%, the road blocked 14 / 46 / 74 / 91 / 98%. A white flag within 12 watches: garrison 40%, stockade 60%, locals 57%.

## Arenas
Two of 90 minutes (seeds 5150 and 777): warnings 0. 26 storms, 24 won (VB-2d: 27 and 25). A relief ran 8 times, was caught on the road 3 times, got in once. One siege in 3 hours of play: for bots it is a rare answer to a strong village.

## Numbers
`client/src/data/assault.json`: `relief`, `siege`, `brain.siege`. Rules: `sim/siege.ts`; `stepRelief`, `meetRelief`, `mayBlock` in `sim/assault.ts`. Words and pictures: `view/siegeView.ts`, `scenes/SiegeCard.ts`.
