/**
 * M4-3 (D94, docs/m4-plan 2.3): what happens to a ship after a capture.
 *
 *  - `prizeChoiceFor` (the bot rule; the player gets a window in M4-4): send it as a prize when the captor keeps its own
 *    sailing crew after the prize crew; else a nation's warship releases a trader; else it is scuttled.
 *  - `applyPrizeChoice`:
 *      prize    a prize crew (half the prize's sailing crew, at least 4) goes over; the prize takes the captor's flag and
 *               team and sails to a port (bot.ts); it can be boarded and retaken on the way;
 *      sink     scuttled (sunk by the captor);
 *      release  it sails on; its captor leaves it alone for a while; nothing gained (reputation: Stage 2);
 *      take     the player moves to the prize (M4-4): refused here.
 *  - `stepPrizes`: a prize that reaches any port's safe water is sold (the captor gets valueShare of its value);
 *    one that is still at sea after `seconds` is lost.
 *
 * Pure rules: numbers in data/boarding.json "prize".
 */
import { PRIZE, SHIP_CLASSES } from './data';
import { crewOf } from './condition';
import { damageHull } from './damage';
import { safePortIndex } from './law';
import { isPirate } from './nation';
import type { PrizeChoice, PrizeParams, ShipState, World } from './types';

/** The prize crew a prize of this class needs. */
export function prizeCrewFor(shipClass: string, p: PrizeParams = PRIZE): number {
  return Math.max(p.crewMin, Math.round((SHIP_CLASSES[shipClass]?.sailCrew ?? 0) * p.crewShare));
}

/** What the captor gets when its prize reaches a port. */
export function prizeValue(shipClass: string, p: PrizeParams = PRIZE): number {
  return Math.round((SHIP_CLASSES[shipClass]?.valueGold ?? 0) * p.valueShare);
}

/** The bot rule (also used for a captor without a window yet). A player's ship that was taken is always scuttled. */
export function prizeChoiceFor(world: World, captor: ShipState, prize: ShipState, p: PrizeParams = PRIZE): PrizeChoice {
  if (!world.bots.some((b) => b.shipId === prize.id)) return 'sink'; // your own ship taken: it is lost
  const mine = SHIP_CLASSES[captor.shipClass];
  if (mine && crewOf(captor) - prizeCrewFor(prize.shipClass, p) >= mine.sailCrew + p.spareCrew) return 'prize';
  if (SHIP_CLASSES[prize.shipClass]?.trader && !isPirate(captor)) return 'release';
  return 'sink';
}

/** Do it. Returns false when the choice is not possible (then nothing changed). */
export function applyPrizeChoice(world: World, captor: ShipState, prize: ShipState, choice: PrizeChoice, p: PrizeParams = PRIZE): boolean {
  if (captor.sunk || prize.sunk || choice === 'take') return false;
  let prizeCrew = 0;
  if (choice === 'prize') {
    prizeCrew = prizeCrewFor(prize.shipClass, p);
    if (crewOf(captor) - prizeCrew < 1) return false;
    captor.crew = crewOf(captor) - prizeCrew;
    prize.crew = prizeCrew; // the beaten crew are prisoners below deck
    const old = prize.prizeOf; // a retaken prize remembers what it was at first
    prize.prizeOf = { captorId: captor.id, seconds: 0, valueGold: prizeValue(prize.shipClass, p), team: old?.team ?? prize.team, nation: old ? old.nation : prize.nation };
    prize.team = captor.team;
    prize.nation = captor.nation;
    delete prize.falseFlag;
    delete prize.struck;
    const bot = world.bots.find((b) => b.shipId === prize.id);
    if (bot) {
      bot.enemyId = -1;
      bot.mode = 'port';
      delete bot.ignore;
      delete bot.fear;
    }
  } else if (choice === 'release') {
    delete prize.struck;
    delete prize.prizeOf;
    const mine = world.bots.find((b) => b.shipId === captor.id);
    if (mine) mine.ignore = { enemyId: prize.id, seconds: p.releaseIgnoreSeconds };
  }
  world.events.push({ type: 'prizeChoice', shipId: prize.id, byShipId: captor.id, choice, prizeCrew });
  if (choice === 'sink') damageHull(world, prize, prize.hull + 1, captor.id, undefined, true);
  return true;
}

/** Every step: prize voyages. */
export function stepPrizes(world: World, dt: number, p: PrizeParams = PRIZE): void {
  for (const ship of world.ships) {
    const prize = ship.prizeOf;
    if (!prize || ship.sunk) continue;
    prize.seconds += dt;
    const port = safePortIndex(ship.x, ship.y);
    if (port >= 0) {
      const captor = world.ships.find((s) => s.id === prize.captorId);
      if (captor && !captor.sunk) captor.gold = (captor.gold ?? 0) + prize.valueGold;
      world.events.push({ type: 'prizeSold', shipId: ship.id, byShipId: prize.captorId, gold: prize.valueGold, port });
      delete ship.prizeOf;
    } else if (prize.seconds >= p.seconds) {
      world.events.push({ type: 'prizeLost', shipId: ship.id, byShipId: prize.captorId, reason: 'time' });
      delete ship.prizeOf;
    }
  }
}
