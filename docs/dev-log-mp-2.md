# MP-2: windows with timers, the LAN rules (10 Dec 2026, `MP 2`)

Second step of the simple LAN multiplayer test (D107). In a shared sea the world cannot stop for one person, so every window that used to stop Solo gets a timer and a default answer. Solo keeps its old behaviour; the new rules are on only when `world.net` is set.

## The LAN rules (`world.net`)

- **Switch:** the command `setNet { on }` (the host will send it in MP-3). For a test in Solo: the URL `?net` (dev build and the test file) or Tuning > Solo (test) > LAN rules (MP test).
- **Numbers** in `data/net.json`: `prizeWindowSeconds` 20, `boardPlanSeconds` 10, `parleyAnswerSeconds` 15, `respawnSeconds` 30.
- **The sea never waits** (`SeaScene`): pause, ship console, MESSAGES window, the code box, end banners and the windows no longer stop the simulation; time is x1 only (the clock says so); the pause window says LAN RULES: THE SEA DOES NOT WAIT.
- **Plunder window** (`sim/prize.ts` `prizeTimeouts`): opened with `openedTick`; after 20 s the bot rule decides (`prizeChoiceFor`; release if that is not possible). The window title counts down: `SLOOP TAKEN! AUTO IN 16 S` (`prizeSecondsLeft`).
- **Boarding** (`sim/boarding.ts`): `Boarding.waitSeconds` counts while a person keeps the boarding waiting. A wave plan late by 10 s: that side fights this wave AUTO (`planLate`). A ransom offer or demand not answered in 15 s: REFUSED (`answerLate`). The boarding screen title shows the seconds left (`WAVE 1/4  7 S`) and copes with a wave, an end or a refused demand that comes while it still plans (log lines TIME UP: AUTO WAVE / TIME UP: REFUSED).
- **Event** `netTimeout { shipId, otherId, what: plan | answer | prize }` → battle log line `TIME UP (LAN): ...`.
- **A lost ship:** no end banner; a message "YOUR SHIP IS LOST: a new sloop waits in port: 30 s", then a fresh sloop in a port of your side (`respawnSpot`, the same as M4c-8) in the same sea (`SeaScene.lanRespawn`, by `placeShip`). For now the screen asks for it; the host will do it in MP-3. Gold stays.

## Checked

- `sim/net.test.ts` (5): `setNet`; the plunder window waits for ever in Solo and decides after 20 s with the LAN rules; a wave plan: Solo waits, LAN fights AUTO after 10 s; a ransom demand: Solo waits, LAN refuses after 15 s and nothing is paid; an answer in time stops the timer. `view/boardingUi.test.ts`: the countdown in the window title.
- Headless Chrome, phone 844 x 390, `?net`: the world runs while paused; the window counts down and decides by itself (prize sent); the boarding screen counts down and the wave comes AUTO; a sunk ship gets a new sloop in port after 30 s.
- 1137 tests. Two 90-min arenas, 30 bots (5150, 777): warnings 0, 68 / 76 wins, the same as MP 1 (no LAN rules in the arena).

## Limits (first version)

- A phone held upright still stops the screen (the turn-device card); in MP-3 the host runs the sea anyway.
- The respawn is asked by the screen; the host takes it over in MP-3. No gold penalty for a loss yet.
- END GAME from the pause window still ends your battle on this screen.
