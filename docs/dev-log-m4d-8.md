# Dev log M4d-8: audit fixes (5 Dec 2026)

Version `M4d 8`, 861 tests. Audit `docs/audit-2026-12-03-04-ru.md`; the developer's answers 5 Dec: A1 yes, A2 return the angle, A3 no rescue in a chase, A4 fix, the small items by me.

## Code
- **A1 shot button (phone):** a button `RND / CHN 5 / GRP 3` above the left fire button, always shown; a tap opens the shot menu next to it (`TouchControls.setAmmoText`, rect `ammo`). The long press on the fire buttons still works.
- **A2 double tap returns the guns:** after the double-tap salvo has left (no pending shot of the player), the elevation goes back to the hand-set angle, unless you moved the guns yourself meanwhile (`SeaScene.restoreElevationWhenFired`).
- **A3 rescue:** bots do not go to a lifeboat while in `chase`, `engage`, `ram` or `finish`; the enemy must be beyond `rescueEnemyM` 1000 m (was 500).
- **A4 prize clock:** `prize.seconds` runs only outside port water: a prize waiting for the bidding is never lost (test).
- **B2 / B3:** a prize on the block stops dead (`speed = 0`) and its heading is normalised (test).
- **B4:** lifeboat pictures belong to the boat (by the sunk ship's id), not to the place in the list.
- **B5:** the version label on a phone hides while the top panel is out.
- **B6:** the gun plate on a phone stands 16 px further left, clear of the range numbers.
- **B7:** a tablet (logical height > 300) always shows the fire buttons.
- **C1:** `Roster.head` removed, `towedNow` renamed `inPortWaters`.
- Not changed: B1 (rescued enemy sailors join the rescuer's crew) waits for D101 (captives).

## Documents
- Plan **v0.8** (`naval-game-plan-v0.8-en/ru.md`): status, D86 built, D90-D101, 4.7 as built, M3c / M4 checklists, new M4d, appendix B. `plan-update-3ac-*` and `plan-update-m4-*` are folded in.
- `project-summary.md`: one Status block (Now / Next / Owed / steps one line each).
- `project-instructions-update-2026-12-05.md`: the text for the Project instructions (you paste it in the Project settings).
- `handout-fix-2026-12-05-ru.md`: the N key and the new M4d controls (the handout exists only as a PDF).
- New proposal D102 / D103 (boarding scene, splash screen): `ui-proposal-boarding-splash-*.md`, mock-ups `docs/art/mock-*.png`.

## Tests
Vitest 861; build; build:test; arena 90 min seed 5150: warnings 0, 23 boats, 16 men rescued, 12 auctions; seed 7: warnings 0, 16 boats, 48 men, 23 auctions. Phone screenshot (headless Chrome): shot button shown, plate clear of the numbers.
