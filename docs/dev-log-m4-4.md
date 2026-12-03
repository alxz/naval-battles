# Dev log: M4 step 4 (3 Dec 2026), the player boards, plunder window, take the ship

**Version `M4 4`, 780 tests.**

Your question (3 Dec): "the bot struck, but which key starts the boarding?" Until M4-3 only bots could board; key G did nothing. Now you can.

## How to board (player)
1. Sail up to an enemy, slow down to about its speed, come alongside. The hint under your ship says what is missing: **CLOSE IN** (hull gap above 15 m), **SLOW DOWN** (relative speed above 5 m/s), **WAIT n S** (30 s after a repelled try). Within range and speed it says **G: BOARD <CLASS>** (on touch screens a yellow **BOARD** button; a struck ship is named STRUCK).
2. Press **G** (tap BOARD). A struck ship is taken at once; a fighting one is grappled: both ships lock together, sails down, and every 2 s both crews lose men (rules D93). A **fight bar** at the top shows `BOARDING 34 vs 12  2/6` with a green / red split; two ropes join the hulls. If a pirate boards you the bar says `BOARDED!`.
3. When you win, the **plunder window** opens and the sea waits:
   - **1 TAKE THE SHIP** (your men go over, up to what the new ship holds; the old hull sinks empty; you keep your flag, skills and gold),
   - **2 SEND AS PRIZE** (a prize crew goes over; the prize sails to port under your flag and is sold for half its value; refused with too few men),
   - **3 SINK IT**, **4 LET IT GO**.
   Keys 1-4, or tap a row.

## Code
- `sim/types.ts`: `World.playerId`, `World.prizeWindow`, command `setPlayer`, event `prizeAsk`, `ShipState.abandoned`.
- `sim/boarding.ts` `capture`: when the winner is the player it opens `world.prizeWindow` (the prize waits struck) instead of the bot rule. `relativeSpeed` exported.
- `sim/prize.ts`: `prizeOptions` (what the window offers and whether it is possible), `takeShip` (the player's ship **keeps its id**: its body becomes the prize's, the old body goes to the prize's id, empty, sunk, `abandoned`, event `sunk` by -2; team / flag / battle skill / seamanship / gold stay the captain's), `applyPrizeChoice('take')` works, `stepPrizes` closes a window whose ship is gone. `prizeDecision` of the player counts only while his window is open for that prize.
- `view/boardingUi.ts` (pure, tested): `boardHint`, `boardingBar`, `plunderWindow`, `choiceForKey`. `scenes/BoardingUi.ts`: hint / button, bar, window, ropes (in the sea, above the hulls).
- `scenes/SeaScene.ts`: key G, keys 1-4 in the window, `setPlayer` at every start, the sim waits while the window is open (one step is let through to carry out the choice), sounds (grapple = wood blow; capture = canvas; new sounds later), the goal counts a ship you took (prize or take) like a sunk one, your prizes are no foes (the battle can end while they sail), the defeat banner says "Taken by the X's boarders" when your ship was captured. H help has a G line. Log: `PLUNDER WINDOW:` line.
- Tests: `sim/playerBoarding.test.ts` (11), `view/boardingUi.test.ts` (5), `prize.test.ts` updated.

## Your Solo log 3 Dec 10:48
The brigantine struck at 01:45 (crew 29%, hull 41%) and you stood beside it 5.5 minutes without a key to board. It was then sunk at 07:19, most likely by balls of the Spanish sloop that was shooting at you (bots never choose a struck ship as a target, they only miss and hit what stands beside you). Taking a struck ship now needs G and no time.

## Open for your test
- The hint position (below the middle of the screen) and the BOARD button size on iPad / iPhone; the window on the phone (logical height 240: the window is 160 px high).
- The ropes and the sounds are first versions.
- Not done on purpose: keeping the old ship as a second ship (postponed), a "strike colours" key for you (not needed now), boarding parties (D96).
