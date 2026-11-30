# Dev log M3b 3i (30 Nov 2026)

Test of 3h: arena log 1215, battle log 1152, two screenshots (bots jammed in Santiago).

## Root causes
- Idle bots waited at `portExit` (radial), which in a closed bay is the far shore -> a Port Royal bot sat on the opposite coast.
- Solo: `isDocked` measured the distance to the anchorage only; the pier end can be 156-226 m from it, so a ship at the pier was never "docked" and was not repaired.
- Collisions at low closing speed did ~0 damage (below `minClosingSpeed`).
- Santiago pile-up: fleeing bots all run into one dead-end bay and ignore berths. Not fixed (parked, port life).

## Changes
- `sim/bot.ts`: `waitSpotOf` (open water, >=60 m clearance, beyond safe range, via water grid); renegades have no ordinary ports.
- `sim/port.ts`: `Port.quay`, `dockDistance`, `isDocked` uses min(anchorage, quay).
- `collide.ts` / `damage.json`: `collision.scrapeHull` 1.0 (slow touches scrape).
- `tools/build_map.py`: town = axis-snapped grid with streets, squares, churchyard, hall + nobles, warehouses; town slides along shore to avoid fort/tower/guns; `quay` written into map.json.
- `view/portTown.ts`, `scenes/PortTowns.ts`, `scenes/MapTiles.ts`: streets/plazas drawn, warehouses, no trees in towns, port name label in the world.
- Tests: `botWait3i.test.ts` (new), collide, portTown updated. 662 tests green; arena 60 min seed 5150: 0 warnings.

## Parked (D37)
Port life (mooring, cargo, repair animation, rest/drift, hull-width spacing, berths), pirate haven ports, lighthouses, moored barges, Solo missions and respawn, Santiago has few houses, player's 499 s grounding at Port Royal (log 1152) unexplained.
