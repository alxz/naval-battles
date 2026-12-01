// M3 step 6c: the water grid and the way round the land (sim/path.ts).
import { describe, expect, it } from 'vitest';
import { buildWaterGrid, coarseGridFor, COARSE_FROM_M, findRoute, isOpenAt, lineIsOpen, planRoute, routeClearanceM, waterGridFor, waterPieces } from './path';
import { touchesLand } from './land';
import { SHIP_CLASSES } from './data';
import type { Island } from './types';

const square = (name: string, x0: number, y0: number, x1: number, y1: number): Island => ({
  name,
  points: [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ],
});

// A sea 1000 x 1000 m closed by a frame, with a wall in the middle from the north edge down to y = 200.
const frame = [square('N', -500, -500, 500, -480), square('S', -500, 480, 500, 500), square('W', -500, -500, -480, 500), square('E', 480, -500, 500, 500)];
const wall = square('wall', -20, -500, 20, 200);
const sea = [...frame, wall];

describe('buildWaterGrid', () => {
  const g = buildWaterGrid(sea, 10, 16);
  it('land and the water within the clearance are closed; open sea is open', () => {
    expect(isOpenAt(g, 0, 0)).toBe(false); // on the wall
    expect(isOpenAt(g, 25, 0)).toBe(false); // 5 m from the wall: too close
    expect(isOpenAt(g, 60, 0)).toBe(true);
    expect(isOpenAt(g, 0, 300)).toBe(true); // south of the wall's end
    expect(isOpenAt(g, 5000, 0)).toBe(false); // off the grid (beyond the sea)
  });
  it('a straight line across the wall is blocked, one south of it is open; the ends can be skipped', () => {
    expect(lineIsOpen(g, { x: -200, y: 0 }, { x: 200, y: 0 })).toBe(false);
    expect(lineIsOpen(g, { x: -200, y: 350 }, { x: 200, y: 350 })).toBe(true);
    expect(lineIsOpen(g, { x: 25, y: 0 }, { x: 200, y: 0 })).toBe(false);
    expect(lineIsOpen(g, { x: 25, y: 0 }, { x: 200, y: 0 }, 20)).toBe(true); // the start (close to the wall) is not checked
  });
});

describe('findRoute', () => {
  const g = buildWaterGrid(sea, 10, 16);
  it('goes round the end of the wall, every leg on open water, and ends at the goal', () => {
    const from = { x: -200, y: 0 };
    const to = { x: 200, y: 0 };
    const route = findRoute(g, from, to);
    expect(route).not.toBeNull();
    const legs = [from, ...route!];
    for (let i = 1; i < legs.length; i++) expect(lineIsOpen(g, legs[i - 1]!, legs[i]!, 10)).toBe(true);
    expect(Math.max(...route!.map((p) => p.y))).toBeGreaterThan(200); // it passed south of the wall's end
    const last = route![route!.length - 1]!;
    expect(Math.hypot(last.x - to.x, last.y - to.y)).toBeLessThan(10);
    expect(route!.length).toBeLessThan(6); // pulled tight: a few legs, not one per cell
  });
  it('no way through: null', () => {
    const closed = [...frame, square('full wall', -20, -500, 20, 500)];
    expect(findRoute(buildWaterGrid(closed, 10, 16), { x: -200, y: 0 }, { x: 200, y: 0 })).toBeNull();
  });
});

describe('planRoute (M3b: long trips on the coarse grid, short ones on the fine grid)', () => {
  const longWall = [square('long wall', -30, -1900, 30, 600)];
  it('a long trip goes round a wall and every leg stays clear of the land', () => {
    const from = { x: -1500, y: 0 };
    const to = { x: 1500, y: 0 };
    expect(Math.hypot(to.x - from.x, to.y - from.y)).toBeGreaterThan(COARSE_FROM_M);
    const route = planRoute(longWall, from, to);
    expect(route).not.toBeNull();
    expect(Math.max(...route!.map((p) => p.y))).toBeGreaterThan(600); // south of the wall's end
    const last = route![route!.length - 1]!;
    expect(Math.hypot(last.x - to.x, last.y - to.y)).toBeLessThan(45);
    const sloop = SHIP_CLASSES['sloop']!;
    for (const p of route!) expect(touchesLand({ x: p.x, y: p.y, headingRad: 0 } as never, sloop, longWall)).toBe(false);
  });
  it('a short trip in open water is a straight line', () => {
    const route = planRoute([], { x: 0, y: 0 }, { x: 300, y: 0 });
    expect(route).not.toBeNull();
    expect(route!.length).toBeLessThanOrEqual(2);
  });
});

describe('planRoute from a harbour (review 28 Nov: the coarse way starts on the open sea, the first leg is planned on the fine grid)', () => {
  // A harbour of 300 x 300 m with a mouth of 100 m to the south: too narrow for the coarse grid (64 m from each shore).
  const harbour = [
    square('north wall', -210, -210, 210, -150),
    square('west wall', -210, -150, -150, 210),
    square('east wall', 150, -150, 210, 210),
    square('south-west wall', -210, 150, -50, 210),
    square('south-east wall', 50, 150, 210, 210),
  ];
  it('the inside of the harbour is a pocket on the coarse grid, apart from the open sea', () => {
    const g = coarseGridFor(harbour);
    const { piece, sea } = waterPieces(g);
    const at = (x: number, y: number): number => piece[Math.floor((y - g.minY) / g.cellM) * g.cols + Math.floor((x - g.minX) / g.cellM)]!;
    expect(at(1500, 0)).toBe(sea);
    expect(at(0, 0)).not.toBe(sea);
  });
  it('a long trip out of the harbour leaves by the mouth, and no leg crosses the walls', () => {
    const from = { x: 0, y: 0 };
    const to = { x: 2500, y: 0 };
    const route = planRoute(harbour, from, to);
    expect(route).not.toBeNull();
    const fine = waterGridFor(harbour);
    let at = from;
    for (const p of route!) {
      expect(lineIsOpen(fine, at, p, 20)).toBe(true);
      at = p;
    }
    expect(route!.some((p) => p.y > 210)).toBe(true); // out through the mouth, south of the walls
    expect(Math.hypot(at.x - to.x, at.y - to.y)).toBeLessThan(45);
  });
  it('a small harbour (no coarse cell inside): the start is not moved over the wall', () => {
    const small = [
      square('north wall', -120, -120, 120, -60),
      square('west wall', -120, -60, -60, 120),
      square('east wall', 60, -60, 120, 120),
      square('south-west wall', -120, 60, -40, 120),
      square('south-east wall', 40, 60, 120, 120),
    ];
    const from = { x: 0, y: -20 };
    const old = findRoute(coarseGridFor(small), from, { x: 2500, y: -600 }, 80000);
    expect(old && lineIsOpen(waterGridFor(small), from, old[0]!, 20)).toBe(false); // the bug of 28 Nov: straight over the north wall
    const route = planRoute(small, from, { x: 2500, y: -600 });
    expect(route).not.toBeNull();
    const fine = waterGridFor(small);
    let at = from;
    for (const p of route!) {
      expect(lineIsOpen(fine, at, p, 20)).toBe(true);
      at = p;
    }
  });
  it('a long trip into the harbour ends inside it', () => {
    const route = planRoute(harbour, { x: -2500, y: 600 }, { x: 0, y: 0 });
    expect(route).not.toBeNull();
    const last = route![route!.length - 1]!;
    expect(Math.hypot(last.x, last.y)).toBeLessThan(45);
  });
});

describe('room to the shore by ship size (M3b 3e)', () => {
  it('a hull keeps its reach (half the diagonal, steps of 5 m) and never less than the default 16 m', () => {
    expect(routeClearanceM(36, 12)).toBe(20); // sloop, reach 19
    expect(routeClearanceM(84, 21.6)).toBe(45); // frigate, reach 43
    expect(routeClearanceM(10, 4)).toBe(16);
    // M3b 3j: rounded up, so the room is never less than the reach (a fluyt: reach 32.5 m)
    expect(routeClearanceM(62.4, 18)).toBe(35);
    for (const c of Object.values(SHIP_CLASSES)) expect(routeClearanceM(c.length, c.beam)).toBeGreaterThanOrEqual(Math.hypot(c.length, c.beam) / 2);
  });

  it('every room has its own grid, made once', () => {
    expect(waterGridFor(sea, 45)).toBe(waterGridFor(sea, 45));
    expect(waterGridFor(sea, 45)).not.toBe(waterGridFor(sea));
  });

  it('a big ship plans a way with more room to the wall than a small one', () => {
    const from = { x: -300, y: 250 };
    const to = { x: 300, y: 250 };
    const small = planRoute(sea, from, to, 20, 16)!;
    const big = planRoute(sea, from, to, 20, 45)!;
    const nearest = (way: { x: number; y: number }[]): number => Math.min(...way.map((p) => Math.hypot(Math.max(0, Math.abs(p.x) - 20), Math.max(0, p.y - 200))));
    expect(nearest(big)).toBeGreaterThanOrEqual(nearest(small));
    expect(nearest(big)).toBeGreaterThanOrEqual(40);
  });
});
