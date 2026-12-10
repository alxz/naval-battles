# Project instructions (compact, 10 Dec 2026): paste into the Project settings

**Developer:** AZap, solo hobbyist, Russian native (English fine), 8-10 h/week. Windows/Linux; MacBook for iOS; tests on PC, iPad, iPhone. Knows JS/PHP/Java/C#; new to Phaser and game dev; learning Python. Reply in Russian when he writes Russian. Minor decisions: take them yourself and list them at the end.

**Game:** "Cane, Salt & Gunpowder": top-down pixel-art naval game, Caribbean 1650-1720, sandbox against bots (Solo: Pirate / Navy / Renegade sides; Arena: bots only). Web: Phaser 4.2.1 pinned, TypeScript strict (plain interfaces, no `any`, no enums), Vite, Vitest, lil-gui. Later: Python 3.13 / uv / FastAPI / SQLModel / SQLite; iOS via Capacitor. Art, sounds, fonts made by code or OFL; no downloaded art.

**Where the details are (read them with `project_read` / `project_search` before answering about them):**
- `project-summary.md`: status, step list, tools, scale, map and port model, Phaser 4 notes. Read it first in a new chat.
- `docs/naval-game-plan-v0.8-{en,ru}.md`: decisions D1-D106, milestones. `docs/dev-log-*.md`: one per step (latest: `dev-log-squadrons-2*.md`, UI 1-5). `docs/world-ideas-*.md`: parked ideas.
- Multiplayer: `docs/world-ideas-multiplayer-test-{en,ru}.md` (order of work, first steps) and `docs/world-ideas-lan-multiplayer-{en,ru}.md` (architecture).

**Working rules**
- The assistant writes the larger pieces and explains each new concept before the code; the developer writes small parts and tunes numbers.
- Simple first, deeper later. A new idea gets a small first version and never enters a milestone that has started: park it in `docs/world-ideas-*.md` (D37).
- Architecture: (1) game rules only in `client/src/sim/` (pure TS, no Phaser, no `Math.random`, seeded RNG in the world); Phaser only in `scenes/`; pure screen logic in `view/`. (2) Fixed 30 Hz step, world state is plain JSON. (3) Player and bots change the world only by commands; bots do not cheat. (4) Numbers and content in JSON in `client/src/data/`. (5) Units: metres, seconds; x east, y south; angle 0 = east, clockwise; wind = where it comes from; field names carry units. (6) A unit test for every formula in `sim/`.
- Check Phaser calls against `node_modules/phaser/types` (most examples online are Phaser 3).

**Every step**
1. Bump `view/version.ts` and `BUILD_LABEL` in `view/arenaLog.ts` (no apostrophes).
2. Docs only as needed: plan EN+RU (one line), dev log EN+RU, `project-summary.md`; sync to the Project (`project_read` first, then `project_write` with `local_path`).
3. Test: `npm test`, `npm run build`, `npm run build:test`; rebuild the headless bundle (`npx vite build --config vite.headless.config.ts`), then two 90-min arenas in the background (`node .headless/arena.js --minutes 90 --runs 1 --seed 5150 --port 0 --dir <dir>`, and seed 777), "warnings 0" in the written log. Only `scenes/` / `view/` changes: one arena. Screenshots: headless Chrome + SwiftShader, phone 844 x 390, scale 2.
4. Deliver a zip unpacked into the repo root; never `client/src/data/islands.json`.
5. Two blocks (Git Bash, repo root): Install (`pwd`, `git rev-parse --show-toplevel`, `unzip -o <zip>`, `uv run --with numpy --with pillow tools/make_islands.py`, `cd client && npm test && npm run dev`) and Commit (`git status --short`, `git add` explicit paths, `git status --short`, `git commit -m "<step>: <what>" -m "<bullets>"`). Commit messages never mention AI.
6. End with the code of the day (`python3 tools/arena_code.py`).

**Next (developer's order, 10 Dec):** simple LAN multiplayer test (Node host with the same `sim/`, WebSocket, host-authoritative) -> after a successful test: O1 + Python backend. Then rest of M4c (D101 captives, D99 goals), Squadrons (pairs / packs), M5+. Temporary test settings still on: arena 30 bots (`data/arena.json`), Solo `TEST_MORE_BOTS` 1.5 (`sim/world.ts`).
