# Dev log GN-2c: review of the gunnery (19 Dec 2026)

The developer asked for a review of the aimed-fire work (GN-1 .. GN-2b): bugs, risks, a comparison with known games, advice.

## Real bugs fixed
1. **Tracking a ship on PC never settled.** The SHIFT aim started settling again whenever the mouse moved more than 10 px; following a moving enemy
   with the mouse kept it at 0, so every shot at a moving ship was hasty (x1.7). The bots had no such rule: they settled while the enemy was in the arc.
   Now one rule in `sim/aim.ts settleStep` for both: the guns settle by `dt / settleSecondsOf` and lose `settleLossPerDeg` (0.06) for every
   degree the aim swings relative to the bow (a sweep of the aim, a turn of the ship). SHIFT over an enemy locks the aim on her (it follows her).
   Test in a browser: tracking a ship for 2 s settles to 1; a sweep of the cursor drops it to 0.24.
2. **The aim ellipse showed a quarter of the real spread along the line of fire.** It was `distance x tan(gun sigma) x 1.6`; the real range error
   comes from the elevation errors (gun and roll) through the flight table: about 15 m per degree. Captain Battle 4 at 150 m: shown 13 m,
   real 39 m (one sigma). New `aimSpread` (same numbers the balls roll; a 400-shot test checks it). The ellipse also includes the strip of the battery
   (parallel fire: the balls fall along the line of the guns).
3. **Chain / grape owed was counted wrong.** `ammoCarry` added guns of any side and any ammunition: 7 round shot from a broadside and then a
   chain shot from a 2-gun chaser paid 4 broadsides of chain. Now it is a share of the battery that fired, chain and grape only.
4. **A pause settled the guns** (the settling ran on the wall clock). Now it runs on the frame time and stops while paused.

## Small additions
- On a locked ship a small dot shows where the balls will fall (the gunners lead only their share, 0.5 + 0.05 x Battle), so the player sees why shots fall astern.
- `BotState.aimSettleS` became `aimSettle` (0..1) and `aimRelRad`.

## Not changed (for the developer to decide)
- The balance of the range error (it is large: at 80 m one sigma along the line is 37 m for Battle 4). Now that the picture is honest the player sees it.
- `settle` still comes from the client in `fireAt` (a LAN client could send 1); server-side aim state belongs to O1.
- A rippled gun fires up to 0.4 s later along the laid direction without checking its arc again (a fast turn can throw a ball a few degrees outside the arc).
