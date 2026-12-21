# HC-3: the chart route and the click course agree; a route line in the game window (21 Dec 2026, `HC-3`)

From your test of HC-1 / HC-2 (21 Dec).

## What was wrong
1. **An old click course could survive a chart route.** A click waits 0.4 s for a possible double click; if the chart was opened in that moment the pending course was still sent and could overwrite the route. The ring of the old course (1.2 s) also stayed on. Now `stepCourse` drops a pending click while the chart is open, and clears the ring as soon as the route has no `course` (a route set on the chart, CLEAR, aground, sunk).
2. **The cursor on the chart** stayed the steering wheel / crosshair of the game. Now it is the usual arrow with the chart, the end cards, the banner, the boarding or village screen, the ship card, the messages window or any info card open.
3. **The chart route was invisible in the game window.** New: a faint dashed line (`0xbfe8ff`, alpha 0.32, 10 m dash / 10 m gap, continuing round the corners) from the ship along the way the helmsman takes: round the land he knows (`route.legs`), on through the later points and their turning points (`route.later`). Cut to the first screen diagonal in metres (`clipPolyline`), so nothing is drawn far off screen. A course by a click keeps its own brighter line with an arrow; the two never show together (one replaces the other).

## Code
- `view/routePath.ts` (new, pure): `routePolyline(ship, route)`, `clipPolyline(line, maxM)`; tests in `view/routePath.test.ts` (5).
- `scenes/LandingMarkers.ts`: `setRoute(line)`, `clearCourseMark()`, dashed drawing with a running dash phase.
- `scenes/SeaScene.ts` `stepCourse`: pending course dropped with the chart open, ring cleared, route line fed every frame (not in the arena, not when sunk), cursor rule extended (`windowOpen`).
- No change in `sim/` (no arena runs needed; the last ones, 5150 / 777 on HC-1, had warnings 0).

## Checks
1617 tests (+5), `tsc`, builds. Browser: PC 1280 x 720: a click sets the course; a click and the chart at once leaves the old course; a point on the chart gives `course` null, 1 point, the game line 3 points, no ring; cursor `default` with the chart open (also with M), the wheel on the sea again after closing; a new click replaces the route. Phone 844 x 390: tap on the chart adds the point and the route line shows; a tap on the sea replaces it. No page errors.

## Limits
- The line is straight to the next point while the helmsman has no plan; with a headwind he tacks, so the ship zigzags along the line.
- The chart does not show a course by a click (it has no point); parked.
