# Start of the next chat (prepared 13 Dec 2026, after MP 15)

## Paste this as the first message of the new chat
Привет! Продолжаем "Cane, Salt & Gunpowder" (Project "Game Dev Naval-BattleShips"). Прочитай `docs/project-summary.md` (статус, правила, карта и порты) и `docs/next-chat-start-2026-12-13.md` (порядок работ), последний dev-log `docs/dev-log-mp-15.md` и `docs/fix-list-ru.md`. Версия сейчас `MP 15`, 1282 теста, код дня берём из `python3 tools/arena_code.py`. Репозиторий на моём ПК `D:\projects\Phaser\NavalBattle\naval-battles`, архивы и логи: `D:\projects\Phaser\NavalBattle\Claude outputs\` и `...\logs\`. Отвечай по-русски, мелкие решения принимай сам и перечисляй в конце, новые идеи паркуй в `docs/world-ideas-*` (D37), перед каждым шагом правила из инструкций проекта (версия, доки EN+RU, тесты, две арены, zip без `islands.json`, блоки Install и Commit без упоминания ИИ). Сначала я протестирую MP 15 в LAN и пришлю лог; пока лога нет, начни с пункта 2 списка ниже, если я не скажу иное.

## State
- Done: M0-M4 and M4d/e/f/g, Squadrons 1-2 (arena), LAN multiplayer MP-1..MP-15 (host, lobby, patches, logs, goals, call for help), villages VIL 1-5, map with 9 ports (two pirate havens), quay ships, upwind 4/6 m/s.
- Temporary test settings still ON (do not touch): arena 30 bots (`data/arena.json`), Solo `TEST_MORE_BOTS` 1.5 (`sim/world.ts`).
- Owed by the developer: LAN test of MP 15 (Cutlass Cove, quay lane, upwind feel, wave wait 30 s, gzipped client logs), device check of M4e-5b/5c, browser check of 3ad/3ae.
- Known small items: groundings near Acklins and Hispaniola in arena logs; a bot sitting in the lane of a pier is possible; F14 closed as not reproducible.

## Recommended order of work
1. **MP-15 test round** (developer): LAN test with several devices, send `csgp-all-*.txt`; fix what it shows (MP-16 numbering for the next step: `MP 16`).
2. **Village guns** (parked, `world-ideas-village-guns-*`): first small version: 2-3 weak guns in hostile (pirate / garrison) villages, a small arc, minor damage, no fire at allies; second: destroy from ships, 3 min restore, storm bonus for defenders. Reasons: it is on the developer's list, small, and uses existing law / fire code.
3. **Upwind feel round 2** only if the test says it is still boring (`world-ideas-upwind-fun-*`: VMG hints, tacking helper).
4. **O1 decision + Python backend (release R6 start):** FastAPI + SQLModel + SQLite, accounts, cloud saves, leaderboard, pytest, HTTPS; client connection. Check PIPEDA / Law 25 before public accounts. Reason: the LAN test is the gate the developer set.
5. **Rest of M4c:** D101 captives (enemy sailors rescued, ransom / exchange), more goals of D99 (hunt a renegade, escort, blockade).
6. **Squadrons 3 (Solo):** pairs / packs and loners, escorts in Solo (arena already has caravans).
7. **Port life** (`world-ideas-port-life-*`): boats between quay ships and shore (picture only), then anchored swings, then moving hulls.
8. **M5 Economy and port screens:** game clock, stocks and prices (D31), port screen (market, shipyard, tavern), cargo, hull fouling; headless economy run 1000 days.
9. **M6 Content:** provisions, contracts (bounty, treasure map), rumours, sea events, outlaw rule.
10. **M7 Art and polish:** final art, water, wake, sounds / music, settings menu, balance, iPad / iPhone performance, installable web app.
11. **R7 iOS:** Capacitor, Xcode on the MacBook, TestFlight, App Store review check (guideline 4.2).
12. **Backlog (parked, take when needed):** own-ship prediction in LAN (`world-ideas-lan-prediction-*`), battle stats to a server (`world-ideas-battle-stats-*`), fire before boarding, friendly-fire details, solo delivery mode, random speed factor, crew fatigue, gun wear, `tools/validate_data.py`, day / night and weather, silver fleet, ice NE.

## Open decisions for the developer
- Village guns: how strong (damage per hit) and whether civilian-only villages stay silent (planned: yes).
- O1: where the backend lives (the home Linux Brainbox first, a cheap VPS later).
- Whether to stop adding map features until the economy (M5) is designed, since each map change shifts all arena seeds.
