/**
 * M4-1 (D92, docs/m4-plan): a ship strikes its colours.
 *
 *  - After a hit that killed men: a chance that grows from 0 at 40% crew left to 1 at 20% (a curve), times factors
 *    (a trader, the enemy's black flag, poor odds, fear above courage; a sound hull holds on).
 *  - The hopeless trader (Sid Meier's Pirates!): chased by a black flag close by, afraid and outmatched, it strikes
 *    at a weighing whatever its crew (bot.ts calls `strikeIfHopeless`).
 *  - A struck ship lowers its sails, fires no more and shows a white flag. It can still be shot and sunk.
 *    When its captor stays away (rehoistRangeM) for rehoistSeconds, it hoists its colours again and sails on.
 *  - Only bots strike by a roll; the player decides for himself. No ship strikes in a port's safe water.
 *
 * Pure rules: numbers in data/boarding.json, seeded random numbers.
 */
import { SHIP_CLASSES, SURRENDER } from './data';
import { crewShare } from './condition';
import { protectedByPort } from './law';
import { courageOf, odds } from './morale';
import { isPirate } from './nation';
import { nextRandom } from './random';
import type { ShipState, SurrenderParams, World } from './types';

/** The base chance from the crew share left: 0 above crewHigh, 1 at crewLow and below, a curve between. */
export function surrenderBase(crew: number, p: SurrenderParams = SURRENDER): number {
  const t = Math.min(1, Math.max(0, (p.crewHigh - crew) / Math.max(1e-6, p.crewHigh - p.crewLow)));
  return t ** p.exponent;
}

export interface SurrenderSituation {
  crew: number; // crew share left, 0..1
  hull: number; // hull share left, 0..1
  trader: boolean;
  blackFlag: boolean; // the enemy flies the black flag
  odds: number; // our strength against the enemy's (sim/morale.ts)
  afraid: boolean; // the bot's fear is above its courage
  boarded: boolean; // a boarding round (M4-2)
  shipClass?: string; // M4-9: for the class factor
}

/** The chance to strike in this situation (0..1). */
export function surrenderChance(s: SurrenderSituation, p: SurrenderParams = SURRENDER): number {
  let f = 1;
  if (s.trader) f *= p.traderFactor;
  if (s.blackFlag) f *= p.blackFlagFactor;
  if (s.odds < p.poorOdds) f *= p.poorOddsFactor;
  if (s.hull > p.soundHull) f *= p.soundHullFactor;
  if (s.boarded) f *= p.boardedFactor;
  if (s.afraid) f *= p.fearFactor;
  if (s.shipClass !== undefined) f *= p.classFactor[s.shipClass] ?? 1;
  return Math.min(1, surrenderBase(s.crew, p) * f);
}

/** Has this ship struck its colours? */
export function isStruck(ship: { struck?: unknown } | undefined): boolean {
  return !!ship?.struck;
}

/** May this ship strike now? A bot's ship, afloat, not struck already, not in a port's safe water. */
export function canStrike(world: World, ship: ShipState): boolean {
  if (ship.sunk || ship.struck) return false;
  if (!world.bots.some((b) => b.shipId === ship.id)) return false; // the player decides for himself
  return !protectedByPort(ship);
}

/** The ship strikes to `byShipId`: sails down, a white flag, an event for the log. */
export function strike(world: World, ship: ShipState, byShipId: number, reason: 'hit' | 'hopeless' | 'boarded', chance: number): void {
  const params = SHIP_CLASSES[ship.shipClass];
  ship.struck = { byShipId, seconds: 0, aloneSeconds: 0 };
  ship.sailLevel = 0;
  ship.rudder = 0;
  world.events.push({
    type: 'struck',
    shipId: ship.id,
    byShipId,
    reason,
    crewShare: crewShare(ship),
    hullShare: params ? ship.hull / params.hullPoints : 1,
    chance,
  });
}

/** The situation of `ship` against `enemy` (the real ships: the crew knows its own state and sees the enemy close by). */
export function situationOf(world: World, ship: ShipState, enemy: ShipState | undefined, boarded = false): SurrenderSituation {
  const params = SHIP_CLASSES[ship.shipClass];
  const bot = world.bots.find((b) => b.shipId === ship.id);
  const afraid = !!bot && (bot.fear ?? 0) > courageOf(bot, params, world);
  return {
    crew: crewShare(ship),
    hull: params ? ship.hull / params.hullPoints : 1,
    trader: !!params?.trader,
    blackFlag: !!enemy && isPirate(enemy),
    odds: enemy ? odds(ship, enemy) : 1,
    afraid,
    boarded,
    shipClass: ship.shipClass,
  };
}

/** After a hit that killed men (guns.ts) or a boarding round: roll for a strike. Returns true when it struck. */
export function checkSurrender(world: World, ship: ShipState, byShipId: number, reason: 'hit' | 'boarded', p: SurrenderParams = SURRENDER): boolean {
  if (!canStrike(world, ship)) return false;
  const enemy = world.ships.find((s) => s.id === byShipId);
  if (!enemy || enemy.sunk || enemy.id === ship.id) return false;
  const chance = surrenderChance(situationOf(world, ship, enemy, reason === 'boarded'), p);
  if (chance <= 0 || nextRandom(world) >= chance) return false;
  strike(world, ship, byShipId, reason, chance);
  return true;
}

/**
 * The hopeless trader (bot.ts, at a weighing): chased by a ship it knows under the black flag within hopelessRangeM,
 * afraid and outmatched. `enemy` is what the bot believes (a pirate hidden under a false flag does not frighten it so).
 */
export function strikeIfHopeless(world: World, ship: ShipState, enemy: ShipState, distanceM: number, p: SurrenderParams = SURRENDER): boolean {
  const params = SHIP_CLASSES[ship.shipClass];
  if (!params?.trader || !canStrike(world, ship) || !isPirate(enemy) || distanceM > p.hopelessRangeM) return false;
  const s = situationOf(world, ship, enemy);
  if (!s.afraid || s.odds >= p.hopelessOdds) return false;
  const chance = p.hopelessChance * (p.classFactor[ship.shipClass] ?? 1);
  if (nextRandom(world) >= chance) return false;
  strike(world, ship, enemy.id, 'hopeless', chance);
  return true;
}

/** Every step: struck ships keep their sails down; a ship left alone long enough hoists its colours again. */
export function stepStruck(world: World, dt: number, p: SurrenderParams = SURRENDER): void {
  for (const ship of world.ships) {
    const s = ship.struck;
    if (!s) continue;
    if (ship.sunk) {
      delete ship.struck;
      continue;
    }
    ship.sailLevel = 0;
    ship.rudder = 0;
    s.seconds += dt;
    const captor = world.ships.find((o) => o.id === s.byShipId);
    // M4c-2 (arena log 7 Dec: two sloops struck to each other and lay still for 40 minutes): a captor that has struck itself
    // cannot take anyone, so it does not keep the other's colours down.
    const near = !!captor && !captor.sunk && !captor.struck && Math.hypot(captor.x - ship.x, captor.y - ship.y) <= p.rehoistRangeM;
    s.aloneSeconds = near ? 0 : s.aloneSeconds + dt;
    if (s.aloneSeconds >= p.rehoistSeconds) {
      delete ship.struck;
      world.events.push({ type: 'rehoisted', shipId: ship.id, byShipId: s.byShipId });
    }
  }
}
