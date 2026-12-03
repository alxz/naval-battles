# Dev log M3b 3ab: towns reach inland, a fort with a moat at the pirate haven

2 Dec 2026, version `M3b 3ab` (both steps you asked for).
- **Towns hugged the shore**: `tools/build_map.py` now makes them deeper: main street 170 m (large) / 130 m (medium) instead of 104 / 84, 5 and 4 cross streets (was 3 and 2), up to 95 houses in a large town (was 46) and 56 in a medium one (was 28). The farthest house is 220-280 m from the flag (was about 100-130 m). The church and the square keep their place at the inland end of the main street. The sugar-cane fields are laid out after the town, so they start beyond the houses.
- **Pirate haven**: a walled fort (52 m, bastions, a gun on its sea wall, a black flag with a white dot) round the gun north of the lagoon, with a **moat**: a 6 m ditch of water round the walls with an earth causeway to the gate (`moat` in the fort data, `drawFort` in PortTowns.ts). `fort: true` and `moat: true` in the port's config. The moat is a picture only (not a rule).
- Tests: towns reach more than 200 m inland, large towns have 80+ houses, the haven fort has a moat and no house in it; the old "only large ports have a fort" test allows the haven. 722 tests pass; arena 30 min: warnings 0.
- Not checked by eye (no rendering here): the moat colours and the larger towns. Please look at Havana, Santo Domingo, San Juan and the haven.
