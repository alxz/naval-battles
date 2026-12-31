// ECO-1a: wages and food of a career (docs/dev-log-eco-1a.md).
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import { newBot } from './bot';
import { addCaptain } from './captains';
import { startCareer } from './career';
import { applyCommand } from './commands';
import { DAYLIGHT } from './daylight';
import { reloadSecondsOf } from './guns';
import { PORTS, stepPortRepair } from './port';
import type { CareerState, ShipState, SimEvent, World } from './types';
import { UPKEEP, daysOfFood, grimReload, mouths, stepUpkeep, wagesADay } from './upkeep';
import { createWorld } from './world';

const DAY = DAYLIGHT.dayLengthS * 30;
let w: World;
let me: ShipState;
let c: CareerState;

beforeEach(() => {
  w = createWorld(5, 3);
  addCaptain(w, 1, 'YOU', true);
  me = w.ships[0]!;
  Object.assign(me, { shipClass: 'sloop', x: 5900, y: -3000, speed: 0 });
  startCareer(w, me);
  c = w.career!;
  Object.assign(me, { crew: 40, gold: 1000 });
  w.daylight = { startS: 0 };
  w.tick = 0;
  step();
});
/** One look, at a whole second. */
function step(): SimEvent[] {
  w.events = [];
  stepUpkeep(w, c, me);
  return w.events;
}
function dawns(n: number): SimEvent[] {
  let last: SimEvent[] = [];
  for (let i = 0; i < n; i++) {
    w.tick += DAY;
    last = step();
  }
  return last;
}
const PORT = PORTS.findIndex((p) => !p.haven);
const toPort = (): void => void Object.assign(me, { x: PORTS[PORT]!.x, y: PORTS[PORT]!.y });

describe('ECO-1a: the bill at dawn', () => {
  it('the first dawn is free; then a wage and a meal for every man', () => {
    expect(c.upkeep).toMatchObject({ rations: 200, stock: 5, crew: 1 });
    expect(dawns(1)).toEqual([]);
    expect(me.gold).toBe(1000);
    expect(dawns(1)).toEqual([{ type: 'upkeep', shipId: 1, what: 'dawn', gold: 40, owed: 0, days: 4, men: 0, hungry: false }]);
    expect(me.gold).toBe(960);
    expect(step()).toEqual([]); // one bill a day
  });

  it('a companion costs the same: her men are paid and fed from the same purse and store', () => {
    const her = w.ships[1]!;
    Object.assign(her, { shipClass: 'brigantine', crew: 60 });
    w.bots = [newBot(2, -1, w)];
    c.squad = [{ shipId: 2 }];
    expect(mouths(w, me)).toBe(100);
    dawns(2);
    expect(me.gold).toBe(900);
    expect(c.upkeep!.rations).toBe(100);
  });

  it('the bill waits while boats are ashore', () => {
    dawns(1);
    w.landings = [{ shipId: 1, villageId: 1, since: 0, untilTick: 9e9, estimate: 5, shown: 'none' }];
    expect(dawns(1)).toEqual([]);
    delete w.landings;
    expect(step()).toHaveLength(1);
  });

  it('numbers', () => {
    expect([wagesADay(60), daysOfFood(119, 60), daysOfFood(120, 60)]).toEqual([60, 1, 2]);
  });
});

describe('ECO-1a: no gold', () => {
  it('angry: slower guns; paid as soon as there is gold; never more than one day is owed', () => {
    const quick = reloadSecondsOf(me);
    me.gold = 10;
    dawns(2);
    expect([me.gold, c.upkeep!.owed, c.upkeep!.unpaid]).toEqual([0, 30, 1]);
    expect(reloadSecondsOf(me) / quick).toBeCloseTo(UPKEEP.angryReload);
    dawns(1);
    expect([c.upkeep!.owed, c.upkeep!.unpaid]).toEqual([40, 2]);
    me.gold = 100;
    w.tick += 30;
    expect(step()).toEqual([{ type: 'upkeep', shipId: 1, what: 'paid', gold: 40 }]);
    expect([me.gold, me.grim]).toEqual([60, undefined]);
  });

  it('from the second day on some leave in a port, once a day; the men who sail her stay', () => {
    me.gold = 0;
    dawns(2);
    toPort();
    w.tick += 30;
    expect(step().some((e) => e.type === 'upkeep' && e.what === 'left')).toBe(false);
    expect(dawns(1)).toContainEqual({ type: 'upkeep', shipId: 1, what: 'left', men: 4 });
    expect(me.crew).toBe(36);
    w.tick += 30;
    step();
    expect(me.crew).toBe(36);
    dawns(40);
    expect(me.crew).toBe(10);
  });

  it('a port gives a poor captain one day of bread', () => {
    me.gold = 0;
    c.upkeep!.rations = 0;
    toPort();
    w.tick += 30;
    step();
    expect(c.upkeep!.rations).toBe(40);
    me.x += 3000;
    w.tick += 30;
    expect(step()).toContainEqual({ type: 'upkeep', shipId: 1, what: 'stores', gold: 0, days: 1, alms: true });
  });
});

describe('ECO-1a: food', () => {
  it('none left: men are lost and the guns are slower, until there is food', () => {
    c.upkeep!.rations = 39;
    expect(dawns(2)).toEqual([expect.objectContaining({ hungry: true, men: 2, days: 0 })]);
    expect(me.crew).toBe(38);
    expect(grimReload(me)).toBeCloseTo(UPKEEP.hungryReload);
    c.upkeep!.rations = 38;
    w.tick += 30;
    step();
    expect(me.grim).toBeUndefined();
  });

  it('a port fills the store up to the chosen days, and leaves gold for the next wages', () => {
    c.upkeep!.rations = 0;
    toPort();
    w.tick += 30;
    step();
    expect(c.upkeep!.rations).toBe(200);
    const paid = 1000 - me.gold!;
    expect(paid).toBeGreaterThan(0);
    applyCommand(w, { type: 'setStores', shipId: 1, days: 10 });
    me.gold = 45;
    w.tick += 30;
    step();
    expect(me.gold).toBeGreaterThanOrEqual(39);
    applyCommand(w, { type: 'setStores', shipId: 1, days: 99, crew: 7 });
    expect(c.upkeep).toMatchObject({ stock: 10, crew: 1 });
  });

  it('his own village fills it for nothing', () => {
    c.upkeep!.rations = 0;
    w.events = [{ type: 'villageLanded', shipId: 1, villageId: 1, relation: 'own', shown: 'x', estimate: 1, gold: 0, ammo: true }];
    stepUpkeep(w, c, me);
    expect([c.upkeep!.rations, me.gold]).toEqual([200, 1000]);
  });

  it('a new life: food aboard, nothing owed, the next dawn free', () => {
    me.gold = 0;
    dawns(3);
    me.sunk = true;
    dawns(1);
    Object.assign(me, { sunk: false, crew: 30, gold: 5 });
    w.tick += 30;
    step();
    expect(c.upkeep).toMatchObject({ rations: 150, owed: 0, unpaid: 0 });
    expect(me.grim).toBeUndefined();
    expect(dawns(1)).toEqual([]);
  });
});

it('ECO-1a: a port signs on as many hands as he wants', () => {
  toPort();
  me.crew = 10;
  applyCommand(w, { type: 'setStores', shipId: 1, crew: 0.5 });
  for (let i = 0; i < 3000; i++) stepPortRepair(w, 1 / 30);
  expect(Math.round(me.crew)).toBe(30);
  applyCommand(w, { type: 'setStores', shipId: 1, crew: 1 });
  for (let i = 0; i < 6000; i++) stepPortRepair(w, 1 / 30);
  expect(Math.round(me.crew)).toBe(60);
});
