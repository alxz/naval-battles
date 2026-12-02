// 3r (your test 2 Dec 12:31): names over ships. The arena draws one name label per ship from a fixed set of slots;
// the slots of ArenaHud were 12 while the arena has 20 bots, so ships #13-#20 never got a name (3q fixed only ShipBars).
// One number for both, and a test that it covers the biggest arena. Pure.

/** Name / flag / hat slots: enough for the biggest arena (ARENA.maxBots) with room to spare for a battle's extra ships. */
export const LABEL_SLOTS = 32;
