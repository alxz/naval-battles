# Idea D106: a helmsman who goes round the land (confirmed 8 Dec, built in M4g-1: `dev-log-m4g-1.md`)

Your note: with the route (D73) the ship often runs aground: the route was not the best, or a small island unknown yet (fog of war on the chart) lies on it. Wish: you give the destination, the boatswain at the helm goes round most obstacles himself.

## What is there today (read in the code)
- The player's autopilot (`sim/autopilot.ts`) steers straight through the points, beats to windward in tacks, **has no land avoidance** ("the ship runs aground by the usual rules"). Up to 4 points (`data/autopilot.json`).
- Bots already have what is needed (`sim/path.ts`): a water grid (10 m cells, clearance 16 m, a coarse 40 m grid for long legs), A* (`findRoute`, `planRoute`) with straight legs pulled tight, `lineIsOpen`, `landClearM`. Bots use it only when the straight line is blocked.
- Nothing of that is used for your route. The fog of war hides islands on the chart only; the simulation knows all the land.

## Design (layers, small first, deeper later)
1. **Planning (first version).** When you set a point, the route between the points is made by `planRoute` on the water grid: straight when the line is open, else a few legs round the land. The chart draws the real route (the legs), not the bare line.
2. **Lookahead (first version).** Every think the helmsman looks ahead along the heading `lookaheadM` (about 12 s of sailing, more at speed): when land is near the path (`lineIsOpen` false), he inserts a detour: a local `planRoute` from the ship to the next point; legs are kept clear by a margin that grows with the ship's length. He takes in sail a little when the land is close and the leg is tight. Small islands you have not seen are found this way: the helmsman sees land within his sight range (the lookout, shorter in fog) and goes round it ("LAND AHEAD: going round" in the log).
3. **Which obstacles are automatic.** Land and reefs: yes (round by the nearest arc to the line to the next point). Ships: only light cases (a friend or a neutral crossing ahead: bear away, as bots do with `shipAvoidM`). An enemy within combat range, or no way found, or the route blocked: the helmsman gives the helm back ("HELM TO YOU: enemy ahead" / "NO WAY ROUND") and the ship holds its course at low sail. Many ships close together count as an obstacle for the player.
4. **Honest to the fog (option).** Plan only on land the chart knows plus land seen by the lookout, so the first leg to an unknown coast may be corrected on the way. Cheaper first version: the helmsman knows the real land (as the bots do), and the fog only affects what you see.

## Small first version (proposal: M4g "Helmsman")
Planning on the real grid (1) + lookahead round land (2) + hand back to the player for enemies / no way (3) + two log lines. No ships-avoiding yet. Tests: a route round an island, an unseen islet on the leg, no way. Arena unaffected (the helmsman is the player's).

## Later
Ships as obstacles (a convoy), shallow water / reef speed, tides, speed-aware lookahead, a "safe route" toggle, routes saved for a trade line.
