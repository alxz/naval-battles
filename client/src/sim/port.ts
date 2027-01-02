// A neutral port ("Open Sea" package C). Simple first:
//  - round the anchorage there is safe water, kept by the port law (sim/law.ts): a law-abiding
//    ship inside takes no ramming damage and only part of a ball's damage, and whoever fires
//    there, or at it, becomes an offender whom the shore guns fire at (sim/shore.ts);
//  - a ship that lies almost still at the anchorage is repaired up to 90% of a full hull,
//    faster than at sea, even with an enemy near;
//  - bots know the same rules: a badly hurt bot runs for the port, and no bot attacks a ship in safe water.
// The full repair in a dock, for gold, comes with ports and trade (M5).

import { ammoLeftOf, buyAmmo, refillAmmo } from './ammo';
import { crewOf, sailsOf } from './condition';
import { AMMO, DAMAGE, ISLANDS, SHIP_CLASSES } from './data';
import { ECONOMY, creditLeft, crownNationOf, crownOf, payForService, portServes, spendTreasury } from './economy';
import { goldOf } from './purse';
import { isEasy } from './easy';
import { crewWanted } from './upkeep';
import { RELATIONS, feeFor, priceFactor, serves } from './relations';
import { nearestOpenWater } from './spawn';
import { captainOfMate, isMate } from './squadList';
import squadJson from '../data/squad.json';
import type { DamageParams, Island, ShipParams, ShipState, World } from './types';
import type { Point } from './path';

export interface Port {
  name: string; // the island's name
  x: number; // the anchorage, metres
  y: number;
  /** A port up an inlet: the way in, from the mouth to the anchorage (bots follow it). */
  path?: { x: number; y: number }[];
  /** The places of its shore guns, metres (port law, sim/shore.ts). */
  guns?: { x: number; y: number }[];
  /** How many ships can lie at the anchorage at once (M3 step 5): a small harbour up an inlet has fewer. */
  berths: number;
  /** M3b (D83): the nation whose flag the port flies (map ports); the port law is the same for all. */
  owner?: string;
  /** M3 step 6c: the radius of the round harbour at the head of an inlet (a small harbour only takes small ships). */
  harbourR?: number;
  /** M3b 3c: a port in a bay: the harbour boats tow within this many metres of the anchorage (else the dock range). */
  towR?: number;
  /** M3b 3i: the sea end of the pier: a second place to lie at (the anchorage is 150-230 m off the town's pier). */
  quay?: { x: number; y: number };
  /** M3b 3w (D86): a pirate haven: only renegades and ships under a pirate flag lie here; no shore guns; nobody is attacked in its safe water. */
  haven?: boolean;
}

/** The ports of these islands. */
export function portsOf(islands: readonly Island[], d: DamageParams = DAMAGE): Port[] {
  return islands.flatMap((island): Port[] => {
    if (island.ports) {
      return island.ports.map((p) => ({ name: p.name, owner: p.owner, x: p.x, y: p.y, berths: d.port.berths, ...(p.guns ? { guns: p.guns } : {}), ...(p.towM ? { towR: p.towM } : {}), ...(p.quay ? { quay: p.quay } : {}), ...(p.haven ? { haven: true } : {}), ...(p.harbourR ? { harbourR: p.harbourR } : {}) }));
    }
    if (!island.port) return [];
    const path = island.inlet?.path;
    const guns = island.port.guns;
    const berths = path ? d.port.berthsInlet : d.port.berths;
    const harbourR = island.inlet?.harbour?.r;
    return [{ name: island.name, x: island.port.x, y: island.port.y, berths, ...(path ? { path } : {}), ...(guns ? { guns } : {}), ...(harbourR !== undefined ? { harbourR } : {}) }];
  });
}

/**
 * How many berths of this port are taken (M3 step 5): ships afloat at the anchorage
 * (within the dock range), not counting `exceptId` (the one that asks).
 */
export function berthsTaken(ships: readonly ShipState[], port: Port, exceptId: number, d: DamageParams = DAMAGE): number {
  return ships.filter((s) => s.id !== exceptId && !s.sunk && Math.hypot(s.x - port.x, s.y - port.y) < d.port.dockRange).length;
}

/**
 * Where a ship waits while the port's berths are full (M3 step 5): `distanceM` off the anchorage
 * on its own side; a harbour up an inlet: off the inlet's mouth. Moved to the nearest open water
 * if that spot is on land (or too close to it).
 */
export function berthWaitSpot(port: Port, ship: ShipState, params: ShipParams, islands: readonly Island[], distanceM: number): { x: number; y: number } {
  let spot: { x: number; y: number };
  const path = port.path;
  if (path && path.length > 0) {
    const a = path[0]!;
    const b = path[1] ?? a;
    const len = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    spot = { x: a.x + ((a.x - b.x) / len) * 150, y: a.y + ((a.y - b.y) / len) * 150 };
  } else {
    const dx = ship.x - port.x;
    const dy = ship.y - port.y;
    const len = Math.hypot(dx, dy) || 1;
    spot = { x: port.x + (dx / len) * distanceM, y: port.y + (dy / len) * distanceM };
  }
  return nearestOpenWater(spot.x, spot.y, params, islands) ?? spot;
}

/**
 * Where a ship sailing to this port should head now. A port in open water: the anchorage.
 * A port up an inlet: first the mouth, then a point two steps further along the way in,
 * so the ship follows the bends instead of cutting across the land.
 */
export function portWaypoint(x: number, y: number, port: Port): { x: number; y: number; inside: boolean } {
  const path = port.path;
  if (!path || path.length === 0) return { x: port.x, y: port.y, inside: false };
  let best = 0;
  let bestD = Infinity;
  path.forEach((p, i) => {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  const inside = bestD < 90;
  if (!inside) {
    // Not on the way in yet: sail to a point off the mouth, then in.
    const a = path[0]!;
    const b = path[1] ?? a;
    const len = Math.hypot(a.x - b.x, a.y - b.y) || 1;
    const off = { x: a.x + ((a.x - b.x) / len) * 120, y: a.y + ((a.y - b.y) / len) * 120 };
    return Math.hypot(off.x - x, off.y - y) < 60 || best > 0 ? { ...path[Math.min(path.length - 1, best + 1)]!, inside } : { ...off, inside };
  }
  const next = path[Math.min(path.length - 1, best + 2)]!;
  return { x: next.x, y: next.y, inside };
}

/**
 * The way out of a harbour up an inlet (M3 step 8): a ship on the inlet (within `onPathM` of its middle line,
 * or in the round harbour at its head) heads for the point of the middle line two steps nearer the mouth, so it
 * follows the bends out instead of cutting the inside of a bend (the arena logs: 42 of 64 groundings at the
 * Isla Verde inlet's bend, on a straight line from the harbour to the mouth). Null when the ship is not on the
 * inlet, or is already at the mouth (then it sails straight out).
 */
export function inletWayOut(x: number, y: number, port: Port, onPathM = 90): Point | null {
  const path = port.path;
  if (!path || path.length < 3) return null;
  let best = -1;
  let bestD = Infinity;
  path.forEach((q, i) => {
    const d = Math.hypot(q.x - x, q.y - y);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  });
  const inHarbourBasin = port.harbourR !== undefined && Math.hypot(port.x - x, port.y - y) <= port.harbourR;
  if ((bestD > onPathM && !inHarbourBasin) || best <= 1) return null;
  const next = path[best - 2]!;
  return { x: next.x, y: next.y };
}

/**
 * Is this point in a port's harbour (M3 step 6c), where the harbour boats tow ships: up an inlet
 * (within towPathM of its middle line, or in the round harbour at its head), or within the dock
 * range of an anchorage in open water.
 */
export function inHarbour(x: number, y: number, ports: readonly Port[], d: DamageParams = DAMAGE): boolean {
  for (const port of ports) {
    const dist = Math.hypot(port.x - x, port.y - y);
    if (dist <= Math.max(d.port.dockRange, port.towR ?? 0)) return true;
    // M3 step 6e (speed): beyond the farthest point of the harbour, no need to look at the inlet.
    if (dist > harbourReach(port, d)) continue;
    const path = port.path;
    if (!path) continue;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1]!;
      const b = path[i]!;
      const lx = b.x - a.x;
      const ly = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((x - a.x) * lx + (y - a.y) * ly) / (lx * lx + ly * ly || 1)));
      if (Math.hypot(a.x + lx * t - x, a.y + ly * t - y) <= d.port.towPathM) return true;
    }
  }
  return false;
}

/** FIX-3: is this ship in the harbour of the port, or just off it: does water within `m` metres of her, on any side, belong to it? */
export function offHarbour(x: number, y: number, port: Port, m: number): boolean {
  if (inHarbour(x, y, [port])) return true;
  return [0, 1, 2, 3, 4, 5, 6, 7].some((k) => inHarbour(x + Math.cos((k * Math.PI) / 4) * m, y + Math.sin((k * Math.PI) / 4) * m, [port]));
}

const reachCache = new WeakMap<Port, number>();
/** How far from the anchorage the harbour (the inlet with towPathM on each side) reaches, metres. */
function harbourReach(port: Port, d: DamageParams): number {
  let r = reachCache.get(port);
  if (r === undefined) {
    r = d.port.dockRange;
    for (const p of port.path ?? []) r = Math.max(r, Math.hypot(p.x - port.x, p.y - port.y) + d.port.towPathM);
    reachCache.set(port, r);
  }
  return r;
}

const portCache = new WeakMap<readonly Island[], Port[]>();
/** The ports of these islands, worked out once. */
export function portsCached(islands: readonly Island[]): Port[] {
  let ports = portCache.get(islands);
  if (!ports) {
    ports = portsOf(islands);
    portCache.set(islands, ports);
  }
  return ports;
}

/** The ports of the game's sea. */
export const PORTS: Port[] = portsOf(ISLANDS);

/** The nearest port to a point and the distance to it, or null if the sea has no port. */
export function nearestPort(x: number, y: number, ports: readonly Port[] = PORTS): { port: Port; distance: number } | null {
  let best: { port: Port; distance: number } | null = null;
  for (const port of ports) {
    const distance = Math.hypot(port.x - x, port.y - y);
    if (!best || distance < best.distance) best = { port, distance };
  }
  return best;
}

/** Is this point in the safe water of a port? */
export function inSafeWater(x: number, y: number, ports: readonly Port[] = PORTS, d: DamageParams = DAMAGE): boolean {
  const near = nearestPort(x, y, ports);
  return near !== null && near.distance <= d.port.safeRange;
}

/**
 * Does this ship lie at the anchorage, slow enough for the port's carpenters to work?
 * A port does not serve a ship that broke its peace (port law, sim/law.ts).
 */
export function isDocked(ship: ShipState, ports: readonly Port[] = PORTS, d: DamageParams = DAMAGE): boolean {
  if (ship.sunk || Math.abs(ship.speed) > d.port.maxDockSpeed) return false;
  return ports.some((port) => {
    if (ship.offender !== undefined && ports[ship.offender.port] === port) return false;
    return dockDistance(ship.x, ship.y, port) <= d.port.dockRange;
  });
}

/** How far a point is from the nearest place to lie at in this port: the anchorage or the sea end of the pier (M3b 3i). */
export function dockDistance(x: number, y: number, port: Port): number {
  const a = Math.hypot(port.x - x, port.y - y);
  return port.quay ? Math.min(a, Math.hypot(port.quay.x - x, port.quay.y - y)) : a;
}

/**
 * E2-3: a ship that cannot pay is patched for nothing up to `patchShare` of her hull and sails, so that nobody is stuck in port.
 * Tells her once a stay. True when it did some work.
 */
function patch(world: World, ship: ShipState, params: ShipParams, at: number, dt: number, d: DamageParams): boolean {
  const share = ECONOMY.patchShare ?? 0;
  let work = false;
  if (ship.hull < params.hullPoints * share) {
    ship.hull = Math.min(params.hullPoints * share, ship.hull + params.hullPoints * d.port.sharePerSecond * dt);
    work = true;
  }
  const sails = sailsOf(ship);
  if (sails < params.sailPoints * share) {
    ship.sails = Math.min(params.sailPoints * share, sails + params.sailPoints * d.port.sailsPerSecond * dt);
    work = true;
  }
  const call = world.economy?.calls[ship.id];
  if (work && call && !call.patched) {
    call.patched = true;
    world.events.push({ type: 'patched', shipId: ship.id, port: at });
  }
  return work;
}

/** CR-4b: is the companion near enough to the port, and slow enough, for its boats? (Her captain lies at the anchorage.) */
export function mateAtPort(ship: ShipState, port: Port): boolean {
  return !ship.sunk && !ship.struck && !ship.offender && Math.abs(ship.speed) <= squadJson.careMps && dockDistance(ship.x, ship.y, port) <= squadJson.careM;
}

/**
 * One step of repair in port for every docked ship. Run it after the repair at sea:
 * it keeps `ship.repairing` true while the port still has work to do.
 */
export function stepPortRepair(world: World, dt: number, ports: readonly Port[] = PORTS, d: DamageParams = DAMAGE): void {
  for (const ship of world.ships) {
    const params = SHIP_CLASSES[ship.shipClass];
    if (!params) continue;
    // CR-4b: a companion is served while her captain lies at the anchorage and she is near the port: he pays, and the port sees his name
    const mate = isMate(world, ship.id);
    const payer = mate ? captainOfMate(world, ship.id) : ship;
    if (!payer || !isDocked(payer, ports, d)) continue;
    const at = ports.findIndex((port) => dockDistance(payer.x, payer.y, port) <= d.port.dockRange);
    if (mate && !mateAtPort(ship, ports[at]!)) continue;
    const asks = mate ? { ...ship, repute: payer.repute, haggle: payer.haggle } : ship;
    const port = ports[at]!;
    const money = isEasy(world, payer.id) ? undefined : world.economy?.ports[at]; // EASY-1: a cabin boy gets it for nothing. E1-5: powder and new hands are sold; a world without money (old tests) gives them as before
    if (!portServes(world, payer.id, at)) {
      // E1-1: no fee paid: no repair and no powder; a few hands sign on all the same. E2-3: and the free patch to stay afloat.
      const most = Math.floor(params.crew * ECONOMY.unpaidCrewShare);
      if (crewOf(ship) < most) {
        ship.crew = Math.min(most, crewOf(ship) + d.port.crewPerSecond * dt);
        ship.repairing = true;
      }
      if (money && patch(world, ship, params, at, dt, d)) ship.repairing = true;
      continue;
    }
    let work = false;
    // E2-1 / E2-3: her own nation's warships (pirates in their haven) are kept on the Crown's warrant: the Crown pays, not the captain.
    // A Crown with nothing left does no work (the free patch still holds); a merchant always pays herself.
    const kept = !!money && !params.trader && !!ship.nation && port.owner === ship.nation;
    const crown = kept ? crownOf(world, crownNationOf(port)) ?? money : undefined;
    const hullAdd = ship.hull < params.hullPoints * d.port.maxShare ? Math.min(params.hullPoints * d.port.maxShare - ship.hull, params.hullPoints * d.port.sharePerSecond * dt) : 0;
    const sails = sailsOf(ship);
    const sailAdd = sails < params.sailPoints ? Math.min(params.sailPoints - sails, params.sailPoints * d.port.sailsPerSecond * dt) : 0;
    if (hullAdd > 0 || sailAdd > 0) {
      let mend = true;
      if (kept) {
        mend = spendTreasury(crown!, hullAdd * (ECONOMY.repairGoldPerHull ?? 0) + sailAdd * (ECONOMY.repairGoldPerSail ?? 0), 'warrants');
      } else if (money) {
        // E2-3: everybody else pays the price list, times how the port sees her flag (own x0.5 ... enemy x3)
        const factor = priceFactor(asks, port, true); // CR-2, REP-1
        const owed = (ship.repairOwed ?? 0) + (hullAdd * (ECONOMY.repairPricePerHull ?? 0) + sailAdd * (ECONOMY.repairPricePerSail ?? 0)) * factor;
        const whole = Math.floor(owed);
        const value = params.valueGold ?? 0;
        if (whole <= 0) ship.repairOwed = owed;
        else if (goldOf(world, payer) + creditLeft(world, payer, port, value) >= whole) {
          payForService(world, payer, port, money, whole, value);
          money.repairSold = (money.repairSold ?? 0) + whole;
          ship.repairOwed = owed - whole;
        } else mend = false;
      }
      if (mend) {
        ship.hull += hullAdd;
        if (sailAdd > 0) ship.sails = sails + sailAdd;
        work = true;
      } else if (patch(world, ship, params, at, dt, d)) work = true;
    }
    const crew = crewOf(ship);
    // E1-4: a port of a nation at war with hers (and a nation's port for a pirate) mends her but sells no powder and signs on no hands.
    const hands = crewWanted(world, ship.id, params.crew, params.sailCrew); // ECO-1a
    if (crew < hands && serves(ship, port, 'crew')) {
      let next = Math.min(hands, crew + d.port.crewPerSecond * dt);
      const price = money ? feeFor(asks, port, ECONOMY.crewPrice ?? 0, { ...RELATIONS, classFee: {} }) : 0;
      if (money && price > 0) {
        // whole hands are paid for as each one signs on; with less gold than that she gets fewer
        const crossed = Math.floor(next + 1e-9) - Math.floor(crew + 1e-9);
        if (crossed > 0) {
          const have = kept ? crown!.treasury : goldOf(world, payer);
          const take = Math.min(crossed, Math.floor(have / price));
          if (take < crossed) next = Math.min(next, Math.floor(crew + 1e-9) + take + 0.999);
          if (take > 0) {
            if (kept) {
              crown!.treasury -= take * price;
              crown!.warrants = (crown!.warrants ?? 0) + take * price;
            } else {
              payer.gold = have - take * price;
              money.treasury += take * price;
            }
            money.supplies = (money.supplies ?? 0) + take * price;
          }
        }
      }
      if (next > crew) {
        ship.crew = next;
        work = true;
      }
    }
    if (serves(ship, port, 'ammo')) {
      if (!money) refillAmmo(ship);
      else if (ammoLeftOf(ship, 'chain') < AMMO.startBroadsides.chain || ammoLeftOf(ship, 'grape') < AMMO.startBroadsides.grape) {
        const unit = (type: 'chain' | 'grape'): number => feeFor(asks, port, type === 'chain' ? ECONOMY.chainPrice ?? 0 : ECONOMY.grapePrice ?? 0);
        const got = buyAmmo(ship, kept ? crown!.treasury : goldOf(world, payer), unit);
        if (got.spent > 0) {
          if (kept) {
            crown!.treasury -= got.spent;
            crown!.warrants = (crown!.warrants ?? 0) + got.spent;
          } else {
            payer.gold = goldOf(world, payer) - got.spent;
            money.treasury += got.spent;
          }
          money.supplies = (money.supplies ?? 0) + got.spent;
        }
      }
    }
    if (work) ship.repairing = true;
  }
}
