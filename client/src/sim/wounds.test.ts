// ST-2: fire, leak, rudder, mast: what they do, who mends what first, and who has won when a ship goes down by them.
import { describe, expect, it } from 'vitest';
import { applyCommand } from './commands';
import { refitShip } from './condition';
import { SHIP_CLASSES, WOUNDS } from './data';
import { stepWorld, targetSpeed } from './step';
import type { ShipState, World, WoundKind } from './types';
import { createWorld } from './world';
import { mastFactor, mendOrder, mendSecondsLeft, rollWound, rudderFactor, stepWounds, wound, woundChances, WOUND_ORDER } from './wounds';

const F = SHIP_CLASSES['frigate']!;
function sea(): { w: World; me: ShipState } {
  const w = createWorld(3, 1);
  const me = w.ships[1]!;
  Object.assign(me, { shipClass: 'frigate', hull: F.hullPoints, crew: F.crew, sails: F.sailPoints });
  w.events = [];
  return { w, me };
}
const run = (w: World, seconds: number): void => {
  for (let i = 0; i < Math.round(seconds * 30); i++) stepWounds(w, 1 / 30);
};

describe('ST-2 wounds', () => {
  it('each place and shot leaves its own wounds', () => {
    expect(Object.keys(woundChances('hull', 'round', null, 'port'))).toEqual(['fire', 'leak']);
    expect(woundChances('hull', 'round', 'stern', 'stern').rudder).toBe(WOUNDS.chance.rudderStern);
    expect(woundChances('hull', 'round', 'bow', 'bow').rudder).toBeUndefined();
    expect(woundChances('hull', 'round', 'bow', 'bow').jib).toBe(WOUNDS.chance.jib); // BT-1
    expect(woundChances('hull', 'round', null, 'waterline').leak).toBeGreaterThan(5 * woundChances('hull', 'round', null, 'port').leak!);
    expect(woundChances('rigging', 'chain', null, null).mast).toBeGreaterThan(woundChances('rigging', 'round', null, null).mast!);
    expect(woundChances('hull', 'grape', 'stern', 'stern')).toEqual({});
  });

  it('the dice keep to the chances', () => {
    const { w, me } = sea();
    const n: Partial<Record<WoundKind, number>> = {};
    for (let i = 0; i < 6000; i++) {
      delete me.wounds;
      rollWound(w, me, 'hull', 'round', 'stern', 'waterline', 1);
      for (const k of WOUND_ORDER) if (me.wounds?.[k]) n[k] = (n[k] ?? 0) + 1;
    }
    expect(n.fire! / 6000).toBeCloseTo(WOUNDS.chance.fire, 1);
    expect(n.leak! / 6000).toBeCloseTo(WOUNDS.chance.leakWater, 1);
    expect(n.rudder! / 6000).toBeCloseTo(WOUNDS.chance.rudderStern, 1);
    expect(n.mast).toBeUndefined();
  });

  it('a hurt mast slows, a hurt rudder turns badly, both come back as they are mended', () => {
    const { w, me } = sea();
    const wind = { fromRad: -Math.PI / 2, strength: 1 };
    Object.assign(me, { sailLevel: 1, headingRad: 0 });
    const sound = targetSpeed(me, F, wind);
    wound(w, me, 'mast', 1);
    wound(w, me, 'rudder', 1);
    expect(targetSpeed(me, F, wind)).toBeCloseTo(sound * WOUNDS.mastSpeed);
    expect(rudderFactor(me)).toBeCloseTo(WOUNDS.rudderTurn);
    run(w, WOUNDS.mendSeconds.rudder / 2);
    expect(rudderFactor(me)).toBeGreaterThan(0.7);
    expect(mastFactor(me)).toBeCloseTo(WOUNDS.mastSpeed); // it waits its turn
    run(w, WOUNDS.mendSeconds.rudder + WOUNDS.mendSeconds.mast);
    expect(me.wounds).toBeUndefined();
    expect(w.events.filter((e) => e.type === 'wound' && e.stage === 'mended').length).toBe(2);
  });

  it('the usual order is fire, leak, rudder, mast; the captain may put another first, and that ends when it is mended', () => {
    const { w, me } = sea();
    for (const k of ['mast', 'leak', 'fire', 'rudder'] as const) wound(w, me, k, 1);
    expect(mendOrder(me)).toEqual(['fire', 'leak', 'rudder', 'mast']);
    applyCommand(w, { type: 'mendFirst', shipId: me.id, wound: 'rudder' });
    expect(mendOrder(me)).toEqual(['rudder', 'fire', 'leak', 'mast']);
    run(w, WOUNDS.mendSeconds.rudder + 1);
    expect(me.mendFirst).toBeUndefined();
    expect(mendOrder(me)[0]).toBe('fire');
    applyCommand(w, { type: 'mendFirst', shipId: me.id, wound: 'mast' });
    applyCommand(w, { type: 'mendFirst', shipId: me.id, wound: 'auto' });
    expect(mendOrder(me)[0]).toBe('fire');
    applyCommand(w, { type: 'mendFirst', shipId: me.id, wound: 'rudder' }); // nothing to mend there
    expect(me.mendFirst).toBeUndefined();
  });

  it('a fire that nobody fights grows; even a handful of men wins in the end; a full crew has it out in about ten seconds', () => {
    const a = sea();
    wound(a.w, a.me, 'mast', 1);
    wound(a.w, a.me, 'fire', 1);
    a.me.mendFirst = 'mast';
    run(a.w, 20);
    expect(a.me.wounds!.fire!).toBeCloseTo(WOUNDS.fireStart + 20 * WOUNDS.fireGrowsPerSecond, 2);
    const b = sea();
    wound(b.w, b.me, 'fire', 1);
    expect(mendSecondsLeft(b.me, 'fire')).toBeLessThan(13);
    b.me.crew = 5;
    expect(mendSecondsLeft(b.me, 'fire')).toBeLessThan(Infinity);
    run(b.w, 120);
    expect(b.me.wounds).toBeUndefined();
    expect(b.me.hull).toBeLessThan(F.hullPoints);
    expect(b.me.sails!).toBeLessThan(F.sailPoints);
  });

  it('she goes down by a leak: the win belongs to whoever made it', () => {
    const { w, me } = sea();
    me.hull = 1;
    wound(w, me, 'leak', 7);
    run(w, 3);
    expect(me.sunk).toBe(true);
    expect(w.events.find((e) => e.type === 'sunk')).toMatchObject({ shipId: me.id, byShipId: 7 });
    expect(w.events.some((e) => e.type === 'wound' && e.stage === 'sank' && e.kind === 'leak')).toBe(true);
  });

  it('while they board nothing burns and nothing is mended; a new ship has no wounds; the step runs them', () => {
    const { w, me } = sea();
    wound(w, me, 'fire', 1);
    w.boardings = [{ attackerId: 1, defenderId: me.id }] as unknown as NonNullable<World['boardings']>;
    run(w, 5);
    expect(me.wounds!.fire).toBe(WOUNDS.fireStart);
    delete w.boardings;
    stepWorld(w);
    expect(me.wounds!.fire).not.toBe(WOUNDS.fireStart);
    refitShip(me);
    expect(me.wounds).toBeUndefined();
    expect(me.woundedBy).toBeUndefined();
  });
});
