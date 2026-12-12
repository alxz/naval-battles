# Dev log VIL 3 (11 Dec 2026): the village window after a win, your own village, bots raid villages

**Version `VIL 3`.** From the developer's test of 11 Dec (log `csgp-all-2026-12-11-19h16`, three people in one LAN game).

## What the test showed, and what was done
- **F15: the window after a win.** The old window kept its "land" form under the TAKEN card, and the card faded after 4 s. Now a win
  turns the window into the window of your own village at once, with a green banner "VILLAGE TAKEN!" (lost n of m men, the flag) that
  stays until you leave. Rows with little icons (`scenes/VillageScreen.ts`, icons made by code): men in the village / room, men aboard
  and the room for more, gold that came aboard, what the village earns (20 gold a minute up to 600, a man every 3 minutes). The slider
  GARRISON says in words what it does: `n BACK TO THE SHIP`, `n MORE ASHORE` or `NO CHANGE`; its ends read `< TO THE SHIP` and
  `TO THE VILLAGE >`. Buttons APPLY and DONE: SAIL ON. A lost storm still shows its REPELLED card, with the rest of the window hidden behind it.
- **F16: your own village with few men.** `landProblem` asked for a landing party at every village, so after you had left your men
  in a village you could not even take its gold. Now your own village asks for nobody; the hint reads `G: VISIT NAME: 35 GOLD, AMMO,
  12 MEN` (touch: `VISIT ...`). A village of others says `TOO FEW MEN TO STORM: n NEEDED`.
- **F18: bots raid villages (`sim/villageBots.ts`, numbers in `data/villages.json`).** When a warship bot (no trader, no escort, men
  to spare: `minAboard + botExtraMen`) picks its next stop, 30% of the picks are the pier of the nearest village of somebody else
  within 5000 m (not its own flag, not a pirate village for a pirate). It sails there (`bot.tradeTo`, `bot.villageId`), lies still
  inside the ring, lands, waits 10 s, guesses the odds like the screen does (no flag: it takes locals; a hidden pirate village fools
  a bot as it fools you) and storms at 60% or better, else calls the boats back and pays. A raid not done in 10 minutes is given up.
- **The alarm.** Every 5 s, for every landing at a village that has an owner (not locals), the owner's warships within 3500 m that are
  not fighting somebody in view get the landing ship as their enemy (the same way friends come to your fight, `sim/friends.ts`).
  Event `villageAlarm` once per landing; your side gets the message `NAME UNDER ATTACK`. Only ships of another team and another flag
  answer, so in Solo bots of two nations do not defend each other against a bot (all enemy bots are one team there); the alarm works
  against you, and for you against bots. In the arena (a team each) it works for all.
- **F14: aim marks in LAN.** Not found. A test (a host and a headless page): the white cross where a salvo was aimed shows after Q,
  the yellow crosses with ellipses show when a foe is within 800 m. A LAN page now writes `AIM:` lines for its first 40 shots (ship,
  team, where the cross is, how many foes within 800 m, the focus ship). Send the next log.
- **F17: goals in LAN.** There are none: only Solo's `restart` chooses a goal. That is MP-13.

## Tests and checks
1240 tests (new: villageBots 8, villageUi 2). tsc, builds, host typecheck clean. Screenshots (headless Chrome, PC and phone): the foe
window with icons, the banner TAKEN! staying 7 s later. Arenas 90 min (seed 5150 and 777): collisions 194 / 193, friendly hits 6 / 5, 15 / 10 sinkings shared, warnings 0; the arena has no raids (always a fight), so a check of the real LAN world with the bots only: 25 game minutes, seeds 5150 and 777: bots landed 2 and 5 times, took villages from locals and pirates, a Spanish frigate was repelled at an English village; the alarm event came out 1 and 3 times (no defender was near enough to answer in those runs).

## Next
VIL-4: the storm by rock-paper-scissors (the boarding's wave plans). MP-13: goals for every player, the end message to all, the points table.
