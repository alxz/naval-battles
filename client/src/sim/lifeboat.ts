/**
 * M4-5 (D84): lifeboats, first version. When a ship sinks, a part of its survivors (`LIFEBOAT.share`) row away in one boat.
 * The boat drifts down the wind for `seconds`. A ship that comes near and is not fighting for its life takes the men aboard
 * (they join its crew, D64: never above its full crew). Untaken, the boat vanishes. Bots do not look for boats yet (later).
 * Not for a ship that was abandoned by its captain (taking a prize as the player's ship) or that nobody sank at sea.
 */
import { crewOf } from './condition';
import { LIFEBOAT, SHIP_CLASSES } from './data';
import type { Lifeboat, LifeboatParams, ShipState, World } from './types';

/** Men in the boat of a ship that sank with `crew` men aboard (0 = no boat). */
export function boatMen(crew: number, p: LifeboatParams = LIFEBOAT): number {
  const men = Math.min(p.maxMen, Math.floor(crew * p.share));
  return men < p.minMen ? 0 : men;
}

/** How many of the boat's men a ship can take (its crew never goes above full). */
export function menTaken(boatMen: number, ship: ShipState, p: LifeboatParams = LIFEBOAT): number {
  const full = SHIP_CLASSES[ship.shipClass]?.crew ?? crewOf(ship);
  void p;
  return Math.max(0, Math.min(boatMen, Math.floor(full - crewOf(ship))));
}

/** Call at the end of a step: launch boats for the ships that sank in it; move the boats; let ships pick them up. */
export function stepLifeboats(world: World, dt: number, p: LifeboatParams = LIFEBOAT): void {
  for (const e of world.events) {
    if (e.type !== 'sunk' || e.byShipId === -2) continue; // -2: an abandoned hull (the player took a ship)
    const ship = world.ships.find((s) => s.id === e.shipId);
    if (!ship) continue;
    const men = boatMen(crewOf(ship), p);
    if (men <= 0) continue;
    (world.lifeboats ??= []).push({ fromId: ship.id, x: e.x, y: e.y, men, seconds: 0 });
    world.events.push({ type: 'lifeboat', shipId: ship.id, x: e.x, y: e.y, men });
  }
  const boats = world.lifeboats;
  if (!boats || boats.length === 0) return;
  const away = world.wind.fromRad + Math.PI; // down the wind
  const keep: Lifeboat[] = [];
  for (const boat of boats) {
    boat.seconds += dt;
    boat.x += Math.cos(away) * p.driftMs * dt;
    boat.y += Math.sin(away) * p.driftMs * dt;
    if (boat.seconds > p.seconds) continue;
    const rescuer = world.ships.find((s) => !s.sunk && !s.struck && !s.abandoned && s.id !== boat.fromId && Math.hypot(s.x - boat.x, s.y - boat.y) <= p.pickupM && Math.abs(s.speed) <= p.maxSpeedMs && menTaken(boat.men, s) > 0);
    if (rescuer) {
      const n = menTaken(boat.men, rescuer, p);
      rescuer.crew = crewOf(rescuer) + n;
      world.events.push({ type: 'rescued', shipId: boat.fromId, byShipId: rescuer.id, men: n });
      continue;
    }
    keep.push(boat);
  }
  world.lifeboats = keep;
}

/**
 * M4-11 (your question 4 Dec: do the bots save the boats? They did not: 5 boats, 0 men taken in 90 min).
 * The nearest boat a ship on cruise could take men from: within `seekM` (what a look-out sees from the deck), men that fit aboard.
 */
export function boatToRescue(world: World, ship: ShipState, seekM: number): Lifeboat | null {
  let best: Lifeboat | null = null;
  let bestD = seekM;
  for (const boat of world.lifeboats ?? []) {
    if (boat.fromId === ship.id || menTaken(boat.men, ship) <= 0) continue;
    const d = Math.hypot(boat.x - ship.x, boat.y - ship.y);
    if (d < bestD) {
      best = boat;
      bestD = d;
    }
  }
  return best;
}
