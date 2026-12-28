// The first bot (M2 step 4, plan 4.9): a pirate sloop that chases you, turns its side and fires.
//
// A bot is a small state machine:
//   chase   (far away)   sail toward the enemy, beating against the wind if needed
//   engage  (in range)   turn a broadside to the enemy, keep about 140 m, set the sails for a steady speed,
//                        aim (with a small misjudgement) and fire when the enemy is on the line of fire
//   flee    (hull low)   run on the fastest course away; then repair at sea and come back
//   idle    (no enemy)   lie still
// It sees only what a captain could see (positions, headings, speeds) and changes its ship
// only through commands, like the player. Its shots get the same random errors as the player's.
// Its memory (BotState) lives in the world state, so a save or a test repeats exactly.

import { STEP_SECONDS, onTheSecond } from './time';
import { clearHeading } from './clearance';
import { canPayPort, ECONOMY } from './economy';
import { feeFor } from './relations';
import { inPlunderWindow, isHuman } from './captains';
import { friendOnLine, firesThrough } from './fireLine';
import { inTruce } from './truce';
import { ammoGuns, ammoLeftOf, ammoOf, ammoParams, loadableAmmo } from './ammo';
import { boardingOf, canBoard } from './boarding';
import { strikeIfHopeless } from './surrender';
import { SEA_EVENTS, findToSeek } from './happenings';
import { SECRETS, isDigging, treasureToSeek } from './treasure';
import { botLanternCommand } from './lanterns';
import { legendNear } from './legends';
import { WEATHER, inSquall, spoutNear } from './weather';
import { botFurls } from './elmo';
import { boatToRescue } from './lifeboat';
import { crewOf, crewShare, gunsManned, menPerGun, sailShare } from './condition';
import { havenAccess, isPirate } from './nation';
import { courageOf, odds, tradeStopSets } from './morale';
import { nextRouteStop } from './routes';
import { mayFight } from './peace';
import type { StopSets } from './routes';
import { believedShip, contactOf, forgetContact } from './perception';
import { ballBlocked, terrainFor } from './terrain';
import { isOffenderOf, offenderNear, protectedByPort, safePortIndex } from './law';
import { berthWaitSpot, berthsTaken, inHarbour, inletWayOut, nearestPort, portWaypoint, portsCached, portsOf, PORTS } from './port';
import type { Port } from './port';
import { paramsOfCharacter } from './character';
import { degToRad, normalizeAngle, twaDeg } from './angles';
import { inCare } from './governorJobs';
import { CONVOY, escortSpares, recallEscort, escortNear as hasEscortNear, inCaravan, guideOf, onDuty, stationPoint, stragglerM } from './convoy';
import { BOTS, DAMAGE, ORDERS, FRIEND_FIRE, GUNS, polarOf, SHIP_CLASSES, SKILLS, SURRENDER, BOARDING, PRIZE, WORLD } from './data';
import { sternMove } from './manoeuvre';
import { polarShare } from './polar';
import { batteryAmmo, gunsOn, isChaser, predictLanding, reloadLeft, sideAngleRad } from './guns';
import { aimBearingRel, batteryOrigin, planAimedFire, settleStep } from './aim';
import { touchesLand } from './land';
import { clamp } from './math';
import { nextGaussian } from './random';
import { targetSpeed } from './step';
import { nextRandom } from './random';
import { stormDepth } from './storm';
import { nextOnBeat } from './missions';
import { chestTarget, onPostOrder, raidStep, raidTarget } from './villageBots';
import { VILLAGES, landingOf } from './villages';
import { isOpenAt, landClearM, lineIsOpen, planRoute, routeClearanceM, waterGridFor } from './path';
import type { Point } from './path';
import type { AmmoType, BoardingParams, BotParams, BotState, Command, DamageParams, GunParams, Island, ShipParams, ShipState, Tuning, Side, WindNow, World } from './types';

const SIDES: Side[] = ['port', 'starboard'];

/**
 * A new bot for this ship, with its own personality drawn from the seeded random generator
 * (so every bot is a little different, and the same seed still gives the same game).
 */
export function newBot(shipId: number, enemyId: number, rng: { rngState: number }, p: BotParams = BOTS): BotState {
  const between = (lo: number, hi: number): number => lo + (hi - lo) * nextRandom(rng);
  return {
    shipId,
    enemyId,
    mode: 'chase',
    tack: 0,
    tackSeconds: 0,
    side: null,
    aimErrorDeg: 0,
    personality: {
      preferredRange: between(p.preferredRange - p.preferredRangeSpread, p.preferredRange + p.preferredRangeSpread),
      patienceSeconds: between(p.patienceMinSeconds, p.patienceMaxSeconds),
      aimErrorSigmaDeg: between(p.aimErrorMinDeg, p.aimErrorMaxDeg),
    },
    chaseSeconds: 0,
    chaseStartDistance: Infinity,
    breakOffLeft: 0,
  };
}

/** Start (or restart) a chase: a new patience window. */
function startChase(bot: BotState, distance: number): void {
  bot.mode = 'chase';
  bot.chaseSeconds = 0;
  bot.chaseStartDistance = distance;
}

/**
 * The mode for this moment (a state machine with gaps, so it does not flip):
 *   engage    when the enemy is within engageRange (from any mode)
 *   chase     when it gets farther than chaseAgainRange; after a break-off; after idle
 *   breakOff  when a chase gained less than giveUpGainM in the bot's patience time:
 *             it sails away for breakOffSeconds (so a faster or equal ship can escape)
 *   flee      when its hull is below fleeHullShare: it runs until the enemy is out of repair range
 *   repair    then it almost stops and mends the hull (sim/repair.ts); if the enemy comes near
 *             again it flees again; mended to the sea limit, it comes back to fight
 * `hullShare`: hull / full hull. `repairDone`: the hull has reached the limit for repair at sea.
 */
export function updateMode(bot: BotState, distance: number, seconds: number, p: BotParams, hullShare = 1, d: DamageParams = DAMAGE): void {
  const safe = d.repair.safeRange + 100; // a little more than the rule asks, so it does not hover at the limit
  if (bot.mode === 'flee') {
    if (distance > safe) bot.mode = 'repair';
    return;
  }
  if (bot.mode === 'repair') {
    if (distance <= d.repair.safeRange) bot.mode = 'flee';
    else if (hullShare >= d.repair.seaMaxShare - 1e-6) startChase(bot, distance);
    return;
  }
  if (hullShare < p.fleeHullShare) {
    bot.mode = 'flee';
    bot.side = null;
    return;
  }
  if (distance < p.engageRange) {
    bot.mode = 'engage';
    return;
  }
  switch (bot.mode) {
    case 'idle':
      startChase(bot, distance);
      break;
    case 'engage':
      if (distance > p.chaseAgainRange) startChase(bot, distance);
      break;
    case 'breakOff':
      bot.breakOffLeft -= seconds;
      if (bot.breakOffLeft <= 0) startChase(bot, distance);
      break;
    case 'chase':
      bot.chaseSeconds += seconds;
      if (bot.chaseSeconds >= bot.personality.patienceSeconds) {
        if (bot.chaseStartDistance - distance < p.giveUpGainM) {
          bot.mode = 'breakOff';
          bot.breakOffLeft = p.breakOffSeconds;
        } else {
          startChase(bot, distance); // it is gaining: a new window
        }
      }
      break;
  }
}

/**
 * E2-1b: the fastest pace a caravan can keep on this course: the full-sail speed of her slowest follower heading the same way
 * (Infinity: she has no follower near, she may sail as she likes).
 */
export function caravanPace(world: World, leaderId: number, headingRad: number): number {
  let slowest = Infinity;
  for (const b of world.bots) {
    if (b.caravanOf !== leaderId) continue;
    const m = world.ships.find((s) => s.id === b.shipId);
    const mp = m ? SHIP_CLASSES[m.shipClass] : undefined;
    if (!m || !mp || m.sunk || m.struck || m.prizeOf) continue;
    slowest = Math.min(slowest, targetSpeed({ ...m, headingRad, sailLevel: 1 }, mp, world.wind, paceOf(world)));
  }
  return slowest;
}

/**
 * AUD-1c: how fast ships sail in this battle (LAN x1.5, Solo x1.15, the arena x1). The bots used to reckon with x1 everywhere: in a LAN
 * game a bot that wanted 4 m/s in a harbour made 6. (Where only courses are compared, fleeHeading and unstickHeading, it does not matter.)
 */
interface SailingSea {
  wind: WindNow;
  speedScale?: number;
}

function paceOf(sea: Pick<SailingSea, 'speedScale'>): Tuning {
  return { speedScale: sea.speedScale ?? 1, windDrift: true };
}

/**
 * The sail setting that gives about `wantedSpeed` here and now (the polar and the wind decide
 * how much each bit of sail is worth). Downwind a bot needs less sail than on a reach.
 * In irons there is no drive at all, so it keeps full sail to be ready.
 */
export function sailsForSpeed(ship: ShipState, params: ShipParams, sea: SailingSea, wantedSpeed: number, minSails: number): number {
  const full = targetSpeed({ ...ship, sailLevel: 1 }, params, sea.wind, paceOf(sea));
  if (full < 0.1) return 1;
  return clamp(wantedSpeed / full, minSails, 1);
}

/**
 * The heading to steer for a goal heading, beating against the wind when the goal lies in
 * (or close to) the no-go zone: close-hauled on one tack. It stays on a tack at least
 * `tackCooldownSeconds` (hysteresis), then goes about if the goal is now on the other side.
 * Updates `bot.tack`; returns the heading.
 */
export function steerWithTacks(goalRad: number, params: ShipParams, wind: WindNow, bot: Pick<BotState, 'tack' | 'tackSeconds'>, p: BotParams): number {
  const noGo = polarOf(params)?.noGoDeg ?? 0;
  if (twaDeg(goalRad, wind.fromRad) >= noGo + p.tackMarginDeg) {
    const slow = slowCourseHeading(goalRad, params, wind, bot, p);
    if (slow !== null) return slow;
    bot.tack = 0;
    return goalRad;
  }
  const rel = normalizeAngle(goalRad - wind.fromRad); // > 0: the goal lies clockwise of the wind
  const better: 1 | -1 = rel >= 0 ? 1 : -1;
  if (bot.tack === 0) {
    bot.tack = better;
    bot.tackSeconds = 0;
  } else if (bot.tack !== better && bot.tackSeconds >= p.tackCooldownSeconds) {
    bot.tack = better; // go about
    bot.tackSeconds = 0;
  }
  return closeHauled(params, wind, bot.tack, p);
}

/**
 * M3c (your log 2 Dec: ships crawl along a course that is poor for the wind): when the straight course to the goal gives less
 * than `slowShare` of the top speed, a course up to `slowOffDeg` to one side is taken if the way it makes towards the goal
 * (speed x cosine of the angle off the goal) is `slowGain` times better. It keeps the side for `tackCooldownSeconds`.
 * Null when the straight course is good enough (or nothing is better).
 */
export function slowCourseHeading(goalRad: number, params: ShipParams, wind: WindNow, bot: Pick<BotState, 'tack' | 'tackSeconds'>, p: BotParams): number | null {
  const polar = polarOf(params);
  if (!polar || p.slowShare <= 0) return null;
  const share = (h: number): number => polarShare(polar, twaDeg(h, wind.fromRad));
  const direct = share(goalRad);
  if (direct >= p.slowShare) return null;
  let bestSide: 1 | -1 = 1;
  let bestOff = 0;
  let bestWay = direct * p.slowGain;
  for (const side of [1, -1] as const) {
    for (let off = 10; off <= p.slowOffDeg; off += 5) {
      const h = normalizeAngle(goalRad + side * degToRad(off));
      if (twaDeg(h, wind.fromRad) < polar.noGoDeg + p.tackMarginDeg) continue;
      const way = share(h) * Math.cos(degToRad(off));
      if (way > bestWay) {
        bestWay = way;
        bestSide = side;
        bestOff = off;
      }
    }
  }
  if (bestOff === 0) return null;
  if (bot.tack !== 0 && bot.tack !== bestSide && bot.tackSeconds < p.tackCooldownSeconds) {
    // hold the side it is on: the same angle on that side, if that is still sailable
    const h = normalizeAngle(goalRad + bot.tack * degToRad(bestOff));
    if (twaDeg(h, wind.fromRad) >= polar.noGoDeg + p.tackMarginDeg) return h;
  }
  if (bot.tack !== bestSide) {
    bot.tack = bestSide;
    bot.tackSeconds = 0;
  }
  return normalizeAngle(goalRad + bestSide * degToRad(bestOff));
}

/** The close-hauled heading on this tack (+1: clockwise of the wind, -1: anticlockwise). */
export function closeHauled(params: ShipParams, wind: WindNow, tack: 1 | -1, p: BotParams): number {
  const noGo = polarOf(params)?.noGoDeg ?? 0;
  return normalizeAngle(wind.fromRad + tack * degToRad(noGo + p.closeHauledMarginDeg));
}

/**
 * The heading that turns `side` toward a point at this bearing, bent toward it when we are too
 * far and away from it when too close (so the bot keeps about `preferredRange`); the bend grows
 * smoothly with the distance from the preferred range.
 * Port faces left of the bow: to have the enemy to port, head 90 degrees clockwise of the bearing.
 */
export function broadsideHeading(bearingRad: number, distance: number, side: Side, p: BotParams): number {
  // A smooth pull toward the preferred range: no bend at it, the full bend `rangeBand` metres
  // or more away from it. (A dead band let the bot sit at its outer edge, at 180 m, for ever.)
  const bend = clamp((distance - p.preferredRange) / p.rangeBand, -1, 1);
  const b = degToRad(p.rangeBendDeg) * bend; // > 0: turn the bow toward the enemy
  return side === 'port' ? normalizeAngle(bearingRad + Math.PI / 2 - b) : normalizeAngle(bearingRad - Math.PI / 2 + b);
}

/** ST-3: does a friend nearer to her fight the same enemy broadside on? (Once I go for her stern I keep at it while he fights.) */
function mateOn(world: World, bot: BotState, ship: ShipState, enemy: ShipState, distance: number): boolean {
  return world.bots.some((b) => {
    if (b === bot || b.enemyId !== enemy.id || b.mode !== 'engage' || b.flank) return false;
    const s = world.ships.find((o) => o.id === b.shipId);
    if (!s || s.sunk || s.struck || s.team !== ship.team || Math.hypot(s.x - ship.x, s.y - ship.y) > ORDERS.man.mateM) return false;
    return !!bot.flank || Math.hypot(s.x - enemy.x, s.y - enemy.y) < distance;
  });
}

/** ST-1: the side to turn to the enemy so that the course leads toward her stern (bearing to her, her heading). */
export function sternSide(bearingRad: number, enemyHeadingRad: number): Side {
  // Enemy to port = our course is the bearing + 90 degrees. Take it when that points against her heading.
  return Math.cos(bearingRad + Math.PI / 2 - enemyHeadingRad) < 0 ? 'port' : 'starboard';
}

/**
 * The elevation that throws the middle ball `distance` metres from the ship's centre, by halving
 * the interval (the landing distance grows with the elevation up to the maximum).
 * Measured as if the ship lay still: our own motion is already in `aimPoint` (relative motion).
 * Returns null when the distance is out of reach.
 */
export function aimElevation(ship: ShipState, params: ShipParams, side: Side, distance: number, maxDeg: number): number | null {
  // M3 step 6e (speed): read from a table of landing distances (REACH_STEPS + 1 elevations, made once
  // per ship size and kind of shot) instead of flying 21 test balls every time a bot aims.
  const table = reachTable(ship, params, side, maxDeg, ammoGuns(batteryAmmo(ship, side)));
  const n = table.length - 1;
  if (distance > table[n]!) return null;
  if (distance <= table[0]!) return 0;
  let lo = 0;
  let hi = n;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (table[mid]! < distance) lo = mid;
    else hi = mid;
  }
  const t = (distance - table[lo]!) / (table[hi]! - table[lo]! || 1);
  return ((lo + t) / n) * maxDeg;
}

/** Elevation steps in a reach table (0 to maxDeg). */
const REACH_STEPS = 400;
const reachTables = new Map<string, Float64Array>();

/**
 * How far a ball lands from a ship lying still (from its middle), for elevations 0 .. maxDeg in
 * REACH_STEPS steps. The same for any place, heading and side, so it is made once per ship beam,
 * muzzle speed and top elevation.
 */
export function reachTable(ship: ShipState, params: ShipParams, side: Side, maxDeg: number, g: GunParams): Float64Array {
  const key = `${isChaser(side) ? `chaser ${params.length}` : params.beam}|${g.muzzleSpeed}|${g.gravity}|${maxDeg}`;
  let table = reachTables.get(key);
  if (!table) {
    table = new Float64Array(REACH_STEPS + 1);
    const still = { ...ship, x: 0, y: 0, headingRad: 0, speed: 0 };
    for (let i = 0; i <= REACH_STEPS; i++) {
      const p = predictLanding({ ...still, elevationDeg: (i / REACH_STEPS) * maxDeg }, params, side, STEP_SECONDS, g);
      table[i] = Math.hypot(p.x, p.y);
    }
    reachTables.set(key, table);
  }
  return table;
}

/**
 * Where to aim: the enemy's position after the flight time, as seen from our moving deck
 * (the ball keeps our speed, so it is the enemy's motion relative to ours that counts).
 */
export function aimPoint(ship: ShipState, enemy: ShipState, flightSeconds: number): { x: number; y: number } {
  const rvx = enemy.speed * Math.cos(enemy.headingRad) - ship.speed * Math.cos(ship.headingRad);
  const rvy = enemy.speed * Math.sin(enemy.headingRad) - ship.speed * Math.sin(ship.headingRad);
  return { x: enemy.x + rvx * flightSeconds, y: enemy.y + rvy * flightSeconds };
}

/** GN-2: metres of range one degree of elevation error is worth at about 150 m (the old aimErrorDeg is turned into a range error). */
const BOT_METRES_PER_DEG = 24;
/** GN-2: a bot fires when this share of the guns that bear are loaded (a salvo, not a dribble). */
const BOT_READY_SHARE = 0.75;

/** Room the bot keeps between its hull and the shore, metres. */
const LAND_CLEARANCE_M = 15;
/** Metres of water a bot keeps between its hull and an enemy's when it would sail into it. */
const ENEMY_BERTH_M = 40;

/**
 * M3b 3k (review 30 Nov: frigates in a fight ran aground at exactly their hull reach, 43 m, "no route"): the broadside and
 * chase headings know nothing of the shore, and the look-ahead finds the land only when the hull is already swinging into it.
 * A shore guard: closer to land than the hull reach plus `shoreGuardM`, a heading with any part towards the shore is turned
 * to run along it (or away, when closer than the reach plus a third of the guard). Of the two ways along, the one nearer the
 * wanted heading that the ship can sail. Returns null when the heading is fine.
 */
export function shoreGuard(ship: ShipState, params: ShipParams, islands: readonly Island[], headingRad: number, p: BotParams, wind?: WindNow): number | null {
  if (islands.length === 0 || p.shoreGuardM <= 0) return null;
  const g = waterGridFor(islands);
  const reach = Math.hypot(params.length, params.beam) / 2;
  const room = landClearM(g, ship.x, ship.y);
  if (room >= reach + p.shoreGuardM) return null;
  const d = SHORE_GRADIENT_STEP_M;
  const gx = landClearM(g, ship.x + d, ship.y) - landClearM(g, ship.x - d, ship.y);
  const gy = landClearM(g, ship.x, ship.y + d) - landClearM(g, ship.x, ship.y - d);
  if (Math.hypot(gx, gy) < 1e-6) return null;
  const off = Math.atan2(gy, gx); // straight away from the shore
  if (Math.cos(normalizeAngle(headingRad - off)) >= 0) return null; // already opening (or keeping) the room
  const noGo = polarOf(params)?.noGoDeg ?? 0;
  const sailable = (h: number): boolean => wind === undefined || twaDeg(h, wind.fromRad) >= noGo + IRONS_MARGIN_DEG;
  const turn = room < reach + p.shoreGuardM / 3 ? 45 : 90;
  const options = [turn, -turn, turn === 90 ? 45 : 90, turn === 90 ? -45 : -90, 0].map((deg) => normalizeAngle(off + degToRad(deg)));
  const ranked = options.slice(0, 2).sort((a, b) => Math.abs(normalizeAngle(a - headingRad)) - Math.abs(normalizeAngle(b - headingRad)));
  for (const h of [...ranked, ...options.slice(2)]) if (sailable(h)) return h;
  return ranked[0]!;
}

/** M3b 3k: the step (metres) of the shore guard's look at which way the open water lies. */
const SHORE_GRADIENT_STEP_M = 20;

/**
 * Is there land ahead? If so, a heading to turn to (the first free one of +-45, +-90, +-135 degrees).
 * It tests a "fat" copy of the ship (LAND_CLEARANCE_M wider and longer) at three points ahead,
 * so it also sees a corner of the shore that would scrape its side, not only land straight ahead.
 * M3b 3c (your log 29 Nov: a frigate lay 4 minutes in irons among the Pedro Bank rocks; headless seed 777:
 * the same on the Cuba shore): with the wind given, a turn that points the bow into the no-go zone is not a
 * way out (the ship stops there), so a free heading the ship can sail is taken first.
 */
export function avoidLand(ship: ShipState, params: ShipParams, islands: readonly Island[], headingRad: number, p: BotParams, wind?: WindNow): number | null {
  if (islands.length === 0) return null;
  const look = Math.max(p.landLookaheadMinM, ship.speed * p.landLookaheadSeconds);
  const blocked = (h: number): boolean => landAhead(ship, params, islands, h, look);
  if (!blocked(headingRad)) return null;
  const noGo = polarOf(params)?.noGoDeg ?? 0;
  const sailable = (h: number): boolean => wind === undefined || twaDeg(h, wind.fromRad) >= noGo + IRONS_MARGIN_DEG;
  const turns = [45, -45, 90, -90, 135, -135, 180];
  for (const turn of turns) {
    const h = normalizeAngle(headingRad + degToRad(turn));
    if (sailable(h) && !blocked(h)) return h;
  }
  // Nothing the ship can sail is free: any free heading (the old rule), then the slim test.
  for (const turn of turns) {
    const h = normalizeAngle(headingRad + degToRad(turn));
    if (turn !== 180 && !blocked(h)) return h;
  }
  // M3 step 6d: hard by a shore the "fat" test finds land on every heading (a sloop turned round onto
  // the bank again and again). Then a slim test (the hull itself, 30 m ahead): the wanted heading first.
  const slim = (h: number): boolean => landAhead(ship, params, islands, h, Math.min(look, 30), 0);
  for (const turn of [0, 45, -45, 90, -90, 135, -135, 180]) {
    const h = normalizeAngle(headingRad + degToRad(turn));
    if (sailable(h) && !slim(h)) return h;
  }
  for (const turn of [0, 45, -45, 90, -90, 135, -135, 180]) {
    const h = normalizeAngle(headingRad + degToRad(turn));
    if (!slim(h)) return h;
  }
  return headingRad; // boxed in: keep the wanted heading (working free takes over if it does not get anywhere)
}

/** A heading this close to the no-go angle (degrees) still counts as in irons for the shore turn. */
const IRONS_MARGIN_DEG = 5;

/**
 * Is there land within `lookM` metres on this heading? Tests a "fat" copy of the ship
 * (LAND_CLEARANCE_M wider and longer) at a quarter, half and all of the way.
 */
export function landAhead(ship: ShipState, params: ShipParams, islands: readonly Island[], headingRad: number, lookM: number, clearanceM = LAND_CLEARANCE_M): boolean {
  // M3 step 6e (speed): nothing within reach of the swept, widened hull: no land ahead.
  if (islands.length > 0 && landClearM(waterGridFor(islands), ship.x, ship.y) > lookM + Math.hypot(params.length / 2 + clearanceM, params.beam / 2 + clearanceM) + 1) return false;
  const fat: ShipParams = { ...params, length: params.length + 2 * clearanceM, beam: params.beam + 2 * clearanceM };
  const here = stormDepth(ship.x, ship.y);
  return [0.25, 0.5, 1].some((share) => {
    const at = { ...ship, headingRad, x: ship.x + Math.cos(headingRad) * lookM * share, y: ship.y + Math.sin(headingRad) * lookM * share };
    // M3b: heading deeper into the storm band counts as land ahead (a shore for the bots).
    const deeper = stormDepth(at.x, at.y);
    return touchesLand(at, fat, islands) || (deeper > 0.2 && deeper > here);
  });
}

/**
 * A stuck bot's way out (M3 step 4c): of 16 headings, the fastest one with open water for
 * 80 m ahead; between two about as fast, the one that turns most away from where it points now
 * (that way did not work). If every heading is blocked, simply the fastest.
 * M3b 3c: a heading the ship cannot sail (in irons: no speed) gets only a fifth of the "open" points,
 * and a heading within 30 degrees of `triedRad` (the last try, which did not work) loses 60.
 */
export function unstickHeading(ship: ShipState, params: ShipParams, islands: readonly Island[], wind: WindNow, triedRad?: number): number {
  let best = normalizeAngle(ship.headingRad + Math.PI);
  let bestScore = -Infinity;
  // M3c (your log 2 Dec: a fluyt lay 146 times aground in a strip 12 m wide between two shores): when the shore is so close that
  // the "fat" test finds land on every heading, the fastest heading was taken, often straight into the land. Now a heading
  // that only the bare hull can sail (slim test) counts, and a heading away from the shore is worth more than one along it.
  const off = shoreDirection(ship, islands);
  for (let k = 0; k < 16; k++) {
    const h = normalizeAngle((k / 16) * 2 * Math.PI);
    const speed = targetSpeed({ ...ship, headingRad: h, sailLevel: 1 }, params, wind);
    // Open water for 80 m is best; in a small harbour, 30 m will do (M3 step 6c).
    let open = !landAhead(ship, params, islands, h, 80) ? 100 : !landAhead(ship, params, islands, h, 30) ? 50 : 0;
    if (open === 0 && !landAhead(ship, params, islands, h, 40, 0)) open = 30;
    const drives = speed >= UNSTICK_DRIVE_SHARE * params.maxSpeed;
    const turnAway = Math.abs(normalizeAngle(h - ship.headingRad)) / Math.PI; // 0..1
    const repeat = triedRad !== undefined && Math.abs(normalizeAngle(h - triedRad)) < degToRad(30) ? 60 : 0;
    const fromShore = off === null ? 0 : 40 * Math.cos(normalizeAngle(h - off.rad)); // -40 (into the shore) .. 40 (straight off it)
    const score = (drives ? open : open * 0.2) + speed + turnAway - repeat + fromShore;
    if (score > bestScore) {
      bestScore = score;
      best = h;
    }
  }
  return best;
}

/** M3c: the direction straight away from the nearest shore when the ship is close to it (within a hull length), else null. */
export function shoreDirection(ship: ShipState, islands: readonly Island[]): { rad: number; room: number } | null {
  if (islands.length === 0) return null;
  const g = waterGridFor(islands);
  const room = landClearM(g, ship.x, ship.y);
  if (room > 70) return null;
  const d = SHORE_GRADIENT_STEP_M;
  const gx = landClearM(g, ship.x + d, ship.y) - landClearM(g, ship.x - d, ship.y);
  const gy = landClearM(g, ship.x, ship.y + d) - landClearM(g, ship.x, ship.y - d);
  if (Math.hypot(gx, gy) < 1e-6) return null;
  return { rad: Math.atan2(gy, gx), room };
}

/** A heading is worth sailing out on only if it gives at least this share of the ship's top speed. */
const UNSTICK_DRIVE_SHARE = 0.1;

/**
 * The expected hull damage of this ship's next broadsides at this distance (M3 step 5): the guns it
 * can man x the damage of the loaded shot x the share that hits (bots.json finishHitChance) x the
 * port law's factor (a ball on a law-abiding ship in safe water does less), for each side that is
 * loaded or nearly so (both sides: two broadsides, one from each).
 */
export function finishPlan(ship: ShipState, params: ShipParams, enemy: ShipState, distance: number, p: BotParams = BOTS): { expected: number; canFinish: boolean } {
  const ammo = loadableAmmo(ship);
  const perBall = GUNS.damage * ammoParams(ammo).hull;
  const hit = interpolate(p.finishHitChance, distance);
  const sides = SIDES.filter((side) => reloadLeft(ship, side) <= 5).length;
  const expected = gunsManned(ship, params) * perBall * hit * DAMAGE.port.law.damageFactor * sides;
  return { expected, canFinish: sides > 0 && expected * p.finishMargin >= enemy.hull };
}

/** Straight lines between [x, y] points (flat beyond the ends). */
function interpolate(points: readonly number[][], x: number): number {
  if (points.length === 0) return 0;
  const first = points[0]!;
  if (x <= (first[0] ?? 0)) return first[1] ?? 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const ax = a[0] ?? 0;
    const bx = b[0] ?? 0;
    if (x <= bx) return (a[1] ?? 0) + (((b[1] ?? 0) - (a[1] ?? 0)) * (x - ax)) / (bx - ax || 1);
  }
  return points[points.length - 1]![1] ?? 0;
}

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
function pursuerOf(enemy: ShipState): { ship: ShipState; params: ShipParams } | undefined {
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

/** NAV-1: a bot looks where both ships WILL be, like your helmsman (sim/clearance.ts). Not where the harbour boats tow: there is no room to turn. */
function clearOfShips(world: World, bot: BotState, ship: ShipState, params: ShipParams, steer: number, islands: readonly Island[], ignoreId?: number): number {
  if (inHarbour(ship.x, ship.y, portsCached(islands))) return steer;
  const clear = clearHeading(world, ship, params, steer, islands, bot, ignoreId);
  return clear && !clear.cornered ? clear.headingRad : steer; // no way out: it keeps its course (its own look at land and ships goes on)
}

/**
 * Where to steer to meet a moving ship (M3 step 6, D45): its place after the time we need to get
 * there (distance / our speed, at most leadMaxSeconds), so a chaser cuts the corner instead of
 * running parallel or behind.
 */
export function interceptBearing(ship: ShipState, enemy: ShipState, p: BotParams = BOTS): number {
  const dx = enemy.x - ship.x;
  const dy = enemy.y - ship.y;
  const distance = Math.hypot(dx, dy);
  const t = Math.min(p.leadMaxSeconds, distance / Math.max(3, ship.speed));
  return Math.atan2(dy + Math.sin(enemy.headingRad) * enemy.speed * t, dx + Math.cos(enemy.headingRad) * enemy.speed * t);
}

/**
 * The rudder toward a heading (M3 step 6, D45). A square-rigged ship (and a mixed one that is
 * slow) does not tack: when the short turn would take its bow through the wind, it turns the
 * long way round, through downwind ("wearing ship"), which never stops it in irons.
 */
export function rudderFor(ship: ShipState, params: ShipParams, headingRad: number, wind: WindNow, p: BotParams = BOTS, leeShore = false): number {
  let diff = normalizeAngle(headingRad - ship.headingRad);
  // M3 step 6c: a square rig with good way on goes about too (it keeps enough speed through the turn).
  // M3 step 6d: never wear with land close downwind (a lee shore): the long turn would put the bow on it.
  const wears = !leeShore && ((params.rig === 'square' && ship.speed < p.wearBelowMpsSquare) || (params.rig === 'mixed' && ship.speed < p.wearBelowMps));
  if (wears && Math.abs(diff) > degToRad(20)) {
    const w = normalizeAngle(wind.fromRad - ship.headingRad); // where the wind comes from, off the bow
    if (Math.sign(w) === Math.sign(diff) && Math.abs(w) < Math.abs(diff)) diff -= Math.sign(diff) * 2 * Math.PI;
  }
  return shapeRudder(p.rudderGain * diff, ship.rudder, p);
}

/**
 * M4b step 5c (your test 23 Nov: bots hunt about their course). The wanted rudder (`raw`, -1..1) is shaped like a
 * helmsman's work: nothing for an error below rudderDeadDeg (the rest is eased in from the dead band's edge), and the
 * rudder moves at most rudderSlewPerThink per decision, so a noisy aim point does not shake the helm.
 */
export function shapeRudder(raw: number, current: number, p: BotParams = BOTS): number {
  const dead = p.rudderGain * degToRad(p.rudderDeadDeg);
  const eased = Math.sign(raw) * Math.max(0, Math.abs(raw) - dead);
  const wanted = clamp(eased, -1, 1);
  return clamp(wanted, current - p.rudderSlewPerThink, current + p.rudderSlewPerThink) + 0; // (+ 0 turns -0 into 0)
}

/**
 * The heading toward a goal point over open water (M3 step 6c, sim/path.ts). When the straight line
 * is open: straight at it. When land is in the way: along a planned way round it, planned again every
 * few seconds or when the goal has moved. Keeps the way in `bot.route` (absent = straight line).
 */
export function headingVia(bot: BotState, ship: ShipState, islands: readonly Island[], goal: Point, p: BotParams = BOTS): number {
  const direct = Math.atan2(goal.y - ship.y, goal.x - ship.x);
  if (islands.length === 0) return direct;
  const hull = SHIP_CLASSES[ship.shipClass];
  const clr = hull ? routeClearanceM(hull.length, hull.beam) : undefined;
  const gBase = waterGridFor(islands, clr);
  // M3b 3j (review 30 Nov: routes ran at exactly the hull's reach from the shore, and one metre of drift put a trader aground):
  // first a way with routeMarginM to spare; a harbour or a narrow channel that margin closes falls back to the plain clearance.
  const wideClr = clr !== undefined && p.routeMarginM > 0 ? clr + p.routeMarginM : undefined;
  const gWide = wideClr !== undefined ? waterGridFor(islands, wideClr) : gBase;
  const hasWide = gWide !== gBase;
  if (hasWide && lineIsOpen(gWide, ship, goal, p.routeSkipM)) {
    delete bot.route;
    return direct;
  }
  let route = bot.route;
  if (!route || route.points.length === 0 || route.ageSeconds > p.routeReplanSeconds + (ship.id % 4) * 0.25 /* spread the bots' planning over different ticks (M3 step 6e) */ || Math.hypot(route.goalX - goal.x, route.goalY - goal.y) > p.routeGoalMoveM) {
    let points = hasWide ? planRoute(islands, ship, goal, p.routeSkipM, wideClr) : null;
    const wide = points !== null;
    if (!points) {
      if (lineIsOpen(gBase, ship, goal, p.routeSkipM)) {
        delete bot.route;
        return direct;
      }
      points = planRoute(islands, ship, goal, p.routeSkipM, clr);
      if (!points) {
        delete bot.route;
        return direct;
      }
    }
    route = { goalX: goal.x, goalY: goal.y, points, ageSeconds: 0, wide };
    bot.route = route;
  }
  const g = route.wide ? gWide : gBase;
  const pts = route.points;
  while (pts.length > 1 && (Math.hypot(pts[0]!.x - ship.x, pts[0]!.y - ship.y) < p.routeReachM || lineIsOpen(g, ship, pts[1]!, p.routeSkipM))) pts.shift();
  return Math.atan2(pts[0]!.y - ship.y, pts[0]!.x - ship.x);
}

/** Is the straight line to this point blocked by land (with room to the shore)? */
export function landBetween(ship: ShipState, islands: readonly Island[], goal: Point, p: BotParams = BOTS): boolean {
  return islands.length > 0 && !lineIsOpen(waterGridFor(islands), ship, goal, p.routeSkipM);
}

/**
 * The ports this ship can use (M3 step 6c): a small round harbour up an inlet takes only ships not
 * much longer than its radius (harbourLengthShare); a big frigate or merchantman cannot turn in it.
 */
export function portsFor(ports: readonly Port[], params: ShipParams, p: BotParams = BOTS): Port[] {
  return ports.filter((port) => port.harbourR === undefined || params.length <= port.harbourR * p.harbourLengthShare);
}

/** 3y: may this ship lie in the pirate haven? (a pirate, or a bold trade ship: a smuggler) */
function canUseHaven(ship: ShipState, p: BotParams): boolean {
  return havenAccess(ship, !!SHIP_CLASSES[ship.shipClass]?.trader, p.havenSmugglerShare);
}

/** The ports this bot may still use: those its ship can use (portsFor) minus the ones it has given up on (D74). */
export function portsForBot(bot: BotState, ports: readonly Port[], params: ShipParams, p: BotParams = BOTS, pirate: boolean = !!bot.renegade): Port[] {
  // M3b 3i (your wish 30 Nov): under the black flag a ship is let into no ordinary port. M3b 3w (D86): the pirate haven takes it.
  // A pirate (hidden under a false flag or not) may use the haven; a renegade only the haven; every other ship keeps out of it.
  const usable = portsFor(ports, params, p).filter((port) => (port.haven ? pirate || !!bot.renegade : !bot.renegade));
  const blocked = bot.blockedPorts;
  return blocked && blocked.length > 0 ? usable.filter((port) => !blocked.some((b) => b.port === port.name)) : usable;
}

/**
 * D74: one failure (a new grounding, or working free) of a bot that is sailing to a port. Near a port
 * (portFailRadiusM) failures add up in a window; at portFailCount the port is closed for this bot for
 * portBlockSeconds and it looks for another.
 */
export function notePortTrouble(bot: BotState, ship: ShipState, params: ShipParams, islands: readonly Island[], p: BotParams = BOTS): string | undefined {
  if (bot.mode !== 'port') return undefined;
  const near = nearestPort(ship.x, ship.y, portsForBot(bot, portsOf(islands), params, p, canUseHaven(ship, p)));
  if (!near || near.distance > p.portFailRadiusM) return undefined;
  const t = bot.portTrouble && bot.portTrouble.port === near.port.name ? bot.portTrouble : { port: near.port.name, count: 0, seconds: 0 };
  t.count += 1;
  bot.portTrouble = t;
  if (t.count < p.portFailCount) return undefined;
  delete bot.portTrouble;
  bot.blockedPorts = [...(bot.blockedPorts ?? []).filter((b) => b.port !== near.port.name), { port: near.port.name, seconds: p.portBlockSeconds }];
  delete bot.route;
  bot.waitingBerth = false;
  return near.port.name;
}

/** Time passes for the trouble window and the closed ports. */
function ageBlockedPorts(bot: BotState, thinkSeconds: number, p: BotParams): void {
  if (bot.portTrouble) {
    bot.portTrouble.seconds += thinkSeconds;
    if (bot.portTrouble.seconds > p.portFailWindowSeconds) delete bot.portTrouble;
  }
  if (bot.blockedPorts) {
    for (const b of bot.blockedPorts) b.seconds -= thinkSeconds;
    bot.blockedPorts = bot.blockedPorts.filter((b) => b.seconds > 0);
    if (bot.blockedPorts.length === 0) delete bot.blockedPorts;
  }
}

/**
 * LAN-1 (your question 23 Dec: does the guard leave her merchants?): sails for narrow water. A bot looks `landLookaheadSeconds` ahead, so
 * a sloop at 25 m/s in a LAN game looked 250 m ahead: in a strait of 200 m she saw land on every tack, turned round and ran back down the
 * wind, for ten minutes and more, while the slow fluyt she guarded sailed through. Now she eases her sails:
 *  - beating to windward near land: the less open water around her, the slower;
 *  - land turned her back (90 degrees or more off the way she wants): slow, so that she can turn in the room she has.
 * Only a guard does it, and only in a fast sea (`fastSeaScale`: a LAN game): at x1 the test arenas had a quarter fewer voyages with it.
 */
export function narrowSails(ship: ShipState, params: ShipParams, sea: SailingSea, islands: readonly Island[], bot: Pick<BotState, 'tack' | 'escortOf'>, wantedRad: number, awayRad: number | null, sails: number, p: BotParams = BOTS): number {
  if (sails <= 0 || islands.length === 0 || bot.escortOf === undefined || (sea.speedScale ?? 1) < p.fastSeaScale) return sails;
  const turnedBack = awayRad !== null && Math.abs(normalizeAngle(awayRad - wantedRad)) > Math.PI / 2 - 0.01;
  if (!turnedBack && bot.tack === 0) return sails;
  const room = turnedBack ? 0 : landClearM(waterGridFor(islands), ship.x, ship.y);
  const most = Math.max(p.narrowMinMps, room / p.beatRoomSeconds);
  if (most >= params.maxSpeed * (sea.speedScale ?? 1)) return sails;
  return Math.min(sails, sailsForSpeed(ship, params, sea, most, 0.15));
}

/**
 * The sails for a ship in a harbour (M3 step 6d): at most what gives harbourSpeedMps there (the
 * harbour boats still tow it at towMps, so it never stops). Outside a harbour: `sails` unchanged.
 */
export function harbourSails(ship: ShipState, params: ShipParams, sea: SailingSea, islands: readonly Island[], sails: number, p: BotParams = BOTS): number {
  if (sails <= 0 || islands.length === 0 || !inHarbour(ship.x, ship.y, portsCached(islands))) return sails;
  return Math.min(sails, Math.max(0.1, sailsForSpeed(ship, params, sea, p.harbourSpeedMps, 0.1)));
}

/**
 * A ship outside every harbour whose course would take it into one within HARBOUR_LOOK_M: the first
 * heading of +-45, +-90, +-135 degrees that does not (null: no change; a ship already inside may go on).
 * M3b 3f (your arena log 29 Nov: caravels ground again and again south of Leogane): with the ship's `params` a
 * turn that points at the shore is passed over for one that is clear of both the harbour and the land.
 */
export function avoidHarbour(ship: ShipState, islands: readonly Island[], headingRad: number, params?: ShipParams): number | null {
  if (islands.length === 0) return null;
  const ports = portsCached(islands);
  if (ports.length === 0 || inHarbour(ship.x, ship.y, ports)) return null;
  const enters = (h: number): boolean =>
    [0.5, 1].some((k) => inHarbour(ship.x + Math.cos(h) * HARBOUR_LOOK_M * k, ship.y + Math.sin(h) * HARBOUR_LOOK_M * k, ports));
  if (!enters(headingRad)) return null;
  let firstFree: number | null = null;
  for (const turn of [45, -45, 90, -90, 135, -135]) {
    const h = normalizeAngle(headingRad + degToRad(turn));
    if (enters(h)) continue;
    if (!params || !landAhead(ship, params, islands, h, HARBOUR_LOOK_M)) return h;
    firstFree ??= h;
  }
  return firstFree;
}

/** How far ahead a bot looks for a harbour it should not enter, metres. */
const HARBOUR_LOOK_M = 100;

/** Is the enemy up an inlet or in the harbour of a port this ship is too big to use? */
export function enemyInSmallHarbour(enemy: ShipState, params: ShipParams, ports: readonly Port[], p: BotParams = BOTS): boolean {
  const usable = portsFor(ports, params, p);
  const small = ports.filter((port) => !usable.includes(port));
  return small.length > 0 && inHarbour(enemy.x, enemy.y, small);
}

/** Is there land close downwind of this ship (a lee shore, where it must not wear)? */
export function onLeeShore(ship: ShipState, params: ShipParams, islands: readonly Island[], wind: WindNow): boolean {
  return islands.length > 0 && landAhead(ship, params, islands, wind.fromRad + Math.PI, Math.max(60, params.length * 1.5));
}

/** The other ship of a recent collision (within avoidSeconds, sim/collide.ts), if any. */
function contactWith(world: World, shipId: number): number | null {
  for (const c of world.contacts ?? []) {
    if (Math.max(c.untilTick, c.avoidUntilTick ?? 0) <= world.tick) continue; // they steer clear a while longer than the damage pause
    if (c.a === shipId) return c.b;
    if (c.b === shipId) return c.a;
  }
  return null;
}

/**
 * The care for a ship that touches the shore (M3 step 4c, D74): a grounding counts against the port she sailed to,
 * a second one on the same spot starts working free at once, a bot that does not get anywhere works free.
 * E1-5c: a prize crew needs it too (a log of 16 Dec: a prize fluyt grounded 17 times on the coast of Cuba).
 * Returns the commands of the work, or undefined when the ship is free to go on.
 */
function groundingCare(world: World, bot: BotState, ship: ShipState, params: ShipParams, islands: readonly Island[], thinkSeconds: number, p: BotParams): Command[] | undefined {
  // D74: a new grounding on the way to a port counts against that port.
  ageBlockedPorts(bot, thinkSeconds, p);
  let regrounded = false;
  if (bot.lastGround) bot.lastGround.ageSeconds += thinkSeconds;
  if (ship.aground && !bot.wasAground) {
    const blocked = notePortTrouble(bot, ship, params, islands, p);
    if (blocked) world.events.push({ type: 'portBlocked', shipId: ship.id, port: blocked, seconds: p.portBlockSeconds });
    // M3b 3j (review 30 Nov: a fleeing caravel ran aground 8 times in 30 s on the same spot): floated off by the slide, the bot
    // steered straight back at the shore. A second grounding in the same place soon after the first starts working free at once.
    const g = bot.lastGround;
    regrounded = g !== undefined && g.ageSeconds <= REGROUND_SECONDS && Math.hypot(ship.x - g.x, ship.y - g.y) < UNSTICK_AGAIN_M && (bot.unstickLeft ?? 0) <= 0;
    bot.lastGround = { x: ship.x, y: ship.y, ageSeconds: 0 };
  }
  bot.wasAground = ship.aground;
  if (regrounded) return startUnstick(world, bot, ship, params, islands, p);

  // --- Stuck? (M3 step 4c) A bot that wanted to move but did not get anywhere works free first. ---
  const working = workFree(world, bot, ship, params, islands, thinkSeconds, p);
  return working || undefined;
}


/**
 * One bot thinks and returns its commands. Called every step; it really thinks only every
 * `thinkEveryTicks` steps (reaction time), the rest of the time it returns nothing.
 */
export function thinkBot(world: World, bot: BotState, islands: readonly Island[], base: BotParams = BOTS): Command[] {
  const p = paramsOfCharacter(base, bot.personality.character); // ST-1
  const character = bot.personality.character ? p.characters[bot.personality.character] : undefined;
  if ((world.tick + bot.shipId) % p.thinkEveryTicks !== 0) return [];
  const ship = world.ships.find((s) => s.id === bot.shipId);
  const params = ship ? SHIP_CLASSES[ship.shipClass] : undefined;
  if (!ship || !params || ship.sunk) return [];
  if (ship.struck) return []; // M4-1 (D92): struck: it drifts with its sails down and waits (sim/surrender.ts)
  if (boardingOf(world, ship.id)) return []; // M4-2 (D93): locked in a boarding: the crews fight, the ship drifts
  // M4-3 (D94): a prize under a prize crew sails for the nearest port it may use, and fights nobody.
  if (ship.prizeOf?.auction !== undefined) return []; // M4-12 (D100): on the block: it waits for the sale
  if (ship.prizeOf) {
    const prizeSeconds = p.thinkEveryTicks * STEP_SECONDS;
    if (bot.lastUnstick) {
      bot.lastUnstick.ageSeconds += prizeSeconds;
      if (bot.lastUnstick.ageSeconds > UNSTICK_FORGET_SECONDS) delete bot.lastUnstick;
    }
    if (bot.route) bot.route.ageSeconds += prizeSeconds;
    const stuckPrize = groundingCare(world, bot, ship, params, islands, prizeSeconds, p); // E1-5c
    if (stuckPrize) return stuckPrize;
    const port = nearestPortBySea(world, bot, ship, params, islands, portsForBot(bot, portsOf(islands), params, p, isPirate(ship) || canUseHaven(ship, p)), p);
    if (port) return sailToPort(world, bot, ship, params, islands, port, p);
    return [];
  }
  // Squadrons 2: a trader lying in port for an escort holds still (a hit ends the wait: she runs like any trader).
  if (bot.wait) {
    if (bot.hitBy) delete bot.wait;
    else return holdInPort(bot, ship);
  }
  const thinkSeconds = p.thinkEveryTicks * STEP_SECONDS;
  bot.tackSeconds += thinkSeconds;
  if (bot.lastUnstick) {
    bot.lastUnstick.ageSeconds += thinkSeconds;
    if (bot.lastUnstick.ageSeconds > UNSTICK_FORGET_SECONDS) delete bot.lastUnstick;
  }
  if (bot.route) bot.route.ageSeconds += thinkSeconds;
  if (bot.jettisonWait !== undefined) {
    bot.jettisonWait -= thinkSeconds;
    if (bot.jettisonWait <= 0) delete bot.jettisonWait;
  }
  const commands: Command[] = [];
  const id = ship.id;
  // M4c-8 (your test 8 Dec, "team-kill"): the target may have changed sides since it was chosen: a prize you took hoists your flag
  // and your friends must stop shooting it. A target of the bot's own team is no enemy any more.
  const sameTeamTarget = bot.enemyId >= 0 ? world.ships.find((s) => s.id === bot.enemyId) : undefined;
  if (sameTeamTarget && sameTeamTarget.id !== ship.id && sameTeamTarget.team === ship.team) {
    bot.enemyId = -1;
    delete bot.finishLeft;
    delete bot.finishMemory;
    delete bot.siege;
    if (bot.mode === 'chase' || bot.mode === 'engage' || bot.mode === 'board') bot.mode = 'idle';
  }
  // M4b step 2: the enemy is what this ship believes about it (its contact), not the real ship of the world.
  const enemy = believedShip(world, id, bot.enemyId, ship.shipClass);
  const seen = !world.sight || !!contactOf(world, id, bot.enemyId)?.visible; // in view right now (else: the last known place)

  if (bot.ignore) {
    bot.ignore.seconds -= thinkSeconds;
    if (bot.ignore.seconds <= 0) delete bot.ignore;
  }
  const stuck = groundingCare(world, bot, ship, params, islands, thinkSeconds, p);
  if (stuck) return stuck;

  // --- A finishing attack in a port's safe water (M3 step 5) runs its course, offender or not. ---
  if (bot.finishMemory) {
    bot.finishMemory.seconds -= thinkSeconds;
    if (bot.finishMemory.seconds <= 0 || bot.finishMemory.enemyId !== bot.enemyId) delete bot.finishMemory;
  }
  if ((bot.finishLeft ?? 0) > 0) {
    bot.finishLeft = (bot.finishLeft ?? 0) - thinkSeconds;
    if (bot.finishLeft <= 0 || !enemy || enemy.sunk) {
      delete bot.finishLeft;
      bot.mode = 'chase';
      bot.finishMemory = { enemyId: bot.enemyId, seconds: p.finishMemorySeconds };
    }
  }
  const finishing = (bot.finishLeft ?? 0) > 0 && !!enemy && !enemy.sunk;

  // --- Port law: a bot that broke a port's peace (a stray ball is enough) runs out of the reach
  // of its shore guns and stays away until it is pardoned. Its own guns stay silent meanwhile. ---
  if (ship.offender && !finishing) {
    const lawPort = portsOf(islands)[ship.offender.port];
    if (lawPort) return leavePort(world, bot, ship, params, islands, lawPort, p);
  } else if (bot.mode === 'outlaw') {
    bot.mode = 'idle'; // pardoned: back to the usual life
  }

  // M4-3: its own prize is no enemy any more (the captor knows its own prize: the real ship, not the contact).
  if (enemy && world.ships.find((s) => s.id === enemy.id)?.prizeOf?.captorId === ship.id && !(bot.ignore && bot.ignore.enemyId === enemy.id)) bot.ignore = { enemyId: enemy.id, seconds: PRIZE.seconds };
  // VIL-8: a warship sent to take a passage village goes there (and lands): only an enemy very close turns it aside.
  if (!ship.offender && !finishing && !ship.prizeOf && onPostOrder(bot) && ship.hull >= params.hullPoints * 0.5) {
    // E1-3: on an order she does not look for fights: she answers only the one that hit her from close by.
    const fightBack = !!enemy && !enemy.sunk && bot.hitBy?.id === enemy.id && Math.hypot(enemy.x - ship.x, enemy.y - ship.y) <= VILLAGES.toll.busyEnemyM;
    if (!fightBack || landingOf(world, id)) return cruise(world, bot, ship, params, islands, p);
  }
  // CR-1: a witness carries her news home: she looks for no fight; only an enemy close by turns her aside.
  if (bot.tells && !ship.offender && !finishing && !ship.prizeOf && ship.hull >= params.hullPoints * 0.3) {
    const close = !!enemy && !enemy.sunk && Math.hypot(enemy.x - ship.x, enemy.y - ship.y) <= VILLAGES.toll.busyEnemyM;
    if (!close) return cruise(world, bot, ship, params, islands, p);
  }
  // VIL-9: an escort too far from its caravan breaks off and sails back.
  if (!ship.offender && !finishing && !ship.prizeOf && recallEscort(world, ship, bot, enemy)) return cruise(world, bot, ship, params, islands, p);
  // M4-2 (D93): go alongside and board: a struck enemy (any hunter), or a slow, weakly manned one (pirates).
  if (enemy && !enemy.sunk && !(bot.ignore && bot.ignore.enemyId === enemy.id) && wantsToBoard(world, ship, params, enemy)) return boardApproach(world, bot, ship, params, enemy, islands, p);
  if (bot.mode === 'board') bot.mode = 'chase';
  // Squadrons 2: an escort keeps to its caravan (or sails to it) unless the enemy is close or threatens a trader of the caravan.
  if (!ship.offender && !finishing && bot.escortOf !== undefined && !ship.prizeOf) {
    const guide = guideOf(world, bot);
    if (guide && !guide.follower && onDuty(world, ship, guide.leader, enemy && !enemy.sunk ? enemy : undefined)) return cruise(world, bot, ship, params, islands, p);
  }
  // M4-1 (D92): its enemy has struck its colours and it will not board it: no more shooting at it.
  if (enemy && enemy.struck && !(bot.ignore && bot.ignore.enemyId === enemy.id)) bot.ignore = { enemyId: enemy.id, seconds: SURRENDER.rehoistSeconds + 30 };
  // --- No enemy (gone or sunk; or peace in the arena): a hurt ship sails to a port, else it lies still. ---
  if (!enemy || enemy.sunk || (bot.ignore && bot.ignore.enemyId === enemy.id)) {
    delete bot.siege;
    const full = params.hullPoints;
    const port = nearestPortBySea(world, bot, ship, params, islands, portsForBot(bot, portsOf(islands), params, p, canUseHaven(ship, p)), p);
    if (port && !(bot.ward !== undefined && inCare(world, bot, ship)) && ship.hull < full * DAMAGE.port.maxShare - 1e-6 && paysAt(world, ship, port.port) && (world.arena || port.distance <= p.portSeekRange)) return sailToPort(world, bot, ship, params, islands, port, p);
    // M4b step 2: nobody in view and none remembered: a sound ship goes on its way (a search), a hurt one lies still and mends.
    const sound = ship.hull >= full * DAMAGE.repair.seaMaxShare - 1e-6;
    if (world.sight && !world.arena?.peace && sound && !ship.offender) return cruise(world, bot, ship, params, islands, p);
    bot.mode = 'idle';
    if (ship.sailLevel !== 0) commands.push({ type: 'setSails', shipId: id, value: 0 });
    if (ship.rudder !== 0) commands.push({ type: 'setRudder', shipId: id, value: 0 });
    return commands;
  }

  // --- Mode, with a gap between the two ranges so it does not flip. ---
  const dx = enemy.x - ship.x;
  const dy = enemy.y - ship.y;
  const distance = Math.hypot(dx, dy);
  const bearing = Math.atan2(dy, dx);
  const hullShare = ship.hull / params.hullPoints;
  // M4-11: the fight is over or far away (the enemy is beyond rescueEnemyM) and a boat of survivors is in sight: the winner picks them up first.
  // M4d-8 (A3, your yes 5 Dec): never while chasing or fighting: the chase comes first.
  const busy = bot.mode === 'chase' || bot.mode === 'engage' || bot.mode === 'ram' || bot.mode === 'finish';
  if (!busy && distance > p.rescueEnemyM && !ship.offender && hullShare >= 0.5 && (boatToRescue(world, ship, p.rescueSeekM) || (!params.trader && (findToSeek(world, ship, SEA_EVENTS.botSeekM) || treasureToSeek(world, ship, SECRETS.botSeekM) || isDigging(world, id))))) return cruise(world, bot, ship, params, islands, p);
  const ports = portsOf(islands);
  const nearest = nearestPort(ship.x, ship.y, ports); // any port (to keep clear of it while waiting)
  const usable = portsForBot(bot, ports, params, p, canUseHaven(ship, p));
  // (by sea only when it may sail there: planning a way costs time)
  const port = bot.mode === 'port' || ship.hull < params.hullPoints * DAMAGE.port.maxShare - 1e-6 ? nearestPortBySea(world, bot, ship, params, islands, usable, p) : nearestPort(ship.x, ship.y, usable); // a port this ship can use for repairs
  // --- M3 step 7b: crew spirit. Fear fades (faster out of the fight); now and then (every 3-6 s,
  // at random moments) the bot weighs its chances. ---
  const courage = courageOf(bot, params, world, p);
  if (bot.fear !== undefined) {
    const calm = distance > DAMAGE.repair.safeRange ? 4 : 1;
    bot.fear = Math.max(0, bot.fear - p.fearDecayPerSecond * calm * thinkSeconds);
    if (bot.fear === 0) delete bot.fear;
  }
  bot.weighLeft = (bot.weighLeft ?? 0) - thinkSeconds;
  let weighNow = false;
  if (bot.weighLeft <= 0) {
    bot.weighLeft = p.weighMinSeconds + (p.weighMaxSeconds - p.weighMinSeconds) * nextRandom(world);
    weighNow = true;
  }
  // A deliberate ram (D45) runs until it hits, times out or the enemy gets away.
  if (bot.ramMemory !== undefined) {
    bot.ramMemory -= thinkSeconds;
    if (bot.ramMemory <= 0) delete bot.ramMemory;
  }
  if (bot.mode === 'ram') {
    bot.ramLeft = (bot.ramLeft ?? 0) - thinkSeconds;
    const struck = contactWith(world, id) === enemy.id;
    if (struck && !bot.rammer) {
      // M3 step 6c (your idea): a ram that struck home makes this bot a rammer for the rest of its life.
      bot.rammer = true;
      world.events.push({ type: 'rammerLearned', shipId: id, enemyId: enemy.id });
    }
    if (bot.ramLeft <= 0 || distance > 2 * p.ramRangeM || struck || protectedByPort(enemy, ports)) {
      delete bot.ramLeft;
      bot.ramMemory = bot.rammer ? p.rammerMemorySeconds : p.ramMemorySeconds;
      bot.mode = 'engage';
    }
  }
  let ramming = bot.mode === 'ram';
  if (finishing) {
    bot.mode = 'finish';
  } else if (ramming) {
    // keep ramming
  } else if (bot.ward !== undefined && inCare(world, bot, ship)) {
    bot.mode = 'trade'; // CR-3b: her guardian is at hand: she holds her course for the port, hurt or not, and leaves the enemy to him
  } else if (bot.mode === 'port') {
    // In port (or on the way): stay until the port has done all it can, then hunt again.
    if (!port || hullShare >= DAMAGE.port.maxShare - 1e-6 || !paysAt(world, ship, port.port)) startChase(bot, distance); // E1-1: no gold, no repair: no use waiting
  } else if (params.trader) {
    // M3 step 7b: a trader sails its trade run; an enemy close by makes it decide: run (most do) or fight.
    // Running, it keeps running until the enemy is traderSafeM away; then it mends (at sea or in a
    // port, if hurt) or goes back to its run.
    traderMode(world, bot, ship, enemy, distance, hullShare, courage, ports, p);
    if ((bot.mode === 'flee' || bot.mode === 'repair') && port && port.distance <= p.portSeekRange && hullShare < DAMAGE.port.maxShare - 1e-6 && paysAt(world, ship, port.port)) bot.mode = 'port';
  } else {
    if (bot.mode === 'finish' || bot.mode === 'trade') startChase(bot, distance); // (a cruising ship that finds an enemy gives chase)
    updateMode(bot, distance, thinkSeconds, p, hullShare);
    // Badly hurt and a port is within reach: run for the port instead of the open sea.
    if ((bot.mode === 'flee' || bot.mode === 'repair') && port && port.distance <= p.portSeekRange && paysAt(world, ship, port.port)) bot.mode = 'port';
  }
  if (bot.mode !== 'port') bot.waitingBerth = false;
  // A rammer (M3 step 6c) fights closer: chain shot to slow the enemy, grape to clear its deck, then the ram.
  // ST-1: a gunner farther off, a boarder close; a gunner comes nearer only while he tears her sails with chain.
  const own = bot.personality.preferredRange + (character?.rangeShiftM ?? 0);
  const tearing = character?.chainRangeM !== undefined && sailShare(enemy) > p.chainMinEnemySails && ammoLeftOf(ship, 'chain') > 0;
  const likes = tearing ? Math.min(own, character.chainRangeM!) : own;
  const mine: BotParams = { ...p, preferredRange: bot.rammer ? Math.min(likes, p.rammerRangeM) : likes };
  // Port law: an enemy the port protects is left alone; the bot waits outside.
  // (An offender has lost that protection: the bot goes for him even in safe water.)
  const enemySafe = protectedByPort(enemy, ports);
  // M3 step 5: unless it decides to finish him there. It weighs it once (then again after a while):
  // can its next broadsides sink him (finishPlan)? Then most bots go in; a few go in even when
  // they cannot. Going in makes it an offender: the shore guns fire, and it leaves when done.
  let goIn = finishing;
  const fighting = bot.mode === 'chase' || bot.mode === 'engage';
  if (!goIn && enemySafe && fighting && !ship.offender && !bot.finishMemory && distance <= p.engageRange) {
    const plan = finishPlan(ship, params, enemy, distance, p);
    goIn = nextRandom(world) < (plan.canFinish ? p.finishChance : p.finishRecklessChance);
    world.events.push({ type: 'finishDecision', shipId: id, enemyId: enemy.id, go: goIn, canFinish: plan.canFinish, expected: plan.expected, enemyHull: enemy.hull });
    if (goIn) {
      bot.finishLeft = p.finishSeconds;
      bot.mode = 'finish';
    } else bot.finishMemory = { enemyId: enemy.id, seconds: p.finishMemorySeconds };
  }
  // M3 step 6d: a big ship does not follow its enemy into a harbour too small for it (it would
  // stick there, as the merchantman did at Isla Verde): it waits off the harbour like for a protected ship.
  const tooSmall = enemyInSmallHarbour(enemy, params, ports, p);
  const waiting = (enemySafe || tooSmall) && !goIn && (bot.mode === 'chase' || bot.mode === 'engage' || bot.mode === 'breakOff' || bot.mode === 'ram');
  if (waiting) {
    bot.mode = 'idle';
    delete bot.ramLeft;
    // 3s (4 h log: traders hid 10-29 min in Santiago / Havana while a hunter waited outside): a siege that lasts too long is given up.
    if (!bot.siege || bot.siege.enemyId !== enemy.id) bot.siege = { enemyId: enemy.id, seconds: 0 };
    bot.siege.seconds += thinkSeconds;
    if (bot.siege.seconds >= p.siegeSeconds) {
      bot.ignore = { enemyId: enemy.id, seconds: p.siegeIgnoreSeconds };
      delete bot.siege;
      world.events.push({ type: 'siegeEnded', shipId: id, enemyId: enemy.id });
    }
  } else if (bot.siege) delete bot.siege;
  // M3 step 6 (D45): ram on purpose when it pays: close, at least nearly as heavy (or the enemy is
  // crippled), faster than the enemy (or it is nearly stopped), our own hull sound; then a roll.
  if (!ramming && !waiting && !goIn && bot.ramMemory === undefined && mayFight(world, bot, ship, enemy.id) && (bot.mode === 'engage' || bot.mode === 'chase') && distance <= p.ramRangeM) {
    const ep = SHIP_CLASSES[enemy.shipClass];
    const crippled = !!ep && (enemy.hull < ep.hullPoints * p.weakHullShare || sailShare(enemy) < 0.4);
    const heavy = !!ep && params.mass >= ep.mass * p.ramMassShare;
    const faster = ship.speed >= enemy.speed + 1 || enemy.speed < 3;
    // Its side must face us (we would strike it amidships, not glance off its bow or stern).
    const aspect = Math.abs(normalizeAngle(Math.atan2(ship.y - enemy.y, ship.x - enemy.x) - enemy.headingRad));
    const sideOn = aspect > Math.PI / 4 && aspect < (3 * Math.PI) / 4;
    if ((heavy || crippled) && faster && sideOn && hullShare > 0.5) {
      const go = nextRandom(world) < (bot.rammer ? p.rammerRamChance : p.ramChance);
      world.events.push({ type: 'ramDecision', shipId: id, enemyId: enemy.id, go, distance });
      if (go) {
        bot.mode = 'ram';
        bot.ramLeft = p.ramSeconds;
      } else bot.ramMemory = bot.rammer ? p.rammerMemorySeconds : p.ramMemorySeconds;
    }
  }

  // --- M3 step 7b: weigh the chances (every 3-6 s). ---
  if (weighNow && !finishing && !waiting && !goIn) {
    // M4-1 (D92): the hopeless trader strikes its colours to the black flag (sim/surrender.ts).
    if (params.trader && strikeIfHopeless(world, ship, enemy, distance)) return [];
    const o = odds(ship, enemy);
    const fear = bot.fear ?? 0;
    const running = bot.mode === 'flee' || bot.mode === 'repair' || bot.mode === 'breakOff' || (bot.mode === 'port' && distance < p.engageRange);
    if ((bot.mode === 'engage' || bot.mode === 'chase') && distance < 1.5 * p.chaseAgainRange) {
      // Fear above courage: it leaves. Hurt and outmatched: it may leave too (a roll).
      const hurt = hullShare < 0.85 || crewShare(ship) < 0.85;
      const reason = fear > courage ? 'fear' : hurt && o < p.leaveOdds && nextRandom(world) < p.leaveChance ? 'odds' : null;
      if (reason) {
        bot.mode = 'flee';
        bot.side = null;
        world.events.push({ type: 'botLeaves', shipId: id, enemyId: enemy.id, reason, fear, odds: o });
      }
    } else if (
      running && !enemySafe && mayFight(world, bot, ship, enemy.id) && distance < p.desperateRangeM && enemy.speed > ship.speed + 0.5 && huntedBy(ship, enemy, distance, bot.weighDistance) &&
      (hullShare < p.desperateHullShare || crewShare(ship) < p.desperateHullShare) && nextRandom(world) < p.desperateChance
    ) {
      // Caught: the enemy is faster and close, the ship is badly hurt. Running is hopeless: turn and ram.
      bot.mode = 'ram';
      bot.ramLeft = p.ramSeconds;
      ramming = true;
      world.events.push({ type: 'ramDecision', shipId: id, enemyId: enemy.id, go: true, distance, desperate: true });
    }
    // A running trader the enemy gains on throws its cargo over the side (faster without it).
    // M4-3 (your test 3 Dec): only once the hunter is in gun range, and a part at a time (commands.ts): a quick hunter takes it laden.
    // E1-4b (your arena 15 Dec: cargo thrown over near the port of call with no enemy about): only when the enemy really comes at her
    // (bow toward her, closing: `huntedBy`), never inside the safe water of a port (the guns are there), so a ship that merely
    // sails past a lying warship keeps her cargo.
    if (params.trader && running && (ship.cargo ?? 0) > p.jettisonMinCargo && distance < p.jettisonRangeM && (bot.jettisonWait ?? 0) <= 0 && bot.weighDistance !== undefined && distance < bot.weighDistance - 5 && !inPortWaters(ship, islands) && huntedBy(ship, enemy, distance, bot.weighDistance) && nextRandom(world) < p.jettisonChance) {
      commands.push({ type: 'jettison', shipId: id });
      bot.jettisonWait = p.jettisonEverySeconds;
    }
    bot.weighDistance = distance;
  }

  // M4b step 2: an enemy out of view is sought at the last place it was seen: no broadside, no ram, no finishing blow.
  if (!seen && (bot.mode === 'engage' || bot.mode === 'ram' || bot.mode === 'finish')) {
    bot.mode = 'chase';
    delete bot.ramLeft;
    delete bot.finishLeft;
    ramming = false;
  }
  // Review 22 Nov (D69): at the last known place and nobody there: the search is over, the bot sails on
  // (before, it circled the empty spot until the contact was forgotten, up to 60 s).
  if (!seen && world.sight && distance <= p.searchArriveM) {
    forgetContact(world, id, bot.enemyId);
    return cruise(world, bot, ship, params, islands, p);
  }

  // --- Course and sails. ---
  let goal: number;
  let sails: number;
  let nearPort = false; // close to the anchorage: the bot may come close to the shore there
  if (bot.mode !== 'engage') delete bot.quietSeconds;
  // M3 step 6c: land between the bot and the enemy: it sails round it (sim/path.ts), not into it.
  const blocked = landBetween(ship, islands, enemy, p);
  let routed = false; // following a planned way this time (then avoidLand looks only a short way ahead)
  const via = (to: Point): number => {
    const h = headingVia(bot, ship, islands, to, p);
    if (bot.route) routed = true;
    return h;
  };
  if (bot.mode === 'port' && port) {
    bot.side = null;
    const course = portCourse(world, bot, ship, params, islands, port, p);
    goal = course.goal;
    sails = course.sails;
    nearPort = course.nearPort;
    routed = bot.route !== undefined;
  } else if (bot.mode === 'trade') {
    // M3 step 7b: a trader's run from stop to stop (ports and big islands), at a cruising sail.
    // E1-4b (a probe of the arena, 15 Dec: a follower sailed off at full sail toward the port while her leader crept at 30% to wait for her):
    // a trader in a caravan keeps her station by the cruise rules whether an enemy is known or not.
    if (guideOf(world, bot) && !ship.offender && !ship.prizeOf) return cruise(world, bot, ship, params, islands, p);
    bot.side = null;
    if (!bot.tradeTo || Math.hypot(bot.tradeTo.x - ship.x, bot.tradeTo.y - ship.y) < arriveRadius(bot.tradeTo, islands, p)) {
      pickRouteStop(world, bot, ship, params, islands, p);
    }
    goal = bot.tradeTo ? via(bot.tradeTo) : ship.headingRad;
    sails = p.traderCruiseSails;
    if (!bot.wait && stragglerM(world, ship.id) > CONVOY.regroupM) sails = Math.min(sails, CONVOY.slowSails); // E1-4b: the leader waits for her stragglers also with an enemy known
    if (bot.hold?.on) sails = Math.min(sails, sailsForSpeed(ship, params, world, CONVOY.holdSpeedMps, 0)); // CV-1
  } else if (bot.mode === 'idle') {
    // The enemy is in safe water: keep clear of the port and wait almost stopped.
    // (Out of a harbour up an inlet: out through the inlet, not straight at the shore.)
    bot.side = null;
    const tooClose = nearest !== null && nearest.distance < DAMAGE.port.safeRange + 250;
    // M3b 3i (your log 30 Nov: a bot waiting off Port Royal sailed to the far shore of the bay and lay aground there for
    // minutes): the waiting point is moved to open water, because the straight line out of a bay may end on land.
    const wait = tooClose && nearest ? waitSpotOf(nearest.port, ship, params, islands) : null;
    goal = wait ? via(wait) : bearing;
    sails = tooClose ? 0.5 : 0;
  } else if (bot.mode === 'ram') {
    bot.side = null;
    goal = blocked ? via(enemy) : interceptBearing(ship, enemy, p); // bow first into where it will be
    sails = 1;
  } else if (bot.mode === 'chase') {
    bot.side = null;
    goal = blocked ? via(enemy) : interceptBearing(ship, enemy, p); // cut it off (D45), not a tail chase
    sails = 1;
  } else if (bot.mode === 'breakOff') {
    bot.side = null;
    goal = escapeGoal(bot, ship, thinkSeconds, p, via) ?? fleeHeading(ship, params, world.wind, bearing, islands, pursuerOf(enemy)); // away from the enemy (not onto a shore, M3 step 6d)
    sails = sailsForSpeed(ship, params, world, p.fightSpeed, p.minSails);
  } else if (bot.mode === 'flee') {
    bot.side = null;
    goal = escapeGoal(bot, ship, thinkSeconds, p, via) ?? fleeHeading(ship, params, world.wind, bearing, islands, pursuerOf(enemy));
    sails = 1;
  } else if (bot.mode === 'repair') {
    bot.side = null;
    goal = escapeGoal(bot, ship, thinkSeconds, p, via) ?? fleeHeading(ship, params, world.wind, bearing, islands); // keep drifting away (not onto a shore), almost stopped, while the crew works
    sails = DAMAGE.repair.maxSails;
  } else {
    bot.quietSeconds = (bot.quietSeconds ?? 0) + thinkSeconds;
    // M3 step 6c (your test: bots did not lead their shots): the side is turned toward the aim
    // point, where the enemy will be when the balls come down, not toward where it is now.
    const lead = aimPoint(ship, enemy, predictLanding(ship, params, bot.side ?? 'port', STEP_SECONDS).seconds);
    const aimBearing = Math.atan2(lead.y - ship.y, lead.x - ship.x);
    // Keep the chosen side. Change to the other side when it is loaded, this one is not,
    // and the turn to it is less than 90 degrees (a full turn round would waste the reload time).
    const turn = (s: Side): number => Math.abs(normalizeAngle(broadsideHeading(aimBearing, distance, s, mine) - ship.headingRad));
    const other: Side = bot.side === 'port' ? 'starboard' : 'port';
    if (bot.side === null) {
      const loaded = SIDES.filter((s) => reloadLeft(ship, s) <= 0);
      const choices = loaded.length > 0 ? loaded : SIDES;
      bot.side = choices.reduce((a, b) => (turn(a) <= turn(b) ? a : b));
      // ST-1: a gunner takes the side whose course leads past the stern of the enemy, unless that is a long turn: from there his balls rake her.
      const astern = character?.seeksStern && choices.length > 1 ? sternSide(aimBearing, enemy.headingRad) : null;
      if (astern && turn(astern) < Math.PI / 2) bot.side = astern;
    } else if (reloadLeft(ship, bot.side) > 0 && reloadLeft(ship, other) <= 0 && turn(other) < Math.PI / 2) {
      bot.side = other;
    }
    goal = broadsideHeading(aimBearing, distance, bot.side, mine);
    // A loaded side whose aim point is nearly on the beam: turn to put it exactly there and fire
    // (no bend for the range this time; the shot comes first).
    const offBeam = normalizeAngle(aimBearing - sideAngleRad(ship.headingRad, bot.side));
    if (reloadLeft(ship, bot.side) <= 0 && Math.abs(offBeam) < degToRad(p.shotTurnDeg)) goal = broadsideHeading(aimBearing, mine.preferredRange, bot.side, mine);
    // M3 step 4c (your test: a fresh brigantine could not catch a wreck): an enemy that pulls
    // away, or is nearly sunk, sets the pace: sails for its speed plus a margin, not the usual
    // fighting speed; a nearly sunk one beyond the preferred range is chased straight.
    const rvx = enemy.speed * Math.cos(enemy.headingRad) - ship.speed * Math.cos(ship.headingRad);
    const rvy = enemy.speed * Math.sin(enemy.headingRad) - ship.speed * Math.sin(ship.headingRad);
    const opening = distance > 0 ? (rvx * dx + rvy * dy) / distance : 0; // > 0: the range grows
    const weak = enemy.hull < (SHIP_CLASSES[enemy.shipClass]?.hullPoints ?? Infinity) * p.weakHullShare;
    const runner = distance > mine.preferredRange && opening > p.runnerOpeningMps;
    const pace = runner || weak || bot.mode === 'finish' ? Math.max(p.fightSpeed, enemy.speed + p.chaseSpeedMargin) : p.fightSpeed;
    sails = sailsForSpeed(ship, params, world, pace, p.minSails);
    // Much too far for a good broadside (for example it fell to leeward): close in straight
    // at the enemy under full sail, beating against the wind if needed, instead of sailing
    // beam-on and firing at long range (your test, 15 Nov). It still fires when lined up.
    if (distance > mine.preferredRange + 2 * p.rangeBand || ((weak || bot.mode === 'finish') && distance > mine.preferredRange + p.rangeBand)) {
      goal = interceptBearing(ship, enemy, p);
      sails = 1;
    }
    // M3 step 6c (your test: long parallel runs without a fight): a long time without a broadside
    // and still beyond its range: close in.
    if ((bot.quietSeconds ?? 0) > p.quietCloseSeconds && distance > mine.preferredRange) {
      goal = interceptBearing(ship, enemy, p);
      sails = 1;
    }
    // ST-3: two against one: a friend holds her broadside, so I go for her stern (sim/manoeuvre.ts).
    if (!blocked && !weak && !bot.rammer && mateOn(world, bot, ship, enemy, distance)) {
      bot.flank ??= {};
      ({ headingRad: goal, sails } = sternMove(world, bot.flank, ship, enemy, islands));
    } else delete bot.flank;
    if (blocked) {
      goal = via(enemy);
      sails = 1;
    }
  }
  if (bot.mode !== 'engage') delete bot.flank;
  // M3 step 7b (headless arena: a sloop that had escaped into the Isla Verde harbour ground along the
  // inlet's bank for minutes on its way out): inside a harbour up an inlet, whatever it is after, a
  // bot first sails out through the inlet's mouth.
  if (bot.mode !== 'port' && bot.mode !== 'idle' && !finishing && !ramming && nearest?.port.path && inHarbour(ship.x, ship.y, [nearest.port])) {
    goal = via(portExit(nearest.port, ship, 150));
  }
  if (!routed) delete bot.route; // a way planned earlier (for another goal) is not kept in the world state
  // M3 step 8: where the harbour boats tow (a harbour, the inlet) a ship needs no tacks: it heads straight for its
  // goal and the boats pull it (tacking in the narrow inlet put it on the banks again and again).
  const towed = inHarbour(ship.x, ship.y, portsCached(islands));
  let steer = towed ? goal : steerWithTacks(goal, params, world.wind, bot, p);
  // Beating along a shore (M3 step 6c): go about early when land is ahead on this tack.
  if (!towed && bot.tack !== 0 && bot.tackSeconds >= p.shoreTackSeconds && landAhead(ship, params, islands, steer, Math.max(p.landLookaheadMinM, ship.speed * lookSeconds(world, p)))) {
    bot.tack = bot.tack === 1 ? -1 : 1;
    bot.tackSeconds = 0;
    steer = closeHauled(params, world.wind, bot.tack, p);
  }
  const clear = avoidShips(ship, params, world.ships, steer, p, ramming ? enemy.id : -1);
  if (clear !== null) steer = clear;
  steer = clearOfShips(world, bot, ship, params, steer, islands, ramming || finishing || bot.mode === 'chase' ? enemy.id : undefined); // NAV-1: whom it hunts it wants to come close to
  // Just collided (D45): turn away from that ship and ease sail for a few seconds (avoidSeconds),
  // unless it was the ship we meant to ram.
  const touched = contactWith(world, id);
  if (touched !== null && !(ramming && touched === enemy.id)) {
    const other = world.ships.find((s) => s.id === touched);
    if (other) {
      const off = normalizeAngle(Math.atan2(other.y - ship.y, other.x - ship.x) - ship.headingRad);
      steer = normalizeAngle(ship.headingRad + (off >= 0 ? -1 : 1) * degToRad(p.contactTurnDeg));
      sails = Math.min(sails, p.minSails);
    }
  }
  // On a planned way round the land the way itself keeps clear of the shore: look only a short way ahead.
  const away = nearPort ? null : avoidLand(ship, params, islands, steer, landLook(world, routed, bot, p), world.wind);
  if (away !== null) steer = away;
  // M3b 3k/3l: a ship keeps its hull off the shore (also on a planned way: a bend cut too close grounded a fluyt 40 times; not near a port, not when ramming).
  if (!nearPort && !ramming && bot.mode !== 'port') {
    const guard = shoreGuard(ship, params, islands, steer, p, world.wind);
    if (guard !== null) steer = guard;
  }
  // M3 step 6d: a harbour is no place to fight or to run to: unless it is going to port (or finishing
  // an enemy there), a bot outside a harbour does not sail into one (the merchantman broke off into the inlet).
  if (bot.mode !== 'port' && !finishing && !ramming) {
    const keepOut = avoidHarbour(ship, islands, steer, params);
    if (keepOut !== null) steer = keepOut;
  }
  const rudder = rudderFor(ship, params, steer, world.wind, p, onLeeShore(ship, params, islands, world.wind));
  if (Math.abs(rudder - ship.rudder) > 0.02) commands.push({ type: 'setRudder', shipId: id, value: rudder });
  // In a harbour (M3 step 6d, your test: bots circling in the Isla Verde harbour): no faster than harbourSpeedMps.
  if (!ramming && !finishing) sails = harbourSails(ship, params, world, islands, sails, p);
  if (Math.abs(sails - ship.sailLevel) > 0.01) commands.push({ type: 'setSails', shipId: id, value: sails });

  // --- Guns: aim with the side that faces the enemy, fire when it is in the arc. ---
  // Bots keep the port law: no fire at a protected ship, and no fire from inside safe water
  // unless an offender is there to be shot at.
  // Ammunition (M3 step 4): grape at close range, chain at a faster enemy whose sails still draw,
  // round shot for everything else. Takes effect from the next think (the aim uses the loaded kind).
  // A trader on its run (M3 step 7b) does not start a fight: its guns are for defence.
  if (bot.mode === 'trade' || !seen) return commands; // (no shot at a ship that cannot be seen)
  if (!mayFight(world, bot, ship, enemy.id)) return commands; // MP 19: a fleeing trader holds her fire until fired upon
  const ammo = chooseAmmo(ship, params, enemy, distance, p, bot.rammer === true, character?.chainFirst === true);
  if (ammo !== ammoOf(ship)) commands.push({ type: 'setAmmo', shipId: id, ammo });
  if (enemySafe && !goIn) return commands;
  const myPort = safePortIndex(ship.x, ship.y, ports);
  if (!goIn && myPort >= 0 && !offenderNear(world, myPort, ship.id, ports)) return commands;
  // The battery that faces the enemy best: a broadside, the stern chasers of a trader (M3 step 7b)
  // or the bow chasers in a chase (step 7c). A loaded battery comes before one that is still loading.
  const batteries = (['port', 'starboard', 'stern', 'bow'] as Side[]).filter((s) => gunsOn(params, s) > 0);
  const facing = (s: Side): number => Math.cos(normalizeAngle(bearing - sideAngleRad(ship.headingRad, s))) + (reloadLeft(ship, s) <= 0 ? 1 : 0);
  const side: Side = batteries.reduce((a, b) => (facing(b) > facing(a) ? b : a));
  const flight = predictLanding(ship, params, side, STEP_SECONDS).seconds;
  const target = aimPoint(ship, enemy, flight);
  // The enemy will be in safe water when the balls come down (it is just slipping into port):
  // hold the fire, or the port would call this bot an offender.
  const landsIn = safePortIndex(target.x, target.y, ports, DAMAGE, PORT_EDGE_MARGIN_M);
  if (!goIn && landsIn >= 0 && !isOffenderOf(enemy, landsIn)) return commands;
  // M3b 3k (your test 30 Nov: 5 offenders in a minute at Santiago): shooting at an offender in safe water, the bots also hit
  // the law-abiding ships around it and became offenders in turn. Hold the fire while a protected ship is near the aim point.
  if (!goIn && bystanderNear(world, ship.id, enemy.id, target, ports, p.bystanderClearM)) return commands;
  if (inTruce(world, ship.id, enemy.id)) return commands; // M4f-2: no fire at the ship it has just parted from in a boarding
  // GN-2: the bot shoots as the player does (the `fireAt` command): it points at the enemy, its gunners lead by their skill,
  // and every gun that bears fires when it is loaded. The old elevation commands and the "abeam only" rule are gone.
  const aimDistance = Math.hypot(target.x - ship.x, target.y - ship.y);
  const longest = predictLanding({ ...ship, speed: 0, elevationDeg: GUNS.maxElevationDeg }, params, side, STEP_SECONDS);
  const inRange = aimDistance <= Math.hypot(longest.x - ship.x, longest.y - ship.y) * p.fireRangeShare;
  if (!inRange) return commands;
  // Its own misjudgement of the range (the old aimErrorDeg of the elevation, about 24 m a degree) moves the point it aims at.
  const toEnemy = Math.atan2(enemy.y - ship.y, enemy.x - ship.x);
  const rangeErrM = bot.aimErrorDeg * BOT_METRES_PER_DEG;
  const aimX = enemy.x + Math.cos(toEnemy) * rangeErrM;
  const aimY = enemy.y + Math.sin(toEnemy) * rangeErrM;
  const plan = planAimedFire(ship, aimX, aimY, enemy);
  // GN-2: the guns need time to settle on a target that stays in the arc, as the player's do with SHIFT held. Out of the arc: start again.
  // GN-3: by the player's rule (settleStep): a target that sweeps across the arc, or a turn of the ship, unsettles the guns.
  if (plan.reason === 'arc' || plan.reason === 'range' || !plan.side) {
    bot.aimSettle = 0;
    delete bot.aimRelRad;
  } else {
    const rel = aimBearingRel(ship, batteryOrigin(ship, params, plan.side), aimX, aimY);
    bot.aimSettle = settleStep(bot.aimSettle ?? 0, thinkSeconds, bot.aimRelRad === undefined ? 0 : rel - bot.aimRelRad, ship);
    bot.aimRelRad = rel;
  }
  const settled = (bot.aimSettle ?? 0) >= 1;
  // A salvo, not a dribble: wait until most of the guns that bear are loaded (the manned ones, at least one).
  const bearingGuns = plan.side ? gunsOn(params, plan.side) : 0;
  const wantReady = Math.max(1, Math.ceil(Math.min(bearingGuns, Math.floor(crewOf(ship) / menPerGun(ship))) * BOT_READY_SHARE));
  const ready = plan.reason === 'ok' && settled && plan.guns.length >= wantReady;
  // M3 step 7b: no shot into a hill or a cliff (the balls would stick in the land).
  const first = plan.guns[0];
  const lineClear = ready && first ? shotClear(ship, target, first.elevDeg, islands) : true;
  // MP-11: look before firing. A friend (same team, a human too) on the flight path takes the ball: hold the fire, unless this
  // bot is bold and careless enough to fire all the same (a fresh roll every few seconds). Meanwhile it keeps its course, and after a
  // while turns a little away from the friend, so that the line opens (or it boards or rams by its own rule).
  const friend = ready && lineClear ? friendOnLine(world, ship, enemy.id, target, FRIEND_FIRE) : null;
  if (friend) {
    const through = firesThrough(world, bot, ship, friend, FRIEND_FIRE);
    if (through) world.events.push({ type: 'holdFire', shipId: id, friendId: friend.id, through });
    if (!through) {
      const before = bot.blockedSeconds ?? 0;
      bot.blockedSeconds = before + thinkSeconds;
      if (Math.floor(bot.blockedSeconds) !== Math.floor(before)) world.events.push({ type: 'holdFire', shipId: id, friendId: friend.id, through }); // (one a second, not one a think)
      if (bot.blockedSeconds >= FRIEND_FIRE.blockedNudgeSeconds) {
        const away = Math.sign(Math.sin(normalizeAngle(Math.atan2(friend.y - ship.y, friend.x - ship.x) - ship.headingRad))) || 1;
        const set = commands.filter((c) => c.type === 'setRudder');
        const last = set.length > 0 ? (set[set.length - 1] as { value: number }).value : ship.rudder;
        commands.push({ type: 'setRudder', shipId: id, value: clamp(last - away * FRIEND_FIRE.nudgeRad, -1, 1) });
      }
      return commands;
    }
  } else if (ready && lineClear) {
    delete bot.blockedSeconds;
  }
  if (ready && lineClear) {
    delete bot.blockedSeconds;
    commands.push({ type: 'fireAt', shipId: id, x: aimX, y: aimY, targetId: enemy.id });
    bot.quietSeconds = 0;
    bot.aimErrorDeg = nextGaussian(world) * bot.personality.aimErrorSigmaDeg * (character?.aimErrorFactor ?? 1); // a new misjudgement for the next broadside
  }
  return commands;
}

/** M3b 3k: is a ship the port protects (not the shooter, not its target) within clearM of the aim point? */
export function bystanderNear(world: World, shooterId: number, enemyId: number, aim: Point, ports: readonly Port[], clearM: number): boolean {
  return world.ships.some(
    (o) => o.id !== shooterId && o.id !== enemyId && !o.sunk && Math.hypot(o.x - aim.x, o.y - aim.y) <= clearM && protectedByPort(o, ports),
  );
}

/**
 * M4b step 2: nobody in view and none remembered. The ship sails on along a trade run (the next stop: a port or a big
 * island), like a trader, so that ships meet and find each other, instead of lying still. (First version: no better
 * search; patrol routes and renegades come later in M4b.)
 */
/** In a port's harbour waters (a boat there is not chased). */
function inPortWaters(ship: ShipState, islands: readonly Island[]): boolean {
  return inHarbour(ship.x, ship.y, portsCached(islands));
}

/** Squadrons 2: a trader waiting in port: sails down, rudder midships. */
function holdInPort(bot: BotState, ship: ShipState): Command[] {
  bot.mode = 'idle';
  bot.side = null;
  const commands: Command[] = [];
  if (ship.sailLevel !== 0) commands.push({ type: 'setSails', shipId: ship.id, value: 0 });
  if (ship.rudder !== 0) commands.push({ type: 'setRudder', shipId: ship.id, value: 0 });
  return commands;
}

function cruise(world: World, bot: BotState, ship: ShipState, params: ShipParams, islands: readonly Island[], p: BotParams): Command[] {
  bot.mode = 'trade';
  bot.side = null;
  delete bot.quietSeconds;
  const raidCommands = raidStep(world, bot, ship); // VIL-3: at the pier of a village it came to raid
  if (raidCommands) return raidCommands;
  if (isDigging(world, ship.id)) {
    // AU2-1c: her party is at work: she lies still until it is back (an enemy near ends the work by itself, sim/treasure.ts)
    const still: Command[] = [];
    if (ship.sailLevel !== 0) still.push({ type: 'setSails', shipId: ship.id, value: 0 });
    if (ship.rudder !== 0) still.push({ type: 'setRudder', shipId: ship.id, value: 0 });
    return still;
  }
  // Squadrons: an escort keeps its station beside the caravan it guards, a follower beside her leader (while in reach); a far escort
  // sails to its leader (she may lie in a port, waiting for it) instead of a route of its own.
  const guide = bot.tells ? undefined : guideOf(world, bot); // CR-1: with news she leaves her company
  if (bot.tells && bot.tradeTo?.x !== bot.tells.x) {
    bot.tradeTo = { ...bot.tells };
    delete bot.route;
  }
  const guideDistance = guide ? Math.hypot(guide.leader.x - ship.x, guide.leader.y - ship.y) : Infinity;
  const guideNear = guide && guideDistance <= CONVOY.seekM ? guide : undefined;
  const seeking = guide && !guideNear && (!guide.follower || guideDistance <= CONVOY.awaitM) ? guide.leader : undefined; // an escort (or a follower of the caravan) far from the leader sails to her
  const station = guideNear ? stationPoint(guideNear.leader, ship.id, CONVOY, guideNear.follower) : undefined;
  if (!station && !seeking && bot.villageId === undefined && (!bot.tradeTo || Math.hypot(bot.tradeTo.x - ship.x, bot.tradeTo.y - ship.y) < arriveRadius(bot.tradeTo, islands, p))) pickRouteStop(world, bot, ship, params, islands, p);
  let routed = false;
  let goal = ship.headingRad;
  const joined = !!(guideNear && station && Math.hypot(station.x - ship.x, station.y - ship.y) <= CONVOY.joinM);
  if (station && guideNear) {
    goal = joined ? guideNear.leader.headingRad : headingVia(bot, ship, islands, station, p);
    if (!joined && bot.route) routed = true;
  } else if (seeking) {
    goal = headingVia(bot, ship, islands, seeking, p);
    if (bot.route) routed = true;
  } else if (bot.tradeTo) {
    goal = headingVia(bot, ship, islands, bot.tradeTo, p);
    if (bot.route) routed = true;
  }
  const nearest = nearestPort(ship.x, ship.y, portsOf(islands));
  if (nearest?.port.path && inHarbour(ship.x, ship.y, [nearest.port])) {
    goal = headingVia(bot, ship, islands, portExit(nearest.port, ship, 150), p);
    if (bot.route) routed = true;
  }
  // M4-11: a boat of survivors in sight and room for them aboard: sail to it, slowly at the end (the boat is taken at 30 m and 6 m/s).
  const boat = ship.offender ? null : boatToRescue(world, ship, p.rescueSeekM);
  let rescueSlow = false;
  if (boat && !inPortWaters(ship, islands)) {
    goal = Math.atan2(boat.y - ship.y, boat.x - ship.x);
    routed = false;
    rescueSlow = Math.hypot(boat.x - ship.x, boat.y - ship.y) < p.rescueSlowM;
  } else if (!boat && !params.trader && !ship.offender && !inPortWaters(ship, islands)) {
    // LS-1 (D110): a find its lookout saw (flotsam, a bottle, castaways): sail to it, slowly at the end, like a boat of survivors.
    const find = findToSeek(world, ship, SEA_EVENTS.botSeekM) ?? treasureToSeek(world, ship, SECRETS.botSeekM); // LS-4: a pirate with a map sails to its circle, then to the beach
    if (find) {
      goal = Math.atan2(find.y - ship.y, find.x - ship.x);
      routed = false;
      rescueSlow = Math.hypot(find.x - ship.x, find.y - ship.y) < SEA_EVENTS.botSlowM + find.radiusM;
    }
  }
  if (!routed) delete bot.route;
  const towed = inHarbour(ship.x, ship.y, portsCached(islands));
  let steer = towed ? goal : steerWithTacks(goal, params, world.wind, bot, p);
  if (!towed && bot.tack !== 0 && bot.tackSeconds >= p.shoreTackSeconds && landAhead(ship, params, islands, steer, Math.max(p.landLookaheadMinM, ship.speed * lookSeconds(world, p)))) {
    bot.tack = bot.tack === 1 ? -1 : 1;
    bot.tackSeconds = 0;
    steer = closeHauled(params, world.wind, bot.tack, p);
  }
  // M3b 3k (your test 30 Nov: the arena looked slow): a warship on patrol sails under full sail; only a trader eases them.
  let sails = params.trader ? p.traderCruiseSails : p.warshipCruiseSails;
  if (joined && guideNear && station) sails = sailsForSpeed(ship, params, world, Math.max(guideNear.leader.speed, 1) * CONVOY.speedMargin + Math.hypot(station.x - ship.x, station.y - ship.y) * 0.02, p.minSails); // keep the trader's pace (a little more when behind the station)
  // Squadrons 3c (your question 9 Dec): the leader of a caravan waits for her stragglers: with an escort or a follower farther than
  // regroupM behind (and still in reach), she eases her sails so that it can catch up.
  // E2-1b (your arena test 16 Dec: everybody crept at 3/4 sail): a leader with followers sails at the pace of her slowest follower
  // under full sail on this course (so nobody falls behind and nobody waits for long); only real stragglers slow her more.
  if (!guide && !bot.wait) {
    const pace = caravanPace(world, ship.id, steer);
    if (Number.isFinite(pace)) sails = Math.min(sails, sailsForSpeed(ship, params, world, pace * (CONVOY.paceShare ?? 1), CONVOY.slowSails));
    if (stragglerM(world, ship.id) > CONVOY.regroupM) sails = Math.min(sails, Number.isFinite(pace) ? sailsForSpeed(ship, params, world, pace * (CONVOY.stragglerPaceShare ?? 0.75), CONVOY.slowSails) : CONVOY.slowSails);
    if (bot.hold?.on) sails = Math.min(sails, sailsForSpeed(ship, params, world, CONVOY.holdSpeedMps, 0)); // CV-1: she waits for her guard
  }
  if (rescueSlow) sails = Math.min(sails, p.minSails);
  const clear = avoidShips(ship, params, world.ships, steer, p);
  if (clear !== null) steer = clear;
  steer = clearOfShips(world, bot, ship, params, steer, islands); // NAV-1
  const touched = contactWith(world, ship.id);
  if (touched !== null) {
    const other = world.ships.find((s) => s.id === touched);
    if (other) {
      const off = normalizeAngle(Math.atan2(other.y - ship.y, other.x - ship.x) - ship.headingRad);
      steer = normalizeAngle(ship.headingRad + (off >= 0 ? -1 : 1) * degToRad(p.contactTurnDeg));
      sails = Math.min(sails, p.minSails);
    }
  }
  const away = avoidLand(ship, params, islands, steer, landLook(world, routed, bot, p), world.wind);
  if (!towed) sails = narrowSails(ship, params, world, islands, bot, steer, away, sails, p);
  if (away !== null) steer = away;
  const keepOut = avoidHarbour(ship, islands, steer, params);
  if (keepOut !== null) steer = keepOut;
  const commands: Command[] = [];
  const rudder = rudderFor(ship, params, steer, world.wind, p, onLeeShore(ship, params, islands, world.wind));
  if (Math.abs(rudder - ship.rudder) > 0.02) commands.push({ type: 'setRudder', shipId: ship.id, value: rudder });
  sails = harbourSails(ship, params, world, islands, sails, p);
  if (Math.abs(sails - ship.sailLevel) > 0.01) commands.push({ type: 'setSails', shipId: ship.id, value: sails });
  return commands;
}

/**
 * M3 step 7b: is this enemy hunting us? It is getting closer (since the last weighing) and its bow
 * points at us (within 45 degrees). What any captain could see from his deck.
 */
function huntedBy(ship: ShipState, enemy: ShipState, distance: number, lastDistance: number | undefined): boolean {
  if (lastDistance === undefined || distance > lastDistance - 3) return false;
  const toUs = Math.atan2(ship.y - enemy.y, ship.x - enemy.x);
  return Math.abs(normalizeAngle(toUs - enemy.headingRad)) < Math.PI / 4;
}

/**
 * M3 step 7b: a trader's mode. With no enemy near (traderThreatM) it sails its trade run. An
 * enemy near (another trader only if it has already frightened us): with courage enough and the
 * odds in its favour it fights (a brave caravel), otherwise it runs. Badly hurt: it runs anyway.
 */
function traderMode(world: World, bot: BotState, ship: ShipState, enemy: ShipState, distance: number, hullShare: number, courage: number, ports: readonly Port[], p: BotParams): void {
  const may = mayFight(world, bot, ship, enemy.id); // MP 19: a trader does not start a fight
  if (!may && (bot.mode === 'engage' || bot.mode === 'ram')) bot.mode = 'trade';
  if (bot.mode === 'flee' || bot.mode === 'repair') {
    if (distance < p.traderSafeM) bot.mode = 'flee';
    else if (hullShare < DAMAGE.repair.seaMaxShare - 1e-6) bot.mode = 'repair';
    else bot.mode = 'trade';
    return;
  }
  const ep = SHIP_CLASSES[enemy.shipClass];
  const threat = distance < p.traderThreatM && !protectedByPort(enemy, ports) && !(ep?.trader && (bot.fear ?? 0) < 0.05);
  if (!threat) {
    bot.mode = 'trade';
    return;
  }
  if (hullShare < p.fleeHullShare) {
    bot.mode = 'flee';
    bot.side = null;
    return;
  }
  // UI 3 (your arena log 10 Dec): a trader in a caravan never turns to fight; keeping the course is her job. Her guns still answer
  // (defence) and she dodges; the escorts go after the attacker (onDuty / guardBonus).
  if (inCaravan(world, bot, ship.id)) {
    if (bot.mode === 'engage') bot.mode = 'trade';
    if (bot.mode !== 'ram') {
      bot.mode = 'trade';
      return;
    }
  }
  if (bot.mode === 'engage' || bot.mode === 'ram') return; // it has decided to fight
  if (hasEscortNear(world, ship.id)) {
    bot.mode = 'trade'; // Squadrons: with her escort at hand a trader keeps her course; the escort answers the threat
    return;
  }
  const o = odds(ship, enemy);
  if (may && courage >= p.traderFightCourage && o >= 1) {
    bot.mode = 'engage';
    return;
  }
  bot.mode = 'flee';
  bot.side = null;
  world.events.push({ type: 'botLeaves', shipId: ship.id, enemyId: enemy.id, reason: 'trader', fear: bot.fear ?? 0, odds: o });
}

const tradeStopCache = new WeakMap<readonly Island[], Map<string, StopSets>>();

/** The stops of a trade run for this class on these islands (made once): off the ports, and off the big islands. */
function tradeStopsFor(shipClass: string, params: ShipParams, islands: readonly Island[], p: BotParams): StopSets {
  let byClass = tradeStopCache.get(islands);
  if (!byClass) {
    byClass = new Map();
    tradeStopCache.set(islands, byClass);
  }
  let stops = byClass.get(shipClass);
  if (!stops) {
    stops = tradeStopSets(params, islands, portsFor(portsCached(islands), params, p).filter((port) => !port.haven), p);
    byClass.set(shipClass, stops);
  }
  return stops;
}

/** 3ac: how near a ship must come to a route stop for it to count as reached: inside a port's safe water for a port's anchorage, else `traderArriveM`. */
export function arriveRadius(stop: Point, islands: readonly Island[], p: BotParams = BOTS): number {
  const atPort = portsCached(islands).some((port) => Math.hypot(port.x - stop.x, port.y - stop.y) < 5);
  return atPort ? p.portArriveM : p.traderArriveM;
}

/** M4b step 5b-1: the next stop of the bot's default route becomes its goal (`tradeTo`); a new route is logged by an event. */
function pickRouteStop(world: World, bot: BotState, ship: ShipState, params: ShipParams, islands: readonly Island[], p: BotParams): void {
  if (bot.beat) {
    // MIS-1: on watch: round and round
    bot.tradeTo = { ...nextOnBeat(bot.beat) };
    return;
  }
  if (bot.tells) {
    bot.tradeTo = { ...bot.tells }; // CR-1: home with the news first
    return;
  }
  // E1-2: a merchant with a load sails where it goes (sim/trade.ts).
  const bound = ship.consign && !bot.renegade ? PORTS[ship.consign.to] : undefined;
  if (bound) {
    bot.tradeTo = { x: bound.x, y: bound.y };
    return;
  }
  // 3ac (your note 2 Dec: few ships come to the pirate haven): a pirate (or a smuggler) has the haven among its stops, if its ship fits in.
  const base = tradeStopsFor(ship.shipClass, params, islands, p);
  const trader = !!SHIP_CLASSES[ship.shipClass]?.trader;
  // MP 16: there are two havens now: the bot picks the nearer one (a trader of the east does not cross the whole map for the west one).
  let haven: Port | undefined;
  if (canUseHaven(ship, p)) {
    for (const port of portsFor(portsCached(islands), params, p)) {
      if (port.haven && (!haven || Math.hypot(port.x - ship.x, port.y - ship.y) < Math.hypot(haven.x - ship.x, haven.y - ship.y))) haven = port;
    }
  }
  const sets: StopSets = haven ? (trader ? { ...base, ports: [...base.ports, { x: haven.x, y: haven.y }] } : { ...base, islands: [...base.islands, { x: haven.x, y: haven.y }] }) : base;
  const next = nextRouteStop(world, bot, ship, sets, trader, bot.renegade ? p.renegadeRouteStops : p.routeStops, p.traderArriveM);
  if (!next) {
    delete bot.tradeTo;
    return;
  }
  bot.tradeTo = next.stop;
  if (next.planned) world.events.push({ type: 'routePlanned', shipId: ship.id, stops: next.planned.stops, kind: next.planned.kind });
  // VIL-3: a warship with men to spare sometimes makes for a village of somebody else instead (sim/villageBots.ts).
  delete bot.collectId;
  const chest = chestTarget(world, bot, ship);
  if (chest) bot.collectId = chest.id;
  const raid = chest ?? raidTarget(world, bot, ship);
  if (raid) {
    bot.tradeTo = { x: raid.pierX, y: raid.pierY };
    bot.villageId = raid.id;
    bot.raidTick = world.tick;
    delete bot.route;
  }
}

/**
 * M3 step 7b: does a shot at this elevation clear the land on its way to `to`? The ball's path is
 * taken as an arc from the gun (3 m) over the top (a quarter of the distance x tan(elevation))
 * down to the water: a hill or a cliff higher than that on the way stops the shot.
 */
export function shotClear(ship: ShipState, to: Point, elevationDeg: number, islands: readonly Island[]): boolean {
  const t = terrainFor(islands);
  const dist = Math.hypot(to.x - ship.x, to.y - ship.y);
  const apex = (dist * Math.tan(degToRad(elevationDeg))) / 4;
  const steps = Math.max(1, Math.ceil(dist / (t.cellM / 2)));
  for (let k = 1; k < steps; k++) {
    const f = k / steps;
    const z = GUNS.gunHeight * (1 - f) + 4 * apex * f * (1 - f);
    const x = ship.x + (to.x - ship.x) * f;
    const y = ship.y + (to.y - ship.y) * f;
    if (ballBlocked(t, { x, y, z }, { x, y, z })) return false;
  }
  return true;
}

/**
 * The bot's choice of ammunition, with a gap so that it does not switch back and forth:
 *   grape  closer than grapeRangeM (kept until grapeLeaveM): clear the enemy's deck
 *   chain  the enemy is chainSpeedGap faster and its sails still draw, and it is within the chain shot's reach
 *   round  otherwise (and whenever the wanted kind has run out)
 */
export function chooseAmmo(ship: ShipState, params: ShipParams, enemy: ShipState, distance: number, p: BotParams = BOTS, rammer = false, chainFirst = false): AmmoType {
  const now = ammoOf(ship);
  const grapeLimit = rammer ? p.rammerGrapeM : now === 'grape' ? p.grapeLeaveM : p.grapeRangeM;
  if (distance < grapeLimit && ammoLeftOf(ship, 'grape') > 0) return 'grape';
  const chainTable = reachTable(ship, params, 'port', GUNS.maxElevationDeg, ammoGuns('chain'));
  const reach = chainTable[chainTable.length - 1]!;
  // A rammer tears the sails first (a slow enemy is easy to ram), whatever its speed.
  // ST-1: a gunner too: a ship without sails cannot keep her stern away from him.
  if ((rammer || chainFirst) && sailShare(enemy) > p.chainMinEnemySails && distance < reach * p.rammerChainShare && ammoLeftOf(ship, 'chain') > 0) return 'chain';
  const runner = enemy.speed > ship.speed + p.chainSpeedGap && sailShare(enemy) > p.chainMinEnemySails;
  if (runner && distance < reach * p.chainRangeShare && ammoLeftOf(ship, 'chain') > 0) return 'chain';
  return 'round';
}

/** A short look ahead for land while following a planned way (the way already keeps clear of the shore). */
const ROUTE_LOOK: BotParams = { ...BOTS, landLookaheadMinM: 25, landLookaheadSeconds: 3 };

/**
 * How far to look for land: the short look only while the bot sails along its planned way. Review 28 Nov
 * (headless arena: a frigate beating along the north coast of Cuba ran aground 30 times in 3 minutes): on a
 * tack the bot is off its way (close-hauled, with leeway towards a lee shore), so it looks the full distance.
 */
function landLook(sea: Pick<SailingSea, 'speedScale'>, onRoute: boolean, bot: BotState, p: BotParams): BotParams {
  const look = onRoute && bot.tack === 0 ? ROUTE_LOOK : p;
  return (sea.speedScale ?? 1) < p.fastSeaScale ? look : { ...look, landLookaheadSeconds: lookSeconds(sea, look) };
}

/**
 * LAN-1 (your question 23 Dec: does the guard leave her merchants?): how many seconds ahead a bot looks for land. The number in bots.json was
 * found at speed x1. Ships sail 1.5 times faster on a LAN, so a sloop looked 280 m ahead instead of 190: in a strait of 200 m she saw land on
 * every tack, turned round and ran back down the wind for ten minutes, while the slow fluyt she guarded sailed through. The metres count.
 */
function lookSeconds(sea: Pick<SailingSea, 'speedScale'>, p: BotParams): number {
  const scale = sea.speedScale ?? 1;
  return scale < p.fastSeaScale ? p.landLookaheadSeconds : p.landLookaheadSeconds / scale;
}

/** Bots hold their fire when the aim point is this close to a port's safe water (balls scatter). */
const PORT_EDGE_MARGIN_M = 30;

/** An offender bot sails straight away from the port whose peace it broke, under full sail, until it is pardoned. */
function leavePort(world: World, bot: BotState, ship: ShipState, params: ShipParams, islands: readonly Island[], port: Port, p: BotParams): Command[] {
  bot.mode = 'outlaw';
  bot.side = null;
  // Away from the port; out of a harbour up an inlet: out through the inlet's mouth (sim/path.ts).
  const outGoal = headingVia(bot, ship, islands, portExit(port, ship, 400), p);
  let steer = inHarbour(ship.x, ship.y, [port]) ? outGoal : steerWithTacks(outGoal, params, world.wind, bot, p);
  const clear = avoidShips(ship, params, world.ships, steer, p);
  if (clear !== null) steer = clear;
  steer = clearOfShips(world, bot, ship, params, steer, islands); // NAV-1
  const away = avoidLand(ship, params, islands, steer, landLook(world, bot.route !== undefined, bot, p), world.wind);
  if (away !== null) steer = away;
  const commands: Command[] = [];
  const rudder = rudderFor(ship, params, steer, world.wind, p, onLeeShore(ship, params, islands, world.wind));
  if (Math.abs(rudder - ship.rudder) > 0.02) commands.push({ type: 'setRudder', shipId: ship.id, value: rudder });
  const sails = harbourSails(ship, params, world, islands, 1, p);
  if (Math.abs(sails - ship.sailLevel) > 0.01) commands.push({ type: 'setSails', shipId: ship.id, value: sails });
  return commands;
}

/**
 * A point to sail to when leaving a port (M3 step 6c): `distanceM` beyond the edge of its safe water
 * on the ship's side; for a harbour up an inlet, `distanceM` off the inlet's mouth (and on the inlet,
 * the next point of its middle line toward the mouth, M3 step 8).
 */
export function portExit(port: Port, ship: ShipState, distanceM: number): Point {
  // M3 step 8: on the inlet itself, the next point of its middle line toward the mouth (the bends).
  const along = inletWayOut(ship.x, ship.y, port);
  if (along) return along;
  const mouth = port.path?.[0];
  const second = port.path?.[1];
  if (mouth && second) {
    const l = Math.hypot(mouth.x - second.x, mouth.y - second.y) || 1;
    return { x: mouth.x + ((mouth.x - second.x) / l) * distanceM, y: mouth.y + ((mouth.y - second.y) / l) * distanceM };
  }
  const len = Math.hypot(ship.x - port.x, ship.y - port.y) || 1;
  const out = DAMAGE.port.safeRange + distanceM;
  return { x: port.x + ((ship.x - port.x) / len) * out, y: port.y + ((ship.y - port.y) / len) * out };
}

/**
 * M3b 3o: an open-water point for a fleeing ship that is stuck in a pocket: on rings round the ship (300 to 1500 m), at least
 * 150 m from any shore, as far from the enemy as possible without going far from the ship; the first of the best few that
 * has a planned way. Null when there is none.
 */
export function escapePoint(ship: ShipState, params: ShipParams, islands: readonly Island[], enemy: ShipState | undefined, p: BotParams = BOTS): Point | null {
  if (islands.length === 0) return null;
  const clr = routeClearanceM(params.length, params.beam);
  const grid = waterGridFor(islands, clr);
  const found: { x: number; y: number; score: number }[] = [];
  for (let r = 300; r <= 1500; r += 150) {
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const x = ship.x + Math.cos(a) * r;
      const y = ship.y + Math.sin(a) * r;
      if (!isOpenAt(grid, x, y) || landClearM(grid, x, y) < 150) continue;
      const away = enemy ? Math.hypot(x - enemy.x, y - enemy.y) : 0;
      found.push({ x, y, score: away - r * 0.7 });
    }
  }
  found.sort((u, v) => v.score - u.score);
  for (const c of found.slice(0, 6)) if (planRoute(islands, ship, c, p.routeSkipM, clr) !== null) return { x: c.x, y: c.y };
  return null;
}

/**
 * M3b 3i: where a bot waits off a port (idle). The open-water point (80 m from any shore) on rings round the port, from just
 * outside the safe water to 1600 m, that is nearest to the ship. A harbour up an inlet keeps its way out through the mouth.
 */
export function waitSpotOf(port: Port, ship: ShipState, params: ShipParams, islands: readonly Island[]): Point {
  if (port.path && port.path.length > 1) return portExit(port, ship, 250);
  const grid = waterGridFor(islands, routeClearanceM(params.length, params.beam));
  let best: Point | null = null;
  let bestD = Infinity;
  for (let r = DAMAGE.port.safeRange + 150; r <= 1600; r += 100) {
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const x = port.x + Math.cos(a) * r;
      const y = port.y + Math.sin(a) * r;
      const d = Math.hypot(x - ship.x, y - ship.y) + r * 0.5; // near the ship, and not far from the port
      if (d < bestD && isOpenAt(grid, x, y) && landClearM(grid, x, y) >= 60) {
        best = { x, y };
        bestD = d;
      }
    }
  }
  return best ?? portExit(port, ship, 250);
}

/** M3b 3o: the heading to the escape point of a ship that was stuck in a pocket while running; null when there is none (or it arrived). */
function escapeGoal(bot: BotState, ship: ShipState, thinkSeconds: number, p: BotParams, via: (to: Point) => number): number | null {
  const e = bot.escape;
  if (!e) return null;
  e.seconds -= thinkSeconds;
  if (e.seconds <= 0 || Math.hypot(e.x - ship.x, e.y - ship.y) < p.escapeArriveM) {
    delete bot.escape;
    return null;
  }
  return via(e);
}

/** A bot with nothing to fight (peace in the arena) sails a hurt ship to the nearest port and stops there. */
function sailToPort(
  world: World,
  bot: BotState,
  ship: ShipState,
  params: ShipParams,
  islands: readonly Island[],
  port: { port: Port; distance: number },
  p: BotParams,
): Command[] {
  bot.mode = 'port';
  bot.side = null;
  const course = portCourse(world, bot, ship, params, islands, port, p);
  // M3b 3d: where the harbour boats tow the ship it needs no tacks: it heads straight for the anchorage
  // (a bot beating in irons inside the safe water never reached the dock range).
  const towed = inHarbour(ship.x, ship.y, portsCached(islands));
  let steer = towed ? course.goal : steerWithTacks(course.goal, params, world.wind, bot, p);
  if (towed) bot.tack = 0;
  const clear = avoidShips(ship, params, world.ships, steer, p);
  if (clear !== null) steer = clear;
  steer = clearOfShips(world, bot, ship, params, steer, islands); // NAV-1
  const away = course.nearPort ? null : avoidLand(ship, params, islands, steer, landLook(world, bot.route !== undefined, bot, p), world.wind);
  if (away !== null) steer = away;
  // M3b 3l (log 1 Dec: a fluyt ran aground 40 times at the same bend on its way to Leogane, 31 m off a 32.5 m reach, on its route): the shore guard on the way into a port too.
  if (!course.nearPort) {
    const guard = shoreGuard(ship, params, islands, steer, p, world.wind);
    if (guard !== null) steer = guard;
  }
  const sails = course.sails;
  const commands: Command[] = [];
  const rudder = rudderFor(ship, params, steer, world.wind, p, onLeeShore(ship, params, islands, world.wind));
  if (Math.abs(rudder - ship.rudder) > 0.02) commands.push({ type: 'setRudder', shipId: ship.id, value: rudder });
  if (Math.abs(sails - ship.sailLevel) > 0.01) commands.push({ type: 'setSails', shipId: ship.id, value: sails });
  return commands;
}

/**
 * LIFE-1 (your test 22 Dec: SLOOP 8 lay 57 minutes in Santo Domingo with 86% hull): the fee is not the whole price. A bot with an empty
 * purse gets only the free patch (`patchShare`) in a port that is not her own, so above it there is nothing to wait for.
 */
export function canPayRepair(world: World, ship: ShipState, port: Pick<Port, 'owner'>): boolean {
  if (!world.economy || isHuman(world, ship.id) || ship.gold === undefined || ship.gold >= 1) return true;
  if (ship.nation && port.owner === ship.nation) return SHIP_CLASSES[ship.shipClass]?.trader ? ship.hull < (SHIP_CLASSES[ship.shipClass]?.hullPoints ?? 1) * (ECONOMY.patchShare ?? 0) : true;
  return ship.hull < (SHIP_CLASSES[ship.shipClass]?.hullPoints ?? 1) * (ECONOMY.patchShare ?? 0) - 1e-6;
}

/** E1-1: would this port repair her: she has the fee (or her free time there runs). */
function paysAt(world: World, ship: ShipState, port: Port): boolean {
  if (!canPayRepair(world, ship, port)) return false;
  return canPayPort(world, ship, PORTS.findIndex((x) => x.name === port.name), ECONOMY, feeFor(ship, port, ECONOMY.entryFee));
}

/**
 * MP 19 (your arena log 14 Dec 12:15: RUM RUNNER went for Leogane 1000 m away "over the hills" and hammered a bay of
 * Hispaniola for 9 minutes): the port that is nearest BY SEA. Straight distance is never more than the way by water, so
 * the ports are tried in that order until none left can be shorter. The pick is kept for portKeepSeconds (planning costs).
 * `distance` in the answer stays the straight one (the docking rules use it).
 */
export function nearestPortBySea(world: World, bot: BotState, ship: ShipState, params: ShipParams, islands: readonly Island[], ports: readonly Port[], p: BotParams = BOTS): { port: Port; distance: number } | null {
  const direct = nearestPort(ship.x, ship.y, ports);
  if (!direct || direct.distance <= p.portDirectM || islands.length === 0) return direct;
  const away = (port: Port): number => Math.hypot(port.x - ship.x, port.y - ship.y);
  const kept = bot.portPick && world.tick < bot.portPick.untilTick ? ports.find((x) => x.name === bot.portPick?.name) : undefined;
  if (kept) return { port: kept, distance: away(kept) };
  const clearance = routeClearanceM(params.length, params.beam);
  const grid = waterGridFor(islands, clearance);
  let best: { port: Port; way: number } | null = null;
  for (const port of [...ports].sort((a, b) => away(a) - away(b))) {
    if (best && away(port) >= best.way) break;
    let way = away(port);
    if (!lineIsOpen(grid, ship, port, p.routeSkipM)) {
      const route = planRoute(islands, ship, port, p.routeSkipM, clearance);
      if (!route) continue;
      way = 0;
      let from: Point = ship;
      for (const q of [...route, port]) {
        way += Math.hypot(q.x - from.x, q.y - from.y);
        from = q;
      }
    }
    if (!best || way < best.way) best = { port, way };
  }
  if (!best) return direct;
  bot.portPick = { name: best.port.name, untilTick: world.tick + Math.round(p.portKeepSeconds / STEP_SECONDS) };
  return { port: best.port, distance: away(best.port) };
}

/**
 * The course to a port (M3 step 5: berths). Sail to the anchorage, slow down near it, stop on it.
 * If its berths are all taken by other ships, wait off it (berthWaitSpot) until one is free.
 */
function portCourse(
  world: World,
  bot: BotState,
  ship: ShipState,
  params: ShipParams,
  islands: readonly Island[],
  port: { port: Port; distance: number },
  p: BotParams,
): { goal: number; sails: number; nearPort: boolean } {
  const dock = DAMAGE.port.dockRange;
  const taken = berthsTaken(world.ships, port.port, ship.id);
  if (port.distance >= dock && taken >= port.port.berths) {
    if (!bot.waitingBerth) {
      bot.waitingBerth = true;
      world.events.push({ type: 'berthWait', shipId: ship.id, port: port.port.name, occupied: taken, berths: port.port.berths });
    }
    const spot = berthWaitSpot(port.port, ship, params, islands, p.berthWaitM);
    const away = Math.hypot(spot.x - ship.x, spot.y - ship.y);
    return { goal: headingVia(bot, ship, islands, spot, p), sails: away < 40 ? 0 : away < 150 ? p.minSails : 1, nearPort: false };
  }
  bot.waitingBerth = false;
  const way = portWaypoint(ship.x, ship.y, port.port);
  // "Up the inlet" only when the next point of its middle line is in plain sight (M3 step 6d: a ship
  // beside the inlet, behind its bank, steered straight at it across the land and stuck there).
  const upInlet = way.inside && !landBetween(ship, islands, way, p);
  if (upInlet) delete bot.route;
  return {
    // M3 step 6c: on the way to the inlet's mouth (or a port behind an island), round the land.
    goal: upInlet ? Math.atan2(way.y - ship.y, way.x - ship.x) : headingVia(bot, ship, islands, way, p),
    // Close to the anchorage, or on the way up an inlet: the way itself keeps clear of the land.
    nearPort: port.distance < 2 * dock || upInlet,
    // Beating (on a tack) needs the sail it has: a bot that cut to minSails near the port hung in irons.
    sails: port.distance < dock * 0.9 ? 0 : port.distance < 3 * dock && bot.tack === 0 ? p.minSails : 1,
  };
}

/** Does the bot mean to get somewhere now? (Lying at anchor, waiting for a berth or mending does not count.) */
function wantsToMove(bot: BotState, ship: ShipState, islands: readonly Island[]): boolean {
  if (bot.mode === 'idle' || bot.mode === 'repair') return false;
  if (bot.villageId !== undefined && bot.tradeTo && Math.hypot(bot.tradeTo.x - ship.x, bot.tradeTo.y - ship.y) < 260) return false; // VIL-3: lying still at the pier of a raid
  if (bot.mode === 'port') {
    if (bot.waitingBerth) return false;
    const params = SHIP_CLASSES[ship.shipClass];
    const open = params ? portsForBot(bot, portsOf(islands), params, BOTS, canUseHaven(ship, BOTS)) : portsOf(islands);
    const picked = open.find((x) => x.name === bot.portPick?.name); // MP 19: the port it really sails to
    const port = picked ? { port: picked, distance: Math.hypot(picked.x - ship.x, picked.y - ship.y) } : nearestPort(ship.x, ship.y, open);
    return !port || port.distance > 2 * DAMAGE.port.dockRange;
  }
  return true;
}

/**
 * Working free (M3 step 4c): every `stuckCheckSeconds` the bot checks how far it got. A bot that
 * wanted to move but made less than `stuckMoveM` (in irons, nosing into a reef, pinned against a
 * shore) turns to the best open heading (unstickHeading) under full sail for `unstickSeconds`.
 * Returns the commands while it works free, else null.
 */
function workFree(world: World, bot: BotState, ship: ShipState, params: ShipParams, islands: readonly Island[], thinkSeconds: number, p: BotParams): Command[] | null {
  if ((bot.unstickLeft ?? 0) > 0) {
    bot.unstickLeft = (bot.unstickLeft ?? 0) - thinkSeconds;
    if (bot.unstickLeft > 0) return steerTo(ship, bot.unstickHeadingRad ?? ship.headingRad, 1, p);
    delete bot.unstickLeft;
    delete bot.unstickHeadingRad;
    bot.progress = { x: ship.x, y: ship.y, seconds: 0, travelledM: 0 };
    return null;
  }
  const pr = bot.progress ?? { x: ship.x, y: ship.y, seconds: 0, travelledM: 0 };
  pr.seconds += thinkSeconds;
  // The way it made through the water (a ship circling in a fight ends where it began, but it moved).
  pr.travelledM = (pr.travelledM ?? 0) + Math.abs(ship.speed) * thinkSeconds;
  bot.progress = pr;
  if (pr.seconds < p.stuckCheckSeconds) return null;
  const moved = Math.max(Math.hypot(ship.x - pr.x, ship.y - pr.y), pr.travelledM ?? 0);
  bot.progress = { x: ship.x, y: ship.y, seconds: 0, travelledM: 0 };
  if (moved >= p.stuckMoveM || !wantsToMove(bot, ship, islands)) return null;
  return startUnstick(world, bot, ship, params, islands, p);
}

/**
 * M3b 3j: begin working free: the best heading out (a different one each time at the same place) for a few seconds,
 * longer each time. Used when a bot made no way (workFree) and when it ran aground again in the same trap.
 */
function startUnstick(world: World, bot: BotState, ship: ShipState, params: ShipParams, islands: readonly Island[], p: BotParams): Command[] {
  const last = bot.lastUnstick;
  const again = last !== undefined && Math.hypot(ship.x - last.x, ship.y - last.y) < UNSTICK_AGAIN_M;
  const count = again ? last.count + 1 : 1;
  const heading = unstickHeading(ship, params, islands, world.wind, again ? last.headingRad : undefined);
  bot.lastUnstick = { x: ship.x, y: ship.y, headingRad: heading, count, ageSeconds: 0 };
  const blocked = notePortTrouble(bot, ship, params, islands, p);
  if (blocked) world.events.push({ type: 'portBlocked', shipId: ship.id, port: blocked, seconds: p.portBlockSeconds });
  // M3b 3o (your log 1 Dec: a fluyt fleeing inside Port Royal's harbour ran aground 24 times in 10 minutes): working free
  // only turns the bow; the flight goal pulls it back into the pocket. The second time in the same trap, a fleeing ship
  // first sails to an open-water point (escapePoint), by a planned way.
  if (count >= 2 && p.escapeSeconds > 0 && (bot.mode === 'flee' || bot.mode === 'repair' || bot.mode === 'breakOff')) {
    const enemy = world.ships.find((s) => s.id === bot.enemyId);
    const spot = escapePoint(ship, params, islands, enemy, p);
    if (spot) bot.escape = { ...spot, seconds: p.escapeSeconds };
  }
  bot.unstickLeft = p.unstickSeconds * Math.min(UNSTICK_MAX_TIMES, count); // the same place again: longer each time
  bot.unstickHeadingRad = heading;
  bot.tack = 0;
  world.events.push({ type: 'botUnstick', shipId: ship.id, x: ship.x, y: ship.y, headingRad: heading });
  return steerTo(ship, heading, 1, p);
}

/** M3b 3j: a grounding within this many seconds of the last one, in the same place, is the same trap again. */
const REGROUND_SECONDS = 60;

/** Working free again within this many metres of the last try counts as the same trap ... */
const UNSTICK_AGAIN_M = 80;
/** ... and the next try lasts up to this many times unstickSeconds. */
const UNSTICK_MAX_TIMES = 4;
/** A try is forgotten after this many seconds. */
const UNSTICK_FORGET_SECONDS = 150;

/** Rudder toward a heading and the sails at a level (only the commands that change something). */
function steerTo(ship: ShipState, headingRad: number, sails: number, p: BotParams): Command[] {
  const commands: Command[] = [];
  const rudder = shapeRudder(p.rudderGain * normalizeAngle(headingRad - ship.headingRad), ship.rudder, p);
  if (Math.abs(rudder - ship.rudder) > 0.02) commands.push({ type: 'setRudder', shipId: ship.id, value: rudder });
  if (Math.abs(sails - ship.sailLevel) > 0.01) commands.push({ type: 'setSails', shipId: ship.id, value: sails });
  return commands;
}

/**
 * M4-2 (D93): does this bot go alongside to board its enemy? A struck enemy within struckRangeM (any hunter with men to spare);
 * a fighting one only for a pirate, when the enemy is slow (sails shot away or nearly stopped), close, and its crew (as far
 * as this bot knows it) is much smaller. Never in a port's safe water, never with an offence on its name, never in peace.
 */
export function wantsToBoard(world: World, ship: ShipState, params: ShipParams, enemy: ShipState, b: BoardingParams = BOARDING): boolean {
  if (world.arena?.peace || ship.offender || (ship.boardCooldown ?? 0) > 0) return false;
  if (inTruce(world, ship.id, enemy.id)) return false; // M4g-2: no new boarding in the pause after one
  if (inPlunderWindow(world, enemy.id)) return false; // MP-10: a prize waiting for her captor's choice
  if (crewOf(ship) < params.sailCrew + 4) return false;
  if (protectedByPort(enemy) || protectedByPort(ship)) return false;
  const mine = world.bots.find((x) => x.shipId === ship.id);
  if (mine && escortSpares(world, ship, mine, enemy)) return false; // VIL-9
  if (mine && !mayFight(world, mine, ship, enemy.id)) return false; // MP 19: no scavenging by an honest trader
  const d = Math.hypot(enemy.x - ship.x, enemy.y - ship.y);
  if (enemy.struck) return d <= b.struckRangeM;
  if (params.trader || enemy.crew === undefined) return false;
  const ratio = b.botCrewRatio * (mine?.personality.character ? (BOTS.characters[mine.personality.character].boardRatioFactor ?? 1) : 1); // ST-1
  const slow = sailShare(enemy) < b.botSlowSails || enemy.speed < b.botSlowMps;
  const outnumbers = crewOf(ship) >= ratio * crewOf(enemy);
  const ep0 = SHIP_CLASSES[enemy.shipClass];
  if (!isPirate(ship)) {
    // M4g-2 (your question 8 Dec, D101): a warship of a nation also takes prizes: a pirate (the bounty) or an enemy trader,
    // when it clearly outnumbers it and the enemy is slow or badly hurt. It does not gamble on a sound ship (no bold boarding).
    const prey = isPirate(enemy) || !!ep0?.trader;
    const hurt = !!ep0 && enemy.hull <= ep0.hullPoints * b.botTraderHullShare;
    return prey && outnumbers && d <= b.botRangeM && (slow || hurt);
  }
  // M4-6 (your arena log 3 Dec: a pirate shot a hurt trader to pieces instead of taking it): a pirate wants a trader as a prize,
  // so it goes alongside once the trader is close and hurt (or slow), even while it still runs.
  const ep = SHIP_CLASSES[enemy.shipClass];
  if (ep?.trader && outnumbers && d <= b.botTraderRangeM && (slow || enemy.hull <= ep.hullPoints * b.botTraderHullShare)) return true;
  if (d <= b.botRangeM && slow && outnumbers) return true;
  // M4-9 (your yes 3 Dec): some pirates are bold: with a clear crew advantage they board a sound target too, and then not every
  // boarding wins. Which pirate is bold is a fixed hash of the pair (no random draw in a think step).
  return d <= b.botRangeM && crewOf(ship) >= b.botBoldRatio * crewOf(enemy) && isBoldPair(ship.id, enemy.id, b.botBoldShare);
}

/** M4-9: a stable yes / no for a pair of ships, true for about `share` of the pairs. */
export function isBoldPair(shipId: number, enemyId: number, share: number): boolean {
  return ((shipId * 7919 + enemyId * 104729) % 1000) / 1000 < share;
}

/** M4-2: close in on the enemy, slowing to its speed plus a little, and send `board` once alongside. */
function boardApproach(world: World, bot: BotState, ship: ShipState, params: ShipParams, enemy: ShipState, islands: readonly Island[], p: BotParams): Command[] {
  bot.mode = 'board';
  bot.side = null;
  const d = Math.hypot(enemy.x - ship.x, enemy.y - ship.y);
  const pe = SHIP_CLASSES[enemy.shipClass];
  const reach = (params.length + (pe?.length ?? params.length)) / 4 + BOARDING.rangeM;
  let steer = interceptBearing(ship, enemy, p);
  const closing = Math.min(6, Math.max(1, (d - reach) / 25));
  let sails = d < 250 ? sailsForSpeed(ship, params, world, enemy.speed + closing, 0.05) : 1;
  // M4c-2 (your arena log 7 Dec: #9 circled two struck sloops for 15 minutes): the struck ships lay to windward and the
  // approach steered straight at them, so the brigantine sat in irons. It beats against the wind like a chase does.
  steer = steerWithTacks(steer, params, world.wind, bot, p);
  // A ship beating to windward needs way on to come about: it keeps its sails full until the last stretch.
  if (bot.tack !== 0 && d > reach + 60) sails = 1;
  const away = avoidLand(ship, params, islands, steer, landLook(world, false, bot, p), world.wind);
  if (away !== null) steer = away;
  const commands: Command[] = [];
  const rudder = rudderFor(ship, params, steer, world.wind, p, onLeeShore(ship, params, islands, world.wind));
  if (Math.abs(rudder - ship.rudder) > 0.02) commands.push({ type: 'setRudder', shipId: ship.id, value: rudder });
  if (Math.abs(sails - ship.sailLevel) > 0.01) commands.push({ type: 'setSails', shipId: ship.id, value: sails });
  // The bot sees the other hull right beside it: the rules (sim/boarding.ts) decide whether the grapple holds.
  const target = world.ships.find((s) => s.id === enemy.id);
  if (target && canBoard(world, ship, target)) commands.push({ type: 'board', shipId: ship.id, targetId: enemy.id });
  return commands;
}

/** All bots think; returns every command in the order of the bots list. */
export function thinkBots(world: World, islands: readonly Island[], p: BotParams = BOTS): Command[] {
  let out = world.bots.flatMap((bot) => thinkBot(world, bot, islands, p));
  if (world.weather || world.legends) out = weatherSeamanship(world, out); // LS-3: shorten sail in a squall, keep clear of a waterspout
  // LS-2: lanterns lit or dark at night, once a second (sim/lanterns.ts)
  if (world.daylight && onTheSecond(world)) {
    for (const bot of world.bots) {
      const ship = world.ships.find((s) => s.id === bot.shipId);
      const c = ship ? botLanternCommand(world, bot, ship) : null;
      if (c) out.push(c);
    }
  }
  return out;
}

/** LS-3 / LS-5: a waterspout, a whirlpool, a cursed Dutchman or a kraken the bot should keep clear of (null if none near). */
function hazardNear(world: World, ship: { x: number; y: number }, p = WEATHER): { x: number; y: number } | null {
  return spoutNear(world, ship, p.spoutAvoidM * 1.5) ?? legendNear(world, ship as ShipState);
}

/**
 * LS-3 (D110): good seamen in bad weather. A bot in a squall sets at most botSquallSails (a gust splits canvas over 75%);
 * a bot that sees a waterspout ahead within spoutAvoidM puts the helm hard over away from it. Works on the bots' own commands.
 */
export function weatherSeamanship(world: World, commands: Command[], p = WEATHER): Command[] {
  const out: Command[] = [];
  const steered = new Set<number>();
  for (const c of commands) {
    if (c.type === 'setSails') {
      if (botFurls(world, c.shipId)) continue; // FUN-2: one light on the masts: she furls (below)
      const ship = world.ships.find((s) => s.id === c.shipId);
      if (ship && inSquall(world, ship, p) && c.value > p.botSquallSails) {
        out.push({ ...c, value: p.botSquallSails });
        continue;
      }
    }
    if (c.type === 'setRudder') {
      const ship = world.ships.find((s) => s.id === c.shipId);
      const spout = ship ? hazardNear(world, ship, p) : null;
      if (ship && spout) {
        const off = Math.atan2(spout.y - ship.y, spout.x - ship.x) - ship.headingRad;
        const rel = Math.atan2(Math.sin(off), Math.cos(off));
        if (Math.abs(rel) < Math.PI / 2) {
          out.push({ ...c, value: rel > 0 ? -1 : 1 }); // the spout on the starboard bow: hard to port, and the other way
          steered.add(ship.id);
          continue;
        }
      }
    }
    out.push(c);
  }
  // a bot that gave no order this step still shortens sail in a squall and turns away from a spout ahead
  for (const bot of world.bots) {
    const ship = world.ships.find((s) => s.id === bot.shipId);
    if (!ship || ship.sunk) continue;
    if (botFurls(world, ship.id)) {
      if (ship.sailLevel > 0) out.push({ type: 'setSails', shipId: ship.id, value: 0 });
    } else if (ship.sailLevel > p.botSquallSails && inSquall(world, ship, p) && !commands.some((c) => c.type === 'setSails' && c.shipId === bot.shipId)) out.push({ type: 'setSails', shipId: ship.id, value: p.botSquallSails });
    if (steered.has(bot.shipId) || commands.some((c) => c.type === 'setRudder' && c.shipId === bot.shipId)) continue;
    const spout = hazardNear(world, ship, p);
    if (!spout) continue;
    const off = Math.atan2(spout.y - ship.y, spout.x - ship.x) - ship.headingRad;
    const rel = Math.atan2(Math.sin(off), Math.cos(off));
    if (Math.abs(rel) < Math.PI / 2) out.push({ type: 'setRudder', shipId: ship.id, value: rel > 0 ? -1 : 1 });
  }
  return out;
}
