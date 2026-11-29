import { describe, expect, it } from 'vitest';
import { cliffAt, nearTown, TOWN_CLEAR_M, crossings, detailAt, dryness, hash01, insideRow } from './mapDetail';

describe('map details (M3b, review 28 Nov)', () => {
  it('the hash is repeatable and spread over [0, 1)', () => {
    expect(hash01(3, 4, 1)).toBe(hash01(3, 4, 1));
    expect(hash01(3, 4, 1)).not.toBe(hash01(4, 3, 1));
    let sum = 0;
    for (let i = 0; i < 1000; i++) {
      const v = hash01(i, i * 7, 2);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
      sum += v;
    }
    expect(sum / 1000).toBeGreaterThan(0.4);
    expect(sum / 1000).toBeLessThan(0.6);
  });
  it('a row through a square with a square hole: inside between the outer and inner edges', () => {
    const outer = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];
    const hole = [{ x: 40, y: 40 }, { x: 60, y: 40 }, { x: 60, y: 60 }, { x: 40, y: 60 }];
    const xs = crossings([outer, hole], 50);
    expect(xs).toEqual([0, 40, 60, 100]);
    expect(insideRow(xs, 20)).toBe(true);
    expect(insideRow(xs, 50)).toBe(false);
    expect(insideRow(xs, 80)).toBe(true);
    expect(insideRow(xs, 120)).toBe(false);
  });
  it('woods have trees, sand and water nothing', () => {
    expect(detailAt(1, 0.1)).toBe('tree');
    expect(detailAt(-1, 0.1)).toBeNull();
    expect(detailAt(0, 0.05)).toBe('palm'); // a coconut palm by the shore
    expect(detailAt(2, 0.45)).toBe('rock');
  });

  const kinds = (layer: number, dry: number): Set<string | null> => {
    const out = new Set<string | null>();
    for (let i = 0; i < 1000; i++) out.add(detailAt(layer, i / 1000, dry));
    return out;
  };
  it('cactus grows only in the dry parts; wet parts have none', () => {
    expect(kinds(0, 0.9).has('cactus')).toBe(true);
    expect(kinds(0, 0.3).has('cactus')).toBe(false);
    expect(kinds(1, 0.9).has('lignum')).toBe(true);
    expect(kinds(1, 0.9).has('baycedar')).toBe(true);
  });
  it('palms stand by the shore and among the trees, peaks only on the hills', () => {
    expect(kinds(0, 0.5).has('palm')).toBe(true);
    expect(kinds(1, 0.5).has('palm')).toBe(true);
    expect(kinds(2, 0.5).has('peak')).toBe(true);
    expect(kinds(1, 0.5).has('peak')).toBe(false);
    expect(kinds(-1, 0.9).size).toBe(1); // sand and water: nothing
  });
  it('one kind does not take over: palms and the rare kinds stay a minority', () => {
    const count = (layer: number, kind: string): number => Array.from({ length: 1000 }, (_, i) => detailAt(layer, i / 1000, 0.9)).filter((k) => k === kind).length;
    expect(count(0, 'palm')).toBeLessThan(120);
    expect(count(0, 'cactus')).toBeLessThan(80);
    expect(count(1, 'lignum')).toBeLessThan(70);
    expect(count(2, 'peak')).toBeLessThan(40);
  });
  it('dryness and cliffs are repeatable, in [0, 1), and cliffs are a minority in stretches', () => {
    expect(dryness(100, 200)).toBe(dryness(100, 200));
    expect(dryness(100, 200)).toBe(dryness(150, 250)); // the same square
    let cliffs = 0;
    for (let i = 0; i < 400; i++) if (cliffAt(i * 260 + 5, 7)) cliffs++;
    expect(cliffs).toBeGreaterThan(40);
    expect(cliffs).toBeLessThan(160);
    expect(cliffAt(5, 5)).toBe(cliffAt(100, 200));
  });
});

describe('no cliffs near towns (M3b 3f)', () => {
  it('a point within the clear radius of a town is near it, one beyond is not', () => {
    const towns = [{ x: 0, y: 0 }, { x: 1000, y: 0 }];
    expect(nearTown(100, 100, towns, TOWN_CLEAR_M)).toBe(true);
    expect(nearTown(1000, 400, towns, TOWN_CLEAR_M)).toBe(true);
    expect(nearTown(500, 500, towns, TOWN_CLEAR_M)).toBe(false);
    expect(nearTown(0, 0, [], TOWN_CLEAR_M)).toBe(false);
  });
});
