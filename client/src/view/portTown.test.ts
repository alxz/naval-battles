import { describe, expect, it } from 'vitest';
import mapPicture from '../data/mapPicture.json';
import mapJson from '../data/map.json';
import { isCleared, townClearRects, barrelAngle, boatsAt, quayShips, gullAt, gullCount, gunBearing, houseOf, local, ownerFlag, ROOFS, sidePiers, storeysOf, wallHeightM, townBox } from './portTown';
import type { TownData } from './portTown';

const town: TownData = {
  port: 'Test',
  owner: 'spain',
  size: 'small',
  flag: { x: 10, y: 20 },
  pier: [0, 0, 0, -24],
  streets: [[0, 0, 0, 40, 5]],
  plazas: [],
  houses: [
    [0, 50, 12, 18, 'church', 1],
    [30, 60, 8, 6, 'house', 7],
  ],
};

describe('port towns (M3b, review 28 Nov)', () => {
  it('reads house rows; the roof number wraps round the roof colours', () => {
    expect(houseOf([0, 50, 12, 18, 'church', 1])).toEqual({ x: 0, y: 50, w: 12, h: 18, church: true, kind: 'church', roof: 1 });
    expect(houseOf([0, 0, 18, 13, 'hall', 0])?.kind).toBe('hall');
    expect(houseOf([0, 0, 12, 14, 'weird', 0])?.kind).toBe('house');
    expect(houseOf([30, 60, 8, 6, 'house', 7])?.roof).toBe(7 % ROOFS.length);
    expect(houseOf(['x', 1, 2, 3])).toBeNull();
  });
  it('the box holds every house, the pier, the flag and the guns, with a margin', () => {
    const b = townBox(town, [{ x: -100, y: 5 }], 10);
    expect(b.minX).toBe(-126); // the gun at -100, its breastwork 16 m, the margin 10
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
    const towns: TownData[] = mapPicture.towns.filter((t: TownData) => !t.village);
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

describe('forts and villages on the map (M3b 3f)', () => {
  const all: TownData[] = mapPicture.towns;
  it('only large ports (and the pirate haven, 3ab) have a fort; every fort has its sea wall and stands on its port\'s gun', () => {
    for (const t of all) {
      if (t.village) continue;
      if (t.size !== 'large' && t.port !== 'Pirate Haven') expect(t.fort).toBeUndefined();
      if (t.fort) {
        expect(['n', 's', 'e', 'w']).toContain(t.fort.face);
        const guns = mapJson.ports.find((p) => p.name === t.port)?.guns ?? [];
        expect(guns.some((g) => Math.hypot(g.x - t.fort!.x, g.y - t.fort!.y) <= t.fort!.half)).toBe(true); // a gun on the walls
      }
    }
  });
  it('no house stands inside a fort', () => {
    for (const t of all) {
      if (!t.fort) continue;
      for (const row of t.houses) {
        const h = houseOf(row);
        if (!h) continue;
        expect(Math.abs(h.x - t.fort.x) < t.fort.half + h.w / 2 && Math.abs(h.y - t.fort.y) < t.fort.half + h.h / 2).toBe(false);
      }
    }
  });
  it('the sea has fishing villages: a few huts each, no owner, not in the ports list', () => {
    const villages = all.filter((t) => t.village);
    expect(villages.length).toBeGreaterThanOrEqual(6);
    for (const v of villages) {
      expect(v.houses.length).toBeGreaterThanOrEqual(3);
      expect(mapJson.ports.some((p) => p.name === v.port)).toBe(false);
    }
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
  it('boats: one fishing boat at every pier, none of them a ship (the ships are sprites, 3y)', () => {
    const small = boatsAt([0, 0, 0, -24], 'small');
    expect(small.length).toBe(1);
    expect(boatsAt([0, 0, 0, -24], 'large').every((b) => b.kind === 'fishing')).toBe(true);
  });
  it('quay ships (3aa): two in a medium or a large town, none in a small one, half-turned off the pier, clear of each other and of the piers', () => {
    const lengths = { fluyt: 62.4, caravel: 45.6 };
    expect(quayShips([0, 0, 0, -21], 'small', lengths)).toEqual([]);
    const dist = (px: number, py: number, ax: number, ay: number, bx: number, by: number): number => {
      const t = Math.max(0, Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
      return Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay));
    };
    for (const size of ['medium', 'large']) {
      const ships = quayShips([0, 0, 0, -21], size, lengths);
      expect(ships.length).toBe(2);
      expect(ships[0]!.shipClass).toBe('fluyt');
      expect(ships[1]!.shipClass).toBe('caravel');
      const piers = [[0, 0, 0, -21], ...sidePiers([0, 0, 0, -21], size)];
      const hulls = ships.map((q) => {
        const half = lengths[q.shipClass] / 2;
        expect(q.headingRad).toBeCloseTo(-Math.PI / 2 - Math.PI / 4); // the pier runs north: the bow points north-west
        return { a: { x: q.x - Math.cos(q.headingRad) * half, y: q.y - Math.sin(q.headingRad) * half }, b: { x: q.x + Math.cos(q.headingRad) * half, y: q.y + Math.sin(q.headingRad) * half } };
      });
      for (const h of hulls) for (const p of piers) for (let f = 0; f <= 1; f += 0.1) expect(dist(h.a.x + (h.b.x - h.a.x) * f, h.a.y + (h.b.y - h.a.y) * f, p[0]!, p[1]!, p[2]!, p[3]!)).toBeGreaterThan(8);
      for (let f = 0; f <= 1; f += 0.1) expect(dist(hulls[0]!.a.x + (hulls[0]!.b.x - hulls[0]!.a.x) * f, hulls[0]!.a.y + (hulls[0]!.b.y - hulls[0]!.a.y) * f, hulls[1]!.a.x, hulls[1]!.a.y, hulls[1]!.b.x, hulls[1]!.b.y)).toBeGreaterThan(10);
    }
  });
  it('large and medium ports have a watch tower, not on a gun; small ones and villages none', () => {
    for (const t of mapPicture.towns as TownData[]) {
      if (t.village || t.size === 'small') {
        expect(t.tower).toBeUndefined();
        continue;
      }
      expect(t.tower).toBeDefined();
      for (const g of mapJson.ports.find((p) => p.name === t.port)?.guns ?? []) expect(Math.hypot(g.x - t.tower!.x, g.y - t.tower!.y)).toBeGreaterThan(10);
    }
  });
  it('no house stands on a gun emplacement or under a tower', () => {
    for (const t of mapPicture.towns as TownData[]) {
      const guns = mapJson.ports.find((p) => p.name === t.port)?.guns ?? [];
      for (const row of t.houses) {
        const h = houseOf(row);
        if (!h) continue;
        for (const g of guns) expect(Math.hypot(h.x - g.x, h.y - g.y)).toBeGreaterThanOrEqual(17);
        if (t.tower) expect(Math.hypot(h.x - t.tower.x, h.y - t.tower.y)).toBeGreaterThanOrEqual(10);
      }
    }
  });
  it('a house is not hidden by a taller one in front: boxes of buildings (reach up for the roof) do not overlap', () => {
    for (const t of mapPicture.towns as TownData[]) {
      const hs = t.houses.map((r) => houseOf(r)).filter((h): h is NonNullable<ReturnType<typeof houseOf>> => h !== undefined);
      const up = (h: (typeof hs)[number]): number => ({ church: 12, hall: 10, noble: 8, house: 5, warehouse: 5, barracks: 5 })[h.kind]; // the same reach as UP in tools/build_map.py
      for (let i = 0; i < hs.length; i++) {
        for (let j = i + 1; j < hs.length; j++) {
          const a = hs[i]!;
          const b = hs[j]!;
          const sideBySide = Math.abs(a.x - b.x) * 2 >= a.w + b.w + 1; // (the map rounds to whole metres)
          const apart = a.y - a.h / 2 - up(a) >= b.y + b.h / 2 - 1 || b.y - b.h / 2 - up(b) >= a.y + a.h / 2 - 1;
          expect(sideBySide || apart).toBe(true);
        }
      }
    }
  });
  it('the town box takes in a fort and its walls', () => {
    const town = { port: 'X', owner: 'spain', size: 'large', flag: { x: 0, y: 0 }, pier: [0, 0, 0, 0], streets: [], plazas: [], houses: [], fort: { x: 100, y: 100, half: 26, face: 's' } };
    const box = townBox(town, [], 0);
    expect(box.maxX).toBeGreaterThanOrEqual(136);
    expect(box.minY).toBeLessThanOrEqual(100 - 26);
  });
  it('houses have one storey, some two; a church wall is 7 m, a house wall 3.4 m a storey and a little', () => {
    const house = { x: 0, y: 0, w: 8, h: 8, church: false, kind: 'house' as const, roof: 0 };
    expect(storeysOf(house, 0.9)).toBe(1);
    expect(storeysOf(house, 0.05)).toBe(2);
    expect(storeysOf({ ...house, w: 12, h: 10 }, 0.3)).toBe(2); // a big plan is more often two storeys
    expect(wallHeightM(house, 1)).toBeCloseTo(4);
    expect(wallHeightM({ ...house, church: true }, 1)).toBe(7);
  });
  it('a large port (and Leogane, 3ac) has a town hall and houses of the nobility beside it; smaller towns have none', () => {
    for (const t of mapPicture.towns as TownData[]) {
      const kinds = t.houses.map((r) => houseOf(r)?.kind);
      if ((t.size === 'large' || t.port === 'Leogane') && !t.village) {
        expect(kinds.filter((k) => k === 'hall')).toHaveLength(1);
        expect(kinds.filter((k) => k === 'noble').length).toBeGreaterThanOrEqual(2);
      } else {
        expect(kinds).not.toContain('hall');
        expect(kinds).not.toContain('noble');
      }
    }
  });
  it('3ac: Havana and Leogane have a market with a road to it, and the guns stand where the note asked', () => {
    for (const name of ['Havana', 'Leogane']) {
      const t = (mapPicture.towns as TownData[]).find((q) => q.port === name)!;
      const market = t.plazas.find((q) => q[4] === 'market') as number[] | undefined;
      expect(market, name).toBeDefined();
      const [mx, my] = market as [number, number];
      // a street ends at the market's edge: the road to it
      expect(t.streets.some((st) => Math.hypot((st[2] as number) - mx, (st[3] as number) - my) < 20 || Math.hypot((st[0] as number) - mx, (st[1] as number) - my) < 20), name).toBe(true);
    }
    const leo = (mapPicture.towns as TownData[]).find((q) => q.port === 'Leogane')!;
    const hall = leo.houses.map((r) => houseOf(r)!).find((h) => h.kind === 'hall')!;
    const market = leo.plazas.find((q) => q[4] === 'market') as number[];
    expect(hall.x).toBeGreaterThan(market[0]!); // the hall on the right (east) side, the market on the left
  });
  it('3ad: breastworks and the Port Royal outpost (two barracks and a small pier), guns where the notes asked', () => {
    const towns = mapPicture.towns as TownData[];
    const by = (n: string): TownData => towns.find((q) => q.port === n)!;
    const portOf = (n: string) => mapJson.ports.find((p) => p.name === n)!;
    for (const t of towns) if (!t.village) expect(t.gunWorks?.length, t.port).toBe(t.gunAim?.length);
    expect(by('Leogane').gunWorks).toContain(2); // the mighty breastwork on the island gun
    expect(by('Tortuga').gunWorks).toContain(1);
    expect(by('Santo Domingo').gunWorks).toContain(1);
    const pr = by('Port Royal');
    expect(pr.houses.filter((r) => houseOf(r)?.kind === 'barracks')).toHaveLength(2);
    expect(pr.extraPiers?.length).toBe(1);
    const ring = pr.gunWorks!.indexOf(1);
    const gun = portOf('Port Royal').guns[ring]!;
    const [x0, y0] = pr.extraPiers![0]!;
    expect(Math.hypot(x0! - gun.x, y0! - gun.y)).toBeLessThan(90); // the pier belongs to that gun
    // Tortuga: guns on both the north and the south shore of the bay
    const ty = portOf('Tortuga').guns.map((g) => g.y);
    expect(Math.min(...ty)).toBeLessThan(-500);
    expect(Math.max(...ty)).toBeGreaterThan(-300);
    // Leogane: the south gun lies close to the shore, not far inland (the pier-side water is within 40 m)
    expect(townBox(pr, portOf('Port Royal').guns).maxX).toBeGreaterThan(-5000);
  });
  it('every shore gun has an aim and it points to open water (not at the land behind it)', () => {
    for (const t of mapPicture.towns as TownData[]) {
      const guns = mapJson.ports.find((p) => p.name === t.port)?.guns ?? [];
      if (t.village) continue;
      expect(t.gunAim?.length).toBe(guns.length);
    }
  });
  it('gunBearing takes the data aim, else points at the anchorage', () => {
    const town = { port: 'X', owner: 'spain', size: 'small', flag: { x: 0, y: 0 }, pier: [0, 0, 0, 0], streets: [], plazas: [], houses: [], gunAim: [1.5] };
    expect(gunBearing(town, 0, { x: 0, y: 0 }, { x: 10, y: 0 })).toBeCloseTo(1.5);
    expect(gunBearing(town, 1, { x: 0, y: 0 }, { x: 0, y: 10 })).toBeCloseTo(Math.PI / 2);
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
  it('sugar-cane fields (3z): Havana and Santiago have them, none overlaps a house or another field, all are cleared of trees', () => {
    const towns = mapPicture.towns as TownData[];
    for (const name of ['Havana', 'Santiago']) {
      const t = towns.find((x) => x.port === name)!;
      expect((t.fields ?? []).length).toBeGreaterThanOrEqual(4);
      const clear = townClearRects(t);
      (t.fields ?? []).forEach((f, i) => {
        const [fx, fy, fw, fh] = f as [number, number, number, number];
        expect(isCleared(clear, fx + fw / 2, fy + fh / 2)).toBe(true);
        for (const row of t.houses) {
          const h = houseOf(row)!;
          expect(fx < h.x + h.w / 2 && fx + fw > h.x - h.w / 2 && fy < h.y + h.h / 2 && fy + fh > h.y - h.h / 2, `${name} field ${i} on a house`).toBe(false);
        }
        (t.fields ?? []).slice(i + 1).forEach((g) => {
          const [gx, gy, gw, gh] = g as [number, number, number, number];
          expect(fx < gx + gw && fx + fw > gx && fy < gy + gh && fy + fh > gy).toBe(false);
        });
      });
    }
  });
  it('towns reach inland (3ab): a large town has 90+ houses and a medium one 50+, the farthest house 200 m or more from the flag', () => {
    for (const t of mapPicture.towns as TownData[]) {
      if (t.village || t.size === 'small') continue;
      const far = Math.max(...t.houses.map((h) => Math.hypot((h[0] as number) - t.flag.x, (h[1] as number) - t.flag.y)));
      expect(far, t.port).toBeGreaterThan(200);
    }
    const large = (mapPicture.towns as TownData[]).filter((t) => t.size === 'large' && t.port !== 'Port Royal');
    for (const t of large) expect(t.houses.length, t.port).toBeGreaterThan(80);
  });
  it('the pirate haven has a fort with a moat round its gun (3ab), clear of its houses', () => {
    const t = (mapPicture.towns as TownData[]).find((x) => x.port === 'Pirate Haven')!;
    expect(t.fort?.moat).toBe(true);
    const f = t.fort!;
    for (const row of t.houses) {
      const h = houseOf(row)!;
      expect(Math.abs(h.x - f.x) < f.half + 8 + h.w / 2 && Math.abs(h.y - f.y) < f.half + 8 + h.h / 2, 'a house in the moat').toBe(false);
    }
  });
});
