# AU2-14: two old bugs

28 December 2026, decision D191. Both were found during the splitting (AU2-6, fuzz). Solo and LAN.

| It was | It is |
|---|---|
| **Solo:** the first goal after the page is loaded was always "sink that pirate" (for a pirate "capture a ship") | the first goal is drawn from the seed of the battle, like all the others |
| **LAN:** a captain left the game in the middle of a storm and came back under another flag. The storm went on for his new sloop, and at its end the landed men came aboard on top of a full crew (98 men on a sloop for 63) | the storm ends with the old ship; the landed men are lost, the new sloop has her own crew |
| **LAN:** the same with a boarding: the new sloop stayed tied to the other ship | the boarding is cut, the other ship is free |

**Why, goal:** the goal was drawn some lines before the seed of the battle was written down. Now the seed is written first (`BattleSession.restart`).

**Why, LAN:** a new ship in this game is the old one, mended and set down in a port (`placeShip`). Nobody told the storm, the boarding and the dig that she had gone. Now `sim/leaveBehind.ts` does it, for every use of `placeShip`. Men lent to the walls of a friendly village stay there. The other captains hear of it (`HostCore.place` sends the events).

**Not changed:** a lost line. Who comes back under the same flag finds his ship, his men and his storm as they were (there is a test).

**Checks:** 2494 tests (4 new, `net/lanNewShip.test.ts`); both arenas the same play as before (5150 `68f9c9b947eeee26`, 777 `fa4aceb993e1fb14`), warnings 0; `npm run fuzz`, 12 minutes, seeds 1, 2, 3: clean (seed 2 failed before); the first goal in Chrome: 8 fresh pages gave one and the same goal before, 4 kinds now.
