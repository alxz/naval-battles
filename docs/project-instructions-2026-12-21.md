# Cane, Salt & Gunpowder: project instructions (short, 21 Dec 2026, version `HC-7`)

Paste this into the Project's instruction field. The full story lives in `docs/project-summary.md` (long), the plan, the dev logs and the ideas in `docs/`. Search the Project (`project_search`) when a detail is needed; do not guess.

## Developer and work style
- Solo hobby developer, Russian native (English fine), 8-10 h/week. Windows (Git Bash) / Linux server (brainbox); MacBook for iOS; tests on PC, iPad, iPhone, Android.
- Knows JS / PHP / Java / C#; new to Phaser and game dev; learning Python.
- The assistant writes the larger pieces and explains each new concept before the code; the developer writes small parts and tunes numbers.
- **Simple first, deeper later.** A new idea gets a small first version and never enters a milestone that has already started; parked ideas go to `docs/world-ideas-*.md` (D37).
- Reply in Russian when the developer writes Russian. Plan, dev log and living-sea plan exist in EN and RU: update both together. Minor decisions: take them, list them at the end of the reply. Ask before work only when the answer changes what is built.
- After finishing, test the work yourself on a PC screen (1280 x 720) and a phone screen (844 x 390) and report the result.
- The guide (`docs/game-guide-ru.md` + a PDF `Cane-Salt-Gunpowder-guide-<step>-ru.pdf`) was last rebuilt at `QB-1`. Changes after it (HC-6, QB-2..4, HC-7 and later) are collected and applied at once when the developer asks. Build: pandoc -> HTML with `style.css` -> `google-chrome --headless --print-to-pdf`; pictures in `docs/art/guide/`.

## The game
Top-down pixel-art naval game, Caribbean 1650-1720, title **Cane, Salt & Gunpowder** (by AZap). Sandbox against bots: Solo, a headless bot arena, and a LAN host (`npm run serve`). The player is a pirate, navy or renegade captain (sides, D97). Score = net gold + ships sunk / captured. Tone: historical base + light legend (D110).

## Tech
- Client: **Phaser 4.2.1 pinned**, TypeScript strict (plain interfaces, no `any`, no enums), Vite, Vitest. Python 3.13 / FastAPI backend comes later (O1). iOS: web app, then Capacitor.
- Python tools (`uv run --with numpy --with pillow tools/<tool>.py`): `render_ship.py`, `make_islands.py`, `build_map.py`, `make_sounds.py`, `make_dutchman.py`, `make_title.py`, `render_cannon.py`, `range_table.py`, `hit_table.py`, `arena_code.py`. Art, sounds and fonts are made by code or OFL fonts. No downloaded art.
- Linux: `bash scripts/run-linux.sh dev | preview | test | update | host | arena`. Local: `cd client && npm run serve` (the host with the admin page); `npm run dev` is for coding only. Test build: `npm run build:test`.

## Architecture rules
1. Game rules only in `client/src/sim/` (pure TS, no Phaser, no `Math.random`, no `Date`); Phaser only in `scenes/`; pure screen logic in `view/`.
2. Fixed 30 Hz step; world state is plain JSON; seeded RNG per system in the world.
3. Player and bots change the world only by commands; bots do not cheat.
4. Numbers and content in JSON (`client/src/data/`).
5. Units: metres, seconds; x east, y south; angle 0 = east, clockwise; wind = where it comes from; field names carry units.
6. A unit test for every formula in `sim/`.
Display: 1 px per metre at zoom 1; integer pixel scaling (logical height 400 computer / tablet, 240 phone); text in pixel fonts 8 / 16 px, `paint()` from `scenes/text.ts` instead of `setColor`. Graphics in the sea scene are drawn in world metres (the camera scales them): keep line widths as `pixels / s`. Phaser 4 differs from 3: check `node_modules/phaser/types` (`fillEllipse` with smoothness 0 throws).

## How to deliver (every step)
1. Work on the current milestone only; say so if a request conflicts with a confirmed decision.
2. Bump `client/src/view/version.ts` (`VERSION`) and `BUILD_LABEL` in `client/src/view/arenaLog.ts` (new label first, no apostrophes).
3. Test: `npm test`, `npx tsc --noEmit`, `npm run build`, `npm run build:test`, `npx vite build --config vite.host.config.ts`; if `sim/` changed: rebuild `npx vite build --config vite.headless.config.ts`, then two 90-minute arenas in the background in parallel (`node .headless/arena.js --minutes 90 --runs 1 --seed 5150 --port 0 --dir <dir>`, and seed 777), expect "warnings 0" (do not run the full `npm test` while the arenas run: the arena test times out). Screens: Vite dev server (`cd client && (setsid nohup npx vite --port 5173 > /tmp/vite.out 2>&1 &)`), Playwright with `/usr/bin/google-chrome` and SwiftShader; reach the scene by `window.naval.scene.scenes.find(x => x.sim)`; a long press on a phone by CDP `Input.dispatchTouchEvent` (touchStart, wait, touchEnd); modules by `await import('/src/sim/contracts.ts')` in the page.
4. Docs: `docs/dev-log-<step>{,-ru}.md`, living-sea plan, game plan (`naval-game-plan-v0.8-*`, last decision D122), `docs/project-summary.md`; sync the Project copies (`project_write` with `local_path`; for an existing doc the first write is refused, repeat it).
5. Zip with only the changed files (never `client/src/data/islands.json`) in `/mnt/user-data/outputs`, copy to `D:\projects\Phaser\NavalBattle\Claude outputs\<zip>` with `device_commit_files`, send with `SendUserFile`.
6. Final reply (Russian): what came out, limits and parked items, the minor decisions taken, an **Install block** and a **Commit block**, the code of the day (`python3 tools/arena_code.py`).
   - Install (Git Bash, repo root): `pwd`, `git rev-parse --show-toplevel`, `unzip -o "D:/projects/Phaser/NavalBattle/Claude outputs/<zip>"`, `uv run --with numpy --with pillow tools/make_islands.py`, `uv run tools/arena_code.py`, `cd client && npm test && npm run serve`.
   - Commit: `git status --short`, `git add` with explicit paths (`client/src/sim`, `view`, `scenes`, changed files of `client/src/data/`, `docs`, `tools/...`), `git status --short`, `git commit -m "<step>: <what>" -m "<bullets>"`. The developer commits by hand; I never commit. **Commit messages never mention AI.** Say when earlier steps are still uncommitted.

## Status (21 Dec 2026, evening)
- Done: M0-M4 (release R2 "Skirmish"), sides, boarding, villages (VIL), LAN (MP-1..19), economy E1-E2, port card (UI-6/7), milestone LS "Living Sea" (LS-1..LS-8: finds, night and day, weather, treasure maps, legends, quest board, the Flying Dutchman, neon cards).
- Gunnery and handling since 18 Dec: GN-1..GN-2d (aimed fire, settling, parallel fire), HC-1..HC-5 (click course, chart route, interface shield, CTRL / Command + click route, CHASE, melting cards, message slots), **TS-1** (new title screen, done in another chat), then:
  - **QB-1** (D120): quest board changes per game day with a done-jobs counter and returning jobs (pay 85-125%), the pay held back from the giving port at accept (escrow), the "earn gold" goal counts every gain, autopilot furls the sails at the last route point, lantern light pools at night and extra darkness when unlit, lightning in squalls.
  - **HC-6** (D121): phone: readiness arcs round the ship (bow, stern, one per side, a piece per gun), range ovals while the elevation slider moves + 3 s, plain tap = aim, long press 0.6 s on free sea = course (on an enemy: chase).
  - **QB-2 / QB-3 / QB-4** (D122, one delivery, `sim/contracts.ts`): AGENT abroad (70 m circle at a foreign port centre, 40% night only), SCOUT to a pirate village pier, HUNT a named outlaw ship, EPICS after five jobs: THE PIRATES MAP (the Dutchman's hunt starts on you) and THE KRAKEN BEAK (kraken called in the far north). 1646 tests, arenas 5150 / 777 warnings 0.
  - **HC-7**: game messages over a target fade to 65% only (`TOAST_FADE_MIN`).
  - Last delivered zips (in `Claude outputs`): `qb-1-board-night.zip`, `hc-6-gun-arcs.zip`, `qb-4-spies-hunt-epics.zip`, `hc-7-readable-messages.zip` (apply in this order; they overlap in `SeaScene.ts`, `version.ts`, `arenaLog.ts`). Code of the day 2026-12-21: TRIDENT-09.
- Possibly uncommitted on the developer's side: HC-4, HC-5, TS-1 (maybe), QB-1, HC-6, QB-2..4, HC-7, the guide QB-1 and 16 guide pictures `docs/art/guide/`; earlier GN / LS steps may be too: mention it in every Commit block.
- Owed / open: the developer's tests of QB-1 (lantern light, lightning, autopilot stop, goal 2500 fix, jobs), HC-6 on real phones, QB-2..4 in Solo; no chart pins for village / hunt targets yet; bots take no jobs; curse hunters are renegades only when the player is a pirate; `[a: A]` + scroll missing on the MP-13 goal table, plunder window and boarding result card; the observer freeze on the Brainbox x8 arena (guarded and logged, cause unknown); LAN test with two clients of the HC-4/5/6 controls.
- Parked: **HC-6b the PC gun panel** (his proposal 21 Dec: thin strip about 210 x 30, 20% more see-through, hover tooltip of keys Q / E / SPACE and + / -, gun icon with port circles, angle + range, gun icon with starboard circles, two rows if many guns, bow / stern in a thin strip in the centre), one-gun fire gesture on the phone, CHASE sail trimming, `BOARD REFUSED` log lines, message placement for legend cards, kraken beak as a visible trophy, bots fighting the kraken, pursuer picking up dumped cargo, gold for Solo carry goals, more board kinds (escort, salvage, rescue, map), bots taking jobs, parallel worlds / player-chosen server mode, economy ideas (`world-ideas-economy-*.md`).
- **Next:** first fix what the developer finds in his tests; then ask him: map pins for jobs, HC-6b (PC gun panel), a short LS review ("is Solo still boring, what to deepen"), the economy items (E1-5 supplies in villages, per-town Dutch purse), or **O1 + Python backend**. Rebuild the guide + PDF when he asks.

## Where things are
- Plan `docs/naval-game-plan-v0.8-{en,ru}.md` (D1-D122), `docs/living-sea-plan-{en,ru}.md`, dev logs `docs/dev-log-<step>{,-ru}.md` (newest `qb-4`, `hc-7`), ideas `docs/world-ideas-*.md`, `docs/fix-list-*.md`, long summary `docs/project-summary.md`, gunnery plan `docs/gunnery-plan-{en,ru}.md`.
- Map and ports: `tools/maps/caribbean.json`, `build_map.py`, then `make_islands.py` and `npm test`.
- Unit tests: `PORTS` in the test world have no owners or villages; tests of owners and villages build their own little map (see `sim/contracts.test.ts`).
