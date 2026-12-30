// AU2-11: a bot with no enemy in mind: orders, news to carry, a caravan, treasure, boats, a patrol.
import { SEA_EVENTS, findToSeek } from '../happenings';
import { SECRETS, isDigging, treasureToSeek } from '../treasure';
import { boatToRescue } from '../lifeboat';
import { inHarbour, nearestPort, portsCached, portsOf } from '../port';
import { degToRad, normalizeAngle } from '../angles';
import { CONVOY, guideOf, stationPoint, stragglerM } from '../convoy';
import { BOTS, DAMAGE, SHIP_CLASSES } from '../data';
import { raidStep } from '../villageBots';
import type { BotParams, BotState, Command, Island, ShipParams, ShipState, World } from '../types';
import { contactWith } from './flee';
import { avoidShips, clearOfShips } from './flee';
import { SQUAD, closePlace, closeStationM, isMate } from '../squad';
import { landAhead, lookSeconds, avoidLand, landLook, onLeeShore } from './land';
import { portExit, inPortWaters, avoidHarbour, harbourSails, portsForBot, canUseHaven } from './ports';
import { headingVia, steerWithTacks, windwardCourse, closeHauled, sailsForSpeed, narrowSails, rudderFor } from './steering';
import { arriveRadius, pickRouteStop, caravanPace } from './trade';

export function cruise(world: World, bot: BotState, ship: ShipState, params: ShipParams, islands: readonly Island[], p: BotParams): Command[] {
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
  const closeM = guideNear && isMate(world, ship.id) ? closeStationM(world, guideNear.leader, ship) : undefined; // CR-4b2: his CLOSE at 50, 100 or 300 m
  const place = guideNear && closeM !== undefined ? closePlace(guideNear.leader, ship, closeM) : undefined;
  const station = place ?? (guideNear ? stationPoint(guideNear.leader, ship.id, CONVOY, guideNear.follower) : undefined);
  if (!station && !seeking && bot.villageId === undefined && (!bot.tradeTo || Math.hypot(bot.tradeTo.x - ship.x, bot.tradeTo.y - ship.y) < arriveRadius(bot.tradeTo, islands, p))) pickRouteStop(world, bot, ship, params, islands, p);
  let routed = false;
  let goal = ship.headingRad;
  const atRest = !!(guideNear && place && Math.abs(guideNear.leader.speed) < SQUAD.stopMps); // (nobody to keep pace with: straight to her place, and there she lies to: sim/bot.ts keepStation)
  const joined = !!(guideNear && station && !atRest && Math.hypot(station.x - ship.x, station.y - ship.y) <= CONVOY.joinM);
  if (station && guideNear) {
    goal = joined ? (place ? place.headingRad : guideNear.leader.headingRad) : headingVia(bot, ship, islands, station, p);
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
  const mate = isMate(world, ship.id); // CR-4a: flotsam and maps are the captain's: she keeps her place
  if (boat && !inPortWaters(ship, islands)) {
    goal = Math.atan2(boat.y - ship.y, boat.x - ship.x);
    routed = false;
    rescueSlow = Math.hypot(boat.x - ship.x, boat.y - ship.y) < p.rescueSlowM;
  } else if (!boat && !mate && !params.trader && !ship.offender && !inPortWaters(ship, islands)) {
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
  const tacks = mate ? { ...p, tackCooldownSeconds: SQUAD.tackSeconds } : p; // CR-4b2: a heavy ship with few men needs more than 20 s to go about: she turned for ever and came no nearer
  let steer = towed ? goal : mate ? windwardCourse(goal, ship, params, world, bot, tacks) : steerWithTacks(goal, params, world.wind, bot, tacks);
  if (!towed && !mate && bot.tack !== 0 && bot.tackSeconds >= p.shoreTackSeconds && landAhead(ship, params, islands, steer, Math.max(p.landLookaheadMinM, ship.speed * lookSeconds(world, p)))) {
    bot.tack = bot.tack === 1 ? -1 : 1;
    bot.tackSeconds = 0;
    steer = closeHauled(params, world.wind, bot.tack, p);
  }
  // M3b 3k (your test 30 Nov: the arena looked slow): a warship on patrol sails under full sail; only a trader eases them.
  let sails = params.trader ? p.traderCruiseSails : p.warshipCruiseSails;
  if (joined && guideNear && station) sails = sailsForSpeed(ship, params, world, Math.max(guideNear.leader.speed, 1) * CONVOY.speedMargin + Math.hypot(station.x - ship.x, station.y - ship.y) * 0.02, p.minSails); // keep the trader's pace (a little more when behind the station)
  if (joined && guideNear && place) sails = sailsForSpeed(ship, params, world, Math.max(0, guideNear.leader.speed + place.gainMps), 0);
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
  if (mate && joined && guideNear && guideNear.leader.speed < SQUAD.stopMps) sails = 0; // CR-4a: he lies to: so does she (and mends)
  if (rescueSlow) sails = Math.min(sails, p.minSails);
  const clear = avoidShips(ship, params, world.ships, steer, p, place && guideNear ? guideNear.leader.id : -1); // (told to keep 50 m, she must not shy at 150; clearOfShips below looks after the hulls)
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
  const away = avoidLand(ship, params, islands, steer, landLook(world, routed, bot, p), mate ? undefined : world.wind); // (NAV-2: a companion makes way in the wind's eye too)
  if (!towed) sails = narrowSails(ship, params, world, islands, bot, steer, away, sails, p);
  if (away !== null) steer = away;
  const keepOut = avoidHarbour(ship, islands, steer, params);
  if (keepOut !== null) steer = keepOut;
  const commands: Command[] = [];
  const rudder = rudderFor(ship, params, steer, world.wind, p, mate || onLeeShore(ship, params, islands, world.wind)); // (a companion never wears the long way round)
  if (Math.abs(rudder - ship.rudder) > 0.02) commands.push({ type: 'setRudder', shipId: ship.id, value: rudder });
  sails = harbourSails(ship, params, world, islands, sails, p);
  if (Math.abs(sails - ship.sailLevel) > 0.01) commands.push({ type: 'setSails', shipId: ship.id, value: sails });
  return commands;
}

/** Does the bot mean to get somewhere now? (Lying at anchor, waiting for a berth or mending does not count.) */
export function wantsToMove(bot: BotState, ship: ShipState, islands: readonly Island[]): boolean {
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
