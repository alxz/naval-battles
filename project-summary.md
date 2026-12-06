# Cane, Salt & Gunpowder (repo naval-battles) — project summary

## Developer and work style
- Solo hobby developer, Russian native (English fine), 8–10 h/week. Windows/Linux; MacBook for iOS; tests on PC, iPad, iPhone.
- Knows JS/PHP/Java/C#; new to Phaser and game dev; learning Python.
- The assistant writes the larger pieces and explains each new concept before the code; the developer writes small parts and tunes numbers.
- **Simple first, deeper later.** A new idea gets a small first version and never enters a milestone that has already started (D37 is how we handle new ideas).
- Reply in Russian when the developer writes Russian. Plan and dev log exist in EN and RU; update both together.

## The game
Top-down pixel-art naval game, Caribbean 1650–1720. Single-player sandbox against bots. Stage 1: the player is a **Pirate** (D29). Score = net gold gained + ships sunk/captured; manual saves in port, suspend at sea (D30).

## Tech (confirmed)
- Client: **Phaser 4.2.1 pinned** (D32), TypeScript strict (plain interfaces, no `any`, no enums), Vite, Vitest, lil-gui. Backend later: Python 3.13 via uv, FastAPI, SQLModel, SQLite (after the web alpha). iOS: web app, then Capacitor.
- Linux server (Ubuntu): `bash scripts/setup-linux.sh` once, then `bash scripts/run-linux.sh dev | preview | test | update | arena` (arena = headless bot arena, logs on port 4180). Test build for testers: `npm run build:test` → one HTML file in `client/dist-test/` (opens from disk, no tuning panel, version shown).
- Python tools (`uv run --with numpy --with pillow tools/<tool>.py`): `render_ship.py` (ships, 32 directions, D33), `make_islands.py` (islands), `build_map.py` (map, towns, guns, lighthouses; reads `tools/maps/caribbean.json` + mask `caribbean-mask.png`, writes `client/src/data/map.json`, `mapPicture.json`, `docs/art/map-preview.png`), `make_sounds.py`, `range_table.py`, `hit_table.py`.
- Art, sounds and fonts are made by code or are OFL fonts (Press Start 2P, Silkscreen). No downloaded art.

## Architecture rules
1. Game rules only in `client/src/sim/`: pure TS, no Phaser. Phaser only in `scenes/`; pure screen logic in `view/`.
2. Fixed 30 Hz step with interpolation; world state is plain JSON; seeded RNG in the world (never `Math.random` in `sim/`).
3. Player and bots change the world only by commands (`setRudder`, `setSails`, `setElevation`, `fire`, …). Bots do not cheat.
4. Numbers and content in JSON (`client/src/data/`).
5. Units: game metres, seconds; x east, y south; angle 0 = east, clockwise; wind = where it comes from; field names carry units (`headingRad`, `twaDeg`).
6. A unit test for every formula in `sim/`.

## Scale and display
1 px per game metre at zoom ×1 (ships ~2.4× real: sloop 36 m, D39 × 1.2); zoom 1 / 1.5 / 2 / 3 (keys, wheel), auto combat zoom up to × 1.5 (button to switch off), spyglass × 0.5; integer pixel scaling (logical height 400 computer/tablet, 240 phone). Text: pixel fonts at 8/16/24 px, resolution 1, `roundPixels`.

## Status (6 Dec 2026, version `M4e 5c`, 968 tests)
- **Title (D104, 5 Dec):** **Cane, Salt & Gunpowder**, by **AZap** (lexdev101@gmail.com), in `client/src/data/about.json`.
- **Now:** M4e "The face of the game" is done (M4e-1 .. M4e-5c); **M3c and M4 are closed** (4 h arenas 6 Dec), so release R2 "Skirmish" is reached. **Next, in the developer's order:** responsive windows (ARENA RESULTS, plunder window, PAUSED first) → M4c "Sides" (D97) with Solo goals (D99) and bounty / captives (D101) → Squadrons → M5+.
- **Done:** M0-M3, M2b, M4b, M3b; M3c built (8 ports, haven, lighthouses, villages); M4 built (M4-1 … M4-12: surrender D92, boarding D93, after capture D94, lifeboats D84, auction D100).
- **Owed:** bots rescue few lifeboats in some runs (4 h: 31-57 men picked up); the developer's browser check of 3ad / 3ae; the developer's device check of M4e-5b / 5c.
- **M4d steps (one line each; details in `docs/dev-log-m4d-*.md`):** 1 messages strip; 2 big messages window, sliding top panel, PC foes folded; 3 chart zoom, shot menu by long press, thin notched strips, folded goals; 4 bottom band MESSAGES / GOALS, rudder in the corners; 5 / 5b auction first version, bots rescue boats, `LifeboatView`; 6 double tap to fire; 7 aim 8% far, fire buttons only in contact, lifeboats 25% max 12; 8 audit fixes (shot button, guns return to the hand-set angle, no rescue while chasing, prize clock stops in port water, tablet keeps fire buttons); 8b rename; 9 auction 2 (`view/saleFade.ts`).
- **Audit of 3-4 Dec:** `docs/audit-2026-12-03-04-ru.md` (fixed in M4d-8 except the documents' items and B1: rescued enemy sailors still join the rescuer's crew until D101).
- **M4e approved 5 Dec:** `docs/m4e-plan-*.md` (sliders, the game's sprites half turned away, presets, AUTO, items free in port, arena code `WORD-DD`; wave style kept for now). **M4e-1 splash + HOW + arena code `WORD-DD` and M4e-2 boarding waves in `sim/` are done (`M4e 2`, `docs/dev-log-m4e-2.md`; arena shares 57-72 / 21-23 / 7-14 / 6-7 %). **M4e-2b (audit of the developer's test, `docs/dev-log-m4e-2b.md`):** the arena and the gear ask for the code of the day in every build (one right code opens both until the page is reloaded, `view/devUnlock.ts`, `scenes/CodeDialog.ts`); boarding v2 calibrated (`sim/boardingCalibration.test.ts`: equal crews about 15% captured, a clear edge 70-98%); no wave after a paid ransom; bar `WAVE n/4`; phone: a double tap on the open sea shows the fire buttons for 10 s, the next fires toward the tap. **M4e-3 (`docs/dev-log-m4e-3.md`):** your grapple in Solo opens the boarding screen (`scenes/BoardingScreen.ts`, pure `view/boardingLayout.ts`, `view/boardingPlan.ts`): the game's sprites half turned away, crews, officers, flags, sliders, STYLE, items, presets, AUTO, RANSOM, LEAVE, ATTACK!, wave animation, log; the sea stands still while it is open; lifeboats picked up by the hull (15 m) with a SLOW DOWN hint; the player's own command events now reach the log. **M4e-4 (`docs/dev-log-m4e-4.md`):** the same screen in defence mode when a bot grapples you (LINE 1 / LINE 2 / SNIPERS / CUTTERS, NETS, HOLD!), their ransom demand as a PAY / REFUSE card, OFFER a ransom (`botAcceptsOffer`), STRIKE with a second tap (`boardYield`); the defeat banner waits for CONTINUE. Next step: M4e-5 (animation, sound, veterancy, phone pass, 4 h arena).** `tools/arena_code.py` prints today's code; only the headless arena needs none; `?nosplash` skips the title in the dev build.
- **M4e-5a (6 Dec, `docs/dev-log-m4e-5a.md`):** boarding-screen text always fits its box (`text(..., maxW)` tries shorter wordings, steps down, cuts last); 21 coloured pictograms (`view/boardingIcons.ts`) with the player's choice of icons and words / icons / words (`view/labelMode.ts`, button `I+A`); text snaps to whole pixels (`snap()` in `scenes/text.ts`), ship-bar height no longer follows the heading; boarding sounds; WAVE log lines with styles. 
- **M4e-5b (6 Dec, `docs/dev-log-m4e-5b.md`):** your test of 5a: taking a prize as your ship sends the old one to port as your prize when you keep the new ship's sail crew after a prize crew (`oldShipPlan`, `sim/prize.ts`), else it is scuttled (`OLD SHIP:` log lines; the -2 "nobody" is no longer named as shore guns); your prizes green on the chart / minimap (`Sighting.friend`) and they do not hold the time back; time x2 / x4 slows at 450 m (`view.json soloSlowRangeM`). Boarding screen: the bigger ship sets the scale and fills the scene, both 1.5 x wider (`WIDEN`), deck points measured on the pictures (`deckPoint` from the picture box), flags on staffs apart, crews by nation (`FIGURE_ROWS`: pirates 4 clothes, Spanish morion and breastplate, sailors, officers in black and gold), nets, debris after wave 1, flashes / grenades / smoke drifting with the real wind, BOARDED! on a red header blinking yellow, a sound button, the log after the fight, a tip on every control (`view/boardingTips.ts`: mouse rest 1 s, long press 0.55 s; buttons act on release). Your game read as a log and ideas for bots and Solo: `docs/world-ideas-solo-test-2026-12-06-*.md` (parked).
- **M4e-5c (6 Dec, `docs/dev-log-m4e-5c.md`):** phone pass: binoculars (`icon-spyglass` redrawn) at the right edge above the gun strip, no frame (`touchButtonRects.zoom`; the strip starts lower on a phone); the gear a top-panel button (`TuningPanel.useGearButton` / `openFromButton`); no touch guns panel; cannon icons on L / R / B / S (`icon-cannon-*`, seconds over a faint gun while reloading); pinch = wheel (`wheelAction`, spyglass past the widest zoom), `PINCH_RATIO` 1.2, iOS `gesture*` events blocked in `main.ts`, two fingers reset the double tap; splash shows `TurnDevice` in portrait and relayouts (unused title line emptied). Veterancy: `birthVeterancy` by gunnery (warships 0.4, traders 0.15 max, no new random draw), `gainVeterancy` +0.05 for a fought boarding won, `linePower` x (1 + 0.2 vet); kept when you take a ship; `vet` in the skills log line. Sounds musket / steel / roar (`tools/make_sounds.py`, old files unchanged; `Sounds.playUi`, `BoardingScreenHost.sfx`). Pause table without the class column, tighter on a low screen. Surrender `classFactor` brigantine / frigate 0.15 (24% of their lost fights). 4 h arenas 5150 / 777: 0 warnings.
- **Parked (D37):** `docs/world-ideas-*.md` (newest: `world-ideas-solo-test-2026-12-06-*.md`: bot weaknesses B1-B5 and 8 Solo ideas): D96 boarding parties, D81 sweeps, D85 port life, day/night and weather, quest board, silver fleet, VMG tacking, split `bot.ts` (with M4c), ice NE, solid quay ships, Solo delivery mode; old M3 items (random speed factor, crew fatigue, gun wear in accuracy, `tools/validate_data.py`).
- **Documents:** plan `docs/naval-game-plan-v0.8-*.md` (D1-D101; v0.7 and the `plan-update-*` files are folded in); dev logs `docs/dev-log-*.md`; ideas `docs/world-ideas-*.md`.
- **Visual checks:** headless Chrome renders the game with `--use-gl=swiftshader --enable-unsafe-swiftshader` (Playwright, `vite preview`); phone context 844 x 390, scale 2, touch. Ship sprites may 404 in preview: black squares, fine for layout checks.

## Map and port model (for editing ports)
- Port keys in `tools/maps/caribbean.json`: `px` (anchorage = centre of the 255 m safe circle; the builder moves it to open water), `owner`, `town` (large / medium / small), `townPx` (fix the town where it is when `px` moves), `anchorClearM`, `towM`, `gunRingM`, `gunsPx` (hand-set guns, `[x, y]` aimed away, `[x, y, 1]` aimed at the anchorage; snapped to land; the first gun carries the fort), `extraGunsPx` (extra gun aimed at the anchorage), `gunWorks` (per gun: 0 earth bank, 1 sandbag/stone ring, 2 mighty stone ring), `outpost` (`{gun, barracks}`: barracks and a small pier by that gun), `market` (±1: side of a market square with a road), `hall` (±1: hall and nobles on that side, medium towns), `fields`, `clearM` (forest cleared round the town), `haven`, `harbourM`, `fort`, `moat`. Top level: `lighthouses`, `villages` (`island` + `side` n/s, or `atPx`).
- Law: safe water 255 m (`DAMAGE.port.safeRange`); shore guns fire at offenders within ~450 m; the pier's sea end must stay inside the safe circle. Route stops at ports count as reached inside `portArriveM` 150 m.
- After changing the map: `build_map.py`, `make_islands.py`, `npm test` (map tests check ports, ways in, towns inland).

## Phaser 4 notes
- Check calls against `node_modules/phaser/types` (most examples are Phaser 3). No `Geom.Point`; `fillPoints` needs `Math.Vector2`.
- Keep text above sprites (a Text right after a Graphics broke the next sprite); draw static shapes once into textures.
- Hit flash: `setTint(0xffffff).setTintMode(Phaser.TintModes.FILL)`.
- Touch: `addPointer`, CSS `touch-action: none`; iOS audio starts after the first tap.
- Automated key tests hold a key ~80 ms. Dev build exposes `window.naval` for headless tests.
- Speed: `setColor` / `setStyle` redraw a Text and re-upload its texture even with the same value: use `paint()` (scenes/text.ts). A Graphics is re-triangulated every frame: draw static shapes once (texture, or draw once and move with setPosition / setRotation). Never read `offsetWidth` and similar layout values every frame.

## How to help
- Work on the current milestone only; say so if a request conflicts with a confirmed decision.
- Zips never contain `client/src/data/islands.json` (the developer's copy differs); island pictures and the port's anchorage come from running `make_islands.py` (before `npm test`).
- **Install block in every delivery** (Git Bash on Windows, repo root; the tools have no pyproject, so `--with` is required every time):
  ```
  pwd
  git rev-parse --show-toplevel
  unzip -o <zip>
  uv run --with numpy --with pillow tools/make_islands.py
  cd client && npm test && npm run dev
  ```
- **Commit block in every delivery** (the developer commits by hand; never leave it out): `git status --short`, then `git add` with explicit paths (folders `client/src/sim`, `client/src/view`, `client/src/scenes`, the changed files of `client/src/data/`, `docs`, `project-summary.md`, `tools/...`; never `client/src/data/islands.json`), `git status --short`, `git commit -m "<step>: <what>" -m "<bullets>"`; say what to change when earlier steps are still uncommitted. `mkdir -p` first for new folders.
- Deliver larger changes as a zip unpacked into the repo root; the developer runs `npm test`, `npm run dev`, then commits (explicit `git add` paths after `pwd` and `git rev-parse --show-toplevel`; `mkdir -p` for new folders).
- Test every change before delivery: Vitest, build, `build:test`, headless arena: **rebuild the bundle first** (`npx vite build --config vite.headless.config.ts`), then `node .headless/arena.js --minutes 90 --runs 1 --seed 5150 --port 0 --dir <dir>` in the background (an old bundle silently runs old code). Headless Chrome with SwiftShader renders the game for layout screenshots; the developer still checks the look on real devices.
- Update plan (EN+RU), dev log (EN+RU) and this summary after each step.
