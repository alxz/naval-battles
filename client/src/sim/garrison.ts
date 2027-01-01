// ECO-1c (docs/upkeep-plan-ru.md): what the guard of a village costs. A career by the rules of the captain only (no cabin boy, no Solo, no LAN).
//   - at every dawn each village the captain holds pays from its OWN chest: so much for a soldier, so much for a mounted gun. His purse is never touched;
//   - the first dawn after he took it is free;
//   - when he calls for the gold, one day's pay stays in the chest;
//   - a chest that lacks gold pays what it has: nobody joins the guard; from the second such day in a row some men leave, never below `leastMen`.
// So a big guard is safe but eats the income, a small one brings gold home. Pure: no Phaser, no Math.random. Numbers: data/garrison.json.
import garrisonJson from '../data/garrison.json';
import type { ShipState, Village, World } from './types';
import { sideKey, villageGunCount } from './villages';

export type GarrisonParams = typeof garrisonJson;
export const GARRISON: GarrisonParams = garrisonJson;

/** One day of this guard. */
export const guardPay = (v: Village, p: GarrisonParams = GARRISON): number => Math.round(v.men * p.soldier + villageGunCount(v) * p.gun);

/** Does this village pay its guard for this captain: a career, by the captain's rules, and he himself holds it. */
export function paysGuard(world: World, v: Village, ship: ShipState): boolean {
  return world.career?.shipId === ship.id && !world.easy && v.owner === sideKey(world, ship) && (v.captain === undefined || v.captain === ship.id);
}

/** The gold he may carry away from the chest now. */
export const chestToTake = (world: World, v: Village, ship: ShipState): number => Math.max(0, Math.floor(v.treasury - (paysGuard(world, v, ship) ? guardPay(v) : 0)));

/** One village at dawn. Returns what it paid, lacked and lost, or null when this dawn is free. */
export function payGuard(v: Village, p: GarrisonParams = GARRISON): { paid: number; owed: number; men: number } | null {
  if (!v.pay) {
    v.pay = { unpaid: 0 };
    return null;
  }
  const bill = guardPay(v, p);
  const paid = Math.min(bill, Math.floor(v.treasury));
  v.treasury -= paid;
  v.pay.unpaid = paid < bill ? v.pay.unpaid + 1 : 0;
  const men = v.pay.unpaid >= p.leaveFromDays ? Math.max(0, Math.min(Math.ceil(v.men * p.leaveShare), v.men - p.leastMen)) : 0;
  v.men -= men;
  return { paid, owed: bill - paid, men };
}

/** The dawn in all his villages: one piece of news for all that were paid, one for each that was not. */
export function payGuards(world: World, me: ShipState, p: GarrisonParams = GARRISON): void {
  let gold = 0;
  for (const v of world.villages ?? []) {
    if (!paysGuard(world, v, me)) {
      delete v.pay; // (lost, or never his: taken again, the first dawn is free again)
      continue;
    }
    const day = payGuard(v, p);
    if (!day) continue;
    gold += day.paid;
    if (day.owed > 0) world.events.push({ type: 'guardPay', shipId: me.id, villageId: v.id, gold: day.paid, owed: day.owed, men: day.men });
  }
  if (gold > 0) world.events.push({ type: 'guardPay', shipId: me.id, gold, owed: 0, men: 0 });
}

/** EASY-1: a cabin boy has no such bills. */
export function forgetGuardPay(world: World): void {
  for (const v of world.villages ?? []) if (v.pay) delete v.pay;
}
