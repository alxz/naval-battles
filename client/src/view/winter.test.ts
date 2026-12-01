import { describe, expect, it } from 'vitest';
import { inLake, lakesNear, mountainRanges, onMountain } from './winter';
import type { Pt } from './winter';

const SQUARE: Pt[] = [{ x: 0, y: 0 }, { x: 1600, y: 0 }, { x: 1600, y: 900 }, { x: 0, y: 900 }];
const inside = (p: Pt): boolean => p.x > 0 && p.x < 1600 && p.y > 0 && p.y < 900;

describe('winter island shapes', () => {
  it('draws the same lakes for any box that overlaps them, all inside the island', () => {
    const a = lakesNear({ minX: 0, minY: 0, maxX: 1600, maxY: 900 }, inside, () => false);
    const b = lakesNear({ minX: 400, minY: 300, maxX: 900, maxY: 700 }, inside, () => false);
    expect(a.length).toBeGreaterThan(3);
    for (const lake of b) expect(a.some((l) => l.x === lake.x && l.y === lake.y)).toBe(true);
    for (const l of a) expect(l.rx).toBeGreaterThanOrEqual(18);
    expect(inLake(a, a[0]!.x, a[0]!.y)).toBe(true);
    expect(inLake(a, -500, -500)).toBe(false);
  });
  it('keeps lakes off the mountains', () => {
    const lakes = lakesNear({ minX: 0, minY: 0, maxX: 1600, maxY: 900 }, inside, (p) => p.x < 800);
    for (const l of lakes) expect(l.x - l.rx).toBeGreaterThanOrEqual(800);
  });
  it('builds ranges inside the island and away from the shore', () => {
    const peaks = mountainRanges(SQUARE, inside, 70);
    expect(peaks.length).toBeGreaterThan(20);
    for (const p of peaks) {
      expect(p.x).toBeGreaterThan(40);
      expect(p.x).toBeLessThan(1560);
      expect(p.h).toBeGreaterThan(6);
    }
    expect(onMountain(peaks, peaks[0]!.x, peaks[0]!.y)).toBe(true);
    expect(onMountain(peaks, -9999, -9999)).toBe(false);
  });
});
