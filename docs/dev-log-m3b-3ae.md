# Dev log: M3b step 3ae (2 Dec 2026), more villages

**Version `M3b 3ae`, 727 tests.** Rest of M3c, first small version (picture only, D37).

- Ten new fishing villages in `tools/maps/caribbean.json` (`villages`): Cuba north-west, north-east, south-west (`atPx`), Grand Cayman north and south, Isla de la Juventud south, Jamaica south, Saona north, Turks south, Tortuga north. 23 villages in all, each 8 huts, a pier, boats (existing `make_villages` and village drawing, no code change).
- Not checked: village spots near ports (Puerto Rico south 286 m from San Juan, Juventud south 345 m from the haven); to be judged in the browser.
- Tests 727 pass, build and `build:test` pass, arena 30 min seed 5150: warnings 0.
- Left in M3c: your browser check, a 4 h arena on the final map.
