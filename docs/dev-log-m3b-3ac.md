# Dev log M3b 3ac (2 Dec 2026)

Your notes after the 3aa log: few ships enter the pirate port and Havana; gun, circle and building placement per port.

## Traffic (why so few visits)
- Cause: a trade route counted a port as "reached" at 300 m (`traderArriveM`), but the safe water is 255 m, so traders turned in the strait without ever entering.
- Fix: `arriveRadius(stop, islands, p)`: a route stop at a port anchorage (the haven included) uses the new `portArriveM` = 150 m (bots.json); open-water stops keep 300 m.
- Pirates and smugglers now get the pirate haven as a route stop (`pickRouteStop`).
- Arena, 90 min, seed 5150, warnings 0. Visits before -> after: Havana 1 -> 22, Santiago 0 -> 4 (8 in the first run), Port Royal 12 -> 17, Santo Domingo 0 -> 10, San Juan 0 -> 3, Pirate Haven 1 -> 3, Leogane 2 -> 1. Leogane and the haven stay quiet: their routes are rare, not blocked. Not tuned further (D37).
- Three groundings near the Port Royal pier at the west end of the spit (mode port) and one near Santiago: worked free, to watch.

## Guns and circles (tools/maps/caribbean.json, build_map.py)
`gunsPx` now snaps every point to land and accepts `[x, y, 1]` = aimed AT the anchorage.
- Havana: right gun to the east outskirts (807, 394), left gun further west (773, 391); middle gun stays at the fort.
- Port Royal: circle centre moved left (863, 588); left gun at the west end of the spit; the far-right gun on the opposite (north-west) shore at the bay entrance, aimed at the harbour.
- Santiago: circle centre down (938, 478); the two outer guns at the harbour entrance, one on each side.
- Leogane: circle left (1118, 549); the far-right gun moved to the opposite (south) shore, aimed at the port; Gonave gun stays.
- Santo Domingo: circle south (1274, 592); left gun further left (1254, 583), right gun further right (1293, 583).
- San Juan: left gun on the headland at the left edge of the town (1388, 577).
- Towns stay where they were (`townPx` fixed where the anchorage moved).

## Buildings
- Market (`market: +-1` per port): a paved square with two rows of striped stalls on a side road off the main street. Havana (east side) and Leogane (west side).
- Leogane (`hall: 1`): a town hall and three nobles' houses on the east side of the square (medium towns had none).
- Leogane `clearM` 520: forest and hills cleared round the town.

## Tests
726 pass (new: `sim/arrive3ac.test.ts`, market and Leogane hall in `portTown.test.ts`). Build and build:test OK. Version `M3b 3ac`.
