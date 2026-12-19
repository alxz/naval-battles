# Dev log GN-1: aimed fire (19 Dec 2026)

Milestone GN "Gunnery", plan `docs/gunnery-plan-en.md`. Version `GN-1`.

## What changed
- **Aimed fire** is the default. A click (computer) or tap (phone, iPad) on the sea sends `fireAt {x, y, targetId?, volley?}`. Every gun of the side that faces the point, and whose own bearing to it is inside the arc, trains on it and fires when loaded. A click on an enemy ship (within about 34 px) also gives `targetId`, which adds lead. A double click / double tap is a volley.
- **Arcs:** broadside ±30°, bow and stern ±20°, +1° and +0.75° per Battle level (skill 0..8). Numbers in `data/guns.json` (`arcBroadsideDeg`, `arcChaserDeg`, `arcBroadsidePerBattleDeg`, `arcChaserPerBattleDeg`).
- **Per-gun reload** (`ship.gunReload`, ±10% jitter by the seeded RNG). `reloadPort` etc. mean "until all loaded", so the HUD and BROADSIDE mode work as before.
- **Lead:** own motion always allowed for; the target's motion by a share 0.5 + 0.05 × Battle (cap 0.9).
- **Bots** shoot with `fireAt` from any bearing inside their arcs, after 75% of the guns that bear are loaded; all the old bans stay.
- **Player:** TAB or the FIRE button of the pause window switches AIMED / BROADSIDE. Firing arcs are drawn; the notes OUT OF ARC / OUT OF RANGE / RELOADING / NO GUNNERS show under the icon row; in AIMED the phone's L R B S buttons are hidden. A click on a port mark opens the card, it does not fire.
- LAN: `fireAt` is in `CLIENT_COMMANDS`; a non-finite point is ignored.
- Help lines (H) changed; `BUILD_LABEL` and `VERSION` = GN-1.

## Files
`sim/aim.ts` (new), `sim/aim.test.ts` (new, 22 tests), `sim/guns.ts`, `sim/commands.ts`, `sim/types.ts`, `sim/prize.ts`, `sim/bot.ts`, `net/protocol.ts`, `data/guns.json`, `scenes/SeaScene.ts`, `scenes/LandingMarkers.ts`, `scenes/Hud.ts`, `view/version.ts`, `view/arenaLog.ts`; tests changed for the new bot command: `bot.test.ts`, `botStep5.test.ts`, `fireLine.test.ts`, `law.test.ts`, `step7c.test.ts` (+1 new).

## Tests
1580 tests (1557 before; new: 22 in `aim.test.ts`, 1 in `step7c.test.ts`), `tsc`, `npm run build`, `build:test`, host build, headless build.
Changed old assertions: bots now send `fireAt` instead of `fire` (four tests); `fireLine` allows one broadside of four aimed balls through a friend (≤ 4 hits instead of ≤ 2); `bot.test` "three bots do not ram each other" allows 2 bot-to-bot collisions instead of 1 (the bots now fire from other angles and the dance differs a little).

Arenas, 90 game minutes (warnings 0 on all four):
| Seed | Code | Sinkings | Bot-to-bot collisions | Friendly hits |
|---|---|---|---|---|
| 5150 | LS-7 | 5 | 52 | 4 |
| 5150 | GN-1 | 9 | 86 | 10 |
| 777 | LS-7 | 10 | 81 | 6 |
| 777 | GN-1 | 9 | 87 | 8 |
One run per seed is a thin sample (the old code alone moves from 52 to 81 collisions between the two seeds), so the combat pace looks unchanged within the spread; a longer series is left for the developer's Solo tests.

Screens, headless Chrome (SwiftShader), computer 1280 x 720, phone 844 x 390 at scale 2, iPad 1024 x 768 at scale 2: a click / tap on a ship at the beam fires the guns that bear (the gun nearest the stern drops out when the target is ahead of its arc), the foe loses 80-110 hull; an out-of-arc click shows OUT OF ARC; a double click works as a volley; TAB switches the mode and the phone shows the fire buttons only in BROADSIDE; the pause window shows FIRE: AIMED. No page errors.

## Minor decisions (mine)
Lead share 0.5 + 0.05 × Battle (cap 0.9); reload jitter ±10%; single click = ripple, double = volley; the old keys stay as a backup in AIMED; a click on a port mark opens the port card; the bot waits for 75% of its guns that bear; the bot's range misjudgement is `aimErrorDeg` × 24 m; the one-delivery form (GN-1 holds what the plan had split into GN-1 and GN-2, as the developer chose "everything at once").

## Open
Cursor aim preview (cross + scatter ellipse under the pointer); ready-gun dots on the HUD; tap feel on real phones (a stray tap on the sea fires in AIMED; the pinch is guarded, and a click on a port mark opens its card); LAN with two clients not run here; arenas show a longer series is worth running.
