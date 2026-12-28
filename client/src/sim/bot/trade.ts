// AU2-11: a merchant: his next port, his pace beside the escort, when he runs.
import { odds, tradeStopSets } from '../morale';
import { nextRouteStop } from '../routes';
import { mayFight } from '../peace';
import type { StopSets } from '../routes';
import { protectedByPort } from '../law';
import { portsCached, PORTS } from '../port';
import type { Port } from '../port';
import { escortNear as hasEscortNear, inCaravan } from '../convoy';
import { BOTS, DAMAGE, SHIP_CLASSES } from '../data';
import { targetSpeed } from '../step';
import { nextOnBeat } from '../missions';
import { chestTarget, raidTarget } from '../villageBots';
import type { Point } from '../path';
import type { BotParams, BotState, Island, ShipParams, ShipState, Tuning, World } from '../types';
import { portsFor, canUseHaven } from './ports';
import type { SailingSea } from './steering';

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

export function paceOf(sea: Pick<SailingSea, 'speedScale'>): Tuning {
  return { speedScale: sea.speedScale ?? 1, windDrift: true };
}

/**
 * M3 step 7b: a trader's mode. With no enemy near (traderThreatM) it sails its trade run. An
 * enemy near (another trader only if it has already frightened us): with courage enough and the
 * odds in its favour it fights (a brave caravel), otherwise it runs. Badly hurt: it runs anyway.
 */
export function traderMode(world: World, bot: BotState, ship: ShipState, enemy: ShipState, distance: number, hullShare: number, courage: number, ports: readonly Port[], p: BotParams): void {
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
export function pickRouteStop(world: World, bot: BotState, ship: ShipState, params: ShipParams, islands: readonly Island[], p: BotParams): void {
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
