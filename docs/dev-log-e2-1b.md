# E2-1b: bots under full sail, the time of the host arena (16 December 2026)

Your test of 16 Dec: the host arena (brainbox, admin page) and the ARENA on your PC (logs 1511, 1536): bots crawl at 3/4 sail; a watcher of the host arena cannot speed up time.

## Why they were slow (measured: 20 game minutes, seed 5150, every bot under way every 10 s)
- Half of the arena bots are traders. A trader cruised at `traderCruiseSails` 0.85 (a rule of 30 Nov: "only a trader eases them").
- A caravan leader with a follower or escort more than 1000 m behind dropped to `slowSails` 0.5.
- Everybody eases sails in a harbour (towing speed): that stays.
- Average sail of a trader under way: 0.78 (leader / alone), 0.81 (follower); speed 6.0 / 6.8 m/s. Warships were already at full sail.

## Changes
1. `data/bots.json traderCruiseSails` 1: a trader sails under full sail.
2. A caravan leader keeps the pace of her **slowest follower under full sail on the same course** (`caravanPace` in `sim/bot.ts`, `convoy.json paceShare` 0.95): she does not run away and nobody waits long. A real straggler (> 1000 m) slows her to 75% of that pace (`stragglerPaceShare`) instead of half sails.
3. **Time of the host arena** (`HostCore.rate`, 1 / 2 / 4 / 8):
   - admin page: field **Arena time** x1 ... x8, works **at once** (SAVE; no new sea, no restart), kept in `host-settings.json`;
   - a watcher **alone** may change it with the watches button (as in the local ARENA); with two watchers or more the host refuses ("set on the admin page");
   - snapshots keep their real-time pace (each covers more steps), the browser plays the picture at the host speed (`RemoteSimulation.setRate`), the watches show the speed; the log line `CLOCK: the arena runs at x4 (set by ...)`.
   - A battle with captains always runs at x1.

## Why the local ARENA could change the speed
The local ARENA runs the whole world in your browser: the watches just make your own simulation step faster. On the host the world is the host's: the browser only draws snapshots, so the speed must be set on the host (now: admin page or a watcher alone).

## Measurements
After: trader leaders 0.89 sail (6.6 m/s), followers 0.95 (8.2 m/s). Arenas 90 min 5150 / 777: warnings 0, voyages 25 / 25 (about 15 in 90 min before), mean pace 3.9 / 4.8 m/s (3.3 before), followers within 700 m 62% / 78%.
Live host: a watcher alone set x4 (ticks 4x), a second watcher was refused, the admin page set x2 at once; screenshot: SPEED X4 on the watcher's screen.

## Checks
`npm test` 1401, tsc (host too), builds, headless.
