# Dev log: M4 step 1 (2 Dec 2026), surrender (D92, proposed)

**Version `M4 1`, 738 tests.** Plan: `docs/m4-plan-en.md` (written this step: design of all of M4, lessons from Pirates!, Black Flag, Corsairs, Naval Action, World of Sea Battle; steps M4-1 … M4-5; decisions D92–D95 to confirm).

## What changed
- `data/boarding.json` → `SURRENDER` (`sim/data.ts`), type `SurrenderParams`.
- `sim/surrender.ts`: `surrenderBase` (0 above 40% crew, 1 at 20%, curve ^1.5), `surrenderChance` (× trader 1.5, black flag 1.3, odds < 0.5 1.3, fear above courage 1.3, boarded 1.5; hull above 60% × 0.6), `canStrike` (bots only, never in a port's safe water), `strike`, `checkSurrender` (after a hit that killed men, `guns.ts`), `strikeIfHopeless` (a trader chased by a ship it knows under the black flag within 300 m, afraid, odds < 0.4: 35% at a weighing, `bot.ts`), `stepStruck` (sails stay down; no captor within 500 m for 90 s → hoists its colours again).
- `ShipState.struck`; events `struck`, `rehoisted`. A struck ship ignores `fire`, its bot gives no orders; hunters drop it as a target (`bot.ignore` for 120 s) and the arena never picks it; the white flag is seen at the flag level (`believedShip`).
- View: the white flag (`FLAGS.struck`, plain white with a grey fold; France's white flag has a gold lily). Arena log: `STRUCK:` / `REHOISTS:` lines, a `struck` column per class, a `surrender:` summary line.

## Arena 90 min, seed 5150
17 strikes (caravels 10, fluyts 6, one sloop with crew 32%), 16 of them hopeless traders under the black flag; all 17 re-hoisted (nobody can board yet). Wins 21 (40 before): struck traders are not sunk any more. **Expected until M4-2**: boarding turns a strike into a capture (a win). Warnings 0.

## A fix in how I test
The headless arena runs `.headless/arena.js`, a bundle that must be rebuilt first (`npx vite build --config vite.headless.config.ts`, or `npm run headless-arena`). My arena runs for 3ad and 3ae used the 3ac bundle, so their numbers said nothing new; your own 3ad log (2 h 10 min, warnings 0) is the real check of 3ad. From now on I rebuild before every arena.

## Next
M4-2 boarding (command `board`, rounds, capture, bot mode `board`, `tools/boarding_table.py`).
