# Dev log M3b 3u (2 Dec 2026): Havana and Santiago as ovals

Your log of 2 Dec 15:56 (build 3t, 2.5 h): warnings 0; 9 stays over 10 min in ports, Havana 4 of them, Leogane 3.

## Changes (your wish: wider strait to the east, an oval bay instead of a circle)
- `tools/maps/caribbean.json`: **Havana** bay ellipse 14 x 13 px -> 23 x 12 px radius (920 x 480 m, west-east), centre moved 4 px east; strait 220 m -> 320 m, widened to the east (x 784-800 px). **Santiago** bay 21 x 10 px radius (840 x 400 m), strait 320 m (x 932-948). Guns moved to the new mouths and rims (Havana [779,360] [802,367] [767,383]; Santiago [926,487] [951,490] [915,476]).
- The mask: `tools/maps/caribbean-mask.png` is your `naval_map_base_2000x1300.png` (2 colours, land 194/168/120, sea 26/78/102). Proof: built from it, `map.json` and `mapPicture.json` came out byte for byte the same as before this step. It was not in the repo; it is in the zip now (19 KB), commit it.
- Rebuilt: `client/src/data/map.json`, `mapPicture.json`, `docs/art/map-preview.png`, `map-overview.png`. Port checks: pocket 0.0%, open sea yes, sail round yes for all 7.
- Version `M3b 3u`.

## Result (arena 120 min, seed 5150)
Warnings 0, collisions 61. No stay over 10 min in Havana (4 before); Santiago still has 5, but all of them are warships mending or fighting in the bay (no collisions, no groundings in those stays), so it is port use and not a jam. Port Royal 4.

## Not in this step (next: 3v)
Sugar-cane fields and rivers instead of forest round Havana and Santiago, a village and a small pirate lagoon on Isla de la Juventud (D86, picture and berth only), a bigger Tortuga, rocks, a lighthouse and an east shore gun at Leogane. Parked (D37): ice in the north-east, quay ships as solid objects.

## Checks
tsc clean, 707 tests in 99 files (incl. map3c: a planned way into every port), arena as above. Browser look at the two bays is yours.
