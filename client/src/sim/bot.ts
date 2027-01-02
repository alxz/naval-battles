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
import { boardingOf } from './boarding';
import { SEA_EVENTS, findToSeek } from './happenings';
import { SECRETS, isDigging, treasureToSeek } from './treasure';
import { botLanternCommand } from './lanterns';
import { boatToRescue } from './lifeboat';
import { isPirate } from './nation';
import { believedShip, contactOf } from './perception';
import { nearestPort, portsOf } from './port';
import { paramsOfCharacter } from './character';
import { inCare } from './governorJobs';
import { recallEscort, guideOf, onDuty } from './convoy';
import { SQUAD, captainOfMate, dangerFor, isMate, mateEntry, mateFights, mayRest, recallMate, temperOf } from './squad';
import { protectedByPort } from './law';
import { BOTS, DAMAGE, SHIP_CLASSES, SURRENDER, PRIZE } from './data';
import { nextRandom } from './random';
import { onPostOrder } from './villageBots';
import { VILLAGES, landingOf } from './villages';
import type { BotParams, BotState, ShipParams, ShipState, Command, Island, World } from './types';
import { wantsToBoard, boardApproach } from './bot/boarding';
import { cruise } from './bot/cruise';
import { UNSTICK_FORGET_SECONDS, groundingCare } from './bot/land';
import { nearestPortBySea, portsForBot, canUseHaven, sailToPort, holdInPort, leavePort, paysAt } from './bot/ports';
import { weatherSeamanship } from './bot/weather';
import { bombard } from './bot/places';
import { taskOf } from './marks';
import { decide } from './bot/decide';
import { chooseCourse, steerShip } from './bot/course';
import { useGuns } from './bot/fire';
import type { Captain, Duel } from './bot/situation';

// AU2-11: the skills of a bot stand by subject in ./bot/; who imports from `sim/bot` finds them here as before.
export { sailsForSpeed, steerWithTacks, windwardCourse, fightHeading, FIGHT_STEER_M, slowCourseHeading, closeHauled, interceptBearing, rudderFor, shapeRudder, headingVia, narrowSails } from './bot/steering';
export { shoreGuard, avoidLand, landAhead, unstickHeading, shoreDirection, finishPlan, landBetween, onLeeShore } from './bot/land';
export { broadsideHeading, sternSide, aimElevation, reachTable, aimPoint, shotClear, chooseAmmo, bystanderNear } from './bot/gunnery';
export { fleeHeading, seaRoom, avoidShips, contactWith, amongShips, partFrom } from './bot/flee';
export { portsFor, portsForBot, notePortTrouble, harbourSails, avoidHarbour, enemyInSmallHarbour, portExit, escapePoint, waitSpotOf, canPayRepair, nearestPortBySea } from './bot/ports';
export { updateMode } from './bot/decide';
export { caravanPace, arriveRadius } from './bot/trade';
export { wantsToBoard, isBoldPair } from './bot/boarding';
export { weatherSeamanship } from './bot/weather';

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

/**
 * One bot thinks and returns its commands. Called every step; it really thinks only every
 * `thinkEveryTicks` steps (reaction time), the rest of the time it returns nothing.
 */
export function thinkBot(world: World, bot: BotState, islands: readonly Island[], base: BotParams = BOTS): Command[] {
  const p = paramsOfCharacter(base, bot.personality.character); // ST-1
  if ((world.tick + bot.shipId) % p.thinkEveryTicks !== 0) return [];
  const ship = world.ships.find((s) => s.id === bot.shipId);
  const params = ship ? SHIP_CLASSES[ship.shipClass] : undefined;
  if (!ship || !params || ship.sunk) return [];
  if (ship.struck) return []; // M4-1 (D92): struck: it drifts with its sails down and waits (sim/surrender.ts)
  if (boardingOf(world, ship.id)) return []; // M4-2 (D93): locked in a boarding: the crews fight, the ship drifts
  // M4-3 (D94): a prize under a prize crew sails for the nearest port it may use, and fights nobody.
  if (ship.prizeOf?.auction !== undefined) return []; // M4-12 (D100): on the block: it waits for the sale
  const thinkSeconds = p.thinkEveryTicks * STEP_SECONDS;
  if (ship.prizeOf) return sailPrize(world, bot, ship, params, islands, thinkSeconds, p);
  // Squadrons 2: a trader lying in port for an escort holds still (a hit ends the wait: she runs like any trader).
  if (bot.wait) {
    if (bot.hitBy) delete bot.wait;
    else return holdInPort(world, bot, ship, params, islands, p);
  }
  ageMemory(bot, thinkSeconds);
  forgetFriend(world, bot, ship);
  // M4b step 2: the enemy is what this ship believes about it (its contact), not the real ship of the world.
  const enemy = believedShip(world, ship.id, bot.enemyId, ship.shipClass);
  if (bot.ignore) {
    bot.ignore.seconds -= thinkSeconds;
    if (bot.ignore.seconds <= 0) delete bot.ignore;
  }
  const stuck = groundingCare(world, bot, ship, params, islands, thinkSeconds, p);
  if (stuck) return stuck;

  const character = bot.personality.character ? p.characters[bot.personality.character] : undefined;
  const captain: Captain = { world, bot, ship, params, islands, p, character, thinkSeconds, finishing: stillFinishing(bot, enemy, thinkSeconds, p), commands: [] };
  const duty = doDuty(captain, enemy);
  if (duty) return duty;
  // M4-1 (D92): its enemy has struck its colours and it will not board it: no more shooting at it.
  if (enemy && enemy.struck && !(bot.ignore && bot.ignore.enemyId === enemy.id)) bot.ignore = { enemyId: enemy.id, seconds: SURRENDER.rehoistSeconds + 30 };
  if (!enemy || enemy.sunk || (bot.ignore && bot.ignore.enemyId === enemy.id)) return liveInPeace(captain);

  if (mayRescue(captain, enemy)) return cruise(world, bot, ship, params, islands, p);
  const duel = measure(captain, enemy);
  const intent = decide(duel); // what it wants to do now (its mode)
  if (Array.isArray(intent)) return intent;
  const course = chooseCourse(duel, intent); // where to, under how much sail
  if (Array.isArray(course)) return course;
  steerShip(duel, intent, course);
  useGuns(duel, intent);
  return captain.commands;
}

/** M4-3 (D94): a prize under a prize crew: to the nearest port. */
function sailPrize(world: World, bot: BotState, ship: ShipState, params: ShipParams, islands: readonly Island[], seconds: number, p: BotParams): Command[] {
  if (bot.lastUnstick) {
    bot.lastUnstick.ageSeconds += seconds;
    if (bot.lastUnstick.ageSeconds > UNSTICK_FORGET_SECONDS) delete bot.lastUnstick;
  }
  if (bot.route) bot.route.ageSeconds += seconds;
  const stuckPrize = groundingCare(world, bot, ship, params, islands, seconds, p); // E1-5c
  if (stuckPrize) return stuckPrize;
  const port = nearestPortBySea(world, bot, ship, params, islands, portsForBot(bot, portsOf(islands), params, p, isPirate(ship) || canUseHaven(ship, p)), p);
  if (port) return sailToPort(world, bot, ship, params, islands, port, p);
  return [];
}

/** The clocks of its memory. */
function ageMemory(bot: BotState, seconds: number): void {
  bot.tackSeconds += seconds;
  if (bot.lastUnstick) {
    bot.lastUnstick.ageSeconds += seconds;
    if (bot.lastUnstick.ageSeconds > UNSTICK_FORGET_SECONDS) delete bot.lastUnstick;
  }
  if (bot.route) bot.route.ageSeconds += seconds;
  if (bot.jettisonWait !== undefined) {
    bot.jettisonWait -= seconds;
    if (bot.jettisonWait <= 0) delete bot.jettisonWait;
  }
}

/** M4c-8 (your test 8 Dec, "team-kill"): the target may have changed sides since it was chosen: a prize you took hoists your flag and your friends must stop shooting it. A target of the bot's own team is no enemy any more. */
function forgetFriend(world: World, bot: BotState, ship: ShipState): void {
  const sameTeamTarget = bot.enemyId >= 0 ? world.ships.find((s) => s.id === bot.enemyId) : undefined;
  if (sameTeamTarget && sameTeamTarget.id !== ship.id && sameTeamTarget.team === ship.team) {
    bot.enemyId = -1;
    delete bot.finishLeft;
    delete bot.finishMemory;
    delete bot.siege;
    if (bot.mode === 'chase' || bot.mode === 'engage' || bot.mode === 'board') bot.mode = 'idle';
  }
}

/** M3 step 5: a finishing attack in a port's safe water runs its course, offender or not. */
function stillFinishing(bot: BotState, enemy: ShipState | undefined, seconds: number, p: BotParams): boolean {
  if (bot.finishMemory) {
    bot.finishMemory.seconds -= seconds;
    if (bot.finishMemory.seconds <= 0 || bot.finishMemory.enemyId !== bot.enemyId) delete bot.finishMemory;
  }
  if ((bot.finishLeft ?? 0) > 0) {
    bot.finishLeft = (bot.finishLeft ?? 0) - seconds;
    if (bot.finishLeft <= 0 || !enemy || enemy.sunk) {
      delete bot.finishLeft;
      bot.mode = 'chase';
      bot.finishMemory = { enemyId: bot.enemyId, seconds: p.finishMemorySeconds };
    }
  }
  return (bot.finishLeft ?? 0) > 0 && !!enemy && !enemy.sunk;
}

/** What comes before the enemy: the port law, an order of the crown, news to carry, the caravan; and going alongside to board. Null: nothing of it now. */
function doDuty(captain: Captain, enemy: ShipState | undefined): Command[] | null {
  const { world, bot, ship, params, islands, p, finishing } = captain;
  const id = ship.id;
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
  if (isMate(world, id)) {
    // CR-4a: a companion too far from the captain breaks off; and she never boards: a beaten ship is his
    if (ship.offender) return null;
    const order = mateEntry(world, id)?.order; // CR-4b
    // CR-5a: his target is no ship. A ship that fires on her from near comes first.
    const mark = taskOf(world, ship, params.hullPoints * p.fleeHullShare);
    const pressed = !!enemy && !enemy.sunk && !enemy.struck && bot.hitBy?.id === enemy.id && Math.hypot(enemy.x - ship.x, enemy.y - ship.y) <= SQUAD.answerM;
    if (mark && !pressed) return bombard(captain, mark);
    delete bot.place;
    if (order === 'away') return keepAway(captain);
    if (order === 'mend') return keepAway(captain, SQUAD.mendDangerM); // CR-4b2: the same, but nearer enemies only
    if (order === 'close' || (order === undefined && temperOf(mateEntry(world, id)) === 'peaceful')) return keepClose(captain, enemy); // CR-4b3: a peaceful one leaves her place for nobody
    if (recallMate(world, ship, bot, enemy)) return keepStation(captain);
    return null;
  }
  // M4-2 (D93): go alongside and board: a struck enemy (any hunter), or a slow, weakly manned one (pirates).
  if (enemy && !enemy.sunk && !(bot.ignore && bot.ignore.enemyId === enemy.id) && wantsToBoard(world, ship, params, enemy)) return boardApproach(world, bot, ship, params, enemy, islands, p);
  if (bot.mode === 'board') bot.mode = 'chase';
  // Squadrons 2: an escort keeps to its caravan (or sails to it) unless the enemy is close or threatens a trader of the caravan.
  if (!ship.offender && !finishing && bot.escortOf !== undefined && !ship.prizeOf) {
    const guide = guideOf(world, bot);
    if (guide && !guide.follower && onDuty(world, ship, guide.leader, enemy && !enemy.sunk ? enemy : undefined)) return cruise(world, bot, ship, params, islands, p);
  }
  return null;
}

/** CR-4b, the order CLOSE (CR-4b3: and a peaceful companion): she holds her place beside him whatever comes, and her guns answer from there. */
function keepClose(captain: Captain, enemy: ShipState | undefined): Command[] {
  const { world, bot, ship, p } = captain;
  const commands = keepStation(captain);
  const real = enemy && world.ships.find((s) => s.id === enemy.id);
  if (!enemy || !real || enemy.sunk || enemy.struck || !mateFights(world, ship, bot, enemy, real)) return commands; // (who runs, or was called a foe a moment ago, gets no more fire)
  const duel = { ...measure(captain, enemy), commands };
  bot.mode = 'engage'; // (a ship on her way does not fire: sim/bot/fire.ts)
  useGuns(duel, { ramming: false, goIn: false, enemySafe: protectedByPort(enemy, duel.ports), mine: p });
  bot.mode = commands.length > 0 || ship.sailLevel > 0 ? 'trade' : 'idle';
  return commands;
}

/** CR-4b2: a companion with no fight on her hands: at rest beside a captain at rest, else to her place astern. */
function keepStation(captain: Captain): Command[] {
  const { world, bot, ship, params, islands, p } = captain;
  const me = captainOfMate(world, ship.id);
  if (!me || !mayRest(world, me, ship, bot.mode === 'idle')) return cruise(world, bot, ship, params, islands, p);
  bot.mode = 'idle'; // (no way on her is no trouble now: sim/bot/land.ts would work her free)
  bot.side = null;
  delete bot.route;
  return lieTo(captain);
}

/** CR-4b, the orders AWAY and MEND: she runs from every enemy near her; with none about she lies to, mends and waits. */
function keepAway(captain: Captain, within?: number): Command[] {
  const { world, bot, ship } = captain;
  const danger = dangerFor(world, ship, bot, SQUAD, within);
  if (danger) {
    bot.enemyId = danger.id;
    bot.mode = 'flee';
    const duel = measure(captain, danger);
    const intent = { ramming: false, goIn: false, enemySafe: protectedByPort(danger, duel.ports), mine: captain.p };
    const course = chooseCourse(duel, intent);
    if (Array.isArray(course)) return course;
    steerShip(duel, intent, course);
    useGuns(duel, intent);
    return captain.commands;
  }
  bot.enemyId = -1;
  bot.mode = 'repair';
  return lieTo(captain);
}

/** Sails down, rudder amidships. */
function lieTo({ ship, commands }: Captain): Command[] {
  if (ship.sailLevel !== 0) commands.push({ type: 'setSails', shipId: ship.id, value: 0 });
  if (ship.rudder !== 0) commands.push({ type: 'setRudder', shipId: ship.id, value: 0 });
  return commands;
}

/** No enemy (gone or sunk; or peace in the arena): a hurt ship sails to a port, else it goes on its way, else it lies still. */
function liveInPeace(captain: Captain): Command[] {
  const { world, bot, ship, params, islands, p, commands } = captain;
  const id = ship.id;
  delete bot.siege;
  if (isMate(world, id) && !ship.offender) return keepStation(captain); // CR-4a: hurt or not, she stays with him: he brings her to a port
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

/** The fight in numbers: how far, where, how hurt; the ports about. */
function measure(captain: Captain, enemy: ShipState): Duel {
  const { world, bot, ship, params, islands, p } = captain;
  const seen = !world.sight || !!contactOf(world, ship.id, bot.enemyId)?.visible; // in view right now (else: the last known place)
  const dx = enemy.x - ship.x;
  const dy = enemy.y - ship.y;
  const distance = Math.hypot(dx, dy);
  const bearing = Math.atan2(dy, dx);
  const hullShare = ship.hull / params.hullPoints;
  const ports = portsOf(islands);
  const nearest = nearestPort(ship.x, ship.y, ports); // any port (to keep clear of it while waiting)
  const usable = portsForBot(bot, ports, params, p, canUseHaven(ship, p));
  // (by sea only when it may sail there: planning a way costs time)
  const port = bot.mode === 'port' || ship.hull < params.hullPoints * DAMAGE.port.maxShare - 1e-6 ? nearestPortBySea(world, bot, ship, params, islands, usable, p) : nearestPort(ship.x, ship.y, usable); // a port this ship can use for repairs
  return { ...captain, enemy, seen, distance, bearing, hullShare, ports, nearest, port };
}

/** M4-11: the fight is over or far away (the enemy is beyond rescueEnemyM) and a boat of survivors, a find or a treasure is in sight: that first.
 * M4d-8 (A3, your yes 5 Dec): never while chasing or fighting: the chase comes first. */
function mayRescue(captain: Captain, enemy: ShipState): boolean {
  const { world, bot, ship, params, p } = captain;
  const id = ship.id;
  const distance = Math.hypot(enemy.x - ship.x, enemy.y - ship.y);
  const hullShare = ship.hull / params.hullPoints;
  const busy = bot.mode === 'chase' || bot.mode === 'engage' || bot.mode === 'ram' || bot.mode === 'finish';
  if (busy || distance <= p.rescueEnemyM || ship.offender || hullShare < 0.5 || isMate(world, id)) return false;
  if (boatToRescue(world, ship, p.rescueSeekM)) return true;
  return !params.trader && (!!findToSeek(world, ship, SEA_EVENTS.botSeekM) || !!treasureToSeek(world, ship, SECRETS.botSeekM) || isDigging(world, id));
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
