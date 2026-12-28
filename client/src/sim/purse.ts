// The gold aboard a ship. AU2-1b: one place for it: gold that came before the first look into the purse used to take the place of the gold she was born with.
import { SHIP_CLASSES } from './data';
import { nextRandom } from './random';
import type { ShipState, World } from './types';

/** The gold aboard; rolled from the class range the first time it is asked (seeded). */
export function goldOf(world: World, ship: ShipState): number {
  if (ship.gold === undefined) {
    const params = SHIP_CLASSES[ship.shipClass];
    const lo = params?.goldMin ?? 0;
    const hi = params?.goldMax ?? lo;
    ship.gold = Math.round(lo + (hi - lo) * nextRandom(world));
  }
  return ship.gold;
}

/** Gold comes aboard. Always by this way, never `ship.gold = (ship.gold ?? 0) + ...`. */
export function addGold(world: World, ship: ShipState, gold: number): void {
  ship.gold = goldOf(world, ship) + gold;
}
