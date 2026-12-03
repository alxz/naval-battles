# Dev log M3b 3z: lighthouses, a Leogane gun, cleared forest, sugar-cane fields

2 Dec 2026, version `M3b 3z`. Your list of 2 Dec (lighthouses, cliffs, Leogane gun, forest round towns, fields).

- **Lighthouses** (`scenes/Lighthouses.ts`, `view/lighthouse.ts`, map config `lighthouses`): two, 46 m tall, red and white bands, a rocky headland with a steep cliff face, a lantern room and a light beam that turns once in 9 s (a wedge picture turned with setRotation, added light; each light has its own start phase). Havana light: at the tip of the east spit beside the gun. Gonave light: on the east end of Gonave, opposite Leogane. A picture only (no rules).
- **Leogane**: a 4th shore gun on the east shore of the harbour, aimed at the anchorage (`extraGunsPx` in the map config).
- **Forest**: round every town the forest and hill layers are cut away (radius: large 420 m, medium 320 m, small 160 m, village 90 m; `clearM` per port). The grass layer stays.
- **Fields**: Havana 9, Santiago 8, Santo Domingo 5, San Juan 5 rectangles of sugar cane (100x60 / 60x100 / 120x66 m), inland of the town, never on houses, streets, fort, tower or guns, never touching each other (`make_fields` in `tools/build_map.py`, drawn by `MapTiles.fields`: a dirt edge, rows, tufts). Port Royal got none (a narrow spit). `fields` in the map config says how many.
- Tests: lighthouse tests, a fields test (Havana, Santiago: none on a house or on another field, all cleared of trees). 720 pass; arena 40 min: warnings 0.
- Not checked by eye (no rendering here): the lighthouse picture, the beam brightness, the field colours. Please look at Havana, Gonave and Santiago and tell me what to tune (beam length / alpha in Lighthouses.ts, field colours in MapTiles.fields).
- Not done: the towns themselves still hug the shore (their layout is generated at the shore); a moat / bastion round the haven guns; cliffs are only the lighthouse rock (the natural cliffs stay off the 450 m round towns).
