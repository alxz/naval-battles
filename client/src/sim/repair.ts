// Repair at sea ("Open Sea" package B). The same rule for you and for the bots:
// the crew mends the hull while the ship is almost stopped (sails at 25% or less) and no enemy
// afloat is within 500 m. At sea the hull can be mended only up to 75% of a full hull;
// a port does better (package C), a dock mends everything (later, for gold).
// An offender against a port's law does not repair until it is pardoned.

import { sailShare, sailsOf } from './condition';
import { cheerMend } from './aboard';
import { FLEET, atOdds } from './fleet';
import { DAMAGE, SHIP_CLASSES } from './data';
import type { DamageParams, ShipState, World } from './types';

/** Is an enemy (a ship of another team, afloat) within `range` metres? */
export function enemyWithin(ship: ShipState, world: World, range: number): boolean {
  return world.ships.some((o) => o.team !== ship.team && !o.sunk && Math.hypot(o.x - ship.x, o.y - ship.y) <= range);
}

/**
 * CR-4b2 (your log 30 Dec): in the living sea every flag is a team of its own, so a peaceful trader 400 m off kept everybody from mending.
 * There only a ship that is an enemy counts, and from `repairSafeM` (data/fleet.json); the arena keeps the old rule.
 */
export function repairStopper(ship: ShipState, world: World, d: DamageParams = DAMAGE): ShipState | undefined {
  const range = world.fleet ? FLEET.repairSafeM : d.repair.safeRange;
  return world.ships.find((o) => o.team !== ship.team && !o.sunk && Math.hypot(o.x - ship.x, o.y - ship.y) <= range && (!world.fleet || (!o.struck && atOdds(world, ship, o))));
}

/** Is there anything her crew can mend at sea? */
export function seaWork(ship: ShipState, maxShare: number = DAMAGE.repair.seaMaxShare, d: DamageParams = DAMAGE): boolean {
  return ship.hull < (SHIP_CLASSES[ship.shipClass]?.hullPoints ?? 0) * maxShare - 1e-6 || sailShare(ship) < d.repair.sailsMaxShare - 1e-9;
}

/** HYD-1: nobody goes over the side with a hammer while the hydra is about. */
function hydraWithin(ship: ShipState, world: World, range: number): boolean {
  const h = world.legends?.hydra;
  return !!h && world.tick >= h.activeTick && Math.hypot(h.x - ship.x, h.y - ship.y) <= range;
}

/**
 * May this ship repair now, and is there anything left to mend? `maxShare`: 0.75 of the hull at sea.
 * The sails are mended too, up to sailsMaxShare (spare canvas is carried; M3 step 4). Lost sailors
 * cannot be mended: a port gives new ones.
 */
export function canRepair(ship: ShipState, world: World, maxShare: number, d: DamageParams = DAMAGE): boolean {
  const full = SHIP_CLASSES[ship.shipClass]?.hullPoints ?? 0;
  if (ship.offender) return false; // port law: no mending while the shore guns are after you (sim/law.ts)
  const work = ship.hull < full * maxShare || sailShare(ship) < d.repair.sailsMaxShare;
  return !ship.sunk && ship.sailLevel <= d.repair.maxSails + 1e-9 && work && !repairStopper(ship, world, d) && !hydraWithin(ship, world, d.repair.safeRange);
}

/** One step of repair for every ship. Sets `ship.repairing` (the HUD shows it). */
export function stepRepair(world: World, dt: number, d: DamageParams = DAMAGE): void {
  for (const ship of world.ships) {
    ship.repairing = canRepair(ship, world, d.repair.seaMaxShare, d);
    if (!ship.repairing) continue;
    const params = SHIP_CLASSES[ship.shipClass];
    if (!params) continue;
    const full = params.hullPoints;
    if (ship.hull < full * d.repair.seaMaxShare) ship.hull = Math.min(full * d.repair.seaMaxShare, ship.hull + full * d.repair.sharePerSecond * cheerMend(ship) * dt);
    const sails = sailsOf(ship);
    const sailsCap = params.sailPoints * d.repair.sailsMaxShare;
    if (sails < sailsCap) ship.sails = Math.min(sailsCap, sails + params.sailPoints * d.repair.sailsPerSecond * cheerMend(ship) * dt);
  }
}
