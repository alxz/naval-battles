# Dev log: M4 step 6b (3 Dec 2026), pirates take hurt traders instead of sinking them

**Version `M4 6b`.** From your arena log 16:31 and the screenshot `Bot_Not_Capturing.PNG`.

## Why #18 (brigantine, black flag) shot #7 (fluyt) instead of boarding
`wantsToBoard` (sim/bot.ts) let a pirate board a *fighting* target only if the target was **slow** (sails below 40% or speed below 2 m/s) and outnumbered. The fluyt, hull 26% and running at 62% speed, was neither slow nor still, so the pirate kept it as a gunnery target ("engage") and could sink it, though a prize is worth more (plan: capture pays more than sinking).

## Change
A pirate also boards a **trader** that is within `botTraderRangeM` = 320 m, outnumbered (crew ratio as before) and either slow or already **hurt** (hull at most `botTraderHullShare` = 60%), even while it still runs. A sound trader is still shot first. Numbers in `boarding.json`; test in `boarding.test.ts`.

## Your other notes
- Pinch zoom on iPad / iPhone: ok. Bots at a port under fire: ok.
- Boarding message and speeds in the arena names: not seen yet in your tests (no repelled boarding happened in the Solo log 16:15; speeds need the Y key: **press Y** in the arena to show them).

## Numbers
Arena 90 min, warnings 0. Seed 7, new rule against the old one: captures 24 vs 12, ships sunk 20 vs 28, prizes sold 7 vs 4. Seed 5150 (new rule only, a different course of events): 16 captures, 15 strikes, 35 sunk: one seed swings a lot, so judge by several seeds; I will compare more seeds in M4-7.
