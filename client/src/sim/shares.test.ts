// ECO-1b: the plunder and the crew (docs/dev-log-eco-1b.md).
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import { ABOARD } from './aboard';
import { newBot } from './bot';
import { addCaptain } from './captains';
import { startCareer } from './career';
import { applyCommand } from './commands';
import { DAYLIGHT } from './daylight';
import { PORTS } from './port';
import { SHARES, heapOf, stepShares } from './shares';
import { standingOf } from './standing';
import type { CareerState, ShareAnswer, ShipState, SimEvent, World } from './types';
import { stepUpkeep } from './upkeep';
import { createWorld } from './world';

let w: World;
let me: ShipState;
let c: CareerState;
const DAY = DAYLIGHT.dayLengthS * 30;
const sold = (gold: number, more: object = {}): SimEvent => ({ type: 'prizeSold', shipId: 2, byShipId: 1, gold, port: 0, ...more });

beforeEach(() => {
  w = createWorld(5, 3);
  addCaptain(w, 1, 'YOU', true);
  me = w.ships[0]!;
  Object.assign(me, { shipClass: 'sloop', x: 5900, y: -3000, speed: 0 });
  for (const s of w.ships.slice(1)) Object.assign(s, { x: 20000, y: 20000 });
  startCareer(w, me);
  c = w.career!;
  Object.assign(me, { crew: 40, gold: 1000 });
  w.daylight = { startS: 0 };
  w.tick = 0;
});
/** One second goes by with these events in it. */
function step(...events: SimEvent[]): SimEvent[] {
  w.tick += 30;
  w.events = [...events];
  stepShares(w, c, me);
  stepUpkeep(w, c, me);
  return w.events;
}
function answer(how: ShareAnswer): SimEvent[] {
  w.events = [];
  applyCommand(w, { type: 'shareOut', shipId: 1, how });
  return w.events;
}

describe('ECO-1b: the heap', () => {
  it('prizes, holds, ransoms and chests of the captain go into it; the old ship, a retaken one and other captains do not', () => {
    step(
      sold(300, { duty: 40, crown: 30 }), sold(900, { own: true }), sold(900, { byShipId: 3 }),
      { type: 'captured', shipId: 2, byShipId: 1, rounds: 1, lostAttackers: 0, lostDefenders: 0, gold: 50, cargoT: 0, joined: 0 },
      { type: 'captured', shipId: 2, byShipId: 1, retaken: true, rounds: 1, lostAttackers: 0, lostDefenders: 0, gold: 500, cargoT: 0, joined: 0 },
      { type: 'ransom', shipId: 1, targetId: 2, gold: 20, waves: 1 }, { type: 'salvaged', shipId: 1, place: 1, gold: 5 },
      { type: 'bargain', shipId: 1, gold: 10, port: 0, of: 'prize' }, { type: 'bargain', shipId: 1, gold: 99, port: 0, of: 'job' },
    );
    expect(c.shares!.heap).toEqual({ prize: 310, duty: 40, crown: 30, hold: 50, ransom: 20, chest: 5 });
    expect(heapOf(c.shares!.heap)).toBe(385);
  });

  it('small gold waits until there is enough; a boarding makes the card wait', () => {
    step(sold(60));
    expect(c.shares!.card).toBeUndefined();
    w.boardings = [{ attackerId: 1, defenderId: 2 }] as unknown as World['boardings'];
    step(sold(60));
    expect(c.shares!.card).toBeUndefined();
    delete w.boardings;
    step();
    expect(c.shares!.card).toBe(true);
  });

  it('a lost ship takes the heap with it; a cabin boy has none', () => {
    step(sold(500));
    me.sunk = true;
    step();
    expect(c.shares).toEqual({});
    me.sunk = false;
    w.easy = true;
    step(sold(500));
    expect(c.shares).toBeUndefined();
    expect(answer('mine')).toEqual([]);
  });
});

describe('ECO-1b: the answers', () => {
  it('no card, no answer', () => {
    expect(answer('fair')).toEqual([]);
    expect(me.gold).toBe(1000);
  });

  it('by the custom: a quarter, and nothing follows', () => {
    step(sold(400));
    expect(answer('fair')).toEqual([{ type: 'shareOut', shipId: 1, how: 'fair', heap: 400, gold: 100 }]);
    step();
    expect([me.gold, me.grim, me.cheer, c.shares]).toEqual([900, undefined, undefined, {}]);
  });

  it('like brothers: a half, two days of good cheer, and a better name once a day', () => {
    step(sold(400));
    answer('brothers');
    expect([me.gold, standingOf(me, 'pirates')]).toEqual([800, 1]);
    expect(me.cheer).toEqual({ guns: true, mend: true });
    expect(w.aboard![1]!.guns! - w.tick).toBe(SHARES.cheerDays * DAY);
    step(sold(400));
    answer('brothers');
    expect(standingOf(me, 'pirates')).toBe(1);
  });

  it('all mine: angry for a day; the third time in a row some leave in the next port', () => {
    for (let i = 1; i <= 3; i++) {
      step(sold(400));
      answer('mine');
      step();
      expect(me.grim).toEqual({ greedy: true });
      expect(!!c.shares!.mutiny).toBe(i === 3);
    }
    expect(me.gold).toBe(1000);
    Object.assign(me, { x: PORTS[0]!.x, y: PORTS[0]!.y });
    expect(step()).toContainEqual({ type: 'mutiny', shipId: 1, men: 4 });
    expect(me.crew).toBe(36);
    expect(step().some((e) => e.type === 'mutiny')).toBe(false);
    w.tick += DAY;
    step();
    step();
    expect(me.grim?.greedy).toBeUndefined();
  });

  it('a fair share makes it good again', () => {
    for (const how of ['mine', 'mine', 'fair', 'mine'] as const) {
      step(sold(400));
      answer(how);
    }
    expect(c.shares).toMatchObject({ greed: 1 });
    expect(c.shares!.mutiny).toBeUndefined();
  });

  it('always: paid now and from now on, unasked; `ask` brings the card back', () => {
    step(sold(400));
    answer('always');
    expect(me.gold).toBe(900);
    expect(step(sold(400))).toContainEqual({ type: 'shareOut', shipId: 1, how: 'fair', heap: 400, gold: 100, auto: true });
    expect(me.gold).toBe(800);
    answer('ask');
    step(sold(400));
    expect(c.shares!.card).toBe(true);
  });

  it('never more than he has', () => {
    step(sold(4000));
    me.gold = 30;
    answer('brothers');
    expect(me.gold).toBe(0);
  });
});

it('ECO-1b: a warship in sight: the counting waits', () => {
  const foe = w.ships[1]!;
  w.bots = [newBot(2, 1, w)];
  Object.assign(foe, { shipClass: 'brigantine', nation: 'spain', team: 2, x: me.x + ABOARD.foeM / 2, y: me.y });
  me.foes = ['spain'];
  delete w.sight;
  step(sold(400));
  expect(c.shares!.card).toBeUndefined();
  foe.x = 20000;
  step();
  expect(c.shares!.card).toBe(true);
});
