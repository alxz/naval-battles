import { describe, expect, it } from 'vitest';
import type { Island, ShipState } from '../sim/types';
import { boxesOverlap, chartFit, discover, forget, fromChart, isKnown, movePoint, newChart, placeLabel, pointAt, putBack, toChart, updateSightings, viewFrame } from './chart';

const square = (name: string, x: number, y: number, kind?: string): Island => ({
  name,
  kind,
  points: [{ x, y }, { x: x + 100, y }, { x: x + 100, y: y + 100 }, { x, y: y + 100 }],
});
const view = { minX: 0, minY: 0, maxX: 600, maxY: 400 };

function ship(id: number, x: number, y: number, sunk = false): ShipState {
  return {
    id, shipClass: 'sloop', x, y, headingRad: 1, speed: 0, rudder: 0, sailLevel: 0,
    aground: false, elevationDeg: 5, reloadPort: 0, reloadStarboard: 0, hull: 220, sunk, battleSkill: 4, team: id === 1 ? 0 : 1, repairing: false,
  };
}

describe('discover', () => {
  it('adds islands on the screen, once; the reef is always known', () => {
    const chart = newChart();
    const near = square('Near', 550, 350); // its corner reaches into the view
    const far = square('Far', 2000, 2000);
    const reef = square('North reef', 5000, 5000, 'reef');
    discover(chart, [near, far, reef], view);
    discover(chart, [near, far, reef], view);
    expect(chart.known).toEqual(['Near']);
    expect(isKnown(chart, near)).toBe(true);
    expect(isKnown(chart, far)).toBe(false);
    expect(isKnown(chart, reef)).toBe(true);
  });
});

describe('updateSightings: flags and friends (M4c-2)', () => {
  it('keeps the flag seen while the ship is in sight, and the last flag when it is out of sight', () => {
    const chart = newChart();
    const s = ship(2, 100, 100);
    updateSightings(chart, [s], view, () => true, undefined, () => 'spain');
    expect(chart.sightings[0]!.nation).toBe('spain');
    updateSightings(chart, [s], view, () => false, undefined, () => 'england');
    expect(chart.sightings[0]!.nation).toBe('spain'); // out of sight: nothing new is seen
    updateSightings(chart, [s], view, () => true, undefined, () => undefined); // in sight, flag too far to read: the old one stays
    expect(chart.sightings[0]!.nation).toBe('spain');
  });
  it('a friend of your team is marked friend; a prize is marked prize too', () => {
    const chart = newChart();
    const mate = ship(2, 100, 100);
    mate.team = 0;
    const prize = ship(3, 200, 100);
    prize.team = 0;
    prize.prizeOf = { captorId: 1, seconds: 0, valueGold: 1, team: 1 };
    updateSightings(chart, [mate, prize], view, () => false, 0);
    expect(chart.sightings.map((x) => [x.friend, x.prize ?? false])).toEqual([[true, false], [true, true]]);
  });
});

describe('updateSightings', () => {
  it('follows a ship on the screen; keeps the last place, pale, when it leaves', () => {
    const chart = newChart();
    updateSightings(chart, [ship(2, 100, 100)], view);
    expect(chart.sightings).toEqual([{ shipId: 2, shipClass: 'sloop', x: 100, y: 100, headingRad: 1, inSight: true, sunk: false }]);
    updateSightings(chart, [ship(2, 300, 200)], view);
    expect(chart.sightings[0]).toMatchObject({ x: 300, y: 200, inSight: true });
    updateSightings(chart, [ship(2, 900, 200)], view); // sailed off the screen
    expect(chart.sightings[0]).toMatchObject({ x: 300, y: 200, inSight: false });
  });

  it('M4e-5b: your own prize (your team) is a friend: marked green and followed even out of sight', () => {
    const chart = newChart();
    const prize = ship(2, 5000, 5000);
    prize.team = 0;
    updateSightings(chart, [prize], view, undefined, 0);
    expect(chart.sightings[0]).toMatchObject({ x: 5000, y: 5000, inSight: false, friend: true });
    prize.team = 1; // sold: a stranger again, the mark stays where it was last seen
    prize.x = 6000;
    updateSightings(chart, [prize], view, undefined, 0);
    expect(chart.sightings[0]).toMatchObject({ x: 5000, inSight: false });
    expect(chart.sightings[0]!.friend).toBeUndefined();
  });

  it('a ship never seen has no mark', () => {
    const chart = newChart();
    updateSightings(chart, [ship(3, 5000, 5000)], view);
    expect(chart.sightings).toEqual([]);
  });
});

describe('chartFit and toChart', () => {
  const world = { minX: -3000, maxX: 3000, minY: -2000, maxY: 2000, reefWidth: 60 };
  it('fits the sea into the panel, keeps its shape and centres it', () => {
    const fit = chartFit(world, { x: 10, y: 10, w: 600, h: 300 }); // the panel is wider than the sea needs
    expect(fit.scale).toBeCloseTo(300 / 4000, 6);
    expect(toChart(fit, world, { x: 0, y: 0 })).toEqual({ x: 310, y: 160 }); // the middle of the sea = the middle of the panel
    const nw = toChart(fit, world, { x: -3000, y: -2000 });
    expect(nw.y).toBeCloseTo(10, 6);
    expect(nw.x).toBeCloseTo(310 - 3000 * fit.scale, 6);
  });
  it('fromChart turns a point back into the sea and stays inside it (M3 step 7c)', () => {
    const fit = chartFit(world, { x: 10, y: 10, w: 600, h: 300 });
    const p = fromChart(fit, world, toChart(fit, world, { x: 1234, y: -567 }));
    expect(p.x).toBeCloseTo(1234, 6);
    expect(p.y).toBeCloseTo(-567, 6);
    expect(fromChart(fit, world, { x: 0, y: 1000 })).toEqual({ x: -3000, y: 2000 });
  });
});

describe('viewFrame (M3 step 4b)', () => {
  const world = { minX: -3000, maxX: 3000, minY: -2000, maxY: 2000, reefWidth: 60 };
  const fit = chartFit(world, { x: 0, y: 0, w: 120, h: 80 }); // 0.02 px per metre

  it('the camera view as a box on the map', () => {
    expect(viewFrame(fit, world, { x: 0, y: 0 }, 500, 300)).toEqual({ x: 50, y: 34, w: 20, h: 12 });
  });

  it('clipped at the edge of the sea, never smaller than 2 x 2', () => {
    expect(viewFrame(fit, world, { x: -3000, y: -2000 }, 500, 300)).toEqual({ x: 0, y: 0, w: 10, h: 6 });
    expect(viewFrame(fit, world, { x: 0, y: 0 }, 10, 10)).toMatchObject({ w: 2, h: 2 });
  });
});

describe('forget', () => {
  it('drops the marks of the given ships and keeps the rest', () => {
    const chart = newChart();
    updateSightings(chart, [ship(2, 100, 100, true), ship(3, 200, 200)], view);
    forget(chart, [2]);
    expect(chart.sightings.map((x) => x.shipId)).toEqual([3]);
    forget(chart, []);
    expect(chart.sightings).toHaveLength(1);
  });

  it('M4b step 3: with a "seen" rule of its own, a ship far off the screen can still be in sight', () => {
    const chart = newChart();
    updateSightings(chart, [ship(2, 9000, 9000)], view, () => true);
    expect(chart.sightings[0]!.inSight).toBe(true);
    updateSightings(chart, [ship(2, 9100, 9000)], view, () => false);
    expect(chart.sightings[0]!.inSight).toBe(false);
    expect(chart.sightings[0]!.x).toBe(9000); // the old mark stays where it was last seen
  });
});

describe('route editing (D73)', () => {
  const pts = [
    { x: 10, y: 10 },
    { x: 60, y: 10 },
    { x: 64, y: 12 },
  ];
  it('pointAt finds the nearest point within the radius', () => {
    expect(pointAt(pts, { x: 12, y: 11 }, 12)).toBe(0);
    expect(pointAt(pts, { x: 63, y: 11 }, 12)).toBe(2); // 60 and 64 are both near: the closer wins
  });
  it('pointAt gives -1 when nothing is near, or there are no points', () => {
    expect(pointAt(pts, { x: 30, y: 40 }, 12)).toBe(-1);
    expect(pointAt([], { x: 0, y: 0 }, 12)).toBe(-1);
  });
  it('movePoint moves one point and leaves the others and the input alone', () => {
    const moved = movePoint(pts, 1, { x: 5, y: 6 });
    expect(moved[1]).toEqual({ x: 5, y: 6 });
    expect(moved[0]).toEqual(pts[0]);
    expect(pts[1]).toEqual({ x: 60, y: 10 });
    expect(movePoint(pts, 7, { x: 1, y: 1 })).toEqual(pts);
  });
});

describe('label placing (M3b 3d)', () => {
  it('boxes that touch or overlap are found; boxes with air between are not', () => {
    expect(boxesOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 })).toBe(true);
    expect(boxesOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 11, y: 0, w: 10, h: 10 }, 0)).toBe(false);
    expect(boxesOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 })).toBe(true); // within the 1 px gap
  });

  it('takes the first free place and remembers it', () => {
    const placed = [{ x: 0, y: 0, w: 50, h: 8 }];
    const a = placeLabel(placed, 40, 8, [{ x: 10, y: 0 }, { x: 10, y: 20 }]);
    expect(a).toEqual({ x: 10, y: 20, w: 40, h: 8 });
    // the same label again: both places are now taken
    expect(placeLabel(placed, 40, 8, [{ x: 10, y: 0 }, { x: 10, y: 20 }])).toBeNull();
    expect(placed).toHaveLength(2);
  });

  it('force puts the label on the first place even when taken', () => {
    const placed = [{ x: 0, y: 0, w: 50, h: 8 }];
    expect(placeLabel(placed, 40, 8, [{ x: 10, y: 0 }], true)).toEqual({ x: 10, y: 0, w: 40, h: 8 });
  });
});

import { centreKeeping, CHART_ZOOMS, clipPolygon, clipSegment, insideRect, stepChartZoom, zoomedFit } from './chart';

describe('chart zoom (M4d-3)', () => {
  const world = { minX: 0, minY: 0, maxX: 6000, maxY: 4000, reefWidth: 0 };
  const panel = { x: 10, y: 10, w: 600, h: 400 };
  const base = chartFit(world, panel);

  it('steps stay inside the list', () => {
    expect(CHART_ZOOMS[0]).toBe(1);
    expect(stepChartZoom(0, -1)).toBe(0);
    expect(stepChartZoom(CHART_ZOOMS.length - 1, 1)).toBe(CHART_ZOOMS.length - 1);
    expect(stepChartZoom(1, 1)).toBe(2);
  });

  it('zoom 1 is the whole sea in the panel', () => {
    const f = zoomedFit(base, world, panel, 1, { x: 100, y: 100 });
    expect(f.scale).toBeCloseTo(base.scale);
    expect(f.x).toBeCloseTo(base.x);
    expect(f.y).toBeCloseTo(base.y);
  });

  it('zoomed in: the centre is in the middle of the panel, and no gap shows at the edges', () => {
    const f = zoomedFit(base, world, panel, 2, { x: 3000, y: 2000 });
    const c = toChart(f, world, { x: 3000, y: 2000 });
    expect(c.x).toBeCloseTo(310);
    expect(c.y).toBeCloseTo(210);
    const corner = zoomedFit(base, world, panel, 4, { x: 0, y: 0 }); // the centre in a corner: held back so the sea fills the panel
    expect(toChart(corner, world, { x: 0, y: 0 }).x).toBeCloseTo(panel.x);
    expect(toChart(corner, world, { x: 0, y: 0 }).y).toBeCloseTo(panel.y);
    const far = zoomedFit(base, world, panel, 4, { x: 6000, y: 4000 });
    expect(toChart(far, world, { x: 6000, y: 4000 }).x).toBeCloseTo(panel.x + panel.w);
  });

  it('keeps the place under the fingers while zooming', () => {
    const f1 = zoomedFit(base, world, panel, 1, { x: 3000, y: 2000 });
    const at = { x: 500, y: 100 };
    const sea = fromChart(f1, world, at);
    const scale2 = base.scale * 2;
    const centre = centreKeeping(sea, at, panel, scale2);
    const f2 = zoomedFit(base, world, panel, 2, centre);
    const back = toChart(f2, world, sea);
    expect(back.x).toBeCloseTo(at.x, 0);
    expect(back.y).toBeCloseTo(at.y, 0);
  });

  it('clips segments and polygons to the panel', () => {
    const r = { x: 0, y: 0, w: 100, h: 100 };
    expect(clipSegment({ x: -50, y: 50 }, { x: 150, y: 50 }, r)).toEqual([{ x: 0, y: 50 }, { x: 100, y: 50 }]);
    expect(clipSegment({ x: -50, y: -50 }, { x: -10, y: 200 }, r)).toBeNull();
    const poly = clipPolygon([{ x: -50, y: -50 }, { x: 50, y: -50 }, { x: 50, y: 50 }, { x: -50, y: 50 }], r);
    const xs = poly.map((p) => p.x);
    const ys = poly.map((p) => p.y);
    expect(Math.min(...xs)).toBe(0);
    expect(Math.max(...xs)).toBe(50);
    expect(Math.min(...ys)).toBe(0);
    expect(clipPolygon([{ x: 200, y: 200 }, { x: 300, y: 200 }, { x: 300, y: 300 }], r)).toEqual([]);
  });

  it('knows what is inside', () => {
    const r = { x: 0, y: 0, w: 100, h: 100 };
    expect(insideRect({ x: 50, y: 50 }, r)).toBe(true);
    expect(insideRect({ x: 2, y: 50 }, r, 5)).toBe(false);
    expect(insideRect({ x: 150, y: 50 }, r)).toBe(false);
  });
});

describe('AUD-1a: the chart of a kept battle', () => {
  it('takes back the islands that were found, only those of this sea, each once', () => {
    const sea = [square('Big', 0, 0, 'big'), square('Small', 200, 200, 'small'), square('Other', 400, 200, 'small')];
    const chart = newChart(sea);
    const small = sea[1]!;
    const before = [...chart.known];
    putBack(chart, sea, [small.name, small.name, before[0], 'ATLANTIS', 7]);
    expect(chart.known).toEqual([...before, small.name]);
    putBack(chart, sea, undefined); // an older save
    expect(chart.known).toHaveLength(before.length + 1);
  });
});
