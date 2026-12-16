# E1-5c: a prize crew works free, a quiet host log (16 December 2026)

Your logs of 16 Dec (Solo 1109, LAN host + two browsers 11h30).

## What the logs said
- **Spectator arena and the switch to battle worked as designed:** ALEX-PC watched the host arena (14 s, then 1 min), the admin page switched to battle mode with 35 bots, both ALEX-PC (PC) and IPADUSER (iPad) played 16 minutes. Network: ping 1-18 ms, 60 fps, 0 stale snapshots, picture 75-128 ms behind, about 3.9 KB a snapshot (about 110 MB in 16 min for two browsers).
- **A prize ran aground 17 times on the coast of Cuba (LAN, FLUYT 52, mode port, "no route"):** a Dutch fluyt taken by your frigate sailed to Santiago, 940 m away across the land. The reason: a ship under a prize crew returned from `thinkBot` before the code that deals with groundings (D74 blocked ports, M3b 3j second grounding, M3 4c working free). A prize never tried another way and never counted the port as blocked.
- Host log: the line STATUS repeated 110 times with the same numbers while nobody was on board (game time stood still).
- Nothing else: Solo 71 min: warnings 0 (no ON LAND), 8 villages taken, no ship sunk.

## Changes
1. `sim/bot.ts`: the grounding care became one function `groundingCare` (the old code, moved); the main flow and the prize branch both call it. A prize that touches the shore a second time on the same spot works free at once and counts the port as blocked, so she chooses another port.
2. `host/lanHost.ts`: STATUS is not printed when nobody is on board and no step was made since the last line.
3. Test in `sim/botReground3j.test.ts` (a prize aground twice).

## Checked
`npm test` 1386, tsc (also the host files), builds, headless rebuilt; arenas 5150 / 777 90 min: see the end of the reply.

## Not done
- ON LAND at 27-32 m from the coast for big ships (three warnings on the same fluyt) is the old open item of the Cuba coast; with the prize fix the thrashing is shorter.
