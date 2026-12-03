# Dev log M3b 3aa: your test of 2 Dec 19:48

Version `M3b 3aa`.
- **Lighthouse light**: the turning beam is removed completely; the lantern has a small burning light that flickers (`flameBrightness`, view/lighthouse.ts). The tower and rock stay.
- **Quay ships**: half-turned (45 degrees to the pier) for a 3/4 view; the fluyt and the caravel lie on the two sides of the main pier, bows to the same side, sterns 14 m off the shore. Test: hulls are 8+ m from every pier and 10+ m from each other. Still sprites only.
- **Shore guns too far from the port**: the map tool now keeps every gun within 260 m of the town's shore point where the coast allows it (else the old rule). Gun distances from the town now 45-259 m (before up to 480 m). Havana and Santiago use your `gunRingM` values.
- **Leogane**: the 4th gun now stands on Gonave (beside its lighthouse), aimed at the harbour, 480 m from the anchorage. It reaches the anchorage only at its far range; say if you want it nearer (the island is 520 m away).
- Arena 30 min: warnings 0. 720 tests pass. Not checked by eye (no rendering here).
- Note: the working copy of `tools/maps/caribbean.json` here had your edits (`gunRingM` for Havana / Santiago instead of `gunsPx`); the zip contains that file with my additions, so it keeps them.
