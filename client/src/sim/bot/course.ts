// AU2-11: where a bot sails now, by its mode, and how it gets there past the shore and the others.
import { STEP_SECONDS } from '../time';
import { inHarbour, portsCached } from '../port';
import { degToRad, normalizeAngle } from '../angles';
import { CONVOY, guideOf, stragglerM } from '../convoy';
import { DAMAGE, SHIP_CLASSES } from '../data';
import { sternMove } from '../manoeuvre';
import { predictLanding, reloadLeft, sideAngleRad } from '../guns';
import { weakSide } from '../parts';
import type { Point } from '../path';
import type { BotParams, Broadside, Command, Side } from '../types';
import { mateOn } from './boarding';
import { cruise } from './cruise';
import { fleeHeading, pursuerOf, avoidShips, clearOfShips, contactWith, partFrom } from './flee';
import { aimPoint, broadsideHeading, SIDES, sternSide } from './gunnery';
import { landBetween, landAhead, lookSeconds, avoidLand, landLook, shoreGuard } from './land';
import { headingVia, sailsForSpeed, interceptBearing, fightHeading, windwardCourse, rudderFor } from './steering';
import { arriveRadius, pickRouteStop } from './trade';
import { portCourse, waitSpotOf, escapeGoal, portExit, avoidHarbour, harbourSails } from './ports';
import type { Course, Duel, Intent } from './situation';

/** Where to, and under how much sail, by the mode. Orders instead of a course: a merchant of a caravan keeps her station by the rules of the cruise. */
export function chooseCourse(d: Duel, intent: Intent): Course | Command[] {
  const { world, bot, ship, params, islands, p, thinkSeconds, finishing, enemy, bearing, nearest, port } = d;
  let goal: number;
  let sails: number;
  let nearPort = false;
  if (bot.mode !== 'engage') delete bot.quietSeconds;
  // M3 step 6c: land between the bot and the enemy: it sails round it (sim/path.ts), not into it.
  const blocked = landBetween(ship, islands, enemy, p);
  let routed = false; // (then avoidLand looks only a short way ahead)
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
    ({ goal, sails } = fightCourse(d, intent.mine, blocked, via));
  }
  if (bot.mode !== 'engage') delete bot.flank;
  // M3 step 7b (headless arena: a sloop that had escaped into the Isla Verde harbour ground along the
  // inlet's bank for minutes on its way out): inside a harbour up an inlet, whatever it is after, a
  // bot first sails out through the inlet's mouth.
  if (bot.mode !== 'port' && bot.mode !== 'idle' && !finishing && !intent.ramming && nearest?.port.path && inHarbour(ship.x, ship.y, [nearest.port])) {
    goal = via(portExit(nearest.port, ship, 150));
  }
  if (!routed) delete bot.route; // a way planned earlier (for another goal) is not kept in the world state
  return { goal, sails, nearPort, routed };
}

/** ENGAGE and FINISH: a broadside toward the point where the enemy will be, at the range he likes, at her pace. */
function fightCourse(d: Duel, mine: BotParams, blocked: boolean, via: (to: Point) => number): { goal: number; sails: number } {
  const { world, bot, ship, params, islands, p, character, thinkSeconds, enemy, distance } = d;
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
    const ready = loaded.length > 0 ? loaded : SIDES;
    const strong = ready.filter((s) => !weakSide(ship, params, s as Broadside)); // BT-1: not the side that has lost most of its guns
    const choices = strong.length > 0 ? strong : ready;
    bot.side = choices.reduce((a, b) => (turn(a) <= turn(b) ? a : b));
    // ST-1: a gunner takes the side whose course leads past the stern of the enemy, unless that is a long turn: from there his balls rake her.
    const astern = character?.seeksStern && choices.length > 1 ? sternSide(aimBearing, enemy.headingRad) : null;
    if (astern && turn(astern) < Math.PI / 2) bot.side = astern;
  } else if (weakSide(ship, params, bot.side as Broadside)) {
    bot.side = other; // BT-1: her guns on this side are broken: show the whole side, however long the turn
  } else if (reloadLeft(ship, bot.side) > 0 && reloadLeft(ship, other) <= 0 && turn(other) < Math.PI / 2 && !weakSide(ship, params, other as Broadside)) {
    bot.side = other;
  }
  let goal = broadsideHeading(aimBearing, distance, bot.side, mine);
  // A loaded side whose aim point is nearly on the beam: turn to put it exactly there and fire
  // (no bend for the range this time; the shot comes first).
  const offBeam = normalizeAngle(aimBearing - sideAngleRad(ship.headingRad, bot.side));
  if (reloadLeft(ship, bot.side) <= 0 && Math.abs(offBeam) < degToRad(p.shotTurnDeg)) goal = broadsideHeading(aimBearing, mine.preferredRange, bot.side, mine);
  // M3 step 4c (your test: a fresh brigantine could not catch a wreck): an enemy that pulls
  // away, or is nearly sunk, sets the pace: sails for its speed plus a margin, not the usual
  // fighting speed; a nearly sunk one beyond the preferred range is chased straight.
  const rvx = enemy.speed * Math.cos(enemy.headingRad) - ship.speed * Math.cos(ship.headingRad);
  const rvy = enemy.speed * Math.sin(enemy.headingRad) - ship.speed * Math.sin(ship.headingRad);
  const opening = distance > 0 ? (rvx * (enemy.x - ship.x) + rvy * (enemy.y - ship.y)) / distance : 0; // > 0: the range grows
  const weak = enemy.hull < (SHIP_CLASSES[enemy.shipClass]?.hullPoints ?? Infinity) * p.weakHullShare;
  const runner = distance > mine.preferredRange && opening > p.runnerOpeningMps;
  const pace = runner || weak || bot.mode === 'finish' ? Math.max(p.fightSpeed, enemy.speed + p.chaseSpeedMargin) : p.fightSpeed;
  let sails = sailsForSpeed(ship, params, world, pace, p.minSails);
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
  return { goal, sails };
}

/** The helm and the sails: tacks, other ships, the shore, a harbour. */
export function steerShip(d: Duel, intent: Intent, course: Course): void {
  const { world, bot, ship, params, islands, p, finishing, commands, enemy } = d;
  const id = ship.id;
  const { nearPort, routed } = course;
  let { sails } = course;
  // M3 step 8: where the harbour boats tow (a harbour, the inlet) a ship needs no tacks: it heads straight for its
  // goal and the boats pull it (tacking in the narrow inlet put it on the banks again and again).
  const towed = inHarbour(ship.x, ship.y, portsCached(islands));
  // NAV-3: in the fight itself the heading is an aim: no detours near her.
  const fights = bot.mode === 'engage' || bot.mode === 'finish' || bot.mode === 'ram';
  const reach = fights ? d.distance : Infinity;
  let steer = towed ? course.goal : fightHeading(course.goal, reach, ship, params, world, bot, p);
  // Beating along a shore (M3 step 6c): go about early when land is ahead on this tack.
  if (!towed && bot.tack !== 0 && bot.tackSeconds >= p.shoreTackSeconds && landAhead(ship, params, islands, steer, Math.max(p.landLookaheadMinM, ship.speed * lookSeconds(world, p)))) {
    bot.tack = bot.tack === 1 ? -1 : 1;
    bot.tackSeconds = 0;
    steer = windwardCourse(course.goal, ship, params, world, bot, p); // (she keeps the side just chosen)
  }
  const clear = avoidShips(ship, params, world.ships, steer, p, intent.ramming ? enemy.id : -1);
  if (clear !== null) steer = clear;
  steer = clearOfShips(world, bot, ship, params, steer, islands, intent.ramming || finishing || bot.mode === 'chase' ? enemy.id : undefined, bot.mode === 'flee' || bot.mode === 'breakOff' || bot.mode === 'repair' || bot.mode === 'port'); // NAV-1: whom it hunts it wants to come close to
  // Just collided (D45): turn away from that ship and ease sail for a few seconds (avoidSeconds),
  // unless it was the ship we meant to ram.
  const touched = contactWith(world, id);
  if (touched !== null && !(intent.ramming && touched === enemy.id)) {
    const other = world.ships.find((s) => s.id === touched);
    if (other) ({ steer, sails } = partFrom(ship, other)); // NAV-4
  }
  // On a planned way round the land the way itself keeps clear of the shore: look only a short way ahead.
  const away = nearPort ? null : avoidLand(ship, params, islands, steer, landLook(world, routed, bot, p));
  if (away !== null) steer = away;
  // NAV-3 (arena, seed 777: a frigate at 9 m/s had no room to turn round before a quay): land ahead and more than a quarter of the
  // circle to turn: she takes in sail first, for a tight turn.
  if (away !== null && !intent.ramming && Math.abs(normalizeAngle(away - ship.headingRad)) > Math.PI / 2) {
    sails = Math.min(sails, sailsForSpeed(ship, params, world, p.harbourSpeedMps, p.minSails));
  }
  // M3b 3k/3l: a ship keeps its hull off the shore (also on a planned way: a bend cut too close grounded a fluyt 40 times; not near a port, not when intent.ramming).
  if (!nearPort && !intent.ramming && bot.mode !== 'port') {
    const guard = shoreGuard(ship, params, islands, steer, p);
    if (guard !== null) steer = guard;
  }
  // M3 step 6d: a harbour is no place to fight or to run to: unless it is going to port (or finishing
  // an enemy there), a bot outside a harbour does not sail into one (the merchantman broke off into the inlet).
  if (bot.mode !== 'port' && !finishing && !intent.ramming) {
    const keepOut = avoidHarbour(ship, islands, steer, params);
    if (keepOut !== null) steer = keepOut;
  }
  const rudder = rudderFor(ship, params, steer, world.wind, p, true);
  if (Math.abs(rudder - ship.rudder) > 0.02) commands.push({ type: 'setRudder', shipId: id, value: rudder });
  // In a harbour (M3 step 6d, your test: bots circling in the Isla Verde harbour): no faster than harbourSpeedMps.
  if (!intent.ramming && !finishing) sails = harbourSails(ship, params, world, islands, sails, p);
  if (Math.abs(sails - ship.sailLevel) > 0.01) commands.push({ type: 'setSails', shipId: id, value: sails });
}
