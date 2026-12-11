# Dev log MP 12 (11 Dec 2026): winning points by contribution

**Version `MP 12`.** Developer's decisions of 11 Dec (`world-ideas-battle-credit-en.md`), first part: points for a sinking are shared by contribution. Goals in multiplayer and the table with all captains are MP-13.

## What was built
- `sim/credit.ts` (pure, no RNG), numbers in `data/credit.json`. A **damage ledger** `world.credit.damage[victim][shooter]`: every hit of an **enemy** adds hull + sails + crew as shares of what the ship had (weights 1 / 0.25 / 0.5). Friends and the ship itself add nothing.
- On a sinking: shares = contribution x (1 - 0.15), the last ball's shooter gets 0.15 on top. A killer that is no enemy (friend, shore) gets no bonus, the contributors share the whole point. An abandoned hull (the player took a ship) gives nothing. A new event `credit {shipId, topId, shares[]}` is pushed; `world.credit.points` / `sinks` keep the totals by ship id.
- **No gold for a sinking** (nothing was paid before either; gold waits for contracts). A capture by boarding is a whole point to the boarder. The ledger is cleared on capture, sale, loss of a prize and on a got-away (`escaped`).
- Arena: the **win goes to the biggest contributor**, every pilot that hurt the ship gets its share into `Pilot.points`; the score is `points` (instead of whole wins) + escapes + half a point per prize sold. Bots share like anybody else.
- `Simulation.update` calls `stepCredit` between `stepWorld` and `stepArena`.
- Log: `CREDIT: victim: A 55%, B 45%` and a summary `credit by contribution: N sinkings shared; the biggest share went to someone other than the last ball's shooter in M`.
- Tests: `credit.test.ts` (8) and two arena tests now call `stepCredit` (1210 in all).

## Measured (90-min arenas, 30 bots)
Seed 5150: 15 sinkings shared, 3 with the top share not on the last ball; seed 777: 12 and 3. Behaviour is unchanged (collisions 194 / 186 as in MP 11), warnings 0.

## Not yet (MP-13)
The scores of people and bots in a LAN game (a table in the lobby / at the end), the goals for every player with the message in the middle of the screen, ledger decay while a ship repairs, ram damage in the ledger.
