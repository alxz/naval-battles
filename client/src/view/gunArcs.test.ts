import { describe, expect, it } from 'vitest';
import { ARC_SPAN_DEG, arcPieces, arcPoint, filledSpan, rangeMarkShown } from './gunArcs';

describe('HC-6: gun readiness arcs', () => {
  it('a battery gets one piece per gun that together cover its arc', () => {
    for (const side of ['bow', 'stern', 'port', 'starboard'] as const) {
      const p = arcPieces(side, 4, () => 0, 8, 4);
      expect(p).toHaveLength(4);
      const [a, b] = ARC_SPAN_DEG[side];
      expect(Math.min(...p.map((x) => x.fromDeg))).toBeCloseTo(a);
      expect(Math.max(...p.map((x) => x.toDeg))).toBeCloseTo(b);
    }
  });
  it('gun 0 of a side is at the stern end, on both sides, as on the ship (BT-1)', () => {
    const sb = arcPieces('starboard', 3, () => 0, 8, 3);
    const pt = arcPieces('port', 3, () => 0, 8, 3);
    expect(sb[0]!.fromDeg).toBeGreaterThan(sb[2]!.fromDeg);
    expect(pt[0]!.fromDeg).toBeLessThan(pt[2]!.fromDeg); // the port side runs round from the stern
    expect(arcPieces('port', 3, () => 0, 8, 3, (i) => i === 1).map((p) => p.broken)).toEqual([false, true, false]);
  });
  it('a loaded gun is full, a gun just fired is empty and fills with time, a crewless gun is a grey full piece', () => {
    const p = arcPieces('starboard', 3, (i) => [0, 8, 4][i]!, 8, 2);
    expect(p[0]!.fill).toBe(1);
    expect(p[1]!.fill).toBeCloseTo(0);
    expect(p[2]!.crewless).toBe(true);
    const q = arcPieces('bow', 1, () => 2, 8, 1);
    expect(q[0]!.fill).toBeCloseTo(0.75);
  });
  it('the filled part grows from the start of the piece', () => {
    const p = arcPieces('bow', 1, () => 4, 8, 1)[0]!;
    const half = filledSpan(p);
    const full = filledSpan({ ...p, fill: 1 });
    expect(half.fromDeg).toBeCloseTo(full.fromDeg);
    expect(half.toDeg - half.fromDeg).toBeCloseTo((full.toDeg - full.fromDeg) / 2);
  });
  it('ellipse points: bow ahead, starboard to +y, gap added', () => {
    expect(arcPoint(0, 20, 6, 3)).toEqual({ x: 23, y: 0 });
    const s = arcPoint(90, 20, 6, 3);
    expect(s.x).toBeCloseTo(0);
    expect(s.y).toBeCloseTo(9);
  });
  it('the range marker shows while the slider moves and 3 s after', () => {
    expect(rangeMarkShown(10, null)).toBe(false);
    expect(rangeMarkShown(12.9, 10)).toBe(true);
    expect(rangeMarkShown(13.1, 10)).toBe(false);
  });
});
