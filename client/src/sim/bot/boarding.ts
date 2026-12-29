// AU2-11: when a bot wants to board, and how it comes alongside.
import { inPlunderWindow } from '../captains';
import { inTruce } from '../truce';
import { canBoard } from '../boarding';
import { crewOf, sailShare } from '../condition';
import { isPirate } from '../nation';
import { mayFight } from '../peace';
import { protectedByPort } from '../law';
import { escortSpares } from '../convoy';
import { isMate } from '../squad';
import { BOTS, ORDERS, SHIP_CLASSES, BOARDING } from '../data';
import type { BoardingParams, BotParams, BotState, Command, Island, ShipParams, ShipState, World } from '../types';
import { avoidLand, landLook, onLeeShore } from './land';
import { interceptBearing, sailsForSpeed, steerWithTacks, rudderFor } from './steering';

/** ST-3: does a friend nearer to her fight the same enemy broadside on? (Once I go for her stern I keep at it while he fights.) */
export function mateOn(world: World, bot: BotState, ship: ShipState, enemy: ShipState, distance: number): boolean {
  return world.bots.some((b) => {
    if (b === bot || b.enemyId !== enemy.id || b.mode !== 'engage' || b.flank) return false;
    const s = world.ships.find((o) => o.id === b.shipId);
    if (!s || s.sunk || s.struck || s.team !== ship.team || Math.hypot(s.x - ship.x, s.y - ship.y) > ORDERS.man.mateM) return false;
    return !!bot.flank || Math.hypot(s.x - enemy.x, s.y - enemy.y) < distance;
  });
}

/**
 * M4-2 (D93): does this bot go alongside to board its enemy? A struck enemy within struckRangeM (any hunter with men to spare);
 * a fighting one only for a pirate, when the enemy is slow (sails shot away or nearly stopped), close, and its crew (as far
 * as this bot knows it) is much smaller. Never in a port's safe water, never with an offence on its name, never in peace.
 */
export function wantsToBoard(world: World, ship: ShipState, params: ShipParams, enemy: ShipState, b: BoardingParams = BOARDING): boolean {
  if (isMate(world, ship.id)) return false; // CR-4a: a beaten ship is the captain's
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
export function boardApproach(world: World, bot: BotState, ship: ShipState, params: ShipParams, enemy: ShipState, islands: readonly Island[], p: BotParams): Command[] {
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
