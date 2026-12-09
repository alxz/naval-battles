import { describe, expect, it } from 'vitest';
import { createWorld } from './world';
import { inTruce, startTruce, truceSecondsLeft } from './truce';
import { orderBroadside } from './guns';
import { stepWorld } from './step';

describe('truce after a boarding (M4f-2)', () => {
  it('holds for its seconds, for the pair only, in either order', () => {
    const w = createWorld(5, 2);
    expect(inTruce(w, 0, 1)).toBe(false);
    startTruce(w, 0, 1, 15);
    expect(inTruce(w, 0, 1)).toBe(true);
    expect(inTruce(w, 1, 0)).toBe(true);
    expect(inTruce(w, 0, 2)).toBe(false);
    expect(truceSecondsLeft(w, 0, 1)).toBeCloseTo(15, 1);
  });

  it('ends after the seconds and is dropped from the world', () => {
    const w = createWorld(5, 2);
    startTruce(w, 0, 1, 15);
    w.tick += 15 * 30 + 1;
    expect(inTruce(w, 0, 1)).toBe(false);
    expect(w.truces).toBeUndefined();
  });

  it('a second start only lengthens the same pair', () => {
    const w = createWorld(5, 2);
    startTruce(w, 0, 1, 5);
    startTruce(w, 1, 0, 15);
    expect(w.truces).toHaveLength(1);
    expect(truceSecondsLeft(w, 0, 1)).toBeCloseTo(15, 1);
  });
});

describe('truce in the guns (M4f-2)', () => {
  // Two sloops 60 m apart; ship 1 fires its starboard broadside at ship 2 and the balls fly for 4 s.
  function broadsideHits(truce: boolean): number {
    const w = createWorld(7, 1);
    w.ships = w.ships.slice(0, 1);
    const a = w.ships[0]!;
    const b = { ...a, id: 2, x: a.x, y: a.y + 60, team: 1 };
    a.headingRad = 0;
    a.elevationDeg = 2;
    a.speed = 0;
    b.speed = 0;
    w.ships.push(b);
    w.bots = [];
    if (truce) startTruce(w, a.id, b.id, 30);
    let hits = 0;
    for (let i = 0; i < 4 * 30; i++) {
      if (i === 0) orderBroadside(w, a, 'starboard', 1 / 30);
      stepWorld(w, 1 / 30, { speedScale: 1, windDrift: false });
      hits += w.events.filter((e) => e.type === 'hit' && e.shipId === b.id).length;
    }
    return hits;
  }

  it('hits without a truce and none with one', () => {
    expect(broadsideHits(false)).toBeGreaterThan(0);
    expect(broadsideHits(true)).toBe(0);
  });
});

describe('truce and hulls (M4c-5c)', () => {
  // Two sloops overlapping, one driving into the other: with a truce nobody loses hull, without one both do.
  function hullLost(truce: boolean): number {
    const w = createWorld(7, 1);
    w.ships = w.ships.slice(0, 1);
    const a = w.ships[0]!;
    const b = { ...a, id: 2, x: a.x, y: a.y + 6, team: 1 };
    a.headingRad = Math.PI / 2;
    a.speed = 5;
    b.headingRad = Math.PI / 2;
    b.speed = 0;
    w.ships.push(b);
    w.bots = [];
    const before = a.hull + b.hull;
    if (truce) startTruce(w, a.id, b.id, 30);
    for (let i = 0; i < 60; i++) stepWorld(w, 1 / 30, { speedScale: 1, windDrift: false });
    return before - (a.hull + b.hull);
  }
  it('hulls that meet during the truce lose nothing; without it they do', () => {
    expect(hullLost(false)).toBeGreaterThan(0);
    expect(hullLost(true)).toBe(0);
  });
});

describe('truce and boarding (M4g-2)', () => {
  it('no new boarding of the same pair during the pause', async () => {
    const { canBoard } = await import('./boarding');
    const w = createWorld(1, 1);
    const [a, b] = [w.ships[0]!, w.ships[1]!];
    a.x = 0; a.y = 0; b.x = 30; b.y = 0; a.speed = 0; b.speed = 0; a.team = 0; b.team = 1;
    a.headingRad = 0; b.headingRad = 0;
    const before = canBoard(w, a, b);
    startTruce(w, a.id, b.id, 30);
    expect(canBoard(w, a, b)).toBe(false);
    expect(canBoard(w, b, a)).toBe(false);
    expect(before).toBe(true);
  });
});
