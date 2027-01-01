// BT-1: the parts of a ship, broken guns, and what they change.
import { describe, expect, it } from 'vitest';
import { orderAimedFire, planAimedFire, readyGuns } from './aim';
import { applyCommand } from './commands';
import { refitShip } from './condition';
import { SHIP_CLASSES, WOUNDS } from './data';
import { orderBroadside, stepGunsAndBalls } from './guns';
import { breakGun, brokenOn, gunNear, partAt, weakSide, wholeGuns } from './parts';
import type { ShipState, World } from './types';
import { createWorld } from './world';
import { mendOrder, rudderFactor, stepWounds, wound } from './wounds';

const B = SHIP_CLASSES['brigantine']!;
function sea(shipClass = 'brigantine', seed = 3): { w: World; me: ShipState } {
  const w = createWorld(seed, 1);
  const me = w.ships[1]!;
  const p = SHIP_CLASSES[shipClass]!;
  Object.assign(me, { shipClass, hull: p.hullPoints, crew: p.crew, sails: p.sailPoints, x: 0, y: 0, headingRad: 0, speed: 0 });
  Object.assign(w.ships[0]!, { x: -9000, y: -9000 });
  w.events = [];
  return { w, me };
}
const run = (w: World, seconds: number): void => {
  for (let i = 0; i < Math.round(seconds * 30); i++) stepWounds(w, 1 / 30);
};

/** One round shot from the side (+1: into the starboard side) at `along` metres from the middle, `z` high. */
function hit(w: World, me: ShipState, side: 1 | -1, along: number, z: number): void {
  w.balls = [{ id: 1, shipId: w.ships[0]!.id, x: me.x + along, y: me.y + side * 20, z, vx: 0, vy: -side * 90, vz: 0, ageSeconds: 0 }];
  for (let i = 0; i < 20 && w.balls.length > 0; i++) stepGunsAndBalls(w, 1 / 30, undefined, []);
}

describe('BT-1 the parts of a ship', () => {
  it('low = the waterline everywhere; else the ends, and the gun deck of the side between them', () => {
    const at = (along: number, y: number, high: number): string => partAt(B, { x: along * B.length, y, z: high * B.hullHeight });
    expect([at(0, 7, 0.1), at(0.45, 7, 0.1), at(-0.5, 0, 0.1)]).toEqual(['waterline', 'waterline', 'waterline']);
    expect([at(0, -7, 0.5), at(0, 7, 0.5), at(0.29, 7, 0.9)]).toEqual(['port', 'starboard', 'starboard']);
    expect([at(0.35, 7, 0.5), at(0.5, 0, 0.5), at(-0.35, -7, 0.5)]).toEqual(['bow', 'bow', 'stern']);
  });

  it('a ball breaks the gun it meets, on the side it came from, about one time in three', () => {
    let broken = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const { w, me } = sea('brigantine', seed * 7919);
      hit(w, me, 1, 0.3 * B.length * 0.95, 4);
      const e = w.events.find((x) => x.type === 'hit');
      expect(e).toMatchObject({ part: 'starboard' });
      if (!me.gunsOut) continue;
      broken++;
      expect(me.gunsOut).toEqual([{ side: 'starboard', gun: 5 }]); // gun 0 is at the stern
      expect(w.events).toContainEqual(expect.objectContaining({ type: 'wound', kind: 'gun', stage: 'hit', side: 'starboard' }));
    }
    expect(broken / 300).toBeGreaterThan(WOUNDS.chance.gun - 0.1);
    expect(broken / 300).toBeLessThan(WOUNDS.chance.gun + 0.1);
    expect([gunNear(B, -B.length / 2), gunNear(B, 0), gunNear(B, B.length / 2)]).toEqual([0, 3, 5]);
  });

  it('the last gun of a side never breaks (a fluyt has one: hers never do)', () => {
    const { w, me } = sea();
    for (let i = 0; i < 20; i++) breakGun(w, me, 'port', 2, 1);
    expect(brokenOn(me, 'port')).toBe(5);
    expect(wholeGuns(me, 'port', 6)).toHaveLength(1);
    expect(brokenOn(me, 'starboard')).toBe(0);
    const f = sea('fluyt');
    expect(breakGun(f.w, f.me, 'port', 0, 1)).toBe(false);
  });

  it('a broken gun is silent, in an aimed shot and in a broadside; the other side fires all', () => {
    const { w, me } = sea();
    for (const near of [0, 1, 2, 3]) breakGun(w, me, 'starboard', near, 1);
    expect(wholeGuns(me, 'starboard', 6)).toEqual([4, 5]);
    expect(readyGuns(me, B, 'starboard')).toBe(2);
    expect(planAimedFire(me, 0, 120).guns.map((g) => g.gun)).toEqual([4, 5]);
    expect(planAimedFire(me, 0, -120).guns).toHaveLength(6);
    expect(orderAimedFire(w, me, 0, 120).guns).toHaveLength(2);
    w.pendingShots = [];
    delete me.gunReload;
    me.reloadStarboard = 0;
    expect(orderBroadside(w, me, 'starboard', 1 / 30)).toBe(true);
    expect(w.pendingShots.map((s) => s.gun)).toEqual([4, 5]);
    expect(weakSide(me, B, 'starboard')).toBe(true);
    expect(weakSide(me, B, 'port')).toBe(false);
  });

  it('the crew mends them one after another, after the fire and the leak; a mended gun has still to be loaded', () => {
    const { w, me } = sea();
    breakGun(w, me, 'port', 1, 1);
    breakGun(w, me, 'starboard', 4, 1);
    wound(w, me, 'leak', 1);
    expect(mendOrder(me)).toEqual(['leak', 'gun']);
    run(w, WOUNDS.mendSeconds.leak + 1);
    run(w, WOUNDS.mendSeconds.gun - 2);
    expect(me.gunsOut).toHaveLength(2);
    run(w, 2);
    expect(me.gunsOut).toEqual([{ side: 'starboard', gun: 4 }]);
    expect(me.gunReload!.port![1]).toBeGreaterThan(5);
    expect(w.events).toContainEqual(expect.objectContaining({ type: 'wound', kind: 'gun', stage: 'mended', side: 'port' }));
    run(w, WOUNDS.mendSeconds.gun + 1);
    expect(me.gunsOut).toBeUndefined();
    expect(me.wounds).toBeUndefined();
  });

  it('the captain may put the guns of one side first', () => {
    const { w, me } = sea();
    breakGun(w, me, 'port', 1, 1);
    breakGun(w, me, 'starboard', 4, 1);
    wound(w, me, 'mast', 1);
    applyCommand(w, { type: 'mendFirst', shipId: me.id, wound: 'gun', side: 'starboard' });
    expect(mendOrder(me)[0]).toBe('gun');
    expect(me.gunsOut![0]).toEqual({ side: 'starboard', gun: 4 });
  });

  it('a torn fore sail turns worse; a new ship is whole; a save without the field too', () => {
    const { w, me } = sea();
    expect(wholeGuns(me, 'port', 6)).toHaveLength(6);
    wound(w, me, 'jib', 1);
    expect(rudderFactor(me)).toBeCloseTo(WOUNDS.jibTurn);
    breakGun(w, me, 'port', 1, 1);
    refitShip(me);
    expect(me.gunsOut).toBeUndefined();
    expect(rudderFactor(me)).toBe(1);
  });
});
