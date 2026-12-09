# M4g-1: the helmsman goes round the land (D106) (8 Dec 2026, `M4g 1`)

Your proposal of 8 Dec (the route ran aground: a poor line, or islands hidden in the fog of war). Your answers: now, before D99; an honest helmsman who knows only what you have seen.

**What he knows.** `setRoute` carries your chart's islands (`known`); the reef and the port works are always known. His lookout adds every island within `lookoutM` 900 m (times the fog's visibility) each second. What he learned stays with the route when you add or move points.

**The plan.** The way from the ship to the next point is planned round the known land (A* of `sim/path.ts`, coarse grid for long trips, `planRouteGrids`). The grids of the known land are made from one mask per island (cut once and kept; the sea without islands is made once): learning an island costs a copy, about 20 ms; a plan about 15 ms. The plan keeps more room than the hull needs (`shoreRoomM` 50 m, or one ship length, for tacking); a passage too narrow for that is planned with the hull's own room. The ways between the later points are planned too, for the chart.

**On the way.** New land on the way: `LAND AHEAD!` (message and log) and a new plan. Pushed off the way (tacks, wind): a new plan, at most every 2 s. Beating to windward: when the tack would run onto a known shore within a few ship lengths, he goes about (not again for 12 s, so a big ship can come round). A point on land or in a closed harbour: the nearest open water counts as the point.

**The helm comes back** (`HELM TO YOU!`, `NO WAY ROUND!`, `AGROUND AGAIN!`): an enemy warship comes within 700 m (traders, struck ships, prizes and one already near when you set the route do not count), no way is found, or the ship touched land 3 times on this route. He takes in sail to 25% (unless you set the sails yourself).

**The chart and the minimap** draw the real way (the turning points), not the bare line.

**Checks.** `sim/helm.test.ts` (9): known islands, the masked grid equals the bots' grid, the lookout, a way round a known island, an unseen island found on the way, no way, enemies, a voyage past an unseen rock without touching land. Browser runs on the real map, 8 ports in turn, 3 times for a sloop and once for a brigantine: 0 groundings, many unseen islands rounded. A fluyt and a frigate (slow to turn) still touch land when beating out of a tight bay (the Leogane gulf); after 3 touches the helm is yours. The arena has no player route: unchanged (two 90 min arenas).

**Later (parked):** ships as obstacles, speed-aware turns for big ships, shallow water, a "safe route" switch.
