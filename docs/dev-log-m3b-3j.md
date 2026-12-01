# Dev log M3b 3j (30 Nov 2026) — review of 3f-3i: groundings

Review of 3h-3i (tsc, 668 Vitest tests, 4 headless arenas of 60 min: 0 warnings; towns: no house on water or overlapping, all ports connected). Open problem: groundings (arena, 4 seeds, 60 min: 76 events, 41 separate incidents).

## Causes found
- `routeClearanceM` rounded the hull reach to the NEAREST 5 m: fluyt reach 32.5 m got 30 m, brigantine 25.06 got 25. A ship that kept its route to the letter still touched the shore (a fluyt lay 10+ minutes near San Juan).
- A route ran at exactly the reach: no room for drift or steering error.
- After the slide off the shore a fleeing bot steered straight back (a caravel grounded 8 times in 30 s on one spot).

## Changes
- `sim/path.ts`: reach rounded UP (`Math.ceil`); test for every ship class (clearance >= reach).
- `data/bots.json` `routeMarginM` 8; `headingVia` plans first with that margin, falls back to the plain clearance when the margin closes a harbour or channel (a flat +8 for all routes made harbours unreachable: tried and measured, 12 incidents instead of 8 in seed 5150). `route.wide` remembers which grid the route was planned on.
- `sim/bot.ts` `startUnstick` (shared with `workFree`) and `BotState.lastGround`: a second grounding within 60 s and 80 m starts working free at once (escalating time).
- `view/arenaLog.ts`: summary shows "aground Nx (M separate)"; repeats within 60 s are not separate.
- Tests: `routeMargin3j.test.ts`, `botReground3j.test.ts` (new), path, arenaLog.

## Result (4 seeds, 60 min)
Separate groundings 41 -> 38, events 76 -> 73: a small gain, within the noise of a chaotic arena (one change reshuffles every fight). The San Juan and Santo Domingo fluyt traps are gone. 0 warnings, 0 "stuck aground".

## Still open
Frigate groundings at exactly its reach (43 m) in chase/engage: combat steering (`avoidLand`, no route) cuts too close; groundings during beating/tacking along coasts; routes cut corners by `routeSkipM` 20 m. Next: a real measure needs a seed set of 8+ (not 4).
