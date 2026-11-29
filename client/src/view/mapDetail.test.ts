import { describe, expect, it } from 'vitest';
import { crossings, detailAt, hash01, insideRow } from './mapDetail';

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
    expect(detailAt(0, 0.05)).toBe('bush');
    expect(detailAt(2, 0.5)).toBe('rock');
  });
});
