# M4g-6: more Solo goals (9 Dec 2026, `M4g 6`)
Two small first versions (D99); escort and blockade stay parked (`world-ideas-solo-goals`).
- **Survive N minutes** (6 / 8 / 10 by the seed): the battle clock (`noteTime`, world tick / 30) reaches N: done. Your ship sinks first: lost (`noteLost`). The line shows the time left, `GOAL: SURVIVE 8 MIN, 3:20 LEFT`.
- **Sink the biggest ship**: the heaviest enemy by `mass` in `ships.json` (the first of equals), picked at the start. Sunk by you: done; by another ship: lost (same rule as "sink the pirate").
- The goal kind is `seed mod 6` now: 0 own (pirate to sink / prize), 1 sink N, 2 gold, 3 port, 4 survive, 5 biggest. The battle log says `seed mod 6`. Old seeds give other goals than before (seed 4 was a pirate hunt, now survive).
- Wiring in `scenes/SeaScene.ts`: `noteTime` every step, `noteLost` on your own `sunk` event. The goal is already in the sessionStorage snapshot (the clock is the world tick, so a reload keeps it).
- Tests: `view/goal.test.ts` (27).
