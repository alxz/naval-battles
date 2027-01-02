// VIL-6 (developer's idea, parked 12 Dec, first small version): a village that flies a flag has 2 or 3 light guns at its shore.
// They fire at armed ships of an enemy side that pass close to seaward: a small arc, a short range, a light ball that does
// little harm (a warning, not a danger). Traders, prizes, struck ships and ships locked in a boarding are left alone.
// Villages of locals and hidden pirates (no flag) are silent.
// VIL-7: round shot wrecks a gun (a few balls close to it); it is back after some minutes; live guns help in a storm.
// Pure rules: numbers in data/villages.json `guns`; random draws only from the world's seeded RNG.

import { doerOf } from './squadList';
import { STEPS_PER_SECOND } from './time';
import { relieverOf } from './missions';
import { atPeace, isFree } from './career';
import { gunSigmaDeg } from './accuracy';
import { boardingOf } from './boarding';
import { navyNations, humanIds } from './captains';
import { degToRad, normalizeAngle } from './angles';
import { GUNS, ISLANDS, SHIP_CLASSES } from './data';
import { sameFlag } from './nation';
import { nextGaussian } from './random';
import { launchShoreBall, portSees, shoreAim } from './shore';
import { distanceToLand } from './land';
import { landHeight, terrainFor } from './terrain';
import { VILLAGES, VILLAGE_SITES, gunsWorking, sideKey, villageGunCount } from './villages';
import type { Ball, ShipState, Village, VillageParams, World } from './types';

const OWNER_BASE = 1000;

/** Balls of village number `id` carry this "ship id" (-1001, -1002, ...): never a ship, never a port's gun. */
export function villageOwnerId(id: number): number {
  return -(OWNER_BASE + id);
}

/** The village a ball owner id stands for, or 0. */
export function villageOfOwner(ownerId: number): number {
  return ownerId <= -OWNER_BASE ? -ownerId - OWNER_BASE : 0;
}

export { gunsWorking, villageGunCount };

/** Is this ship an enemy of the village's holder? */
export function villageHostile(world: World, v: Village, ship: ShipState): boolean {
  if (v.owner === 'locals') return false;
  const key = sideKey(world, ship);
  if (key === v.owner) return false;
  if (key.startsWith('renegade:') || v.owner.startsWith('renegade:')) return true;
  if (relieverOf(world, v) === ship.id) return false; // MIS-1: he came to help
  if (isFree(world, doerOf(world, ship.id))) return !atPeace(ship, v.owner); // CR-0; CR-5a: his companion has his enemies (before, no village fired at her)
  if (v.owner === 'pirates') return ship.nation !== 'pirates';
  if (ship.nation === 'pirates') return true; // a garrison and the black flag
  if (sameFlag(ship, { nation: v.owner })) return false;
  if (world.arena) return true; // VIL-8: in the arena everybody else is an enemy, as at sea
  // Two nations: at war only where you serve one of them (the Navy side).
  // LAN-3: ... or where any living captain serves one of them.
  const served = navyNations(world);
  return served.has(v.owner) || (!!ship.nation && served.has(ship.nation));
}

/** Ships the gunners bother with: afloat and able to do harm. */
function worthAShot(world: World, ship: ShipState): boolean {
  if (ship.sunk || ship.struck || ship.prizeOf || boardingOf(world, ship.id)) return false;
  return !SHIP_CLASSES[ship.shipClass]?.trader || humanIds(world).includes(ship.id);
}

/** VIL-8: a merchant that passed without paying (her port had no gold) is fired at. */
function owesToll(world: World, v: Village, ship: ShipState): boolean {
  return !!ship.tollOwed?.includes(v.id) && !ship.sunk && !ship.struck && !ship.prizeOf && !boardingOf(world, ship.id) && sideKey(world, ship) !== v.owner;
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
    // Your test 17 Dec (Cuba west): a gun far up the slope (12 m) was out of reach of every ship's ball (a sloop's arc tops out
    // about 12 m): walk a high gun down toward the sea while it stays on land, until its ground is no higher than maxGroundM.
    const terrain = terrainFor(ISLANDS);
    for (let i = 0; i < 30 && landHeight(terrain, x, y) > p.guns.maxGroundM; i++) {
      const nx = x + ux * 2;
      const ny = y + uy * 2;
      if (distanceToLand(nx, ny, ISLANDS).distance > 0) break; // the next step is in the water: stay
      x = nx;
      y = ny;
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
  return Math.abs(off) <= degToRad(p.guns.arcDeg / 2); // AUD-1b: the same to both sides (one side reached a half circle)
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
    if (d >= bestD || d > reach || !(owesToll(world, v, ship) || (worthAShot(world, ship) && villageHostile(world, v, ship)))) continue;
    if (!villageGunSpots(v, p).slice(0, count).some((spot, i) => (v.gunDownUntil?.[i] ?? 0) <= world.tick && villageBears(v, spot, ship, p))) continue;
    if (!portSees(world, v, ship)) continue;
    best = ship;
    bestD = d;
  }
  return best;
}

/** VIL-7: wrecked guns whose time has passed are back. */
function mendGuns(world: World, v: Village, p: VillageParams): void {
  const down = v.gunDownUntil;
  if (!down) return;
  for (let i = 0; i < down.length; i++) {
    const until = down[i] ?? 0;
    if (until === 0 || until > world.tick) continue;
    down[i] = 0;
    const spot = villageGunSpots(v, p)[i];
    if (spot && i < villageGunCount(v, p)) world.events.push({ type: 'villageGunBack', villageId: v.id, gun: i, x: spot.x, y: spot.y });
  }
}

/** VIL-7: may this ship's guns harm this village's guns: any ship that is not of the holder's side or flag. */
export function mayWreck(world: World, v: Village, ship: ShipState): boolean {
  return sideKey(world, ship) !== v.owner && !(v.owner !== 'pirates' && !v.owner.startsWith('renegade:') && sameFlag(ship, { nation: v.owner }));
}

/**
 * VIL-7: the working gun a ship's ball strikes during the step it just made (from -> to), or null. Round shot only
 * (grape and chain do nothing to a gun): it passes within `hitRadiusM` of the gun, no higher than `gunTopM` over its ground.
 */
export function ballHitsGun(world: World, ball: Ball, from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, p: VillageParams = VILLAGES): { village: Village; gun: number } | null {
  if (ball.shipId < 0 || (ball.ammo ?? 'round') !== 'round' || !world.villages) return null;
  const gp = p.guns;
  const shooter = world.ships.find((s) => s.id === ball.shipId);
  if (!shooter) return null;
  const terrain = terrainFor(ISLANDS);
  for (const v of world.villages) {
    if (Math.abs(to.x - v.x) > 300 || Math.abs(to.y - v.y) > 300) continue;
    const count = villageGunCount(v, p);
    if (count === 0 || !mayWreck(world, v, shooter)) continue;
    const spots = villageGunSpots(v, p);
    for (let i = 0; i < count; i++) {
      const spot = spots[i];
      if (!spot || (v.gunDownUntil?.[i] ?? 0) > world.tick) continue;
      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const len = dx * dx + dy * dy;
      const t = len > 0 ? Math.max(0, Math.min(1, ((spot.x - from.x) * dx + (spot.y - from.y) * dy) / len)) : 0;
      if (Math.hypot(from.x + dx * t - spot.x, from.y + dy * t - spot.y) > gp.hitRadiusM) continue;
      if (from.z + (to.z - from.z) * t > landHeight(terrain, spot.x, spot.y) + gp.gunTopM) continue;
      return { village: v, gun: i };
    }
  }
  return null;
}

/** VIL-7: a ball struck a gun; after `hitsToSilence` of them it is a wreck for `restoreSeconds`. */
export function strikeGun(world: World, v: Village, gun: number, shipId: number, p: VillageParams = VILLAGES): void {
  const hits = (v.gunHits ??= []);
  const down = (v.gunDownUntil ??= []);
  for (let i = 0; i <= gun; i++) {
    hits[i] ??= 0; // no holes: the world is plain JSON
    down[i] ??= 0;
  }
  hits[gun] = (hits[gun] ?? 0) + 1;
  const n = hits[gun] ?? 0;
  const silenced = n >= p.guns.hitsToSilence;
  if (silenced) {
    hits[gun] = 0;
    down[gun] = world.tick + Math.round(p.guns.restoreSeconds * STEPS_PER_SECOND);
  }
  const spot = villageGunSpots(v, p)[gun]!;
  world.events.push({ type: 'villageGunHit', villageId: v.id, gun, shipId, x: spot.x, y: spot.y, hits: n, silenced, left: gunsWorking(v, world.tick, p) });
}

/** One step: every armed village with an enemy in its arc fires its next loaded gun (one after another). */
export function stepVillageGuns(world: World, dt: number, p: VillageParams = VILLAGES): void {
  const gp = p.guns;
  if (!world.villages || world.tick % gp.thinkEveryTicks !== 0) return;
  for (const v of world.villages) {
    mendGuns(world, v, p);
    const count = villageGunCount(v, p);
    if (count === 0 || (v.battery && world.tick < v.battery.gapTick)) continue;
    const target = villageTarget(world, v, p);
    if (!target) continue;
    const battery = (v.battery ??= { ready: [], gapTick: 0, aimErrorDeg: 0, lastTick: 0 });
    const spots = villageGunSpots(v, p);
    for (let i = 0; i < count; i++) {
      const spot = spots[i];
      if (!spot || (v.gunDownUntil?.[i] ?? 0) > world.tick || world.tick < (battery.ready[i] ?? 0) || !villageBears(v, spot, target, p)) continue;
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
      const first = battery.targetId !== target.id || world.tick - battery.lastTick > gp.quietSeconds * STEPS_PER_SECOND;
      world.events.push({ type: 'villageFired', villageId: v.id, targetId: target.id, x: spot.x, y: spot.y, first });
      battery.targetId = target.id;
      battery.lastTick = world.tick;
      battery.ready[i] = world.tick + Math.round(gp.reloadSeconds * STEPS_PER_SECOND);
      battery.gapTick = world.tick + Math.round((gp.reloadSeconds / Math.max(1, gunsWorking(v, world.tick, p))) * STEPS_PER_SECOND);
      battery.aimErrorDeg = nextGaussian(world) * gp.aimErrorSigmaDeg;
      break;
    }
  }
}
