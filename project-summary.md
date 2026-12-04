# Naval-Battles — project instructions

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

## Status (3 Dec 2026, version `M4 10`, 810 tests)
- **Done:** M0–M3, M2b, M4b "Eyes at Sea", M3b "Caribbean Sea", **M3c "Cuba and the Caymans"** by its criterion (8 ports, traffic to all ports, lighthouses, pirate haven, 23 fishing villages; 3ad breastworks `gunWorks` 0/1/2 and Port Royal `outpost` with barracks and `extraPiers`). Still owed: the developer's browser check of 3ad/3ae and a 4 h arena (done at the end of M4).
- **M4 "Boarding and Capture" in progress.** Plan: `docs/m4-plan-en.md` / `docs/m4-plan-ru.md` (steps M4-1 surrender, M4-2 boarding, M4-3 prizes, M4-4 player UI + take ship, M4-5 lifeboats D84 + tuning; decisions D92–D95 **confirmed** 2 Dec; no player "strike colours" key and no keeping the old ship for now).
- **M4 1 (done):** `sim/surrender.ts`, `data/boarding.json` (`SURRENDER`): bots strike after losing men (0 at 40% crew → 1 at 20%, factors), hopeless traders strike to a black flag within 300 m; struck = sails down, no fire, white flag (`FLAGS.struck`), re-hoist after 90 s with no captor within 500 m. Arena 90 min: 17 strikes, wins 21 (struck ships are not sunk until boarding exists), warnings 0. Log `docs/dev-log-m4-1(-ru).md`.
- **M4 2 (done):** `sim/boarding.ts`: command `board` (hull gap ≤ 15 m, ≤ 5 m/s), locked pair, 2 s rounds (power = men × skills × roll, defender × 1.1, k 0.12), capture or repelled (30 s wait); plunder gold (`goldOf`) + cargo (`holdT`), D64 5% join; prize scuttled for now. Bots: `wantsToBoard` / `boardApproach` (struck enemies; pirates also slow weak ones). `tools/boarding_table.py`. Arena 90 min: 18 captures, warnings 0; cargo plunder 0 t because traders jettison early (tune in M4-5).
- **M4 3 (done):** `sim/prize.ts` (`PRIZE`): bot rule prize / release / sink; prize = full sailing crew, captor's flag and team, sails to a port, sold for half `valueGold`, lost after 15 min, can be retaken; `canBoard` never own team; arena counts a capture as a win and respawns the ship when the voyage ends. Cargo you can see: crates by the flag (`view/cargoLook.ts`), barrels and crates on the water; traders throw cargo only within 450 m, 30% at a time, every 45 s at most. H screen: game counters + per-ship state (`view/m4Status.ts`); (+) table: columns C and GOLD, rows fit the screen (`fitRows`). Arena 90 min: 29 captures, 26 prizes, 9 sold, 8 retaken, warnings 0.
- **M4 10 (done, 4 Dec):** defender strikes in a boarding only with fewer men (`boardStrikeRatio`), bold pirates at 0.9 x crew, class factor brigantine / frigate 0.7; log splits strikes at sea / in a boarding; arena 90 min 3 seeds: 19 of 139 boardings repelled, warnings 0. ARENA RESULTS = podium + scrollable table (`RESULT_COLUMNS`, `clampScroll`, `scrollThumb`); waving flags (`flagWave`) and taller head in the plunder window; phone: roster below the top buttons, toasts at the bottom (`wrapWords`), `G n SHIP~m`; N key removed (M + click); toasts MEN RESCUED and PRIZE SOLD. User decisions 4 Dec: M4c yes (sides first), slaves -> captives, port rule unchanged (only renegades in safe water). Proposal D98 (messages window, chart zoom, phone redesign): `docs/ui-proposal-mobile-messages-*.md`. Log `docs/dev-log-m4-10(-ru).md`.
- **M4 9 (done, 4 Dec):** `surrender.classFactor` (caravel 0.35), bold pirates (`botBoldRatio` 1.2, `botBoldShare` 0.5, `isBoldPair`) board sound targets so some boardings are repelled. Arena 90 min seeds 5150 / 7 / 99: caravel strikes 55-67% of lost fights, fluyt 45-67%, repelled 4 of 106; sloops and brigantines now strike 35-100% (to tune). Log `docs/dev-log-m4-9(-ru).md`.
- **M4 8 (done, 3 Dec):** the log summary has `lost fights <class>: sunk + taken, struck %`. 4 h arena seed 5150: warnings 0, 67 captures, 0 repelled, traders struck 64% of lost fights (fluyt 39%, caravel 82%), warships 0-29%, 26 prizes sold. Open for M4 to count as closed: your yes/no on tuning (caravel strike rate, repelled boardings by bots). Fold of plan v0.7 is `docs/plan-update-m4-en/ru.md` (until merged). Log `docs/dev-log-m4-8(-ru).md`.
- **M4 7 (done, 3 Dec):** sold prize shows the port flag everywhere (`renewSold` rewrites contacts, clears `renegade`); prize shelling penalty (`prizeOf.shelled`, `notePrizeHits`, `prizeSaleGold`: 2 own hits free per 10 s, -10% each more); sink choice salvages 5% value + 1% crew (`salvage`, event `salvage`); `boarding.json` `prize` has `ownHits*`, `salvage*`; Solo has 6-8 bots (`world.json` enemiesMin/Max, spawn 900-2600 m); toasts 10 s + BOARDING WON! after the window; line `GOLD n  SHIP ~m` (`view/purse.ts`, Roster); chaser diamonds only with a foe in arc (`foeInChaserArc`, `view.json` `chaserMarker*`); chart click sets route on a computer; bigger lifeboat; wreath / flags / final screen spacing. Arena 90 min seeds 5150 and 7: warnings 0. Open for the user: lifeboat rescue by bots (proposal in the log). Log `docs/dev-log-m4-7(-ru).md`.
- **M4 6b (done, 3 Dec):** pirates board a hurt trader (hull <= 60%) or a slow one within 320 m instead of shooting it to pieces (`wantsToBoard`, `boarding.json` `botTraderRangeM` / `botTraderHullShare`). Seed 7: captures 24 vs 12 before; seed 5150 is noisy. Log `docs/dev-log-m4-6b(-ru).md`.
- **M4 6 (done, 3 Dec):** arena bots answer fire (`noteHits`, `hitBy`, retaliation bonus; a bot waiting for a berth turns on its shooter), boarding toast near your ship (`boardingToast`), stern chasers for the player (Backspace / Shift+Space, touch button S, landing diamond), ship speeds option (Y; Solo names and Arena names), pinch zoom (`view/pinch.ts`), map key M and sound key O. Arena 90 min: warnings 0. Log `docs/dev-log-m4-6(-ru).md`. Proposals awaiting the user: D97 Solo sides (`docs/world-ideas-solo-scenarios-*`) and the Solo roadmap with an M4c milestone (`docs/solo-roadmap-*`).
- **M4 5 (done, 3 Dec):** lifeboats D84 first version (`sim/lifeboat.ts`, `boarding.json` `lifeboat`; 5% of a sunk crew row away, a ship within 30 m takes them aboard; bots do not seek boats yet). Arena 90 min: warnings 0, 37 strikes, 34 captures, 0 repelled, 11 prizes sold, 12 boats. Strike tuning not done blindly (log shows no strikes per lost fight). Log `docs/dev-log-m4-5(-ru).md`.
- **M4 4b (done, 3 Dec):** plunder window redone (rows 34 px, winner flag in a laurel wreath, title, loser flag crossed), detail message with OK after the choice (`choiceNote`), sold prizes live on under the port owner in Solo (`renewSold`), taking a prize sells the old ship for half (`oldShipSold`), final screens show boardings / plunder / prizes (Solo banner, Arena rows and pause table), arena rating +0.5 per prize sold. Arena 90 min seed 5150: 0 warnings. Proposed D97 (Solo sides Pirate / Renegade / Navy): `docs/world-ideas-solo-scenarios-en/ru.md`, waits for the user's confirmation (D37). Log: `docs/dev-log-m4-4b(-ru).md`.
- **M4 4 (done):** the player boards: key G / BOARD button (hint CLOSE IN / SLOW DOWN / G: BOARD), fight bar and ropes, plunder window after a capture (1 take the ship, 2 prize, 3 sink, 4 release; the sea waits), `take` = the player ship keeps id 1 and swaps bodies with the prize (`takeShip`; the old hull sinks, `abandoned`), `world.playerId` (command `setPlayer`), `world.prizeWindow`, Solo goal counts a taken ship, prizes are no foes, defeat banner "Taken by". Files `sim/prize.ts`, `view/boardingUi.ts`, `scenes/BoardingUi.ts`, dev log `docs/dev-log-m4-4*.md`.
- **Next (after M4-7 test):** user confirms the Solo roadmap / M4c; close M4: your browser test (PC / iPad / iPhone), strike tuning (traders 40-60% of lost fights, warships 10-25%; needs a per-fight counter in the log), 4 h arena, fold the plan v0.7 (4.7, M4 checklist, D92-D97); decide D97 (Solo sides) first.
- **Idea D96 (parked, D37):** boarding party size, veterans, landing places (2–3 groups), PvP: `docs/world-ideas-m4-boarding-*.md`.
- **Parked (D37):** `docs/world-ideas-*.md`: 2.5 s pause to change shot, day/night and weather, sweeps D81, port life D85, quest board, silver fleet, phone screen pass, VMG tacking, frigate balance pass before R2, split `bot.ts`, ice NE, solid quay ships, Solo delivery mode. Old M3 open items: random speed factor, crew fatigue, gun wear in accuracy, headless bot scenarios in Vitest, `tools/validate_data.py`.
- Plan: `docs/naval-game-plan-v0.7-*.md` (+ `docs/plan-update-3ac-*.md` until folded in); log: `docs/dev-log-*.md`; ideas: `docs/world-ideas-*.md`.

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
- Test every change before delivery: Vitest, build, `build:test`, headless arena: **rebuild the bundle first** (`npx vite build --config vite.headless.config.ts`), then `node .headless/arena.js --minutes 90 --runs 1 --seed 5150 --port 0 --dir <dir>` in the background (an old bundle silently runs old code). The headless browser cannot render the game: the developer checks visuals.
- Update plan (EN+RU), dev log (EN+RU) and this summary after each step.
