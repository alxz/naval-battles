# M3b 3o (1 Dec 2026, evening)

## Fix: a fleeing ship stuck in a pocket (your log 1847)
- Finding: a fluyt fleeing inside Port Royal's harbour ran aground 24 times in 10 minutes (6 separate incidents): working free only turned the bow, then the flight heading ("away from the enemy") pulled it back into the pocket.
- Now: the second working free in the same trap while the bot is in flee / repair / breakOff sets `bot.escape`, an open-water point from `escapePoint` (rings of 300-1500 m round the ship, 150 m clear of any shore, far from the enemy but not far from the ship, with a planned way). For `escapeSeconds` (120) or until it is within `escapeArriveM` (100 m) the flight goal is that point, by the planned way (`via`). Numbers in `bots.json`; tests in `escape3o.test.ts`.

## M3b "done when": the 4-hour arena
Plan: "the headless arena runs 4 hours on the new map with no stuck warnings and about the same wins an hour as on the test sea" (test sea: 20-37 sinkings an hour with 10 bots; 22.8-27.5 at steps 4-5).
4 runs x 240 min, 20 bots, seeds 5150 / 4242 / 777 / 31337 (a headless run takes 12-15 min real):
- warnings 0 in all four;
- wins: 89 / 130 / 108 / 102 = 22 / 33 / 27 / 25 an hour;
- separate groundings (a new one more than 60 s after the last, same ship): 6 / 5 / 7 / 6 in 4 hours each; all groundings 31 / 35 / 39 / 23;
- collisions 158-189 in 4 hours.
So the criterion is met by the numbers. Open for your own check: a long run in the browser.

## Ideas written down (not scheduled, D37)
`docs/world-ideas-3o-en.md` / `-ru.md`: pirate haven (proposed D86), port life (D85), the Cuba channel, elves in the sprites. None of them enters M3b.
