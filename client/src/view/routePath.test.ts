import { describe, expect, it } from 'vitest';
import { clipPolyline, routePolyline } from './routePath';

describe('HC-3: the route line in the game window', () => {
  const ship = { x: 0, y: 0 };
  it('has no line without a route or for a course by a click', () => {
    expect(routePolyline(ship, undefined)).toEqual([]);
    expect(routePolyline(ship, { points: [] })).toEqual([]);
  });
  it('goes straight to the next point when there is no plan, then on through the later points', () => {
    const line = routePolyline(ship, { points: [{ x: 100, y: 0 }, { x: 100, y: 100 }] });
    expect(line).toEqual([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }]);
  });
  it('uses the turning points planned for the next point, and those between later points', () => {
    const line = routePolyline(ship, {
      points: [{ x: 100, y: 0 }, { x: 200, y: 0 }],
      legs: [{ x: 50, y: 40 }, { x: 100, y: 0 }],
      legsFor: { x: 100, y: 0 },
      later: [[{ x: 150, y: -30 }]],
    });
    expect(line).toEqual([{ x: 0, y: 0 }, { x: 50, y: 40 }, { x: 100, y: 0 }, { x: 150, y: -30 }, { x: 200, y: 0 }]);
  });
  it('ignores turning points planned for another point (the route was edited)', () => {
    const line = routePolyline(ship, { points: [{ x: 10, y: 10 }], legs: [{ x: 5, y: 5 }, { x: 99, y: 99 }], legsFor: { x: 99, y: 99 } });
    expect(line).toEqual([{ x: 0, y: 0 }, { x: 10, y: 10 }]);
  });
  it('clips the line to a length', () => {
    const cut = clipPolyline([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }], 150);
    expect(cut).toEqual([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }]);
    expect(clipPolyline([{ x: 0, y: 0 }, { x: 10, y: 0 }], 150)).toEqual([{ x: 0, y: 0 }, { x: 10, y: 0 }]);
  });
});
