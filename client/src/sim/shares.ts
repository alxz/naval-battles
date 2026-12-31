// ECO-1b (docs/upkeep-plan-ru.md, section 2): the crew wants its part of the plunder. A career only; a cabin boy (EASY-1) is not asked.
//   - gold from prizes, ransoms, chests and sunken ships goes into one heap as it comes; from `least` gold on, in a quiet hour, a card asks;
//   - like brothers: a half; good cheer for two days, and once a day the Brotherhood speaks well of him;
//   - by the custom: a quarter; nothing follows. So it is too when he shuts the card, and always when he does not want to be asked;
//   - all mine: nothing; the crew is angry for a day, and the third time in a row some leave him in the next port.
// The gold is in his purse from the first moment (the port and the Crown took theirs before); the share is paid out of it. The crews of his
// companions share the same heap. Pure: no Phaser, no Math.random. Numbers: data/shares.json.
import sharesJson from '../data/shares.json';
import { allHands, busy, cheerCrew, foeInSight, ABOARD } from './aboard';
import { prizeWindowOf } from './captains';
import { DAYLIGHT, dayNumber } from './daylight';
import { isDocked, mateAtPort, PORTS, dockDistance } from './port';
import type { Port } from './port';
import { DAMAGE } from './data';
import { goldOf } from './purse';
import { addStanding } from './standing';
import { STEPS_PER_SECOND, onTheSecond } from './time';
import type { CareerState, Heap, HeapKind, ShareAnswer, ShareHow, Shares, ShipState, World } from './types';
import { loseMen, shipsOf } from './upkeep';

export type SharesParams = typeof sharesJson;
export const SHARES: SharesParams = sharesJson;

export const heapOf = (heap: Heap | undefined): number => (heap ? (heap.prize ?? 0) + (heap.hold ?? 0) + (heap.ransom ?? 0) + (heap.chest ?? 0) : 0);

/** What an answer gives the crew out of this heap, now. */
export function shareGold(world: World, me: ShipState, heap: Heap | undefined, how: ShareHow, p: SharesParams = SHARES): number {
  const part = how === 'brothers' ? p.brothers : how === 'fair' ? p.fair : 0;
  return Math.max(0, Math.min(Math.round(heapOf(heap) * part), Math.floor(goldOf(world, me))));
}

/** The gold of this step that the crew saw coming aboard. */
function gather(world: World, s: Shares, me: ShipState): void {
  const add = (kind: HeapKind, gold: number): void => {
    if (gold > 0) s.heap = { ...s.heap, [kind]: (s.heap?.[kind] ?? 0) + gold };
  };
  for (const e of world.events) {
    if (e.type === 'prizeSold' && e.byShipId === me.id && !e.own) {
      add('prize', e.gold);
      if (e.gold > 0) for (const [key, gold] of [['duty', e.duty], ['crown', e.crown]] as const) if (gold) s.heap = { ...s.heap, [key]: (s.heap?.[key] ?? 0) + gold };
    } else if (e.type === 'bargain' && e.shipId === me.id && e.of === 'prize') add('prize', e.gold);
    else if (e.type === 'captured' && e.byShipId === me.id && !e.retaken) add('hold', e.gold);
    else if (e.type === 'salvage' && e.byShipId === me.id) add('hold', e.gold);
    else if (e.type === 'ransom' && e.shipId === me.id) add('ransom', e.gold);
    else if ((e.type === 'treasureDug' || e.type === 'salvaged') && e.shipId === me.id) add('chest', e.gold);
  }
}

/** Has the crew time to count gold? (In a port too.) */
function quiet(world: World, me: ShipState): boolean {
  return !busy(world, me) && !allHands(world, me) && !prizeWindowOf(world, me.id) && !world.aboard?.[me.id]?.card && !world.dice?.some((g) => g.shipId === me.id) && !foeInSight(world, me, ABOARD.foeM);
}

function pay(world: World, s: Shares, me: ShipState, how: ShareHow, p: SharesParams, auto = false): void {
  const heap = heapOf(s.heap);
  const gold = shareGold(world, me, s.heap, how, p);
  me.gold = goldOf(world, me) - gold;
  delete s.heap;
  delete s.card;
  if (how === 'mine') {
    s.greed = (s.greed ?? 0) + 1;
    s.angryUntil = world.tick + p.greedyDays * DAYLIGHT.dayLengthS * STEPS_PER_SECOND;
    if (s.greed >= p.mutinyAfter) {
      s.mutiny = true;
      s.greed = 0;
    }
  } else for (const key of ['greed', 'angryUntil', 'mutiny'] as const) delete s[key];
  world.events.push({ type: 'shareOut', shipId: me.id, how, heap, gold, ...(auto ? { auto: true } : {}), ...(s.mutiny ? { mutiny: true } : {}) });
  if (how !== 'brothers') return;
  cheerCrew(world, me, p.cheerDays * DAYLIGHT.dayLengthS, true);
  if (s.brothersDay === dayNumber(world)) return;
  s.brothersDay = dayNumber(world); // (once a day: a good name is not bought by the hour)
  addStanding(world, me, 'pirates', p.brothersName, 'shared');
}

/** The command `shareOut`: an answer to the card; `always`: this time and from now on by the custom, unasked; `ask`: ask me again. */
export function shareOut(world: World, me: ShipState, how: ShareAnswer, p: SharesParams = SHARES): boolean {
  const c = world.career;
  if (!c || world.easy || c.shipId !== me.id || me.sunk) return false;
  const s = (c.shares ??= {});
  if (how === 'ask') delete s.always;
  else if (how === 'always') {
    s.always = true;
    if (s.card) pay(world, s, me, 'fair', p);
  } else {
    if (!s.card) return false;
    pay(world, s, me, how, p);
  }
  return true;
}

/** From stepCareer, last: the heap every step, the rest once a second. (stepUpkeep marks an angry crew on the ships.) */
export function stepShares(world: World, c: CareerState, me: ShipState, p: SharesParams = SHARES, ports: readonly Port[] = PORTS): void {
  if (world.easy) {
    delete c.shares;
    return;
  }
  const s = (c.shares ??= {});
  if (me.sunk) {
    c.shares = s.always ? { always: true } : {}; // the heap lies with the ship; a new crew knows nothing
    return;
  }
  gather(world, s, me);
  if (!onTheSecond(world)) return;
  if (s.angryUntil !== undefined && s.angryUntil <= world.tick) delete s.angryUntil;
  const port = s.mutiny && isDocked(me, ports) ? ports.find((q) => dockDistance(me.x, me.y, q) <= DAMAGE.port.dockRange) : undefined;
  if (port) {
    delete s.mutiny;
    const men = shipsOf(world, me).filter((x) => x === me || mateAtPort(x, port)).reduce((n, x) => n + loseMen(x, p.mutinyShare), 0);
    if (men > 0) world.events.push({ type: 'mutiny', shipId: me.id, men });
  }
  if (heapOf(s.heap) < p.least || !quiet(world, me)) {
    delete s.card; // (a sail in sight: the counting waits)
    return;
  }
  if (s.always) pay(world, s, me, 'fair', p, true);
  else if (!s.card) s.card = true;
}
