// AU2-11: running away, and keeping clear of other ships.
import { clearHeading } from '../clearance';
import { inHarbour, portsCached } from '../port';
import { degToRad, normalizeAngle } from '../angles';
import { AUTOPILOT, SHIP_CLASSES, SKILLS, WORLD } from '../data';
import { targetSpeed } from '../step';
import type { BotParams, BotState, Island, ShipParams, ShipState, WindNow, World } from '../types';
import { landAhead, unstickHeading, ENEMY_BERTH_M } from './land';

/**
 * The fastest way to run: straight away from the enemy, or up to 40 degrees to either side
 * of that if the wind makes such a course faster (a ship running dead before the wind or
 * into it is slower than one on a reach).
 * M3 step 6d (your test: a wreck ran at the edge of the sea, twitching by 5-10 degrees): a course
 * with land within FLEE_LAND_LOOK_M ahead is not taken; then up to 90 degrees off "away" is tried,
 * and with no open course at all, the most open one along the shore.
 */
export function fleeHeading(
  ship: ShipState,
  params: ShipParams,
  wind: WindNow,
  bearingToEnemy: number,
  islands: readonly Island[] = [],
  pursuer?: { ship: ShipState; params: ShipParams },
): number {
  const away = normalizeAngle(bearingToEnemy + Math.PI);
  const look = Math.max(FLEE_LAND_LOOK_M, ship.speed * 12);
  const open = (h: number): boolean => islands.length === 0 || !landAhead(ship, params, islands, h, look);
  // M3 step 7a (your 6e log: a merchantman ran into the north-west corner and lay on the reef for
  // 15 minutes): a runner does not run into a corner. Each heading is judged by how much sea is
  // left ahead of it (seaRoom); a heading that ends near the edge loses to one that keeps sea room.
  const room = (h: number): number => seaRoom(ship.x + Math.cos(h) * FLEE_ROOM_LOOK_M, ship.y + Math.sin(h) * FLEE_ROOM_LOOK_M);
  let best = away;
  let bestScore = -Infinity;
  // Up to 135 degrees off: in a corner the only way out is along an edge, half across the enemy's bow.
  for (const offDeg of [0, 20, -20, 40, -40, 60, -60, 90, -90, 135, -135]) {
    const heading = normalizeAngle(away + degToRad(offDeg));
    if (!open(heading)) continue;
    const speed = targetSpeed({ ...ship, headingRad: heading, sailLevel: 1 }, params, wind);
    // Fast and straight away is best; a wide turn costs a little; little sea room ahead costs a lot.
    const cramped = Math.max(0, FLEE_ROOM_M - room(heading)) / FLEE_ROOM_M; // 0 = plenty of room, 1 = at the edge
    // M3 step 7c: a runner looks for the course where it is faster than its pursuer (a schooner
    // close-hauled against a square rig, a square rig before the wind against a schooner). The
    // pursuer's speed is what anyone sees: its rig, hull and sails, sailing on the same course.
    // Counted only for courses that open the distance (cos > 0: across its bow it would be cut off).
    const edge = pursuer ? (speed - targetSpeed({ ...pursuer.ship, headingRad: heading, sailLevel: 1 }, pursuer.params, wind)) * Math.max(0, Math.cos(degToRad(offDeg))) : 0;
    const score = speed + SKILLS.fleeEdgeWeight * edge - FLEE_TURN_COST * Math.abs(offDeg) - FLEE_CORNER_COST * cramped;
    if (score > bestScore + 0.2) {
      best = heading;
      bestScore = score;
    }
  }
  if (bestScore > -Infinity) return best;
  return unstickHeading(ship, params, islands, wind);
}

/** The enemy as a pursuer for fleeHeading (M3 step 7c); none if its class is unknown. */
export function pursuerOf(enemy: ShipState): { ship: ShipState; params: ShipParams } | undefined {
  const params = SHIP_CLASSES[enemy.shipClass];
  return params ? { ship: enemy, params } : undefined;
}

/** M3 step 7a: how far a point is from the reef that rings the sea (0 at the reef or beyond). */
export function seaRoom(x: number, y: number): number {
  const r = WORLD.reefWidth + (WORLD.stormBandM ?? 0); // M3b: the storm band is a shore too
  return Math.max(0, Math.min(x - (WORLD.minX + r), WORLD.maxX - r - x, y - (WORLD.minY + r), WORLD.maxY - r - y));
}

/** A runner judges a heading by the sea room this far along it ... */
const FLEE_ROOM_LOOK_M = 500;
/** ... wants at least this much room there ... */
const FLEE_ROOM_M = 400;
/** ... and gives up this many m/s of speed to keep it (a cornered heading is almost never taken). */
const FLEE_CORNER_COST = 20;
/** A heading off "straight away" costs this many m/s per degree (so equal speeds prefer straight away). */
const FLEE_TURN_COST = 0.02;

/** A running ship looks this far ahead for land (more when fast). */
const FLEE_LAND_LOOK_M = 150;

/**
 * Is another ship close ahead? Then a heading that turns away from it (to the side it is not on).
 * Bots do not ram: a collision costs them hull too.
 */
export function avoidShips(ship: ShipState, params: ShipParams, ships: readonly ShipState[], headingRad: number, p: BotParams, ignoreId = -1): number | null {
  for (const other of ships) {
    if (other.id === ship.id || other.sunk || other.id === ignoreId) continue;
    const otherLength = SHIP_CLASSES[other.shipClass]?.length ?? 0;
    const dx = other.x - ship.x;
    const dy = other.y - ship.y;
    // Friends get a wide berth; an enemy only a short one (the bot fights at 120-160 m and must not shy away from it).
    const berth = other.team === ship.team ? p.shipAvoidM : ENEMY_BERTH_M;
    if (Math.hypot(dx, dy) > berth + (params.length + otherLength) / 2) continue;
    const off = normalizeAngle(Math.atan2(dy, dx) - headingRad); // > 0: it lies to starboard of our course
    if (Math.abs(off) > Math.PI / 3) continue; // not ahead
    return normalizeAngle(headingRad + (off >= 0 ? -1 : 1) * degToRad(p.shipAvoidTurnDeg));
  }
  // M3 step 6 (D45): a ship close alongside (your test: two chasers side by side, scraping):
  // bear away from it a little, so the hulls do not close.
  for (const other of ships) {
    if (other.id === ship.id || other.sunk || other.id === ignoreId) continue;
    const otherBeam = SHIP_CLASSES[other.shipClass]?.beam ?? 0;
    const dx = other.x - ship.x;
    const dy = other.y - ship.y;
    const off = normalizeAngle(Math.atan2(dy, dx) - headingRad);
    if (Math.abs(off) < Math.PI / 4 || Math.abs(off) > (3 * Math.PI) / 4) continue; // not alongside
    const sideGap = Math.abs(Math.sin(off)) * Math.hypot(dx, dy) - (params.beam + otherBeam) / 2;
    if (sideGap > p.abeamBerthM) continue;
    return normalizeAngle(headingRad + (off >= 0 ? -1 : 1) * degToRad(p.abeamTurnDeg));
  }
  return null;
}

/** A ship within this angle of the bow is "ahead": sailing on would only press the bow into her. */
const TOUCH_AHEAD = Math.PI / 3;
/** The course off her after a touch: her side a little abaft the beam. */
const TOUCH_OFF = degToRad(110);

/**
 * NAV-4: two hulls have touched: one gives way, the other sails clear. Before, each turned 50 degrees off its own heading, which changed as she
 * turned, and both took in sail: without way on her a ship does not answer the helm, so they lay and rubbed for a minute or two.
 *   she lies ahead of me, and she is under way    I take in all sail and let her pass (both bow to bow: the ship with the lower number goes);
 *   else                                          full sail on the nearest course that leads off her (`TOUCH_OFF` from the bearing to her).
 */
export function partFrom(ship: ShipState, other: ShipState): { steer: number; sails: 0 | 1 } {
  const bearing = Math.atan2(other.y - ship.y, other.x - ship.x);
  const off = normalizeAngle(ship.headingRad - bearing); // my bow, seen from the line to her
  const steer = Math.abs(off) >= TOUCH_OFF ? ship.headingRad : normalizeAngle(bearing + (off >= 0 ? 1 : -1) * TOUCH_OFF);
  const ahead = Math.abs(off) < TOUCH_AHEAD;
  const herAhead = Math.abs(normalizeAngle(other.headingRad - bearing - Math.PI)) < TOUCH_AHEAD; // ... and I lie ahead of her
  const goes = !ahead || other.sailLevel < 0.05 || (herAhead && ship.id < other.id);
  return { steer, sails: goes ? 1 : 0 };
}

/**
 * NAV-4: on her way (no fight) a ship finds her way among others as your helmsman does: with no clear course she takes the one with the most
 * room and eases her sails (before, she went on as she was, at full speed). After a touch: `partFrom`. Not where the harbour boats tow.
 */
export function amongShips(world: World, bot: BotState, ship: ShipState, params: ShipParams, steer: number, sails: number, islands: readonly Island[]): { steer: number; sails: number } {
  if (inHarbour(ship.x, ship.y, portsCached(islands))) return { steer, sails };
  const touched = contactWith(world, ship.id);
  const other = touched === null ? undefined : world.ships.find((s) => s.id === touched);
  if (other) return partFrom(ship, other);
  const clear = clearHeading(world, ship, params, steer, islands, bot);
  return clear ? { steer: clear.headingRad, sails: clear.cornered ? Math.min(sails, AUTOPILOT.clear.corneredSails) : sails } : { steer, sails };
}

/** NAV-1: a bot looks where both ships WILL be, like your helmsman (sim/clearance.ts). Not where the harbour boats tow: there is no room to turn. */
export function clearOfShips(world: World, bot: BotState, ship: ShipState, params: ShipParams, steer: number, islands: readonly Island[], ignoreId?: number, squeeze = false): number {
  if (inHarbour(ship.x, ship.y, portsCached(islands))) return steer;
  const clear = clearHeading(world, ship, params, steer, islands, bot, ignoreId);
  return clear && (squeeze || !clear.cornered) ? clear.headingRad : steer; // no way out: in a fight it keeps its course; NAV-4: a ship that runs (`squeeze`) takes the course with the most room
}

/**
 * M3 step 7b: is this enemy hunting us? It is getting closer (since the last weighing) and its bow
 * points at us (within 45 degrees). What any captain could see from his deck.
 */
export function huntedBy(ship: ShipState, enemy: ShipState, distance: number, lastDistance: number | undefined): boolean {
  if (lastDistance === undefined || distance > lastDistance - 3) return false;
  const toUs = Math.atan2(ship.y - enemy.y, ship.x - enemy.x);
  return Math.abs(normalizeAngle(toUs - enemy.headingRad)) < Math.PI / 4;
}

/** The other ship of a recent collision (within avoidSeconds, sim/collide.ts), if any. */
export function contactWith(world: World, shipId: number): number | null {
  for (const c of world.contacts ?? []) {
    if (Math.max(c.untilTick, c.avoidUntilTick ?? 0) <= world.tick) continue; // they steer clear a while longer than the damage pause
    if (c.a === shipId) return c.b;
    if (c.b === shipId) return c.a;
  }
  return null;
}
