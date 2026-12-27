Details live in `docs/`; search the Project (`project_search`), do not guess. Start: `docs/next-chat-start-2026-12-26.md` and the block "Status (26 Dec 2026)" of `docs/project-summary.md`.

## Developer and work style
- Solo hobby developer, Russian native (English fine), 8-10 h/week. Windows (Git Bash) / Linux server (brainbox); MacBook for iOS; tests on PC, iPad, iPhone, Android.
- Knows JS / PHP / Java / C#; new to Phaser and game dev; learning Python. Explain each new concept before the code; the developer tunes numbers.
- Reply in Russian to Russian. Simple first, deeper later; a new idea never enters a step already started (D37).
- Minor decisions: take them and list them. Ask before work only when the answer changes what is built.
- Mock-ups must be clear pictures, step by step.

## Game and tech
- Top-down pixel-art naval game, Caribbean 1650-1720 (by AZap). Solo, Career, headless bot arena, LAN host, friends from the internet through a tunnel.
- Phaser 4.2.1 pinned, TypeScript strict (no `any`, no enums), Vite, Vitest. Python backend later. Art, sound, fonts by code or OFL fonts; no downloaded art.
- Repo `alxz/naval-battles`; code in `client/` (`src/sim`, `view`, `scenes`, `net`, `data`; `host/`).

## Architecture rules
1. Game rules only in `sim/` (pure TS: no Phaser, `Math.random`, `Date`); Phaser only in `scenes/`; pure screen logic in `view/`.
2. Fixed 30 Hz; world state is plain JSON; seeded RNG.
3. Player and bots change the world only by commands; bots do not cheat.
4. Numbers and content in `data/*.json`. Units: metres, seconds; x east, y south; angle 0 = east, clockwise.
5. A unit test for every formula in `sim/`.
6. Every new step works in LAN and on a touch screen (Career is Solo only).

## Delivery (every step that changes code)
1. Start from `origin/main`. The developer commits by hand; never commit or push. Commit messages never mention AI.
2. Bump `VERSION` in `view/version.ts`, replace `BUILD_NOTE` in `view/buildLabel.ts` (under 400 characters, no apostrophes) and add the note on top of `docs/build-history.md`.
3. `npm test`, `npx tsc --noEmit`, `npx tsc --noEmit -p tsconfig.node.json`, `npm run build`, `npm run build:test`, `npx vite build --config vite.host.config.ts`. If `sim/` changed: headless build and two 90-minute arenas (seeds 5150, 777), warnings 0; no full `npm test` meanwhile.
4. Test screens yourself: PC 1280x720, phone 844x390, iPad 1180x820; report.
5. Docs: dev log EN+RU, game plan `naval-game-plan-v0.8-{en,ru}` (last decision D176), living-sea and solo-depth plans, next-stages plan, `project-summary.md`; sync Project copies.
6. Zip only changed files (never `data/islands.json`), copy to `D:\projects\Phaser\NavalBattle\Claude outputs\`, send it.
7. Final reply: result, limits, minor decisions, Install block, Commit block, code of the day (`python3 tools/arena_code.py`).
   - Install: `unzip -o "D:/projects/Phaser/NavalBattle/Claude outputs/<zip>"`, `uv run --with numpy --with pillow tools/make_islands.py`, `cd client && npm test && npm run serve`.

## Two chats at once
Only one chat changes code at a time. Both edit the same large files. The next code step starts only after the developer has committed the previous one.

## Status (26 Dec 2026, `MOB-5`, commit `3576fc3`, 2289 tests)
- Done: M0-M4, sides, villages and their battles VB-1, VB-2a..2d, LAN 1-4, economy E1-E2, Living Sea, gunnery GN, boarding BS-1, wounds ST-1/2, career CR-0..2, missions MIS-1, shipyard SH-1, AI-1, touch screen MOB-1..5.
- Next by the plan: VB-2e relief and siege, then VB-2f spies and people (`vb-2-plan-ru.md`).
- Waits in the "mobile" chat: the trial through Tailscale Funnel (`tailscale-funnel-ru.md`), then MOB-6 prediction of the own ship.
- Later: ST-3, CR-3, CR-4 (`next-stages-plan-ru.md`), SO-3 escort, E2-5, PACK-1 (`solo-depth-plan-ru.md`), hiring a crew in the tavern (the developer's ideas to come).
- Guide and PDF last rebuilt at QB-1; rebuild only on request.
