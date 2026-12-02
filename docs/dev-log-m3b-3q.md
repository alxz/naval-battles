# Dev log M3b 3q + M3c step 1 (2 Dec 2026): fixes, a shorter Cuba, harbours behind straits

Your test of 2 Dec 10:14 (log `naval-arena-log-2026-12-02-1014.txt`, 2:32 game time, warnings 0) and the answers to my 3p questions.

## Findings in the log and screenshots
- **Labels missing over ships:** `ShipBars` had `MAX_LABELS = 8` slots (name, flag, hat) while the arena has 20+ ships; only the first 8 ships got a label. Now 24.
- **Salt Witch (fluyt) lay 100 min in Port Royal's harbour, 56 of the 112 groundings of the log.**
- **Slow ships, bots hovering near a port:** the same root as below plus a poor course for the wind.
- **Isla Verde / Havana "Night Heron" at the port:** not reproduced alone; the bay and strait of Havana were rebuilt anyway.

## Fixes (3q)
- `ShipBars`: `MAX_LABELS` 8 -> 24.
- **Snow and ice** (`scenes/Christmas.ts`, texture `snow3-`): no snow on a sail (the cloth mask is grown by 2 px), none on masts and yards (dark wood), a deep layer (50% of the pixels) on the deck, **ice** along the top of the sides: pale blue pixels with white flecks.
- **A ship pinned against a shore** (`unstickHeading`, new `shoreDirection`): when the shore is closer than a hull length the "fat" test finds land on every heading, and the fastest heading was taken, often straight into the land (a fluyt, 146 groundings in 60 min on the south coast of Hispaniola, found with a trace on the real map). Now a heading that only the bare hull can sail counts (30 points) and a heading away from the shore adds up to 40. Test in `escape3o.test.ts`.
- **Slow courses** (`slowCourseHeading`, `bots.json` `slowShare` 0.5, `slowGain` 1.25, `slowOffDeg` 70): when the straight course to the goal gives under half the top speed, a bot sails up to 70 degrees off it if (speed x cosine) is 1.25 times better; it keeps the side for the tack cooldown. `slowCourse3q.test.ts`.

## M3c step 1: the map (your decisions: shorten Cuba, M3c before M4)
- `tools/build_map.py`: new step `compress` (cut a band of columns out of a long island and slide the west part east; the mask file is untouched). Cuba: 190 px (3.8 km) cut, west part 30 px south, Cuba now about 7.4 km (was 11.2).
- Open area **17.6 x 8.2 km** (was 21.4 x 8.2; `active.px` x0 620). The start (-1000, -500) did not move.
- **Havana** and **Santiago** lie in round bays behind straits: Havana bay 14 x 13 px (280 x 260 m) and a strait 220 m wide, about 160 m long inside the land; Santiago bay 280 x 220 m, strait 240 m wide. Guns by hand (`gunsPx`) on the points of the mouths and the rim of the bay. Your wish was 84-100 m; a frigate needs a route room of 45-50 m on each side, so 100 m leaves no way at all and 160 m made the bots jam in the strait (traces); 220-240 m works.
- New islands: **Isla de la Juventud** with four Canarreos islets, **Grand Cayman**, **Little Cayman**, **Cayman Brac**; labels on the chart.
- **Navigation:** the bots' grids are made at start from `map.json` (clearance per class); the world bounds (`map.json` `bounds`) moved with the map. A new test `map3c.test.ts`: a frigate, a fluyt and a sloop have a planned way from open water into each of the seven ports.
- Headless arena 60 min seed 5150: warnings 0, 5 groundings (was 27 toggles for one ship in a 60 min run on seed 1 before the fix).

## Not done (D37, in `world-ideas-3q-en.md`)
Adventures and tasks on the longer map, quest board, the silver fleet from Havana, the pirate haven on Isla de la Juventud (D86), fast sailing over empty sea, a screen pass for phones (transparent buttons, smaller texts), villages on the new islands.
