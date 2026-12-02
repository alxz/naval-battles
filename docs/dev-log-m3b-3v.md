# Dev log M3b 3v (2 Dec 2026): Juventud lagoon and villages, a bigger Tortuga

Your log of 2 Dec 17:11 (build 3u, 1.5 h): warnings 0; Havana 13 visits, no jam. 3u works.

## Changes
- `tools/maps/caribbean.json`: on **Isla de la Juventud** a lagoon (ellipse 9 x 5 px, 360 x 200 m) with a 160 m channel to the south coast, a fishing village at the lagoon and one on the north coast. The lagoon is the place for the first pirate haven (D86); this step is the picture only, no rules, no berth in the sim.
- `tools/build_map.py` `make_villages`: a village may be placed with `atPx` (the coast point of its island nearest to a chosen map pixel), not only `side` n / s.
- **Tortuga** island 30 x 6 -> 38 x 9 px radius (760 x 180 m); the town is `medium` (28 houses) instead of `small`. The anchorage moved 60 m north (-425 -> -365); the check says pocket 0.0%, open sea yes, sail round yes.
- Rebuilt `map.json`, `mapPicture.json`, previews. Version `M3b 3v`.

## Checks
tsc clean, 707 tests in 99 files, build and build:test, arena 120 min seed 5150 warnings 0 (collisions 80; Tortuga 52 visits, no stay over 10 min as a jam). Browser look is yours (the lagoon village and the bigger Tortuga).

## Not done (next)
Two ships at the quays as drawn decoration (Havana, Santiago, Tortuga), sugar-cane fields and rivers instead of forest at Havana and Santiago, rocks, a lighthouse and an east shore gun at Leogane. They need new drawing code in `PortTowns` / `make_town`, so each is its own step. D86 rules (who may enter the lagoon, berth, no guns) need your decision before code.
