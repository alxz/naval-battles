# MP-1: a list of living captains (10 Dec 2026, `MP 1`)

First step of the simple LAN multiplayer test (D107; order and plan: `world-ideas-multiplayer-test-en.md`, architecture: `world-ideas-lan-multiplayer-en.md`). Developer's answers of 10 Dec: all humans on one side for the first version; Solo's world first.

## What changed

- **Count before the work.** "The player" lived in three world fields (`playerId`, `boardingManual` + `boardingAutoDefence`, `prizeWindow`), about 30 lines in `sim/` (boarding, prize, commands, step, renegade, sides, friends, perception), 101 uses of the constant `PLAYER_ID` in `scenes/SeaScene.ts` and a few in `view/`. The bots' targets never read it (they go by `team`).
- **`sim/captains.ts` (new):** `world.captains: Captain[]` with `shipId`, `name`, `manualBoarding`, `prizeWindow?`. Helpers: `captainOf`, `isHuman`, `humanIds`, `addCaptain`, `removeCaptain`, `prizeWindowOf`, `closePrizeWindows`, `tidyPrizeWindows`, `migrateLegacyPlayer`.
- **Commands:** `setPlayer` is replaced by `addCaptain { shipId, name, manualBoarding }` and `removeCaptain { shipId }`. `prizeDecision` of a captain counts only for his own open window.
- **Rules:** a capture by any captain opens his own window (`capture`); manual boarding is per captain (`isManual`); `boardingAutoDefence` is gone (it was always false); windows close by prize (`closePrizeWindows`) and when a captor or prize is gone (`tidyPrizeWindows`); friends come to the fight of every captain, and the test switch "bots hunt me" tells about every captain (`stepWorld`); the friends of any captain stay loyal (`stepRenegades`); `applySide(ships, humans, ...)` takes one id or a list.
- **Screen:** `SeaScene` steers `this.myId` (Solo: 1) instead of the module constant; the scene sends `addCaptain` (manual boarding on) at the start of a battle and after a restored session; it no longer writes `world.boardingManual` every frame. `plunderWindow(world, plunder, captainId)` and the board / boat hints read this captain's window.
- **Saves:** `loadSession` turns a world saved before MP-1 (one player) into a list of one captain with his open window (`migrateLegacyPlayer`).
- Solo plays as before (headless Chrome: a struck sloop boarded, the window shows, key 2 sends the prize; arena unchanged).

## Tests

- `sim/captains.test.ts` (7): add / update / remove; migration of an old save; **two captains take a ship at the same time: each has his own window, one cannot decide about the other one's prize, each window closes only for its captain**; manual boarding per captain (one waits for his plan, the other one fights AUTO); `applySide` for two captains; **two scripted clients steer their own ships through one `Simulation`**; friends come to the fight of the second captain in the list.
- Old tests moved from `playerId` / `boardingManual` / `setPlayer` to `addCaptain` (boardingWaves, ui3, renegade, friends, playerBoarding, convoySolo, boardingUi).
- 1131 tests (was 1124). Two 90-min arenas, 30 bots (5150, 777): warnings 0, 68 / 76 wins (the arena has no captains, so it plays as before).

## Next

MP-2: windows that stop the world (boarding screen, plunder window, pause, console, x2/x4) get timers and a default answer when `world.net` is set; Solo keeps its pause.
