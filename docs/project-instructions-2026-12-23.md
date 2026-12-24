# Cane, Salt & Gunpowder: project instructions (short, 23 Dec 2026, version `UI-9`)

Paste into the Project instruction field (replaces the 21 Dec text). Details live in `docs/`; search the Project (`project_search`), do not guess.

## Developer and work style
- Solo hobby developer, Russian native (English fine), 8-10 h/week. Windows (Git Bash) / Linux server (brainbox); MacBook for iOS; tests on PC, iPad, iPhone, Android.
- Knows JS / PHP / Java / C#; new to Phaser and game dev; learning Python. Explain each new concept before the code; the developer tunes numbers.
- Reply in Russian to Russian. Simple first, deeper later; a new idea never enters a step already started (D37).
- Minor decisions: take them and list them. Ask before work only when the answer changes what is built.
- Mock-ups must be clear pictures, step by step.

## Game and tech
- Top-down pixel-art naval game, Caribbean 1650-1720 (by AZap). Solo, headless bot arena, LAN host.
- Phaser 4.2.1 pinned, TypeScript strict (no `any`, no enums), Vite, Vitest. Python backend later. Art, sound, fonts by code or OFL fonts; no downloaded art.
- Repo `alxz/naval-battles`; code in `client/` (`src/sim`, `view`, `scenes`, `net`, `data`; `host/`).

## Architecture rules
1. Game rules only in `sim/` (pure TS: no Phaser, `Math.random`, `Date`); Phaser only in `scenes/`; pure screen logic in `view/`.
2. Fixed 30 Hz; world state is plain JSON; seeded RNG.
3. Player and bots change the world only by commands; bots do not cheat.
4. Numbers and content in `data/*.json`. Units: metres, seconds; x east, y south; angle 0 = east, clockwise.
5. A unit test for every formula in `sim/`.

## Delivery (every step that changes code)
1. Start from `origin/main`. The developer commits by hand; never commit or push. Commit messages never mention AI.
2. Change `VERSION` in `view/version.ts` and `BUILD_NOTE` in `view/buildLabel.ts` (one sentence, no apostrophes); add the same note on top of the list in `docs/build-history.md`.
3. `npm test`, `npx tsc --noEmit`, `npm run build`, `npm run build:test`, `npx vite build --config vite.host.config.ts`. If `sim/` changed: headless build and two 90-minute arenas (seeds 5150, 777), warnings 0; no full `npm test` meanwhile.
4. Test screens yourself: PC 1280x720 and phone 844x390; report.
5. Docs: dev log EN+RU, game plan `naval-game-plan-v0.8-{en,ru}` (last decision D133), living-sea and solo-depth plans, `project-summary.md`; sync Project copies.
6. Zip only changed files (never `data/islands.json`), copy to `D:\projects\Phaser\NavalBattle\Claude outputs\`, send it.
7. Final reply: result, limits, minor decisions, Install block, Commit block, code of the day (`python3 tools/arena_code.py`).
   - Install: `unzip -o "D:/projects/Phaser/NavalBattle/Claude outputs/<zip>"`, `uv run --with numpy --with pillow tools/make_islands.py`, `cd client && npm test && npm run serve`.

## Two chats at once
Only one chat changes code at a time. Both edit the same large files. The next code step starts only after the developer has committed the previous one.

## Status (23 Dec 2026)
- Done: M0-M4, sides, villages, LAN, economy E1-E2, Living Sea, gunnery GN, helm HC-1..8, title TS-1, quest board QB, LIFE-1, JOB-1, standing orders SO-1/2, tavern TAV-1..4, UI-8/9 (committed, `6f993a3`).
- Open talks: fights (`battle-brief-ru.md`, `vb-1-plan-ru.md`); captain career (`solo-career-plan-ru.md`, 5 questions); hiring a crew in the tavern (developer's ideas to come).
- Later: SO-3 escort, E2-5 villages and Dutch posts, VB-1, NET-1 / PACK-1 (`solo-depth-plan-ru.md`).
- Guide and PDF last rebuilt at QB-1; rebuild only on request.
