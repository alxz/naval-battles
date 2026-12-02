# Dev log M3b 3w: the pirate haven (D86), first version

Date: 2 Dec 2026. Version `M3b 3w`.

## What you decided
- Who may use it: renegades (black flag) and any pirate-flag ship (also a hidden pirate under a false flag).
- Services: as a normal port (repair up to 90%), **no shore guns**.
- 2 berths, safe water for all: nobody is attacked inside the 255 m circle.

## What changed
- Map: new port **Pirate Haven** (owner `pirates`) in the Juventud lagoon (`tools/maps/caribbean.json`: `haven`, `harbourM` 100, `anchorClearM` 60, `towM` 250). The lagoon village entry was removed (the port has its own small town). `build_map.py` writes `haven: true`, `guns: []`, `harbourR` to `map.json`; pirate colours added to `OWNER`.
- `Port.haven` (sim/port.ts). The haven is a small round harbour: `harbourR` 100 m x `harbourLengthShare` 0.7 = ships up to 70 m (sloop, brigantine, fluyt; a frigate cannot enter).
- `portsForBot(bot, ports, params, p, pirate)`: renegade -> only the haven; pirate (hidden or not) -> ordinary ports + haven; every other ship -> ordinary ports, never the haven. Callers pass `isPirate(ship)`.
- Trade runs (`tradeStopsFor`) never use the haven as a stop.
- Law: `outlawRenegades` skips a haven: a renegade is not an offender there. A ship that fires inside still becomes an offender (no protection), as at any port.
- Tests: `haven3w.test.ts` (new), updated `map.test.ts` (8 ports), `map3c.test.ts` (8 ports, small harbours skipped for big ships), `botWait3i.test.ts` (haven rules). 712 tests pass.

## Arena check (120 min, seed 5150)
Warnings 0. Pirate Haven: 5 visits, 67 ship-minutes within 700 m, 3 ships at once at most; 4 warships and 1 trader counted (a fluyt passed through the circle on its way, it does not stop there).

## Not done (parked)
Two drawn ships at quays; sugar-cane fields and rivers at Havana / Santiago; Leogane rocks, lighthouse, east shore gun; ice in the north-east, solid quay ships, Solo delivery mode, Solo respawn (D37).
