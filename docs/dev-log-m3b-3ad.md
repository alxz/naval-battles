# Dev log: M3b step 3ad (2 Dec 2026), breastworks, outpost, gun moves

**Version `M3b 3ad`, 727 tests.** Your notes after testing 3ac (21:05).

## What changed
- **Breastworks (`gunWorks`).** New per-port list in `tools/maps/caribbean.json`, one number per gun (same order as the guns): 0 = the old earth bank with a stone parapet arc, 1 = a closed ring of sandbags and stones, 2 = a mighty ring of cut stone with an inner course and earth fill (radius 13.4 m). `build_map.py` exports `gunWorks` next to `gunAim`; `PortTowns.drawGun(gun, aim, inFort, works)` draws it. A gun inside a fort is unchanged.
- **Port Royal outpost.** Config key `outpost: {gun, barracks}`: the builder finds the nearest shore round that gun, puts a small pier (22 m) there (`extraPiers`, drawn with the other piers) and two barracks (new house kind `barracks`: whitewash, slate roof, door, windows, flag) near the pier.
- **Gun moves.** Leogane: the south gun to the shore (35, 1005 m), the Gonave island gun on the mighty breastwork, the Gonave light to the island centre (px 1093, 545). Santo Domingo: the west gun closer to the shore, with a ring. Tortuga: guns spread again (north shore, left and right of the town), the third gun on the south shore of the bay aimed at the port, with a ring; `townPx [1124, 483]` keeps the town where it was.
- `townBox` adds 16 m round every gun (breastwork) and the extra piers.

## Tests
727 pass (new: gunWorks length equals gunAim, outpost, Tortuga north+south guns). Build and `build:test` pass.

## Arena
See the 3ad arena line in the next log (90 min, seed 5150).

## Not touched (D37)
Villages on Cuba and the new islands, 4 h arena on the final map: the rest of M3c.
