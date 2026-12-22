# HC-6: gun readiness arcs and long press course on the phone (21 Dec 2026)

**Your design:** the elevation strip stays as it is; no angle / range numbers; the range shows as the scatter oval while the slider moves and 3 s after; readiness drawn round the ship; a long press sets the course.

- **Arcs** (`view/gunArcs.ts` pure + 6 tests, `scenes/GunArcs.ts`): an ellipse a few pixels off the hull (the sails are counted into the beam). Bow arc (-45..45 deg), starboard (55..125), stern (135..225), port (235..305). One piece per gun, gun 0 at the bow end of a side. Yellow = loaded (full piece); after a shot the piece is empty and fills as the gun loads; no gunner = a thin grey piece. Drawn in world metres at depth 1.3 (the camera scales it), line widths kept in screen pixels. Only on a phone, in Solo / LAN, not with the chart, boarding or village screens open.
- **Range marker:** `GunArcs.rangeOvals`: two ovals (abeam both sides) at `gunRange` of the present elevation with the scatter of `aimSpread` (settle 0, 2 sigma). `elevMovedAt` is set by the elevation strip; `rangeMarkShown` keeps it 3 s.
- **Long press:** on a phone a tap on free sea only aims (as before in FIRE mode); a finger held still 0.6 s (10 px slop, not during a pinch) sets the course with the marker on that point; on an enemy it starts a CHASE; a short buzz where the browser allows. A tap on a port still opens its card. The second tap still fires.
- HOW page (phone): COURSE = HOLD A FINGER ON THE SEA; the arcs are explained.
- Checks: 1633 tests, tsc, builds; headless Chrome phone 844x390 (CDP touch events: tap -> aim only, 0.9 s press -> course, arcs after a broadside, ovals shown then gone after 3 s), no page errors. No `sim/` change, so no arenas.
- Limits: the PC panel is unchanged (the thin strip, hover hints and two-row panel stay parked, see the proposal of 21 Dec). The guide is not rebuilt (your word).
