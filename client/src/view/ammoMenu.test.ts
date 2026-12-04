import { describe, expect, it } from 'vitest';
import { createWorld } from '../sim/world';
import { overlaps, touchButtonRects } from './hudLayout';
import { ammoMenuLayout, ammoRowAt, ammoRows } from './ammoMenu';

describe('ammoMenu', () => {
  it('has three rows with the three kinds, round shot loaded at the start', () => {
    const world = createWorld(1, 1);
    const rows = ammoRows(world.ships[0]!);
    expect(rows.map((r) => r.type)).toEqual(['round', 'chain', 'grape']);
    expect(rows[0]!.loaded).toBe(true);
    expect(rows.every((r) => r.hint.length > 0 && r.name.length > 0)).toBe(true);
  });

  for (const [w, h] of [[520, 240], [633, 292], [590, 410]] as const) {
    it(`${w}x${h}: the menu of each fire button is on the screen, on the button's side, and not on the button`, () => {
      const b = touchButtonRects(w, h);
      for (const k of ['firePort', 'fireStarboard', 'fireBow', 'fireStern'] as const) {
        const l = ammoMenuLayout(b[k], w, h);
        expect(l.panel.x).toBeGreaterThanOrEqual(0);
        expect(l.panel.x + l.panel.w).toBeLessThanOrEqual(w);
        expect(l.panel.y).toBeGreaterThanOrEqual(0);
        expect(l.panel.y + l.panel.h).toBeLessThanOrEqual(h);
        expect(overlaps(l.panel, b[k])).toBe(false);
        expect(l.panel.x + l.panel.w / 2 < w / 2).toBe(b[k].x + b[k].w / 2 < w / 2);
      }
    });
  }

  it('finds the row under a point', () => {
    const l = ammoMenuLayout({ x: 10, y: 190, w: 40, h: 40 }, 520, 240);
    expect(ammoRowAt(l, l.rows[1]!.x + 5, l.rows[1]!.y + 5)).toBe(1);
    expect(ammoRowAt(l, 0, 0)).toBe(-1);
  });
});
