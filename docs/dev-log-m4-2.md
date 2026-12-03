# Dev log: M4 step 2 (2 Dec 2026), boarding (D93, D94 confirmed)

**Version `M4 2`, 752 tests.** You confirmed D92–D95; no "strike colours" key and no keeping the old ship for now.

## What changed
- `data/boarding.json` → `BOARDING` (type `BoardingParams`); `ships.json`: `goldMin`, `goldMax`, `holdT`, `valueGold` (placeholders until M5).
- `sim/boarding.ts`:
  - `canBoard`: hull gap ≤ 15 m (`hullGap`, new in `collide.ts`), relative speed ≤ 5 m/s, not aground, not in a port's safe water, no other boarding, not waiting after a repelled try.
  - `startBoarding` (command `board`): a struck target is taken at once; otherwise the ships are locked (`world.boardings`): sails down, the defender held beside the attacker, no fire from either.
  - Rounds every 2 s (up to 6): `boardingPower` = men × (1 + 0.04 Battle + 0.03 Morale) × roll 0.8–1.2 × 1.1 for the defender × 0.7 for a crew below 40%; `roundLoss` = 0.12 × the other's power. The defender may strike (factor "boarded" × 1.5) → captured; no men left → captured; the attacker below 25% crew, or half its boarders lost, or 6 rounds → repelled, 30 s wait.
  - `capture`: gold (`goldOf`, rolled once per ship), cargo the hold takes (`cargoMoved`), D64: 5% of the beaten crew join (`menWhoJoin`). Then, for this step, the prize is scuttled (sunk, counts as the captor's win). The four choices come in M4-3.
- Bots: `wantsToBoard` (any hunter goes for a struck enemy within 2.5 km; pirates also board a slow enemy within 500 m when their crew is ≥ 1.5× its known crew); `boardApproach` (closes in at the enemy's speed + 1–6 m/s, sends `board` when allowed); mode `board`; a struck enemy stays a target in the arena for its own hunter.
- Arena log: `BOARDS:`, `REPELLED:`, `CAPTURED:` lines; per class `took` / `taken`; a `boarding:` summary line. Respawned ships get new gold.
- `tools/boarding_table.py`: outcome table for every class pair (full crew, and the defender at 50% after grape).

## Boarding table (excerpt)
At full crew an equal ship cannot be taken (the defender's bonus: sloop vs sloop 0%); a fluyt or caravel falls to any warship; a frigate beats everything but a frigate. With the defender at 50% (grape first) almost every pair ends in a capture in 1–3 rounds. So grape shot is the way to prepare a boarding, as planned.

## Arena 90 min, seed 5150
17 strikes, 19 grapples, 18 captures, 0 repelled, 8,894 gold taken, 25 men joined; wins back to 42 (21 in M4 1); warnings 0.
Seen: cargo plunder is always 0 t because traders throw their cargo over the side early in a chase (32 times). For tuning in M4-5 (a trader that runs from a pirate may strike instead of jettisoning). Repelled boardings are rare because bots board only weak targets; your boardings will make them.

## Next
M4-3 prizes: choices take / prize / sink / release, prize ships sailing to port (can be retaken), bot rule.
