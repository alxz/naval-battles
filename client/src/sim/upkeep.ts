// ECO-1a (docs/upkeep-plan-ru.md): what a crew costs its captain. A career only.
//   - one bill a day, at dawn: every man of his squadron wants a day's wage and eats a day's food. The first dawn is free;
//   - food is one number: rations (one man, one day), one store for all his ships. A port fills it up to the days he chose, his own village for nothing;
//   - no gold for the wages: the crew is angry and loads slower; from the second unpaid day on some go ashore in every port. What one day lacks is
//     paid as soon as there is gold; never more than one day is owed;
//   - no food: the men fall ill, some die, and they load slower still, until there is a day's food aboard;
//   - it never ends a game: a crew never falls below the men who sail her, and a port gives a poor captain one day's bread for nothing.
// Bots have none of it. Pure: no Phaser, no Math.random. Numbers: data/upkeep.json.
import upkeepJson from '../data/upkeep.json';
import { boardingOf } from './boarding';
import { wholeCrew } from './condition';
import { DAMAGE, SHIP_CLASSES } from './data';
import { dayNumber } from './daylight';
import { portServes } from './economy';
import { PORTS, dockDistance, isDocked, mateAtPort } from './port';
import type { Port } from './port';
import { forgetGuardPay, payGuards } from './garrison';
import { goldOf } from './purse';
import { priceFactor } from './relations';
import { matesOf } from './squadList';
import { onTheSecond } from './time';
import type { CareerState, ShipState, Upkeep, World } from './types';
import { landingOf } from './villages';

export type UpkeepParams = typeof upkeepJson;
export const UPKEEP: UpkeepParams = upkeepJson;

/** His ships afloat, his own first. */
export const shipsOf = (world: World, me: ShipState): ShipState[] => [me, ...matesOf(world)];

/** The men he pays and feeds. */
export function mouths(world: World, me: ShipState): number {
  return shipsOf(world, me).reduce((n, s) => n + wholeCrew(s), 0);
}

/** The wages of one day. */
export const wagesADay = (men: number, p: UpkeepParams = UPKEEP): number => Math.round(men * p.wage);

/** Whole days the store lasts for so many men. */
export const daysOfFood = (rations: number, men: number): number => Math.floor(rations / Math.max(1, men) + 1e-9);

/** The state of the store and the pay; made at the first look (a career older than ECO-1a begins with food aboard too). */
export function upkeepOf(world: World, c: CareerState, me: ShipState, p: UpkeepParams = UPKEEP): Upkeep {
  return (c.upkeep ??= { day: dayNumber(world) + p.freeDays, rations: p.startDays * mouths(world, me), stock: p.usualStock, crew: 1, unpaid: 0, owed: 0 });
}

/** ECO-1a: how many hands a port signs on for this ship: a free captain says how full he wants his crews (never fewer than sail her). */
export function crewWanted(world: World, shipId: number, full: number, sailCrew: number): number {
  const c = world.career;
  const share = c?.upkeep && (c.shipId === shipId || c.squad?.some((m) => m.shipId === shipId)) ? c.upkeep.crew : 1;
  return Math.max(sailCrew, Math.round(full * share));
}

/** An angry or a hungry crew loads slower. */
export const grimReload = (ship: Pick<ShipState, 'grim'>, p: UpkeepParams = UPKEEP): number => (ship.grim?.unpaid || ship.grim?.greedy ? p.angryReload : 1) * (ship.grim?.hungry ? p.hungryReload : 1);

/** The command `setStores`: the days of food a port fills up to, and how full the crews are kept. */
export function setStores(world: World, me: ShipState, days: number | undefined, crew: number | undefined, p: UpkeepParams = UPKEEP): boolean {
  const c = world.career;
  if (!c || world.easy || c.shipId !== me.id || me.sunk) return false;
  const u = upkeepOf(world, c, me, p);
  if (days !== undefined && p.stockDays.includes(days)) u.stock = days;
  if (crew !== undefined && p.crewShares.includes(crew)) u.crew = crew;
  return true;
}

/** So many of a crew are gone; the men who sail her stay. Returns how many went. */
export function loseMen(ship: ShipState, share: number): number {
  const men = wholeCrew(ship);
  const n = Math.max(0, Math.min(Math.ceil(men * share), men - (SHIP_CLASSES[ship.shipClass]?.sailCrew ?? 1)));
  if (n > 0) ship.crew = men - n;
  return n;
}

/** The dawn: the bill of the day. */
function dawn(world: World, u: Upkeep, me: ShipState, p: UpkeepParams): void {
  const men = mouths(world, me);
  const bill = wagesADay(men, p);
  const paid = Math.min(bill, Math.floor(goldOf(world, me)));
  me.gold = goldOf(world, me) - paid;
  u.owed = bill - paid; // (what an older day lacked is forgotten: a crew does not count far)
  u.unpaid = u.owed > 0 ? u.unpaid + 1 : 0;
  let lost = 0;
  if (u.rations >= men) {
    u.rations -= men;
    delete u.hungry;
  } else {
    u.rations = 0;
    u.hungry = true;
    lost = shipsOf(world, me).reduce((n, s) => n + loseMen(s, p.hungryShare), 0);
  }
  world.events.push({ type: 'upkeep', shipId: me.id, what: 'dawn', gold: paid, owed: u.owed, days: daysOfFood(u.rations, mouths(world, me)), men: lost, hungry: !!u.hungry });
}

/** In a port that serves him: food up to the days he chose. Beyond the first day it leaves him the gold for the next wages. */
function buyFood(world: World, u: Upkeep, me: ShipState, port: Port, at: number, p: UpkeepParams): void {
  const men = mouths(world, me);
  const want = Math.ceil(u.stock * men - u.rations);
  if (want <= 0) return;
  const day = Math.max(0, Math.ceil(men - u.rations)); // what is missing for one day
  const price = p.food * priceFactor(me, port);
  const gold = goldOf(world, me);
  const canPay = (purse: number): number => Math.max(0, Math.floor((purse - (u.foodOwed ?? 0)) / price));
  const n = portServes(world, me.id, at) ? Math.min(want, Math.max(Math.min(day, canPay(gold)), canPay(gold - wagesADay(men, p)))) : 0;
  if (n > 0) {
    const cost = n * price + (u.foodOwed ?? 0);
    const whole = Math.min(gold, Math.floor(cost + 1e-9));
    me.gold = gold - whole;
    u.foodOwed = Math.max(0, cost - whole);
    u.rations += n;
    u.bought = { gold: (u.bought?.gold ?? 0) + whole };
    const money = world.economy?.ports[at];
    if (money) {
      money.treasury += whole;
      money.supplies = (money.supplies ?? 0) + whole;
    }
  }
  if (u.rations < men) {
    u.rations = men; // one day's bread for a poor captain
    u.bought = { gold: u.bought?.gold ?? 0, alms: true };
  }
}

/** Once a second, from stepCareer; the events of a step are looked at every step. */
export function stepUpkeep(world: World, c: CareerState, me: ShipState, p: UpkeepParams = UPKEEP, ports: readonly Port[] = PORTS): void {
  if (world.easy) {
    delete c.upkeep; // EASY-1: no wages, no food
    for (const s of shipsOf(world, me)) delete s.grim;
    forgetGuardPay(world);
    return;
  }
  const u = upkeepOf(world, c, me, p);
  // his own village gives food as it gives powder: for nothing
  if (world.events.some((e) => e.type === 'villageLanded' && e.shipId === me.id && e.relation === 'own')) u.rations = Math.max(u.rations, u.stock * mouths(world, me));
  if (!onTheSecond(world)) return;
  if (me.sunk) {
    u.wrecked = true;
    return;
  }
  if (u.wrecked) {
    // a new life: food aboard, nothing owed, the next dawn is free
    Object.assign(u, { day: dayNumber(world) + p.freeDays, rations: p.startDays * mouths(world, me), unpaid: 0, owed: 0 });
    for (const key of ['wrecked', 'hungry', 'leftDay', 'bought', 'foodOwed'] as const) delete u[key];
  }
  // (nobody counts gold with the grapnels out or the boats ashore: the bill waits)
  const busy = shipsOf(world, me).some((s) => boardingOf(world, s.id)) || !!landingOf(world, me.id);
  if (!busy && dayNumber(world) > u.day) {
    u.day = dayNumber(world);
    dawn(world, u, me, p);
    payGuards(world, me); // ECO-1c: from the chests of his villages
  }
  if (u.owed > 0 && goldOf(world, me) >= u.owed) {
    me.gold = goldOf(world, me) - u.owed;
    world.events.push({ type: 'upkeep', shipId: me.id, what: 'paid', gold: u.owed });
    u.owed = 0;
    u.unpaid = 0;
  }
  const at = isDocked(me, ports) ? ports.findIndex((q) => dockDistance(me.x, me.y, q) <= DAMAGE.port.dockRange) : -1;
  const port = ports[at];
  if (port) {
    buyFood(world, u, me, port, at, p);
    if (u.unpaid >= p.leaveFromDays && u.leftDay !== u.day) {
      u.leftDay = u.day;
      const men = shipsOf(world, me).filter((s) => s === me || mateAtPort(s, port)).reduce((n, s) => n + loseMen(s, p.leaveShare), 0);
      if (men > 0) world.events.push({ type: 'upkeep', shipId: me.id, what: 'left', men });
    }
  } else if (u.bought) {
    world.events.push({ type: 'upkeep', shipId: me.id, what: 'stores', gold: u.bought.gold, days: daysOfFood(u.rations, mouths(world, me)), ...(u.bought.alms ? { alms: true } : {}) });
    delete u.bought;
  }
  if (u.hungry && u.rations >= mouths(world, me)) delete u.hungry;
  markGrim(world, u, me);
}

/** The guns read it on the ship. */
function markGrim(world: World, u: Upkeep, me: ShipState): void {
  const mine = new Set(shipsOf(world, me).map((s) => s.id));
  const greedy = world.career?.shares?.angryUntil !== undefined; // ECO-1b: he kept all the plunder
  const grim = u.unpaid > 0 || u.hungry || greedy ? { ...(greedy ? { greedy: true as const } : {}), ...(u.unpaid > 0 ? { unpaid: true as const } : {}), ...(u.hungry ? { hungry: true as const } : {}) } : null;
  for (const s of world.ships) {
    if (grim && mine.has(s.id)) s.grim = { ...grim };
    else if (s.grim) delete s.grim;
  }
}
