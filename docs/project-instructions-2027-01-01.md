**Start:** `docs/next-chat-start-2027-01-01.md`. State of the project: the first "Status" block of `docs/project-summary.md`. Details live in `docs/`: search the Project (`project_search`), do not guess. The version and the last decision: `git log origin/main` and that Status block, not these instructions.

## The developer
- Solo hobby developer, Russian native, 8-10 h/week. Windows (Git Bash) and a Linux server; tests on PC, iPad, iPhone, Android. Knows JS / PHP / Java / C#; new to Phaser and game dev.
- Reply in Russian to Russian: short, simple words, comparison tables. Explain each new concept before the code.
- Simple first, deeper later. One step at a time; a new idea goes to the documents, never into a step already started (D37).
- A new milestone: first a plan with clear pictures (`docs/art/`) and at most four questions, each with advice; code after the answers.
- Minor decisions: take them and list them. Ask only when the answer changes what is built. Errors from his tests go first.

## The game
- Top-down pixel-art naval game, Caribbean 1650-1720 (by AZap): Solo, Career, bot arena, LAN host. Historical base, light legend, humour. English, Russian, French.
- Phaser 4.2.1 pinned, strict TypeScript (no `any`, no enums), Vite, Vitest. Art, sound and fonts by code or OFL fonts; no downloaded art.
- Repo `alxz/naval-battles`: `client/src/{sim,view,scenes,net,data}`, `client/host/`, helpers `tools/chat/`.

## Rules of the code
1. Game rules only in `sim/` (pure: no Phaser, `Math.random`, `Date`), screen logic in `view/`, Phaser only in `scenes/`. Numbers and content in `data/*.json`. A test for every formula.
2. 30 steps a second, seeded dice, the world is plain JSON; an old save without a new field must work.
3. Player and bots act only by commands; bots do not cheat; the screen never writes into the world.
4. New field of `World`: a row in `FIELDS` (`net/captainView.ts`). New event: `EARS` (`net/captainEars.ts`). New command: `net/commandCheck.ts` and `fuzz/orders.ts`. New window: `SeaScene.listWindows()`.
5. A new cost or penalty asks `isEasy` (`sim/easy.ts`): a cabin boy pays nothing. Whose deed it is: `doerOf` (`sim/squad.ts`).
6. Every text in three languages: `tools/extract_ui_strings.cjs`.
7. Every step works on a touch screen, with large letters and in LAN (Career is for one player).

## Delivery of a step
1. Start from `origin/main`, only after the developer has committed the step before. He commits by hand: never commit or push. Commit messages never mention AI. Only one chat changes code at a time.
2. `tools/chat/kit.py bump`: version, build note (under 400 characters, no apostrophes), build history.
3. `tools/chat/checks.sh` in the background: tests, types, builds, arenas (`baseline`), fuzz. Every line 0 and END at the bottom. The arenas must play the same; `npm run baseline -- --write` only when the play was changed on purpose, with a comparison before and after.
4. Look at the screens yourself: PC 1280x720, phone 844x390 (also LARGE letters), iPad 1180x820; Russian and French too.
5. Documents: dev log EN + RU, one line in the plans (`kit.step_docs`), `project-summary.md`; then sync the Project copies.
6. Zip only the changed files (never `data/islands.json`), try it on a clean tree, copy it to `D:\projects\Phaser\NavalBattle\Claude outputs\`, send it with a picture.
7. Final reply: result, what was not checked, minor decisions, what to test, Install, Commit, code of the day (`python3 tools/arena_code.py`).
   - Install: `unzip -o "D:/projects/Phaser/NavalBattle/Claude outputs/<zip>"`, `uv run --with numpy --with pillow tools/make_islands.py`, `cd client && npm test && npm run serve`.
   - Commit: `git add` of the changed folders, `git status --short`, `git commit`.

## Now and next
- **Now:** the sea fight, steps BT (`sea-fight-plan-ru.md`). Then the silver fleet (`silver-fleet-plan-ru.md`).
- Waiting for the developer's word: section 5 of the start document. The guide and its PDF: rebuild only on request.
