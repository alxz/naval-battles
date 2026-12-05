# Правка инструкций Project (5 дек 2026, аудит A6)

Инструкции Project ты редактируешь сам в настройках Project на claude.ai. Нужны три замены, остальное без изменений.

## 1. Блок `## Status (...)` заменить целиком на:

```
## Status (5 Dec 2026, version `M4d 8`, 861 tests)
- **Done:** M0-M3, M2b, M4b "Eyes at Sea", M3b "Caribbean Sea", M3c "Cuba and the Caymans" (8 ports, pirate haven, lighthouses, villages), M4 "Boarding and Capture" (M4-1 … M4-12: surrender, boarding, prizes, take a ship, lifeboats, auction D100).
- **Now:** M4d "A comfortable phone" (D98, steps M4d-1 … M4d-8).
- **Order:** auction 2 → responsive windows → M4c "Sides" (D97) with Solo goals (D99) and bounty / captives (D101) → Squadrons → M5+.
- **Owed:** one 4 h arena (two seeds) to close M3c and M4; brigantine / frigate strike tuning.
- **Parked (D37):** `docs/world-ideas-*.md`.
- Plan: `docs/naval-game-plan-v0.8-*.md` (D1-D101); summary: `project-summary.md`; logs: `docs/dev-log-*.md`; audit: `docs/audit-2026-12-03-04-ru.md`.
```

## 2. В разделе «How to help», строку о тестах заменить на:

```
- Test every change before delivery: Vitest, build, `build:test`, headless arena (rebuild the bundle first: `npx vite build --config vite.headless.config.ts`; then `node .headless/arena.js --minutes 90 --runs 1 --seed 5150 --port 0 --dir <dir>`, in the background; a second seed for bot changes). Headless Chrome with SwiftShader renders the game for layout screenshots; the developer checks the look on real devices.
```

## 3. Добавить в «How to help» строку о коммитах:

```
- **Commit block in every delivery:** `git status --short`, explicit `git add` paths (never `client/src/data/islands.json`), `git commit` ending with the attribution lines from the session.
```
