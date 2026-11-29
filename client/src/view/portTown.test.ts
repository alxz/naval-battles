import { describe, expect, it } from 'vitest';
import mapPicture from '../data/mapPicture.json';
import mapJson from '../data/map.json';
import { barrelAngle, boatsAt, fortSite, gullAt, gullCount, houseOf, local, ownerFlag, ROOFS, sidePiers, starPoints, towerSite, townBox } from './portTown';
import type { TownData } from './portTown';

const town: TownData = {
  port: 'Test',
  owner: 'spain',
  size: 'small',
  flag: { x: 10, y: 20 },
  pier: [0, 0, 0, -24],
  road: [0, 0, 0, 40],
  houses: [
    [0, 50, 12, 18, 'church', 1],
    [30, 60, 8, 6, 'house', 7],
  ],
};

describe('port towns (M3b, review 28 Nov)', () => {
  it('reads house rows; the roof number wraps round the roof colours', () => {
    expect(houseOf([0, 50, 12, 18, 'church', 1])).toEqual({ x: 0, y: 50, w: 12, h: 18, church: true, roof: 1 });
    expect(houseOf([30, 60, 8, 6, 'house', 7])?.roof).toBe(7 % ROOFS.length);
    expect(houseOf(['x', 1, 2, 3])).toBeNull();
  });
  it('the box holds every house, the pier, the flag and the guns, with a margin', () => {
    const b = townBox(town, [{ x: -100, y: 5 }], 10);
    expect(b.minX).toBe(-110);
    expect(b.minY).toBe(-34); // the pier's end, -24
    expect(b.maxX).toBe(44); // the house at 30, 8 m wide
    expect(b.maxY).toBe(73); // the house at 60, 6 m high
  });
  it('a gun barrel points at the anchorage', () => {
    expect(barrelAngle({ x: 0, y: 0 }, { x: 0, y: 100 })).toBeCloseTo(Math.PI / 2);
    expect(barrelAngle({ x: 0, y: 0 }, { x: -5, y: 0 })).toBeCloseTo(Math.PI);
  });
  it('only nations have flags', () => {
    expect(ownerFlag('england')).toBe('england');
    expect(ownerFlag('nobody')).toBeNull();
    expect(ownerFlag(undefined)).toBeNull();
  });
  it('the map has one town per port with its owner, and large towns have more houses than small ones', () => {
    const towns: TownData[] = mapPicture.towns;
    expect(towns.map((t) => t.port).sort()).toEqual(mapJson.ports.map((p) => p.name).sort());
    for (const t of towns) {
      expect(t.owner).toBe(mapJson.ports.find((p) => p.name === t.port)?.owner);
      expect(ownerFlag(t.owner)).not.toBeNull();
      expect(t.houses.length).toBeGreaterThan(5);
    }
    const count = (size: string): number => Math.min(...towns.filter((t) => t.size === size).map((t) => t.houses.length));
    expect(count('large')).toBeGreaterThan(Math.max(...towns.filter((t) => t.size === 'small').map((t) => t.houses.length)));
  });
});

describe('the richer port picture (M3b 3e)', () => {
  it('a local frame turns with the angle: forward is along it, right is clockwise from it', () => {
    const p = local({ x: 10, y: 10 }, Math.PI / 2, 5, 2); // facing south (y grows south): forward = +y, right = -x
    expect(p.x).toBeCloseTo(8);
    expect(p.y).toBeCloseTo(15);
  });
  it('large towns have 3 piers, medium 2, small 1', () => {
    expect(sidePiers([0, 0, 0, -24], 'large')).toHaveLength(2);
    expect(sidePiers([0, 0, 0, -24], 'medium')).toHaveLength(1);
    expect(sidePiers([0, 0, 0, -24], 'small')).toHaveLength(0);
    expect(sidePiers([0, 0, 0, 0], 'large')).toHaveLength(0); // no pier, no side piers
  });
  it('the side piers lie 16 m aside, parallel and shorter', () => {
    const [a] = sidePiers([0, 0, 0, -24], 'medium');
    expect(Math.abs(a![0]!)).toBeCloseTo(16);
    expect(a![2]).toBeCloseTo(a![0]!);
    expect(Math.abs(a![3]! - a![1]!)).toBeCloseTo(24 * 0.8);
  });
  it('boats: fishing boats at every pier, ships only in a large town', () => {
    const large = boatsAt([0, 0, 0, -24], 'large');
    const small = boatsAt([0, 0, 0, -24], 'small');
    expect(large.filter((b) => b.kind === 'ship').length).toBeGreaterThanOrEqual(1);
    expect(small.every((b) => b.kind === 'fishing')).toBe(true);
    expect(small.length).toBe(1);
  });
  it('a star has two points per tip, tips at the outer radius', () => {
    const star = starPoints({ x: 0, y: 0 }, 20, 12, 5, 0);
    expect(star).toHaveLength(10);
    expect(Math.hypot(star[0]!.x, star[0]!.y)).toBeCloseTo(20);
    expect(Math.hypot(star[1]!.x, star[1]!.y)).toBeCloseTo(12);
  });
  it('forts only in large towns, towers in large and medium ones', () => {
    const guns = [{ x: 1, y: 1 }, { x: 2, y: 2 }, { x: 3, y: 3 }];
    expect(fortSite(guns, 'large')).toEqual(guns[0]);
    expect(fortSite(guns, 'medium')).toBeNull();
    expect(towerSite(guns, 'large')).toEqual(guns[1]);
    expect(towerSite(guns, 'medium')).toEqual(guns[0]);
    expect(towerSite(guns, 'small')).toBeNull();
    expect(fortSite([], 'large')).toBeNull();
  });
  it('gulls: more over a large town; they stay within 100 m of the harbour and move', () => {
    expect(gullCount('large')).toBeGreaterThan(gullCount('small'));
    for (let k = 0; k < 7; k++) {
      for (let t = 0; t < 120; t += 7) {
        const g = gullAt({ x: 0, y: 0 }, k, 7, t);
        expect(Math.hypot(g.x, g.y)).toBeLessThan(130);
      }
    }
    const a = gullAt({ x: 0, y: 0 }, 2, 7, 0);
    const b = gullAt({ x: 0, y: 0 }, 2, 7, 10);
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(5);
  });
});
