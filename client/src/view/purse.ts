// M4-7 (your note 3 Dec: "I do not see my current score during Solo"): one short line with your gold and what your ship would fetch.
import { prizeValue } from '../sim/prize';
import type { ShipState } from '../sim/types';

/** What your ship is worth when you swap it (it is sold for this much, M4-4b): compare it with the prize's price in the plunder window. */
export function shipWorth(ship: ShipState): number {
  return prizeValue(ship.shipClass);
}

/** "GOLD 1250   SHIP ~240" (a computer) or "G 1250 SHIP~240" (a phone, M4-10: the price too). */
export function purseLine(ship: ShipState, short: boolean): string {
  const gold = Math.round(ship.gold ?? 0);
  return short ? `G ${gold} SHIP~${shipWorth(ship)}` : `GOLD ${gold}   SHIP ~${shipWorth(ship)}`;
}
