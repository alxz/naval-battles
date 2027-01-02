// HYD-1 (docs/rep-myths-plan 4): the hydra of the warm south. The kraken holds a ship; the hydra does not: nine heads come up round a place
// ahead of a captain and spit fire.
//   - 20 seconds of warning: the sea boils there; who turns away is not in the ring when they rise;
//   - a head spits at the place where a ship is going to be (not quite): a ship that turns or changes her speed is missed. A hit is a fire wound,
//     some hull and some sails;
//   - a head that is cut grows again after `regrowS`, weaker than before, but no more than `regrowTimes` times (once). All of them down at the same time: she sinks, and the hoard is shared by
//     the damage done. Chain shot cuts a neck at one blow, round shot needs two;
//   - she swims slowly after the ships, never far from her place, and dives when nobody is near. The bots keep away (sim/legends.ts legendNear).
// The dice are those of the legends. Pure: no Phaser, no Math.random.
import { doerOf } from './squadList';
import { addGold } from './purse';
import { foeInSight } from './aboard';
import { BY_HYDRA } from './causes';
import { sailsOf } from './condition';
import { ISLANDS, SHIP_CLASSES } from './data';
import { damageHull } from './damage';
import { distanceToLand } from './land';
import { boatGap } from './lifeboat';
import { PORTS } from './port';
import { nextRandom } from './random';
import type { Ball, Hydra, HydraHead, Island, LegendParams, ShipState, World } from './types';
import { wound } from './wounds';

type HydraParams = LegendParams['hydra'];
const TPS = 30;
const between = (r: { rngState: number }, min: number, max: number): number => min + nextRandom(r) * (max - min);
const afloat = (world: World): ShipState[] => world.ships.filter((s) => !s.sunk);
/** The step at which a dead neck grows again. */
export const NEVER = Number.MAX_SAFE_INTEGER;
const standing = (h: HydraHead): boolean => h.growTick === undefined;

/** The heads that stand out of the water now (none while the sea only boils). */
export const headsUp = (world: Pick<World, 'legends' | 'tick'>): HydraHead[] => {
  const h = world.legends?.hydra;
  return h && world.tick >= h.activeTick ? h.heads.filter(standing) : [];
};

/** The standing head nearest to this ship; undefined: none stands. */
export function nearestHead(h: Hydra, at: { x: number; y: number }): HydraHead | undefined {
  return h.heads.filter(standing).sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y))[0];
}

/** The heads stand in a ring that turns slowly round her body. */
function placeHeads(h: Hydra, p: HydraParams): void {
  h.heads.forEach((q, i) => {
    const a = h.turnRad + (i / h.heads.length) * Math.PI * 2;
    q.x = h.x + Math.cos(a) * p.ringM;
    q.y = h.y + Math.sin(a) * p.ringM;
  });
}

/** Is this water warm and deep enough for her? */
export const hydraWater = (x: number, y: number, p: HydraParams, islands: readonly Island[] = ISLANDS): boolean =>
  y >= p.minY && PORTS.every((q) => Math.hypot(q.x - x, q.y - y) >= p.minPortM) && distanceToLand(x, y, islands).distance >= p.minLandM;

/** She comes for this ship: a sound one, under way or not, with no enemy about. False: not here, not now. */
export function bearHydra(world: World, ship: ShipState, p: HydraParams, islands: readonly Island[] = ISLANDS): boolean {
  const lg = world.legends;
  const params = SHIP_CLASSES[ship.shipClass];
  if (!lg || lg.hydra || !params || ship.sunk || ship.struck || ship.aground || ship.hull < params.hullPoints * p.hullShare || foeInSight(world, ship, p.foeM)) return false;
  const x = ship.x + Math.cos(ship.headingRad) * p.aheadM;
  const y = ship.y + Math.sin(ship.headingRad) * p.aheadM;
  if (!hydraWater(x, y, p, islands)) return false;
  lg.seq += 1;
  const activeTick = world.tick + p.warnSeconds * TPS;
  const h: Hydra = {
    id: lg.seq, x, y, homeX: x, homeY: y, activeTick, untilTick: activeTick + p.lifeSeconds * TPS, turnRad: nextRandom(lg) * Math.PI * 2,
    // (the first fire not at once, and not from all of them together)
    heads: Array.from({ length: p.heads }, (_, i) => ({ x, y, hp: p.headHp, spitTick: activeTick + Math.round((3 + i * 2.5) * TPS) })),
    spits: [], damage: {}, lastNearTick: activeTick,
  };
  placeHeads(h, p);
  lg.hydra = h;
  lg.born.hydra = (lg.born.hydra ?? 0) + 1;
  world.events.push({ type: 'hydraBorn', id: h.id, x: Math.round(x), y: Math.round(y), activeInSeconds: p.warnSeconds });
  return true;
}

function gone(world: World, slain: boolean): void {
  const h = world.legends!.hydra!;
  delete world.legends!.hydra;
  world.events.push({ type: 'hydraGone', id: h.id, x: Math.round(h.x), y: Math.round(h.y), slain });
}

/** Where a head aims: the place the ship will reach while the fire flies, times how clever she is, and an error. */
export function spitAim(ship: Pick<ShipState, 'x' | 'y' | 'headingRad' | 'speed'>, p: HydraParams, r: { rngState: number }): { x: number; y: number } {
  const ahead = ship.speed * p.spitFlightS * p.spitLead;
  const a = nextRandom(r) * Math.PI * 2;
  const e = nextRandom(r) * p.spitErrorM;
  return { x: ship.x + Math.cos(ship.headingRad) * ahead + Math.cos(a) * e, y: ship.y + Math.sin(ship.headingRad) * ahead + Math.sin(a) * e };
}

function land(world: World, h: Hydra, at: { x: number; y: number }, p: HydraParams): void {
  const where = { id: h.id, x: Math.round(at.x), y: Math.round(at.y) };
  const ship = afloat(world).find((s) => Math.abs(s.x - at.x) < 120 && Math.abs(s.y - at.y) < 120 && boatGap(s, at.x, at.y) <= p.splashM);
  const params = ship && SHIP_CLASSES[ship.shipClass];
  if (!ship || !params) return void world.events.push({ type: 'hydraFire', ...where });
  const hull = params.hullPoints * p.spitHull;
  ship.sails = Math.max(0, sailsOf(ship) - params.sailPoints * p.spitSails);
  world.events.push({ type: 'hydraFire', ...where, shipId: ship.id, hull: Math.round(hull) });
  wound(world, ship, 'fire', ship.woundedBy ?? BY_HYDRA);
  damageHull(world, ship, hull, BY_HYDRA, PORTS, true);
}

/** Every step. */
export function stepHydra(world: World, p: HydraParams, islands: readonly Island[] = ISLANDS): void {
  const lg = world.legends;
  const h = lg?.hydra;
  if (!lg || !h || world.tick < h.activeTick) return;
  if (world.tick === h.activeTick) world.events.push({ type: 'hydraRises', id: h.id, x: Math.round(h.x), y: Math.round(h.y) });
  if (world.tick >= h.untilTick) return gone(world, false);
  const ships = afloat(world);
  const dt = 1 / TPS;
  let prey: ShipState | undefined;
  let far = p.seekM;
  for (const s of ships) {
    const d = Math.hypot(s.x - h.x, s.y - h.y);
    if (d <= p.lonelyM) h.lastNearTick = world.tick;
    if (d < far) [prey, far] = [s, d];
  }
  if (world.tick - h.lastNearTick >= p.lonelySeconds * TPS) return gone(world, false);
  // she swims after the nearest ship, but not far from her place and never to the shore
  if (prey && far > 10) {
    const x = h.x + ((prey.x - h.x) / far) * p.swimMps * dt;
    const y = h.y + ((prey.y - h.y) / far) * p.swimMps * dt;
    if (Math.hypot(x - h.homeX, y - h.homeY) <= p.homeM && distanceToLand(x, y, islands).distance > p.ringM + 40) [h.x, h.y] = [x, y];
  }
  h.turnRad += ((p.turnDegPerS * Math.PI) / 180) * dt;
  placeHeads(h, p);
  // the fire that was on its way
  for (const s of h.spits) if (world.tick >= s.landTick) land(world, h, s, p);
  h.spits = h.spits.filter((s) => world.tick < s.landTick);
  h.heads.forEach((q, i) => {
    if (q.growTick !== undefined) {
      if (world.tick < q.growTick) return;
      delete q.growTick;
      q.hp = p.headHp * p.regrownShare;
      q.spitTick = world.tick + 4 * TPS;
      world.events.push({ type: 'hydraGrown', id: h.id, head: i, x: Math.round(q.x), y: Math.round(q.y) });
      return;
    }
    if (world.tick < q.spitTick) return;
    const near = ships.map((s) => ({ s, d: Math.hypot(s.x - q.x, s.y - q.y) })).filter(({ d }) => d <= p.spitM && d >= p.spitMinM).sort((a, b) => a.d - b.d)[0];
    q.spitTick = world.tick + Math.round(between(lg, near ? p.spitEveryS[0] : 1, near ? p.spitEveryS[1] : 2) * TPS);
    if (!near) return;
    h.spits.push({ fromX: q.x, fromY: q.y, ...spitAim(near.s, p, lg), fromTick: world.tick, landTick: world.tick + Math.round(p.spitFlightS * TPS) });
    world.events.push({ type: 'hydraSpit', id: h.id, x: Math.round(q.x), y: Math.round(q.y) });
  });
}

/** All heads are down: the hoard, by the damage done. */
function slay(world: World, h: Hydra, p: HydraParams): void {
  const total = Object.values(h.damage).reduce((a, b) => a + b, 0);
  for (const [id, d] of Object.entries(h.damage)) {
    const ship = world.ships.find((s) => s.id === Number(id) && !s.sunk);
    if (!ship) continue;
    const gold = Math.round((p.gold * d) / total);
    addGold(world, ship, gold);
    world.events.push({ type: 'hydraSlain', id: h.id, shipId: ship.id, gold, shares: Object.keys(h.damage).length });
  }
  gone(world, true);
}

/** Does this ball strike a neck on its way (`near`: a circle on its path)? True: it is spent. */
export function strikeHydra(world: World, ball: Ball, from: { z: number }, near: (x: number, y: number, r: number) => boolean, p: HydraParams): boolean {
  const h = world.legends?.hydra;
  if (!h || world.tick < h.activeTick || from.z > p.topM) return false;
  const i = h.heads.findIndex((q) => standing(q) && near(q.x, q.y, p.hitRadiusM));
  const q = h.heads[i];
  if (!q) return false;
  const dmg = Math.min(q.hp, p.ammoDamage[ball.ammo ?? 'round']);
  q.hp -= dmg;
  h.damage[doerOf(world, ball.shipId)] = (h.damage[doerOf(world, ball.shipId)] ?? 0) + dmg; // CR-5a: one account with his companion
  const cut = q.hp <= 0;
  if (cut) {
    q.cuts = (q.cuts ?? 0) + 1;
    q.growTick = q.cuts > p.regrowTimes ? NEVER : world.tick + p.regrowS * TPS;
  }
  const left = h.heads.filter(standing).length;
  world.events.push({ type: 'hydraHit', shipId: ball.shipId, hydraId: h.id, head: i, hp: Math.round(q.hp), cut, left });
  if (left === 0) slay(world, h, p);
  return true;
}
