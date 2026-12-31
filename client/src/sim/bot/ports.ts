// AU2-11: a bot and the ports: which one lets it in, the way there, the repair, the way out.
import { STEP_SECONDS } from '../time';
import { canPayPort, ECONOMY } from '../economy';
import { feeFor } from '../relations';
import { isHuman } from '../captains';
import { havenAccess } from '../nation';
import { berthWaitSpot, berthsTaken, inHarbour, inletWayOut, nearestPort, portWaypoint, portsCached, portsOf, PORTS } from '../port';
import type { Port } from '../port';
import { degToRad, normalizeAngle } from '../angles';
import { BOTS, DAMAGE, SHIP_CLASSES } from '../data';
import { isOpenAt, landClearM, lineIsOpen, planRoute, routeClearanceM, waterGridFor } from '../path';
import type { Point } from '../path';
import type { BotParams, BotState, Command, Island, ShipParams, ShipState, World } from '../types';
import { amongShips, avoidShips, clearOfShips, contactWith, partFrom } from './flee';
import { landAhead, avoidLand, landLook, shoreGuard, landBetween } from './land';
import { sailsForSpeed, headingVia, windwardCourse, rudderFor, type SailingSea } from './steering';

/**
 * The ports this ship can use (M3 step 6c): a small round harbour up an inlet takes only ships not
 * much longer than its radius (harbourLengthShare); a big frigate or merchantman cannot turn in it.
 */
export function portsFor(ports: readonly Port[], params: ShipParams, p: BotParams = BOTS): Port[] {
  return ports.filter((port) => port.harbourR === undefined || params.length <= port.harbourR * p.harbourLengthShare);
}

/** 3y: may this ship lie in the pirate haven? (a pirate, or a bold trade ship: a smuggler) */
export function canUseHaven(ship: ShipState, p: BotParams): boolean {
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
export function ageBlockedPorts(bot: BotState, thinkSeconds: number, p: BotParams): void {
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
  // NAV-4 (arenas, seeds 777 and 5150: a frigate turned to starboard off Santo Domingo, into a pocket of 60 m beside the quay, with the open sea
  // to port): of the two turns of one size the one with more water ahead comes first, and one that leads where she has no room to turn round, last.
  const g = waterGridFor(islands);
  const water = (turn: number): number => {
    const h = headingRad + degToRad(turn);
    return landClearM(g, ship.x + Math.cos(h) * HARBOUR_ROOM_M, ship.y + Math.sin(h) * HARBOUR_ROOM_M);
  };
  let firstFree: number | null = null;
  let tight: number | null = null;
  for (const turn of [45, 90, 135].flatMap((t) => (water(t) >= water(-t) ? [t, -t] : [-t, t]))) {
    const h = normalizeAngle(headingRad + degToRad(turn));
    if (enters(h)) continue;
    if (!params) return h;
    if (landAhead(ship, params, islands, h, HARBOUR_LOOK_M)) firstFree ??= h;
    else if (water(turn) >= params.length) return h;
    else tight ??= h;
  }
  return tight ?? firstFree;
}

/** How far ahead a bot looks for a harbour it should not enter, metres. */
const HARBOUR_LOOK_M = 100;
/** ... and where it looks for the side with more water. */
const HARBOUR_ROOM_M = 180;

/** Is the enemy up an inlet or in the harbour of a port this ship is too big to use? */
export function enemyInSmallHarbour(enemy: ShipState, params: ShipParams, ports: readonly Port[], p: BotParams = BOTS): boolean {
  const usable = portsFor(ports, params, p);
  const small = ports.filter((port) => !usable.includes(port));
  return small.length > 0 && inHarbour(enemy.x, enemy.y, small);
}

/**
 * M4b step 2: nobody in view and none remembered. The ship sails on along a trade run (the next stop: a port or a big
 * island), like a trader, so that ships meet and find each other, instead of lying still. (First version: no better
 * search; patrol routes and renegades come later in M4b.)
 */
/** In a port's harbour waters (a boat there is not chased). */
export function inPortWaters(ship: ShipState, islands: readonly Island[]): boolean {
  return inHarbour(ship.x, ship.y, portsCached(islands));
}

/**
 * Squadrons 2: a trader waiting in port: sails down, rudder midships. NAV-4 (your arena of 30 Dec, and seed 31: a caravel waited for her escort
 * in the fairway of Santiago, and everybody who came in ran into her for minutes): who is touched makes sail and moves out of the way.
 */
export function holdInPort(world: World, bot: BotState, ship: ShipState, params: ShipParams, islands: readonly Island[], p: BotParams): Command[] {
  bot.mode = 'idle';
  bot.side = null;
  const commands: Command[] = [];
  const touched = inHarbour(ship.x, ship.y, portsCached(islands)) ? null : contactWith(world, ship.id);
  const other = touched === null ? undefined : world.ships.find((s) => s.id === touched);
  const way = other && partFrom(ship, other);
  if (way?.sails) {
    commands.push({ type: 'setSails', shipId: ship.id, value: 1 });
    commands.push({ type: 'setRudder', shipId: ship.id, value: rudderFor(ship, params, avoidLand(ship, params, islands, way.steer, p) ?? way.steer, world.wind, p, true) });
    return commands;
  }
  if (ship.sailLevel !== 0) commands.push({ type: 'setSails', shipId: ship.id, value: 0 });
  if (ship.rudder !== 0) commands.push({ type: 'setRudder', shipId: ship.id, value: 0 });
  return commands;
}

/** Bots hold their fire when the aim point is this close to a port's safe water (balls scatter). */
export const PORT_EDGE_MARGIN_M = 30;

/** An offender bot sails straight away from the port whose peace it broke, under full sail, until it is pardoned. */
export function leavePort(world: World, bot: BotState, ship: ShipState, params: ShipParams, islands: readonly Island[], port: Port, p: BotParams): Command[] {
  bot.mode = 'outlaw';
  bot.side = null;
  // Away from the port; out of a harbour up an inlet: out through the inlet's mouth (sim/path.ts).
  const outGoal = headingVia(bot, ship, islands, portExit(port, ship, 400), p);
  let steer = inHarbour(ship.x, ship.y, [port]) ? outGoal : windwardCourse(outGoal, ship, params, world, bot, p);
  const clear = avoidShips(ship, params, world.ships, steer, p);
  if (clear !== null) steer = clear;
  steer = clearOfShips(world, bot, ship, params, steer, islands); // NAV-1
  const away = avoidLand(ship, params, islands, steer, landLook(world, bot.route !== undefined, bot, p));
  if (away !== null) steer = away;
  const commands: Command[] = [];
  const rudder = rudderFor(ship, params, steer, world.wind, p, true);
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
export function escapeGoal(bot: BotState, ship: ShipState, thinkSeconds: number, p: BotParams, via: (to: Point) => number): number | null {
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
export function sailToPort(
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
  let steer = towed ? course.goal : windwardCourse(course.goal, ship, params, world, bot, p);
  if (towed) bot.tack = 0;
  const clear = avoidShips(ship, params, world.ships, steer, p);
  if (clear !== null) steer = clear;
  let sails = course.sails;
  ({ steer, sails } = amongShips(world, bot, ship, params, steer, sails, islands)); // NAV-1, NAV-4
  const away = course.nearPort ? null : avoidLand(ship, params, islands, steer, landLook(world, bot.route !== undefined, bot, p));
  if (away !== null) steer = away;
  // M3b 3l (log 1 Dec: a fluyt ran aground 40 times at the same bend on its way to Leogane, 31 m off a 32.5 m reach, on its route): the shore guard on the way into a port too.
  if (!course.nearPort) {
    const guard = shoreGuard(ship, params, islands, steer, p);
    if (guard !== null) steer = guard;
  }
  const commands: Command[] = [];
  const rudder = rudderFor(ship, params, steer, world.wind, p, true);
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
export function paysAt(world: World, ship: ShipState, port: Port): boolean {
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
export function portCourse(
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
