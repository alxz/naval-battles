// VIL-6 (developer's idea, parked 12 Dec, first small version): a village that flies a flag has 2 or 3 light guns at its shore.
// They fire at armed ships of an enemy side that pass close to seaward: a small arc, a short range, a light ball that does
// little harm (a warning, not a danger). Traders, prizes, struck ships and ships locked in a boarding are left alone.
// Villages of locals and hidden pirates (no flag) are silent. The guns cannot be destroyed yet (the next step).
// Pure rules: numbers in data/villages.json `guns`; random draws only from the world's seeded RNG.

import { gunSigmaDeg } from './accuracy';
import { boardingOf } from './boarding';
import { humanIds } from './captains';
import { degToRad, normalizeAngle } from './angles';
import { GUNS, ISLANDS, SHIP_CLASSES } from './data';
import { sameFlag } from './nation';
import { nextGaussian } from './random';
import { launchShoreBall, portSees, shoreAim } from './shore';
import { distanceToLand } from './land';
import { landHeight, terrainFor } from './terrain';
import { VILLAGES, VILLAGE_SITES, sideKey } from './villages';
import type { ShipState, Village, VillageParams, World } from './types';

const OWNER_BASE = 1000;

/** Balls of village number `id` carry this "ship id" (-1001, -1002, ...): never a ship, never a port's gun. */
export function villageOwnerId(id: number): number {
  return -(OWNER_BASE + id);
}

/** The village a ball owner id stands for, or 0. */
export function villageOfOwner(ownerId: number): number {
  return ownerId <= -OWNER_BASE ? -ownerId - OWNER_BASE : 0;
}

/** How many guns the village can work now: none without a flag or with too few men. */
export function villageGunCount(v: Village, p: VillageParams = VILLAGES): number {
  if (!v.flagUp || v.owner === 'locals' || v.men < p.guns.minMen) return 0;
  return v.men >= p.guns.bigMen ? p.guns.bigCount : p.guns.count;
}

/** Is this ship an enemy of the village's holder? */
export function villageHostile(world: World, v: Village, ship: ShipState): boolean {
  if (v.owner === 'locals') return false;
  const key = sideKey(world, ship);
  if (key === v.owner) return false;
  if (key.startsWith('renegade:') || v.owner.startsWith('renegade:')) return true;
  if (v.owner === 'pirates') return ship.nation !== 'pirates';
  if (ship.nation === 'pirates') return true; // a garrison and the black flag
  if (sameFlag(ship, { nation: v.owner })) return false;
  // Two nations: at war only where you serve one of them (the Navy side).
  if (world.captainSide !== 'navy') return false;
  const captain = world.ships.find((s) => s.id === humanIds(world)[0]);
  return ship.team === 0 || v.owner === captain?.nation;
}

/** Ships the gunners bother with: afloat and able to do harm. */
function worthAShot(world: World, ship: ShipState): boolean {
  if (ship.sunk || ship.struck || ship.prizeOf || boardingOf(world, ship.id)) return false;
  return !SHIP_CLASSES[ship.shipClass]?.trader || humanIds(world).includes(ship.id);
}

export interface GunSpot {
  x: number;
  y: number;
}

/** Out to sea from the village: the direction of its pier, from the shore end to the landing end (radians). */
export function seawardRad(v: Village): number {
  const site = VILLAGE_SITES[v.id - 1];
  const rx = site?.rootX ?? v.x;
  const ry = site?.rootY ?? v.y;
  return Math.atan2(v.pierY - ry, v.pierX - rx);
}

const spotCache = new Map<string, GunSpot[]>();

/** Where the guns stand: beside the pier's shore end, along the shore, pushed inland until they are on dry ground. */
export function villageGunSpots(v: Village, p: VillageParams = VILLAGES): readonly GunSpot[] {
  const cacheKey = `${v.id}:${v.pierX}:${v.pierY}`;
  const known = spotCache.get(cacheKey);
  if (known) return known;
  const site = VILLAGE_SITES[v.id - 1];
  const rx = site?.rootX ?? v.x;
  const ry = site?.rootY ?? v.y;
  const out = seawardRad(v);
  const ux = Math.cos(out);
  const uy = Math.sin(out);
  const spots = [-1, 1, 2].slice(0, p.guns.bigCount).map((k) => {
    let x = rx - uy * k * p.guns.sideM;
    let y = ry + ux * k * p.guns.sideM;
    for (let i = 0; i < 20 && distanceToLand(x, y, ISLANDS).distance > 0; i++) {
      x -= ux * 3;
      y -= uy * 3;
    }
    // A bay or a point beside the pier can leave the gun over water: draw it in toward the village.
    for (let i = 0; i < 20 && distanceToLand(x, y, ISLANDS).distance > 0; i++) {
      x += (v.x - x) * 0.15;
      y += (v.y - y) * 0.15;
    }
    return { x: Math.round(x), y: Math.round(y) };
  });
  spotCache.set(cacheKey, spots);
  return spots;
}

/** Can a gun at `spot` bear on this ship: within range and within the arc to seaward. */
export function villageBears(v: Village, spot: GunSpot, ship: { x: number; y: number }, p: VillageParams = VILLAGES): boolean {
  const dx = ship.x - spot.x;
  const dy = ship.y - spot.y;
  if (Math.hypot(dx, dy) > p.guns.rangeM) return false;
  const off = normalizeAngle(Math.atan2(dy, dx) - seawardRad(v));
  return Math.min(off, Math.abs(off - 2 * Math.PI)) <= degToRad(p.guns.arcDeg / 2);
}

/** The enemy the village fires at: the nearest to its pier that a gun can bear on and the gunners can see. */
export function villageTarget(world: World, v: Village, p: VillageParams = VILLAGES): ShipState | null {
  const count = villageGunCount(v, p);
  if (count === 0) return null;
  let best: ShipState | null = null;
  let bestD = Infinity;
  const reach = p.guns.rangeM + 200;
  for (const ship of world.ships) {
    const d = Math.hypot(ship.x - v.pierX, ship.y - v.pierY);
    if (d >= bestD || d > reach || !worthAShot(world, ship) || !villageHostile(world, v, ship)) continue;
    if (!villageGunSpots(v, p).slice(0, count).some((spot) => villageBears(v, spot, ship, p))) continue;
    if (!portSees(world, v, ship)) continue;
    best = ship;
    bestD = d;
  }
  return best;
}

/** One step: every armed village with an enemy in its arc fires its next loaded gun (one after another). */
export function stepVillageGuns(world: World, dt: number, p: VillageParams = VILLAGES): void {
  const gp = p.guns;
  if (!world.villages || world.tick % gp.thinkEveryTicks !== 0) return;
  for (const v of world.villages) {
    const count = villageGunCount(v, p);
    if (count === 0 || (v.battery && world.tick < v.battery.gapTick)) continue;
    const target = villageTarget(world, v, p);
    if (!target) continue;
    const battery = (v.battery ??= { ready: [], gapTick: 0, aimErrorDeg: 0, lastTick: 0 });
    const spots = villageGunSpots(v, p);
    for (let i = 0; i < count; i++) {
      const spot = spots[i];
      if (!spot || world.tick < (battery.ready[i] ?? 0) || !villageBears(v, spot, target, p)) continue;
      const aim = shoreAim(spot, target, dt, gp);
      if (!aim) continue;
      const sigma = gunSigmaDeg({ battleSkill: gp.battleSkill, windStrength: world.wind.strength, crewShortage: 0, gunWear: 0, ammoSpread: 1 }, { ...GUNS, gunSigmaDeg: gp.gunSigmaDeg });
      const elevation = aim.elevationDeg + battery.aimErrorDeg + nextGaussian(world) * sigma;
      const bearing = aim.bearingRad + degToRad(nextGaussian(world) * sigma);
      const ball = launchShoreBall(0, spot, bearing, elevation, gp);
      ball.shipId = villageOwnerId(v.id);
      ball.z = Math.max(gp.gunHeight, landHeight(terrainFor(ISLANDS), spot.x, spot.y) + 3); // over its own bank
      ball.crewFactor = gp.crewFactor;
      ball.id = world.nextBallId++;
      world.balls.push(ball);
      const first = battery.targetId !== target.id || world.tick - battery.lastTick > gp.quietSeconds * 30;
      world.events.push({ type: 'villageFired', villageId: v.id, targetId: target.id, x: spot.x, y: spot.y, first });
      battery.targetId = target.id;
      battery.lastTick = world.tick;
      battery.ready[i] = world.tick + Math.round(gp.reloadSeconds * 30);
      battery.gapTick = world.tick + Math.round((gp.reloadSeconds / count) * 30);
      battery.aimErrorDeg = nextGaussian(world) * gp.aimErrorSigmaDeg;
      break;
    }
  }
}
