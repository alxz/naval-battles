# Idea: a second pirate port in the north-east (parked, 10 Dec 2026, D37)

Source: LAN test of 10 Dec. The only pirate port (Pirate Haven, -8155 / -475) lies in the far west corner; the wind comes from the east-north-east, so the way out is downwind and the way back is upwind. A pirate captain who respawns or sells loot there loses minutes each trip.

First small version: one more `haven` in the NE (near the French / Spanish routes, for example on a small island north of Santo Domingo), built in `tools/maps/caribbean.json` and `build_map.py` by the harbour rules (D88); the respawn rule (`view/respawn.ts`) already picks the nearest pirate port. Needs: a new map seed of the ports, a check that the arena stays balanced (pirate wins, bounty sales), a re-run of `make_islands.py`. Not built because it is a map change (sim numbers shift, all seeds change) and MP 6 solves the LAN test with the side choice.
