# Naval-Battles — start of a new chat (handoff, 2 Dec 2026)

We continue **Naval-Battles** in a new chat. The project instructions are your rules; read them first. Then read in the Project, in this order: `docs/project-summary.md`, `docs/naval-game-plan-v0.7-en.md` (decisions table D1-D89; milestones **M3b** (done), **M3c** (step 1 done), M4), the top entry of `docs/dev-log-en.md` and `docs/dev-log-m3b-3q.md`, `docs/world-ideas-3q-en.md`. Use the RU versions only when you update them. Older plans (v0.1-v0.6) are history.

## Where the code is
The current code is in my repo, version label **M3b 3q** (zip `naval-m3b-3q-full.zip`, committed by me before this chat starts). Before any work, get the code into your workspace: [I link this chat to my computer, folder `D:\projects\Phaser\NavalBattle\naval-battles` / I attach a zip of the repo without node_modules]. Then `npm ci` in `client/`, `uv run --with numpy --with pillow tools/make_islands.py`, `npm test` (expect **700 tests in 96 files**) and `npm run build`; tell me if anything differs. Warn me before any command that downloads, installs, copies or deletes on my computer.
Tests on the real map need `env: { VITE_SEA: 'real' }` in a temporary vitest config (the default config uses the test sea). Headless arena: `npx vite build --config vite.headless.config.ts`, then `node .headless/arena.js --minutes N --runs 1 --seed S --port P --dir D` (or `npm run headless-arena`).

## Where we are (2 Dec 2026)
- Done: M0-M3, M2b, **M4b**, **M3b** (map D83, 6 ports + towns, navigation, 4 h arena criterion met 1 Dec), **M3c step 1** (D87-D89): Havana and Santiago in bays behind 220-240 m straits, Cuba shortened to ~7.4 km, Isla de la Juventud + Canarreos, 3 Cayman islands, open area 17.6 x 8.2 km (`tools/build_map.py` + `tools/maps/caribbean.json`).
- 3q also: labels over 24 ships, snow / ice look (Christmas look runs until 7 Jan), `slowCourseHeading`, shore-aware `unstickHeading`.
- Verified: Vitest 700, tsc, build, `build:test`, headless arenas (60 min and 4 x 240 min): 0 warnings. Not run in 3q: Playwright (changes in scenes/ were cosmetic). Seed 777 on the final map shows 11 + 13 + 5 + 1 separate groundings (a frigate on the Hispaniola south coast, a trace shows it escapes): noted, not fixed.
- I may bring a browser test log of 3q (`naval-arena-log-2026-12-02-*`, `naval-battle-log-*`): analyse it first and report findings.

## What is left to do (from the plan and the approved ideas)
**1. Rest of M3c (next, D87):**
- bots and trade that use Havana (check "Night Heron" idling near Havana in a new log);
- villages on Cuba and the new islands (small first version);
- first pirate haven on Isla de la Juventud for renegades (D86, first version; needs a decision on its rules before code);
- my check of the new map in the browser, then one more 4 h headless arena; confirm the wording of D83 in the plan (it was restored from logs).

**2. M4 boarding and capture (D64, plan 4.7), then Release R2 "Skirmish":** surrender rule (crew 20%, sails 20%), boarding roll, plunder screen, take ship / prize / sink / release, ship-loss rule, survivors join the winner (D64), a crew that lost 60% gives up sooner, lifeboats first version (D84, one boat, 2 min), 2.5 s pause to change shot type (parked).

**3. Before or at R2:** frigate balance pass (the frigate wins most); split `bot.ts` (~1300 lines) into `bot/` modules with the same arena log for the same seed; recompute the schedule at R2 (D36); the seed 777 groundings; fleeing bots in dead-end harbours (Santiago pile-up); the small leaks of truth to bots (pack weight, `believedShip.team`) with Squadrons.

**4. Squadrons (D54):** pairs and packs, loners, escorts for a trader; done when a convoy reaches port more often than a lone fluyt.

**5. M5 world and ports; M6 captain, score, saves (R3); M7 living sea (R4); M8 art, sound, touch (R5); M9 backend (R6); M10 iOS (R7):** per plan section 6.2. Open decision O1 (backend order, before M7).

**6. Approved or proposed ideas, not scheduled (D37), each only as a small first version after its milestone:**
- D84 lifeboats, D85 port life, D86 pirate haven, D81 sweeps (oars);
- adventures on the long map: Havana and the silver fleet, Windward Passage patrols, Cayman turtle anchorage, quest board in every port (D20 / D77), delivery goals in Solo, fast sailing as a feature (D80);
- a winding channel across western Cuba, rivers, a stronger side view, which fire button is which side (arc display);
- day / night light and weather pictures; traders' reaction to a false flag; longer contact memory for renegades; a hidden pirate frightens like a pirate; the Solo goal may name a hidden pirate;
- phone screen pass (transparent buttons, smaller minimap and chart text, foldable panels); touch: minimap over the chart's "wind from" text, phone goal line touching the top buttons;
- VMG tacking and wearing for square rigs; hull fouling and cargo weight; damage on the ship picture (M5);
- still open from the M3 list: a small random speed factor per ship, crew fatigue, gun wear in accuracy, headless bot scenarios in Vitest, `tools/validate_data.py`;
- Christmas look: ends 7 Jan by itself; decide later whether to keep the code (elves in sprites only if it returns).

## How we work (short; details in the instructions)
- Answer in Russian when I write Russian; explain a new concept before the code; simple first; a new idea never enters a started milestone (D37); if a request conflicts with a D-number, say so first.
- Every delivery: zip for the repo root (never `islands.json`), `VERSION` and `BUILD_LABEL` updated, install block, numbered "what to test", commit message with explicit `git add` (new files on a separate line), `git status --short`, clean-clone check.
- Before delivery: Vitest, tsc, build, `build:test`, headless arena 60 min seed 5150 (0 warnings), Playwright computer + iPhone 13 for scenes / view changes.
- After each step: plan EN+RU, dev log EN+RU, project summary (and world-ideas) into the repo and the Project (`project_read`, then `project_write`). The repo copies are the source of truth.

First reply: confirm what you read, the test count you got, and propose the first step of the rest of M3c in a few lines before writing code.
