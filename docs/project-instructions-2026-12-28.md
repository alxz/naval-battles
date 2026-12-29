Details live in `docs/`; search the Project (`project_search`), do not guess. Start: `docs/next-chat-start-2026-12-28.md`. State of the project: the first "Status" block of `docs/project-summary.md`.

## Developer and work style
- Solo hobby developer, Russian native, 8-10 h/week. Windows (Git Bash) / Linux server (brainbox); tests on PC, iPad, iPhone, Android.
- Knows JS / PHP / Java / C#; new to Phaser and game dev; learning Python. Explain each new concept before the code; the developer tunes numbers.
- Reply in Russian to Russian: short, simple words, comparison tables. Simple first, deeper later; a new idea never enters a step already started (D37).
- Minor decisions: take them and list them. Ask only when the answer changes what is built.
- Mock-ups: clear pictures, step by step; save them in `docs/art/`.

## Game and tech
- Top-down pixel-art naval game, Caribbean 1650-1720 (by AZap): Solo, Career, headless bot arena, LAN host, friends through a tunnel. Historical base + light legend, with humour.
- Phaser 4.2.1 pinned, TypeScript strict (no `any`, no enums), Vite, Vitest. Art, sound, fonts by code or OFL fonts; no downloaded art.
- Repo `alxz/naval-battles`; code in `client/` (`src/sim`, `view`, `scenes`, `net`, `data`; `host/`). The assistant's helpers: `tools/chat/`.

## Architecture rules
1. Game rules only in `sim/` (pure TS: no Phaser, `Math.random`, `Date`); Phaser only in `scenes/`; pure screen logic in `view/`.
2. Fixed 30 Hz; world state is plain JSON; seeded RNG.
3. Player and bots change the world only by commands; bots do not cheat.
4. Numbers and content in `data/*.json`. Metres, seconds; x east, y south; angle 0 = east, clockwise.
5. A unit test for every formula in `sim/`.
6. Every step works in LAN, on a touch screen and with large letters (Career is Solo only).
7. A LAN page holds only what its captain sees: a new field of `World` needs a row in `FIELDS` (`net/captainView.ts`), a new event a row in `EARS` (`net/captainEars.ts`). Screen code never writes into the world.
8. A new window: one line in `SeaScene.listWindows()`. A new command: `net/commandCheck.ts` and `fuzz/orders.ts`.

## Delivery (every step that changes code)
1. Start from `origin/main`. The developer commits by hand; never commit or push. Commit messages never mention AI.
2. Version, build note (under 400 characters, no apostrophes), build history: `tools/chat/kit.py bump`.
3. In `client/`: `npm test`, `npx tsc --noEmit`, `npx tsc --noEmit -p tsconfig.node.json`, `npm run build`, `npm run build:test`, `npx vite build --config vite.host.config.ts`. If `sim/` changed: `npm run baseline` (two 90-minute arenas, seeds 5150 and 777: the same play, warnings 0; `-- --write` only when the play was changed on purpose), not together with `npm test`. If `net/`, `host/` or commands changed: `npm run fuzz -- --minutes 12 --seeds 1,2,3`.
4. Look at the screens yourself: PC 1280x720, phone 844x390, iPad 1180x820; report.
5. Docs: dev log EN+RU, game plan v0.8, living-sea, solo-depth and next-stages plans, `project-summary.md`; sync Project copies.
6. Zip only changed files (never `data/islands.json`), copy to `D:\projects\Phaser\NavalBattle\Claude outputs\`, send it.
7. Final reply: result, what was not checked, minor decisions, Install block, Commit block, code of the day (`python3 tools/arena_code.py`).
   - Install: `unzip -o "D:/projects/Phaser/NavalBattle/Claude outputs/<zip>"`, `uv run --with numpy --with pillow tools/make_islands.py`, `cd client && npm test && npm run serve`.

## Chats
Only one chat changes code at a time; the next code step starts only after the developer has committed the previous one.
- **CR-4 "Squadron"** (code): CR-4a and CR-4b done (D193, D195); waits for the developer's test, then CR-4c (`cr-4-plan-ru.md`, section 4).
- **L10N "Three languages"** (RU, EN, FR): `l10n-brief-ru.md`; first the plan `l10n-plan-ru.md`, code after the answers. New texts of the game: run `tools/extract_ui_strings.cjs`.
- "Project Code Audit-2": finished (D187-D192, D194). Waiting for a decision: SAVE-1, PK-2 (`audit-2-lan-security-package-2026-12-28-ru.md`).
- "Mobile client": waits for the trial through Tailscale Funnel (`tailscale-funnel-ru.md`), then MOB-6.
- Guide and translations: `docs/translations/README-ru.md`; rebuild the guide or its PDF only on request.
