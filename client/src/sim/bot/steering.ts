// AU2-11: how a bot holds a course: sails for a speed, tacks, the rudder, a detour round the land.
import { degToRad, normalizeAngle, twaDeg } from '../angles';
import { BOTS, polarOf, SHIP_CLASSES } from '../data';
import { polarShare } from '../polar';
import { clamp } from '../math';
import { targetSpeed } from '../step';
import { landClearM, lineIsOpen, planRoute, routeClearanceM, waterGridFor } from '../path';
import type { Point } from '../path';
import type { BotParams, BotState, Command, Island, ShipParams, ShipState, WindNow } from '../types';
import { paceOf } from './trade';

/**
 * AUD-1c: how fast ships sail in this battle (LAN x1.5, Solo x1.15, the arena x1). The bots used to reckon with x1 everywhere: in a LAN
 * game a bot that wanted 4 m/s in a harbour made 6. (Where only courses are compared, fleeHeading and unstickHeading, it does not matter.)
 */
export interface SailingSea {
  wind: WindNow;
  speedScale?: number;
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
 * NAV-2 (your log 30 Dec: the companion lost for ten minutes in the Windward Passage). Since MP-15 every ship makes 4 to 6 m/s with her bow in the
 * wind, and steerWithTacks does not know it: a frigate beat at 65 degrees off the wind, 1.7 m/s towards her goal, where straight at it makes 3.5. In a
 * passage between two shores she got nowhere at all, and so did the captain's own helmsman in a frigate. Here the course is the one that brings her
 * nearest to the goal, by the speed she really makes on each; a detour must be worth it, and she keeps its side for `tackCooldownSeconds`.
 */
export function windwardCourse(goalRad: number, ship: ShipState, params: ShipParams, sea: SailingSea, bot: Pick<BotState, 'tack' | 'tackSeconds'>, p: BotParams): number {
  if (twaDeg(goalRad, sea.wind.fromRad) >= 90) return steerWithTacks(goalRad, params, sea.wind, bot, p);
  const pace = paceOf(sea);
  const way = (off: number): number => targetSpeed({ ...ship, headingRad: normalizeAngle(goalRad + degToRad(off)), sailLevel: 1 }, params, sea.wind, pace) * Math.cos(degToRad(off));
  const keep = bot.tack !== 0 && bot.tackSeconds < p.tackCooldownSeconds ? bot.tack : 0;
  let best = 0;
  let most = keep !== 0 ? -Infinity : way(0) * DETOUR_GAIN;
  for (const side of [1, -1] as const) {
    if (keep !== 0 && side !== keep) continue;
    for (let off = 5; off <= p.slowOffDeg; off += 5) {
      const w = way(side * off) * (side === bot.tack ? DETOUR_GAIN : 1);
      if (w > most) {
        most = w;
        best = side * off;
      }
    }
  }
  const tack = Math.sign(best) as -1 | 0 | 1;
  if (tack !== bot.tack) {
    bot.tack = tack;
    bot.tackSeconds = 0;
  }
  return normalizeAngle(goalRad + degToRad(best));
}

/**
 * NAV-3: a course in a fight. Near the enemy the heading is an aim (the broadside, across her wake), not a place to get to: a detour that is
 * faster "towards the goal" spoils it (measured: the order "astern of her" with the wind ahead never got into her wake). So within
 * `FIGHT_STEER_M` the ship steers exactly what was asked; farther off she beats like everybody.
 */
export function fightHeading(goalRad: number, distance: number, ship: ShipState, params: ShipParams, sea: SailingSea, bot: Pick<BotState, 'tack' | 'tackSeconds'>, p: BotParams): number {
  if (distance > FIGHT_STEER_M) return windwardCourse(goalRad, ship, params, sea, bot, p);
  bot.tack = 0;
  return goalRad;
}

/** NAV-3: metres to the enemy within which a heading is an aim (the longest gun station, 250 m, and some). */
export const FIGHT_STEER_M = 300;

/** NAV-2: a course off the goal must bring her so much nearer than the one she has. */
const DETOUR_GAIN = 1.15;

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

/** Straight lines between [x, y] points (flat beyond the ends). */
export function interpolate(points: readonly number[][], x: number): number {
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

/** Rudder toward a heading and the sails at a level (only the commands that change something). */
export function steerTo(ship: ShipState, headingRad: number, sails: number, p: BotParams): Command[] {
  const commands: Command[] = [];
  const rudder = shapeRudder(p.rudderGain * normalizeAngle(headingRad - ship.headingRad), ship.rudder, p);
  if (Math.abs(rudder - ship.rudder) > 0.02) commands.push({ type: 'setRudder', shipId: ship.id, value: rudder });
  if (Math.abs(sails - ship.sailLevel) > 0.01) commands.push({ type: 'setSails', shipId: ship.id, value: sails });
  return commands;
}
