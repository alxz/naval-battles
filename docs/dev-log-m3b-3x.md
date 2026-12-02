# Dev log M3b 3x: two ships at the quay of medium towns

2 Dec 2026, version `M3b 3x`. Your wish: 2-3 big ships at the quays of Havana, Santiago, Tortuga.
- Large towns (Havana, Port Royal, Santo Domingo, San Juan) already had 2 sailing ships at the pier ends: unchanged.
- Medium towns (Santiago, Tortuga, Leogane) got two: one at the main pier, one at the side pier pushed 12 m aside (`boatsAt` in `view/portTown.ts`). A picture only (D37: solid ships with ram damage are parked in `world-ideas-3s`).
- Test: a medium town has 2 ships more than 20 m apart. 713 tests pass; build and build:test pass. Not checked by eye (no rendering here): please look at Santiago and Tortuga.
- Next: sugar-cane fields and rivers at Havana / Santiago; Leogane rocks, lighthouse, east gun.
