// ECO-1a: the words of wages and food: the bill at dawn, the rows and buttons of the port card, the ship card. Pure: no Phaser.
import { UPKEEP, daysOfFood, mouths, wagesADay } from '../sim/upkeep';
import { priceFactor } from '../sim/relations';
import type { Port } from '../sim/port';
import type { ShipState, SimEvent, World } from '../sim/types';
import { shareAction } from './shares';
import type { CardRow } from './portCard';
import type { CardSection } from './shipConsole';

const slower = (factor: number): number => Math.round((factor - 1) * 100);
const dayWord = (n: number): string => (n === 1 ? '1 DAY' : `${n} DAYS`);
const menWord = (n: number): string => (n === 1 ? '1 MAN' : `${n} MEN`);

/** What the captain hears. (A phone shows the first words of a title only: the worst stands first.) */
export function upkeepMessage(e: SimEvent, myId: number): { title: string; line: string; good: boolean; toast: boolean } | null {
  if (e.type !== 'upkeep' || e.shipId !== myId) return null;
  const days = e.days ?? 0;
  if (e.what === 'dawn') {
    if (e.hungry) return { title: e.men ? `NO FOOD: ${menWord(e.men)} LOST` : 'NO FOOD ABOARD', line: `THE CREW IS ILL AND LOADS ${slower(UPKEEP.hungryReload)}% SLOWER. ANY PORT SELLS FOOD; YOUR OWN VILLAGE GIVES IT`, good: false, toast: true };
    if (e.owed) return { title: `WAGES NOT PAID: ${e.owed} GOLD SHORT`, line: `THE CREW IS ANGRY AND LOADS ${slower(UPKEEP.angryReload)}% SLOWER. TOMORROW SOME GO ASHORE IN A PORT. IT IS PAID AS SOON AS YOU HAVE THE GOLD`, good: false, toast: true };
    if (days <= UPKEEP.lowDays) return { title: days === 0 ? 'THE LAST FOOD IS EATEN' : 'FOOD FOR 1 DAY ONLY', line: `WAGES PAID: ${e.gold ?? 0} GOLD. MAKE FOR A PORT BEFORE THE NEXT DAWN`, good: false, toast: true };
    return { title: `WAGES ${e.gold ?? 0} GOLD, FOOD FOR ${dayWord(days)}`, line: 'A NEW DAY: THE CREW IS PAID AND FED', good: true, toast: true };
  }
  if (e.what === 'paid') return { title: `WAGES PAID: ${e.gold ?? 0} GOLD`, line: 'THE CREW IS CALM AGAIN', good: true, toast: true };
  if (e.what === 'left') return { title: `${menWord(e.men ?? 0)} LEFT YOU`, line: 'NO WAGES FOR TWO DAYS: THEY WENT ASHORE AND DID NOT COME BACK', good: false, toast: true };
  if (e.alms) return { title: 'BREAD FOR ONE DAY', line: 'THE PORT GAVE IT FOR NOTHING: YOU HAVE NO GOLD FOR MORE', good: false, toast: true };
  return { title: `FOOD ABOARD: ${dayWord(days)}`, line: `BOUGHT IN THE PORT FOR ${e.gold ?? 0} GOLD`, good: true, toast: false };
}

/** ECO-1c: the dawn in his villages. */
export function guardMessage(e: SimEvent, myId: number, name: (id: number) => string): { title: string; line: string; good: boolean; toast: boolean } | null {
  if (e.type !== 'guardPay' || e.shipId !== myId) return null;
  if (e.villageId === undefined) return { title: `VILLAGE GUARDS PAID: ${e.gold} GOLD`, line: 'FROM THE CHESTS OF YOUR VILLAGES', good: true, toast: false };
  const at = name(e.villageId).toUpperCase();
  if (e.men > 0) return { title: `${at}: ${menWord(e.men)} OF THE GUARD LEFT`, line: 'NO PAY FOR TWO DAYS. TAKE SOME MEN ABOARD: A SMALLER GUARD COSTS LESS', good: false, toast: true };
  return { title: `${at}: THE GUARD IS NOT PAID`, line: `THE CHEST LACKED ${e.owed} GOLD. TOMORROW SOME MEN LEAVE. A SMALLER GUARD COSTS LESS`, good: false, toast: true };
}

/** Why the crew is slow, for the ship card. */
export function grimWords(me: Pick<ShipState, 'grim'>): string | null {
  if (me.grim?.hungry) return `NO FOOD: THE CREW LOADS ${slower(UPKEEP.hungryReload)}% SLOWER`;
  if (me.grim?.unpaid) return `NO WAGES: THE CREW LOADS ${slower(UPKEEP.angryReload)}% SLOWER`;
  return me.grim?.greedy ? `YOU KEPT THE PLUNDER: THE CREW LOADS ${slower(UPKEEP.angryReload)}% SLOWER` : null; // ECO-1b
}

/** The ship card: food, wages, what is owed. */
export function upkeepSection(world: World, me: ShipState): CardSection | null {
  const u = world.career?.shipId === me.id ? world.career.upkeep : undefined;
  if (!u) return null;
  const men = mouths(world, me);
  const days = daysOfFood(u.rations, men);
  return {
    title: 'WAGES AND FOOD',
    cells: [
      { icon: 'barrel', label: 'FOOD', value: dayWord(days), dim: days === 0 },
      { icon: 'coin', label: 'WAGES A DAY', value: String(wagesADay(men)), dim: false },
      { icon: 'man', label: 'ALL YOUR MEN', value: String(men), dim: false },
      ...(u.owed > 0 ? [{ icon: 'swords' as const, label: 'OWED', value: String(u.owed), dim: false }] : []),
    ],
    note: grimWords(me) ?? 'PAID AT EVERY DAWN; A PORT FILLS THE STORE',
  };
}

const SHARES: Record<string, string> = { '0.5': 'HALF', '0.75': '3 OF 4', '1': 'WHOLE' };
const next = <T>(list: readonly T[], now: T): T => list[(list.indexOf(now) + 1) % list.length]!;

/** The port card, page of repair and services: what the men cost here, and two buttons: each press takes the next choice. */
export function upkeepRows(world: World, me: ShipState, port: Port): { rows: CardRow[]; actions: { id: string; label: string; enabled: boolean }[] } | null {
  const u = world.career?.shipId === me.id ? world.career.upkeep : undefined;
  if (!u) return null;
  const men = mouths(world, me);
  const days = daysOfFood(u.rations, men);
  const share = String(u.crew);
  const plunder = shareAction(world, me); // ECO-1b
  return {
    rows: [
      { label: 'Food aboard', value: `${days} days, ${Math.max(1, Math.round(men * UPKEEP.food * priceFactor(me, port)))} gold a day here`, ...(days <= UPKEEP.lowDays ? { tone: 'bad' as const } : {}) },
      { label: 'Wages', value: u.owed > 0 ? `${u.owed} gold owed!` : `${wagesADay(men)} gold every dawn, ${men} men`, ...(u.owed > 0 ? { tone: 'bad' as const } : {}) },
    ],
    actions: [
      { id: `food:${next(UPKEEP.stockDays, u.stock)}`, label: `FILL FOOD UP TO: ${u.stock} DAYS`, enabled: true },
      { id: `crew:${next(UPKEEP.crewShares, u.crew)}`, label: `SIGN ON A CREW: ${SHARES[share] ?? 'WHOLE'}`, enabled: true },
      ...(plunder ? [plunder] : []),
    ],
  };
}
