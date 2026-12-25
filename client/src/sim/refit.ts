// SH-1 (docs/next-stages-plan): what the shipyard did to a ship. Three places (hull, guns, sails), two levels each, every one with a drawback.
// The levels are written on the ship (`ShipState.refit`): they go down with her, and stay behind when her captain takes another ship.
// The rules ask here at the few places where it counts: a ball that hits (guns.ts), the speed and the helm (step.ts), the loading
// (guns.ts), the men a gun needs (condition.ts). A ship without a refit gets 1 (or 0) everywhere. Pure: no Phaser, no Math.random.
import shipyardJson from '../data/shipyard.json';
import type { RefitPlace, ShipState } from './types';

export type ShipyardParams = typeof shipyardJson;
export const SHIPYARD: ShipyardParams = shipyardJson;
export const REFIT_PLACES = ['hull', 'guns', 'sails'] as const satisfies readonly RefitPlace[];

type Refitted = Pick<ShipState, 'refit'>;

export function refitLevel(ship: Refitted, place: RefitPlace): number {
  return ship.refit?.[place] ?? 0;
}

export function maxLevel(place: RefitPlace, p: ShipyardParams = SHIPYARD): number {
  return p.places[place].priceShare.length;
}

/** The number of a level in a table that starts with level I; `none` at level 0. */
const at = (table: readonly number[], level: number, none: number): number => (level > 0 ? (table[Math.min(level, table.length) - 1] ?? none) : none);

/** The share of a ball's hull damage that gets through the planking. */
export const planking = (ship: Refitted, p: ShipyardParams = SHIPYARD): number => at(p.places.hull.ballHull, refitLevel(ship, 'hull'), 1);
/** How much harder her balls strike a hull. */
export const gunPower = (ship: Refitted, p: ShipyardParams = SHIPYARD): number => at(p.places.guns.damage, refitLevel(ship, 'guns'), 1);
/** Heavier guns load slower ... */
export const refitReload = (ship: Refitted, p: ShipyardParams = SHIPYARD): number => at(p.places.guns.reload, refitLevel(ship, 'guns'), 1);
/** ... and want more men each. */
export const moreMenPerGun = (ship: Refitted, p: ShipyardParams = SHIPYARD): number => at(p.places.guns.moreMenPerGun, refitLevel(ship, 'guns'), 0);
/** The bigger sails drive her, the thicker sides hold her back. */
export const refitSpeed = (ship: Refitted, p: ShipyardParams = SHIPYARD): number => at(p.places.sails.speed, refitLevel(ship, 'sails'), 1) * at(p.places.hull.speed, refitLevel(ship, 'hull'), 1);
export const refitTurn = (ship: Refitted, p: ShipyardParams = SHIPYARD): number => at(p.places.hull.turn, refitLevel(ship, 'hull'), 1);
/** More canvas is hit more. */
export const sailsHurt = (ship: Refitted, p: ShipyardParams = SHIPYARD): number => at(p.places.sails.sailsHurt, refitLevel(ship, 'sails'), 1);

/** What the next level costs before the port's own factor: a share of what a ship of her class is worth. */
export function refitBase(valueGold: number, place: RefitPlace, level: number, p: ShipyardParams = SHIPYARD): number {
  return Math.round(valueGold * at(p.places[place].priceShare, level, 0));
}

/** What a buyer adds to the price of a ship for the work done on her. */
export function refitWorth(ship: Refitted, valueGold: number, p: ShipyardParams = SHIPYARD): number {
  let spent = 0;
  for (const place of REFIT_PLACES) for (let l = 1; l <= refitLevel(ship, place); l++) spent += refitBase(valueGold, place, l, p);
  return Math.round(spent * p.resaleShare);
}
