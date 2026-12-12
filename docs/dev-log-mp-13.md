# Dev log MP 13 (12 Dec 2026): goals for every captain of a LAN game

**Version `MP 13`.** The developer's decision 5 of 11 Dec (`world-ideas-battle-credit-en.md`) and fix F17.

## What it does
- **Goals in a LAN game.** The host gives every captain a goal when he joins: the Solo kinds (sink the named pirate, sink N ships, take a prize, earn gold, reach a port, survive N minutes, sink the biggest ship) and a new one, **take one or two villages** (one in three of the "sink N ships" draws, wherever the world has villages; Solo has it too). Different captains get different goals (the seed is mixed from his name, the number of his goal and the host seed).
- **The host keeps them** in the world (`world.goals`, key `g:NAME`, plain JSON: goal, number, start, tally of goals done / lost, the ships he has sailed) and moves them with the events of every step (`sim/captainGoals.ts` `stepGoals`; the rules themselves moved from `view/goal.ts` to `sim/goals.ts`, the old path re-exports). Every screen reads its own captain's goal from the snapshot, so the GOALS list and the bosun's place show it (F17 is closed).
- **A goal reached** (`goalDone` event, sent to everybody): a message in the middle of every screen, `GOAL REACHED!`, the name and the result, and under it the **table of points** of people and bots (rank, name, points, sunk, goals); it closes after 10 s or at the X (`scenes/Announce.ts`). The same line goes to every battle log (`GOAL: NAME: GOAL DONE: ...`) and to the host log, and into the MESSAGES list. A goal lost (`goalFailed`) is a line in that captain's log and message list.
- **The next goal** comes `nextGoalSeconds` (20, `data/goals.json`) after one ends, so there is always one.
- **The table** (`pointsTable`): all captains (his points are the sum over all his ships) and all bots with points, best first; the people always stay in it (`tableRows` 8).

## Not yet
Solo keeps its own goal in the scene (one goal per battle, as before); the table is shown only with the goal message (no key to call it up), and bots have no goals.

## Checks
`sim/captainGoals.test.ts` (7). Screenshot of the message (phone 844 x 390). Arenas 90 min seeds 5150 and 777 (arena has no goals).
