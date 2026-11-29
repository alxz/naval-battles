import { describe, expect, it } from 'vitest';
import mapPicture from '../data/mapPicture.json';
import mapJson from '../data/map.json';
import { barrelAngle, houseOf, ownerFlag, ROOFS, townBox } from './portTown';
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
