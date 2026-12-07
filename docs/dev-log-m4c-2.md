# Dev log — M4c-2: headway upwind, flags on screen, stuck bots (7 Dec 2026, version `M4c 2`)

Your four notes of 7 Dec (two Solo logs, one arena log with a screenshot). All small first versions; nothing new enters a started milestone except the upwind rule, which you asked for as a confirmed simplification.

## 1. Ships make way against the wind (`sim/upwind.ts`, `data/upwind.json`, 5 tests)
- Close to the wind the sails now give a crawl instead of nothing: **1 m/s with the bow into the wind, 3 m/s at the edge of the no-go angle**, in a straight line between; for the same crew nothing above 5 m/s.
- It grows with **seamanship**: factor = 1 + 3.3 × (seamanship − 1), floor 0.5, so the bot crews (0.85 … 1.2) make about 1.5 … 5 m/s at the edge; the player's crew is 1 until the Navigation skill (M6) arrives.
- It is a floor under the polar speed, applied up to 10° beyond the no-go angle only, so it never beats a beam reach or a run (a test checks this for three crews and six angles). Furled sails, wind strength, sail / crew / hull damage still multiply it.
- The HUD status "IN IRONS!" now reads "HEADWIND - SLOW" (the ship still moves). Bots still tack (the tacking rules did not change).
- One scenario test (`bot.test.ts`, "from leeward ...") was relaxed: a bot may now swing nearer than its preferred range; it must not hover at long range.

## 2. Your flag and the target's flag on the screen
- The first message names your flag ("Your flag is X (by the compass)"); the battle log header no longer says "black flag" for a Navy captain (bug).
- **Own flag**, small, in the top left corner of the compass (not on the mini compass of a closed phone panel). The pictures are the ones the ships carry.
- **Target flag** on the target card, right after the class name, with the same rule as the flag over the ship (about 400 m or the spyglass; a false flag shows the false one; a struck ship shows the white flag; a sunk ship none).

## 3. Arena: factions and flags on the chart
- The arena has **no factions**: every ship is its own team (D47), the nations are only flags; the sides of M4c-1 are Solo only. A friend therefore exists only in Solo (Navy / Pirate side, and your prizes).
- Chart: a ship in sight now shows its **flag** beside its mark (the flag stays, fainter, when it is out of sight); friends of your team are green; the label says "friend" for a mate and "prize" only for a prize. (No flag when the flag has not been readable yet.)
- Limit: the minimap has no flags (too small); friends are green there as before.

## 4. Stuck bots in the arena (log 0957, screenshot SurrendedBots_Stopped)
Two causes, both found by a small test world:
1. **Bug in the approach.** A bot that went alongside a struck ship steered straight at it. When the prize lay to windward the brigantine sat in irons (#9 circled #5 and #13 for ~15 game minutes, "made no way" every minute). `boardApproach` now beats to windward like a chase (`steerWithTacks`) and keeps full sail until the last stretch. A test world (4 approach angles, two struck sloops, wind) boards within 400 s from every side; before the fix two of the approaches never boarded. The upwind crawl helps too.
2. **Shortcoming in the surrender rule.** #5 and #13 struck to each other (each had too few men to board the other); a struck captor still counted as "close by", so neither colour ever came back up. A captor that has itself struck no longer keeps the other ship struck (`stepStruck`, 1 test); one of them rehoists after 90 s and takes the other.

## Files
New: `sim/upwind.ts` + test, `data/upwind.json`, `sim/botBoardUpwind.test.ts`. Changed: `sim/step.ts` (+test), `sim/data.ts`, `sim/types.ts`, `sim/bot.ts` (+test), `sim/surrender.ts` (+test), `sim/sides.ts` (message), `view/chart.ts` (+test), `scenes/Compass.ts`, `scenes/Hud.ts`, `scenes/Chart.ts`, `scenes/SeaScene.ts`, `view/version.ts`, `view/arenaLog.ts` (the long build label was shortened: older steps are in the dev logs).

## Checked
`npm test` (1021), `npm run build`, `npm run build:test`, headless bundle, headless Chrome (PC 1000 x 600: own flag by the compass, target flag on the card); two 90-minute arenas: see the end of this file.

## Owed / next
- Check on the phone and iPad: the flag at the compass corner, the flag on the small target card.
- Enemy bots still go only for you; no neutral traders; bounty and captives (D101), more goals (D99).
- If you want factions in the arena (allies by nation or pirates), that is a new idea for the parking lot (D37), not for M4c-2.

## Arena results (90 minutes each)
Seed 5150: 42 wins, warnings 0. Seed 777: 49 wins, warnings 0 (collisions 44 and 68). No ship circled a struck prize for minutes any more.
