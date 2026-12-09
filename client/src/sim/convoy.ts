/**
 * Squadrons, first version (D54, 9 Dec): a convoy is a trader with one warship that sails beside her and guards her.
 *   - at the start of an arena every second trader (`share`) gets the nearest free warship as an escort; the escort is put
 *     next to her, takes her side (`team`) and her flag, and so does not fight for itself against her;
 *   - on a cruise the escort keeps a station astern of the trader and matches her speed; far off it sails full to catch up;
 *   - as a target an enemy near the trader (`guardRangeM`) is worth `guardBonusM` metres more to the escort;
 *   - the pair breaks up when either is sunk, struck or taken (`releaseEscort`).
 * The escort knows its trader only while she is within `seekM` (a convoy keeps in sight and signals). Pure rules, no Phaser.
 */
import convoyJson from '../data/convoy.json';
import { SHIP_CLASSES } from './data';
import { nearestOpenWater } from './spawn';
import type { BotState, Island, ShipState, World } from './types';

export interface ConvoyParams {
  share: number; // the part of the traders that get an escort
  stationM: number; // the escort's place: this far astern of the trader
  joinM: number; // within this distance the escort only matches her course and speed
  seekM: number; // beyond this the escort loses her and sails its own route
  startGapM: number; // the escort starts this far from the trader
  guardRangeM: number; // an enemy this close to the trader is the escort's business
  guardBonusM: number; // ... worth this many metres of distance more as a target
  catchUpSails: number; // sails when far from the station
  speedMargin: number; // wanted speed = the trader's speed x this
  stayM: number; // a trader with her escort this close keeps her course under threat
}

export const CONVOY: ConvoyParams = convoyJson;

const isTrader = (s: ShipState): boolean => !!SHIP_CLASSES[s.shipClass]?.trader;

/** The trader of this escort, or undefined (and the pair is broken) when she is gone, struck, taken or not the escort's side. */
export function escorteeOf(world: World, bot: BotState): ShipState | undefined {
  if (bot.escortOf === undefined) return undefined;
  const mine = world.ships.find((s) => s.id === bot.shipId);
  const t = world.ships.find((s) => s.id === bot.escortOf);
  if (!mine || mine.sunk || !t || t.sunk || t.struck || t.prizeOf || t.team !== mine.team) {
    releaseEscort(world, bot);
    return undefined;
  }
  return t;
}

/** The pair breaks up: the escort is on its own again (its own side). */
export function releaseEscort(world: World, bot: BotState): void {
  if (bot.escortOf === undefined) return;
  delete bot.escortOf;
  const mine = world.ships.find((s) => s.id === bot.shipId);
  if (mine && !mine.prizeOf) mine.team = mine.id;
}

/** A ship got a new life (or went away): every escort of hers is released. */
export function releaseEscortsOf(world: World, shipId: number): void {
  for (const b of world.bots) if (b.escortOf === shipId) releaseEscort(world, b);
}

/** The place of the escort: astern of the trader, a little to one side (by the escort's number). */
export function stationPoint(trader: ShipState, escortId: number, p: ConvoyParams = CONVOY): { x: number; y: number } {
  const back = trader.headingRad + Math.PI;
  const side = escortId % 2 === 0 ? 1 : -1;
  const lateral = back + (side * Math.PI) / 2;
  return {
    x: trader.x + Math.cos(back) * p.stationM + Math.cos(lateral) * p.stationM * 0.35,
    y: trader.y + Math.sin(back) * p.stationM + Math.sin(lateral) * p.stationM * 0.35,
  };
}

/** Metres the escort takes off the distance of an enemy that threatens its trader (0 for any other target). */
export function guardBonus(world: World, bot: BotState, enemy: { x: number; y: number }, p: ConvoyParams = CONVOY): number {
  const t = escorteeOf(world, bot);
  if (!t) return 0;
  return Math.hypot(enemy.x - t.x, enemy.y - t.y) <= p.guardRangeM ? p.guardBonusM : 0;
}

/**
 * Pairs the traders with warships (at the start; no random numbers, so the same world gives the same convoys).
 * Returns the (escort, trader) ids made. Pirates and traders are never escorts.
 */
export function assignConvoys(world: World, islands: readonly Island[], p: ConvoyParams = CONVOY): { escortId: number; traderId: number }[] {
  const made: { escortId: number; traderId: number }[] = [];
  const traders = world.ships.filter((s) => isTrader(s) && !s.sunk);
  const free = world.ships.filter((s) => !isTrader(s) && !s.sunk && s.nation !== 'pirates');
  traders.forEach((trader, k) => {
    if (Math.floor((k + 1) * p.share + 1e-9) <= Math.floor(k * p.share + 1e-9)) return;
    let best: ShipState | undefined;
    let bestD = Infinity;
    for (const w of free) {
      const d = Math.hypot(w.x - trader.x, w.y - trader.y);
      if (d < bestD) {
        bestD = d;
        best = w;
      }
    }
    const bot = best ? world.bots.find((b) => b.shipId === best!.id) : undefined;
    if (!best || !bot) return;
    free.splice(free.indexOf(best), 1);
    const params = SHIP_CLASSES[best.shipClass];
    const spot = params ? nearestOpenWater(trader.x - Math.cos(trader.headingRad) * p.startGapM, trader.y - Math.sin(trader.headingRad) * p.startGapM, params, islands) : null;
    if (spot) {
      best.x = spot.x;
      best.y = spot.y;
    }
    best.headingRad = trader.headingRad;
    best.team = trader.team;
    best.nation = trader.nation;
    bot.escortOf = trader.id;
    made.push({ escortId: best.id, traderId: trader.id });
  });
  return made;
}

/** A trader whose escort is close (within `nearM`) does not break away from her: the escort answers the threat. */
export function escortNear(world: World, traderId: number, nearM: number = CONVOY.stayM): boolean {
  const t = world.ships.find((s) => s.id === traderId);
  if (!t) return false;
  return world.bots.some((b) => {
    if (b.escortOf !== traderId) return false;
    const e = world.ships.find((s) => s.id === b.shipId);
    return !!e && !e.sunk && Math.hypot(e.x - t.x, e.y - t.y) <= nearM;
  });
}
