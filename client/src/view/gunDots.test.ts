import { describe, expect, it } from 'vitest';
import { SHOT_W, GUN_DOT_R, batteryDots, gunPanelHint, gunPanelPartAt, gunPanelParts, shotSpots } from './gunDots';

const panel = { x: 100, y: 300, w: 210, h: 30 };

describe('HC-6b: the thin gun strip', () => {
  it('has a battery at each end and the numbers in the middle, side by side', () => {
    const p = gunPanelParts(panel);
    expect(p.port.x).toBe(100);
    expect(p.middle.x).toBe(p.port.x + p.port.w);
    expect(p.starboard.x).toBe(p.middle.x + p.middle.w);
    expect(p.starboard.x + p.starboard.w).toBe(310);
  });
  it('a circle for every gun, inside its battery, none on another, under the cannon; many guns in two rows', () => {
    const part = gunPanelParts(panel).port;
    for (const n of [1, 2, 4, 6, 7, 12]) {
      const d = batteryDots(part, n);
      expect(d).toHaveLength(n);
      expect(new Set(d.map((q) => q.y)).size).toBe(n > 6 ? 2 : 1);
      d.forEach((q, i) => {
        expect(q.x - GUN_DOT_R).toBeGreaterThanOrEqual(part.x);
        expect(q.x + GUN_DOT_R).toBeLessThanOrEqual(part.x + part.w);
        expect(q.y + GUN_DOT_R).toBeLessThan(part.y + part.h);
        expect(q.y - GUN_DOT_R).toBeGreaterThan(part.y + 9); // clear of the cannon
        for (const o of d.slice(i + 1)) expect(Math.hypot(o.x - q.x, o.y - q.y)).toBeGreaterThanOrEqual(2 * GUN_DOT_R);
      });
    }
    expect(batteryDots(part, 0)).toEqual([]);
  });
  it('the mouse finds the part, the hint names its keys', () => {
    expect(gunPanelPartAt(panel, 105, 310)).toBe('port');
    expect(gunPanelPartAt(panel, 200, 310)).toBe('middle');
    expect(gunPanelPartAt(panel, 305, 310)).toBe('starboard');
    expect(gunPanelPartAt(panel, 200, 335)).toBeNull();
    expect(gunPanelHint('port', 3, 4, true, 1, 0)).toEqual(['Q: fire the port guns (3 of 4 loaded)']);
    expect(gunPanelHint('middle', 0, 0, false, 1, 0)).toEqual(['+ / -: raise or lower the guns', 'SPACE: bow gun']);
    expect(gunPanelHint('middle', 0, 0, true, 0, 2)).toEqual(['Angle: automatic (B: by hand)', 'SHIFT + SPACE: stern gun']);
  });
});

describe('NAV-2: the shot in the guns', () => {
  it('stands beside each battery, clear of the batteries and of the numbers in the middle', () => {
    const panel = { x: 100, y: 300, w: 212, h: 30 };
    const { middle } = gunPanelParts(panel);
    const spots = shotSpots(panel);
    const [port, starboard] = [spots[0]!, spots[1]!];
    expect(port.x - SHOT_W / 2).toBeGreaterThanOrEqual(middle.x);
    expect(starboard.x + SHOT_W / 2).toBeLessThanOrEqual(middle.x + middle.w);
    expect(starboard.x - port.x - SHOT_W).toBeGreaterThanOrEqual(44);
  });
});
