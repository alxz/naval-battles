// EASY-1: the rules of the cabin boy (docs/dev-log-easy-1.md).
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import { ammoLeftOf } from './ammo';
import { newBot } from './bot';
import { addCaptain } from './captains';
import { startCareer, stepCareer } from './career';
import { applyCommand } from './commands';
import { dropCost } from './contracts';
import { stepEconomy } from './economy';
import { isEasy } from './easy';
import { PORTS, stepPortRepair } from './port';
import { brokeWord, standingOf } from './standing';
import type { Contract, ShipState, World } from './types';
import { createWorld } from './world';

const PORT = PORTS.findIndex((p) => p.owner === 'england');
/** A captain outside an English port, then in it, hurt, with little gold; and a bot beside him just as hurt. */
function visit(easy: boolean, over: Partial<ShipState> = {}): { w: World; me: ShipState; bot: ShipState } {
  const w = createWorld(5, 2);
  addCaptain(w, 1, 'YOU', true);
  if (easy) w.easy = true;
  const [me, bot] = w.ships as [ShipState, ShipState];
  w.bots = [newBot(2, -1, w)];
  for (const s of [me, bot]) Object.assign(s, { shipClass: 'sloop', nation: 'netherlands', x: PORTS[PORT]!.x + 2000, y: PORTS[PORT]!.y, speed: 0, hull: 100, crew: 20, gold: 60, ammoLeft: { chain: 0, grape: 0 } });
  Object.assign(me, over);
  stepEconomy(w, PORTS);
  for (const s of [me, bot]) s.x = PORTS[PORT]!.x;
  for (let i = 0; i < 30 * 200; i++) {
    w.tick++;
    w.events = [];
    stepEconomy(w, PORTS);
    stepPortRepair(w, 1 / 30);
  }
  return { w, me, bot };
}

describe('EASY-1: the port', () => {
  it('takes no gold from a cabin boy and gives him all; a bot pays as ever', () => {
    const { me, bot } = visit(true);
    expect([me.gold, Math.round(me.crew!), me.debt]).toEqual([60, 60, undefined]);
    expect(me.hull).toBeGreaterThan(200);
    expect(ammoLeftOf(me, 'chain')).toBeGreaterThan(0);
    expect(bot.gold).toBeLessThan(60);
  });

  it('a captain pays', () => {
    expect(visit(false).me.gold).toBeLessThan(60);
  });

  it('even a penniless one is let in; an enemy port still sells him no powder and no men', () => {
    const { me } = visit(true, { gold: 0, foes: ['england'] });
    expect(me.hull).toBeGreaterThan(200);
    expect([Math.round(me.crew!), ammoLeftOf(me, 'chain')]).toEqual([20, 0]);
  });
});

describe('EASY-1: the career', () => {
  const career = (easy: boolean): { w: World; me: ShipState } => {
    const w = createWorld(5, 2);
    addCaptain(w, 1, 'YOU', true);
    const me = w.ships[0]!;
    startCareer(w, me);
    if (easy) w.easy = true;
    me.gold = 1000;
    w.tick = 30;
    w.events = [];
    return { w, me };
  };

  it('no wages and no food', () => {
    const { w, me } = career(true);
    stepCareer(w);
    w.tick += 720 * 30 * 5;
    stepCareer(w);
    expect([w.career!.upkeep, me.grim, me.gold]).toEqual([undefined, undefined, 1000]);
  });

  it('a lost ship costs a captain half the gold, a cabin boy none', () => {
    for (const [easy, left] of [[false, 500], [true, 1000]] as const) {
      const { w, me } = career(easy);
      me.sunk = true;
      w.events = [{ type: 'sunk', shipId: 1, byShipId: 2, x: 0, y: 0 }];
      stepCareer(w);
      expect(w.career!.purse).toBe(left);
    }
  });

  it('a dropped job costs him nothing', () => {
    const { w, me } = career(true);
    const c = { kind: 'valuables', fromPort: PORT, toPort: 0, pay: 300, acceptedTick: -99999, shipId: 1 } as unknown as Contract;
    expect(dropCost(w, me, c)).toMatchObject({ free: true, gold: 0, by: 0 });
    brokeWord(w, me, 'england', 'x', true);
    expect(standingOf(me, 'england')).toBe(0);
    delete w.easy;
    expect(dropCost(w, me, c)).toMatchObject({ free: false, gold: 300 });
  });
});

describe('EASY-1: the command goEasy', () => {
  it('forgets the debt and the bills, once and for good; never in a LAN game or an arena; never for a bot', () => {
    const w = createWorld(5, 2);
    addCaptain(w, 1, 'YOU', true);
    const me = w.ships[0]!;
    startCareer(w, me);
    Object.assign(me, { debt: 90, debtSeen: 5, grim: { unpaid: true } });
    w.tick = 30;
    stepCareer(w);
    expect(w.career!.upkeep).toBeDefined();
    applyCommand(w, { type: 'goEasy', shipId: 2 });
    expect(w.easy).toBeUndefined();
    w.net = true;
    applyCommand(w, { type: 'goEasy', shipId: 1 });
    expect(w.easy).toBeUndefined();
    delete w.net;
    applyCommand(w, { type: 'goEasy', shipId: 1 });
    expect([w.easy, isEasy(w, 1), isEasy(w, 2), me.debt]).toEqual([true, true, false, undefined]);
    stepCareer(w);
    expect([w.career!.upkeep, me.grim]).toEqual([undefined, undefined]);
  });
});
