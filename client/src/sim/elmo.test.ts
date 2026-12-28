// FUN-2: St Elmo's fire: two lights are a good sign, one light means lightning.
import { beforeEach, describe, expect, it } from 'vitest';
import { weatherSeamanship } from './bot';
import { applyCommand } from './commands';
import { ELMO, elmoOf, fireOn, stepElmo, strikeIn } from './elmo';
import type { ShipState, World } from './types';
import { startWeather } from './weather';
import { createWorld } from './world';

let w: World;
let me: ShipState;
let bot: ShipState;
const cell = (id: number): NonNullable<World['weather']>['cells'][number] => ({ id, kind: 'squall', x: 3000, y: 3000, radiusM: 700, strength: 0.7, bornTick: 0, untilTick: 1e9, speed: 1 });

beforeEach(() => {
  w = createWorld(4242, 3);
  w.events = [];
  startWeather(w, 5);
  w.weather!.cells = [cell(1)];
  [me, bot] = [w.ships[0]!, w.ships[1]!];
  w.ships.forEach((s, i) => Object.assign(s, { x: i < 2 ? 3000 : -9000, y: 3000 + i * 60, sailLevel: 0.6 }));
  applyCommand(w, { type: 'addCaptain', shipId: me.id, name: 'ANNA', manualBoarding: true });
});

function run(seconds: number): World['events'] {
  const all: World['events'] = [];
  for (let i = 0; i < seconds * 30; i++) {
    w.tick += 1;
    w.events = [];
    stepElmo(w);
    all.push(...w.events);
  }
  return all;
}
const light = (ship: ShipState, lights: 1 | 2): void => {
  elmoOf(w).fires = [{ shipId: ship.id, lights, bornTick: w.tick, dueTick: w.tick + ELMO.oneSeconds * 30 }];
};

describe("St Elmo's fire", () => {
  it('comes only in the heart of a squall, one roll for each squall, both signs about as often', () => {
    w.weather!.cells[0]!.kind = 'rain';
    expect(run(60)).toEqual([]);
    const seen = { 1: 0, 2: 0 };
    for (let id = 2; id < 1602; id++) {
      w.weather!.cells = [cell(id)];
      w.elmo = { ...elmoOf(w), fires: [], nextTick: {} };
      w.tick = id * 90;
      const e = run(1).filter((q) => q.type === 'elmo' && q.shipId === me.id);
      expect(e.length).toBeLessThanOrEqual(1);
      if (e[0]?.type === 'elmo') seen[e[0].lights]++;
    }
    expect((seen[1] + seen[2]) / 1600).toBeCloseTo(ELMO.chance, 1);
    expect(seen[1] / (seen[1] + seen[2])).toBeCloseTo(1 - ELMO.twoShare, 1);
  });

  it('two lights: the squall leaves within a minute and the gunners of a captain are cheerful', () => {
    for (let id = 2; me.cheer === undefined && id < 60; id++) {
      w.weather!.cells = [cell(id)];
      w.elmo = { ...elmoOf(w), fires: [], nextTick: {} };
      run(1);
    }
    expect(me.cheer).toEqual({ guns: true });
    expect(w.weather!.cells[0]!.untilTick).toBeLessThanOrEqual(w.tick + ELMO.stormLeavesSeconds * 30);
  });

  it('one light: sails furled, it strikes the water; sails set, a mast or a fire; out of the squall, nothing', () => {
    const hit = (): string => {
      light(me, 1);
      expect(strikeIn(w, me.id)).toBe(ELMO.oneSeconds);
      elmoOf(w).nextTick = { [me.id]: 1e9, [bot.id]: 1e9 };
      const e = run(ELMO.oneSeconds + 1).find((q) => q.type === 'lightning');
      expect(fireOn(w, me.id)).toBeUndefined();
      return e?.type === 'lightning' ? e.hit : '';
    };
    me.sailLevel = 0;
    expect(hit()).toBe('sea');
    expect(me.wounds).toBeUndefined();
    me.sailLevel = 0.6;
    const kinds = new Set(Array.from({ length: 12 }, hit));
    expect([...kinds].sort()).toEqual(['fire', 'mast']);
    delete me.wounds;
    me.x = -5000;
    expect(hit()).toBe('gone');
    expect(me.wounds).toBeUndefined();
  });

  it('a bot furls her sails for the last seconds, whatever she wanted', () => {
    w.bots = w.bots.filter((b) => b.shipId === bot.id);
    if (!w.bots.length) applyCommand(w, { type: 'setBot', shipId: bot.id, enemyId: me.id });
    light(bot, 1);
    const want = (): number[] => weatherSeamanship(w, [{ type: 'setSails', shipId: bot.id, value: 0.5 }]).filter((c) => c.type === 'setSails').map((c) => c.value);
    expect(want()).toEqual([0.5]);
    w.tick += (ELMO.oneSeconds - ELMO.botFurlSeconds) * 30;
    expect(want()).toEqual([0]);
  });
});
