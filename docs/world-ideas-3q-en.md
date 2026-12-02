# World ideas 3q (2 Dec 2026) - Cuba, the longer map, adventures (not scheduled, D37)

## Plan patch to paste into plan v0.7 (your copy has D83-D86; mine ends at D82)
- **D87 M3c "Cuba and the Caymans"** (confirmed 2 Dec: M3c before M4 boarding). Step 1 done (3q): Cuba shortened to about 7.4 km (the `compress` step of `build_map.py`), Havana and Santiago in round bays behind straits of 220-240 m, Isla de la Juventud with the Canarreos, the three Cayman islands, open area 17.6 x 8.2 km. Next: bot routes and trade that use Havana, villages on the new islands, the pirate haven on Isla de la Juventud (D86 first version). Done when: the 4 h arena runs on the new map with no warnings and Havana gets visits from bots.
- **D88 Harbour shape rule:** a port in a bay has a round bay at least as wide as the safe water, a strait of 220 m or more (a frigate needs 45-50 m of route room on each side), at most about 2 frigate lengths of land to cross, the guns on the points of the mouth. A narrower strait needs a new rule in `unstickHeading`, `shoreGuard` and the route grid first.
- **D89 Rule of the map:** from one interesting place to the next about 2-3 minutes of sailing (Pirates!, Black Flag and Sea of Thieves do this; Naval Action needed teleports for the opposite). Realism lives in shapes and places, not in distances.

## Ideas for adventures on the map (each as a small first version, after M3c)
1. **Havana and the silver fleet:** Spain's richest port with the strongest guns; every game hour a convoy of 2-3 ships (fluyt + escorts) sails from Havana to Santo Domingo through the Windward Passage: escort it, ambush it, or sneak by.
2. **Windward Passage patrols:** the narrow place between Cuba and Hispaniola; a navy patrol and pirate ambushes by route (D79).
3. **Isla de la Juventud = the pirate haven (D86):** repair and selling loot for renegades and the player; the shoal chain of the Canarreos is a shortcut for sloops and brigantines (risk against time).
4. **Cayman turtle anchorage:** food and a little repair, no market; a place where ships meet and ambush each other.
5. **Quest board in every port** (D20 / D77): carry cargo from A to B, escort a trader, sink the named pirate; the reward and the goal line already exist in Solo.
6. **Fast sailing (D80 as a feature):** x2 / x4 over empty sea, back to x1 when a ship is in view (exists as a test aid); makes the long legs cheap.

## Screen on a phone (not in the plan)
A pass over the iPhone layout: more transparent buttons, a smaller minimap and chart text, fold the panels you do not need in a battle, the chart over the minimap. One session after M3c.

## Bots and wind
`slowCourseHeading` (3q) picks a wider angle when the straight course gives under half the top speed. Later: a proper VMG choice for beating (the tack angle that makes the most way to the goal) and "wearing" for square rigs.
