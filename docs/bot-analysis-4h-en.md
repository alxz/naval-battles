# Arena log analysis, 4 h, 2 Dec 2026 (naval-arena-log-2026-12-02-1438.txt, build 3q/3r)

Last 12 000 lines: 100 wins, 103 lives, 269 collisions, warnings 0.

## Facts
- Kills per life: brigantine 1.9, frigate 1.7, sloop 1.3, caravel 0.09, fluyt 0.04. Traders gave 3 wins in 46 lives; they are prey by design.
- 77 of 91 sinkings (detail lines): the loser was in mode `port` (sailing to repair), median speed left 38 %, median distance to the killer 128 m. Kills come from chasing a crippled ship.
- Retreats to port: 256 started, about 123 reached the safe water, 92 were sunk on the way. Sunk share: fluyt 72 %, frigate 65 %, brigantine 35 %, sloop 30 %, caravel 40 %. Retreat starts at hull: frigate 37 %, brigantine 40 %, sloop 49 %, caravel 83 %, fluyt 84 %.
- Ammunition of the loser at death: round 64, chain 17, grape 10; the killer is mostly in chase (43) or engage (26).
- Finishing attacks in safe water: 106 chances, 8 tries, 0 sank anyone. The rule "waits outside" is sound, but see the siege below.
- Siege stalemate: 8 stays of 10-29 min in Santiago / Havana (fluyt and caravel, cargo 0 %, hull 90 %), flipping trade / flee at 50-190 m from the port while a hunter waits outside. Median stay elsewhere is 44-180 s. Santiago: 44 visits, 463 ship-minutes, 8 ships at once at most.
- Skills (warships only, small samples): mid seamanship 1.53 wins per life, low 2.43 (7 lives), high 0.94; gunnery and loner / pack show no clear effect; courage 0.6-0.8 best (1.88), the rest 1.2. The overall courage effect is only class: traders have heart about 0.3.
- Sloops win by numbers of fights (2.3 wins / h), frigates are no better than sloops (6 : 6 in sloop vs frigate).

## Strategy changes proposed (step 3s, small first versions)
1. **Siege timeout:** a hunter that has waited outside the same port for more than 4 min drops that target for 10 min (back to cruise). A trader in port with a hunter outside does not leave and re-enter; it stays docked and loads cargo.
2. **Retreat threshold by speed:** a ship starts the run to port when (hull left) falls below a limit set from the speed difference to its nearest enemy: slow ships (fluyt, frigate) earlier, fast ones later; sails below 60 % count too.
3. **Retreat route:** choose the safe port by arrival time against the chaser, not only by distance.
4. Skills and ammunition: no change, the data shows no usable effect.

## Not scheduled (D37)
The glacier / iceberg corner in the north-east, quay ships as solid objects (new collision rule), lighthouse.
