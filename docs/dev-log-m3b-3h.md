# Dev log M3b 3h (29 Nov 2026) — EN

Your test 29 Nov 16:07 (logs naval-battle-log 1553, naval-arena-log 1607).

## Done
- **One view for the whole port, a little from above (pseudo-3D).** Every body is a prism: its top is lifted and shifted west by its height, so the south and east walls show as strips; roofs are hip roofs seen from above with a lifted ridge (four tones); a soft shadow falls south-east.
- **Shore guns** from above: earth bank with turf, stone parapet arc behind the gun, carriage with trucks and trail, barrel with bands, balls and a powder barrel. **No crew.** Each gun is aimed along the longest open water towards the anchorage (`gunAim` written by `tools/build_map.py`), so it faces the guests.
- **Forts**: walls and four diamond bastions as prisms with merlons, a yard with two barracks, a gate, the flag. **Watch tower**: drum, merlons, cone roof.
- **Church**: cross plan from above (nave, transept, round apse), a bell tower with a spire and a cross, a paved front.
- **Large ports** now have a **town hall** (arcade, clock tower with a dome and the owner's flag) on a paved square and four **nobles' houses** (two storeys, balcony, walled garden) beside it.
- `build_map.py`: kinds `hall` and `noble`, reach-up reserves per kind (house 5, noble 8, hall 10, church 12 m) so a taller building never hides the one behind it.
- `view/portTown.ts`: `House.kind`, `TownData.gunAim`, `gunBearing()`; `hallIndex` removed. Tests: hall and nobles only in large ports, every gun has an aim, `gunBearing`, overlap test uses the same reserves.

## Not done / parked (D37)
- Solo missions and bot respawn after a win: proposal only (see chat); to go into world-ideas, not into M3b.
- Groundings in the 1607 log (46; clusters at Hispaniola (0, 1600) and Jamaica (-5579, 1642), mostly bots on a route): left for M3b step 4.
