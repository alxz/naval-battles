// ECO-1c: the guard of a captain's village is paid from its chest (docs/dev-log-eco-1c.md).
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import { addCaptain } from './captains';
import { startCareer } from './career';
import { applyCommand } from './commands';
import { DAYLIGHT } from './daylight';
import { goEasy } from './easy';
import { GARRISON, chestToTake, guardPay } from './garrison';
import type { ShipState, SimEvent, Village, World } from './types';
import { stepUpkeep } from './upkeep';
import { VILLAGES, sideKey, stepVillages } from './villages';
import { createWorld } from './world';

const DAY = DAYLIGHT.dayLengthS * 30;
let w: World;
let me: ShipState;
let v: Village;

beforeEach(() => {
  w = createWorld(5, 1);
  addCaptain(w, 1, 'YOU', true);
  me = w.ships[0]!;
  startCareer(w, me);
  Object.assign(me, { shipClass: 'sloop', crew: 40, gold: 5000, speed: 0 });
  w.daylight = { startS: 0 };
  w.tick = 0;
  v = w.villages![0]!;
  Object.assign(v, { owner: sideKey(w, me), captain: 1, flagUp: true, men: 30, treasury: 200 });
  stepUpkeep(w, w.career!, me);
});
function dawn(n = 1): SimEvent[] {
  for (let i = 0; i < n; i++) {
    w.tick += DAY;
    w.events = [];
    stepUpkeep(w, w.career!, me);
  }
  return w.events.filter((e) => e.type === 'guardPay');
}

describe('ECO-1c: the guard of a village', () => {
  it('a soldier and a gun have their price; the chest pays at dawn, the purse does not; the first bill is free', () => {
    expect(guardPay(v)).toBe(30 * GARRISON.soldier + 3 * GARRISON.gun);
    dawn(2); // (the first dawn of a career has no bill at all, the next is the first for the village)
    expect(v.treasury).toBe(200);
    const gold = me.gold!;
    expect(dawn()).toEqual([{ type: 'guardPay', shipId: 1, gold: 45, owed: 0, men: 0 }]);
    expect(v.treasury).toBe(155);
    expect(me.gold).toBe(gold - 40); // the wages of his own crew only
  });

  it('a chest without gold: a warning, nobody joins, then men leave, but never all; pay ends it', () => {
    dawn(2);
    v.treasury = 10;
    expect(dawn()).toEqual([expect.objectContaining({ villageId: v.id, gold: 10, owed: 35, men: 0 }), expect.objectContaining({ gold: 10 })]);
    for (let s = 0; s < VILLAGES.growSeconds + 1; s++) {
      w.tick += 30;
      stepVillages(w);
    }
    expect(v.men).toBe(30);
    v.treasury = 0;
    expect(dawn()).toEqual([expect.objectContaining({ men: 3 })]);
    for (let i = 0; i < 60; i++) {
      v.treasury = 0;
      dawn();
    }
    expect(v.men).toBe(GARRISON.leastMen);
    v.treasury = 500;
    dawn();
    expect(v.pay).toEqual({ unpaid: 0 });
  });

  it('a day of pay stays in the chest when he calls for the gold', () => {
    Object.assign(me, { x: v.pierX, y: v.pierY });
    expect(chestToTake(w, v, me)).toBe(155);
    w.events = [];
    applyCommand(w, { type: 'villageLand', shipId: 1, villageId: v.id });
    expect(w.events).toContainEqual(expect.objectContaining({ type: 'villageLanded', gold: 155 }));
    expect(v.treasury).toBe(45);
    v.treasury = 20;
    expect(chestToTake(w, v, me)).toBe(0);
  });

  it('not for a lost village, a friend\'s one, a cabin boy, or without a career', () => {
    dawn(3);
    expect(v.pay).toBeDefined();
    v.owner = 'spain';
    dawn();
    expect(v.pay).toBeUndefined();
    v.owner = sideKey(w, me);
    v.captain = 7;
    expect(chestToTake(w, v, me)).toBe(Math.floor(v.treasury));
    v.captain = 1;
    dawn();
    goEasy(w, 1);
    expect(dawn()).toEqual([]);
    expect(v.pay).toBeUndefined();
    expect(chestToTake(w, v, me)).toBe(Math.floor(v.treasury));
  });
});
