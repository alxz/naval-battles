// SH-1: the shipyard of a port: a captain who lies there pays for the next level of one place of his ship (sim/refit.ts says what it does).
// The price is a share of her class's worth, times how the port sees her flag (as for repair); the port's treasury gets the gold.
import { goldOf } from './boarding';
import { SHIP_CLASSES } from './data';
import { isOffenderOf, safePortIndex } from './law';
import { PORTS } from './port';
import type { Port } from './port';
import { maxLevel, refitBase, refitLevel } from './refit';
import { RELATIONS, relationOf, serves } from './relations';
import type { RefitPlace, ShipState, World } from './types';

export type RefitRefusal = 'sunk' | 'port' | 'offender' | 'closed' | 'done' | 'gold';

/** The price of the next level in this port (0: there is none). */
export function refitPrice(me: ShipState, place: RefitPlace, port: Pick<Port, 'owner'>): number {
  const next = refitLevel(me, place) + 1;
  if (next > maxLevel(place)) return 0;
  return Math.round(refitBase(SHIP_CLASSES[me.shipClass]?.valueGold ?? 0, place, next) * (RELATIONS.dues[relationOf(me, port)] ?? 1) * (me.haggle ?? 1)); // CR-2: he haggles
}

/** May she have the next level here and now? Null: yes. `gold`: what is aboard (goldOf). */
export function refitProblem(me: ShipState, place: RefitPlace, index: number, gold: number, ports: readonly Port[] = PORTS): RefitRefusal | null {
  const port = ports[index];
  if (me.sunk) return 'sunk';
  if (!port || safePortIndex(me.x, me.y, ports) !== index) return 'port';
  if (isOffenderOf(me, index)) return 'offender';
  if (!serves(me, port, 'ammo')) return 'closed'; // who sells her no powder, sells her no guns
  if (refitLevel(me, place) >= maxLevel(place)) return 'done';
  return gold < refitPrice(me, place, port) ? 'gold' : null;
}

/** The command `buyRefit`: pay and get the next level at once. */
export function buyRefit(world: World, me: ShipState, place: RefitPlace, ports: readonly Port[] = PORTS): RefitRefusal | null {
  const index = safePortIndex(me.x, me.y, ports);
  const gold = goldOf(world, me);
  const problem = refitProblem(me, place, index, gold, ports);
  if (problem) return problem;
  const price = refitPrice(me, place, ports[index]!);
  const level = refitLevel(me, place) + 1;
  me.gold = gold - price;
  me.refit = { ...me.refit, [place]: level };
  const money = world.economy?.ports[index];
  if (money) {
    money.treasury += price;
    money.supplies = (money.supplies ?? 0) + price;
  }
  world.events.push({ type: 'refitted', shipId: me.id, place, level, gold: price, port: index });
  return null;
}
