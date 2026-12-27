import { describe, expect, it } from 'vitest';
import { actionButton, crossRects, hudLayout, menuButton, overlaps, signRects, stickRects } from './hudLayout';

describe('MOB-5: the places of the signs', () => {
  for (const [w, h] of [[507, 234], [520, 240], [480, 222], [590, 410], [633, 292]] as const)
    it(`${w} x ${h}: on the screen, big enough, clear of the menu, the map, the pad and the guns`, () => {
      const { button, cells } = signRects(w, h, true);
      for (const r of [button, ...cells]) {
        expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h).toBe(true);
        expect(overlaps(r, menuButton(w, h))).toBe(false);
        expect(Math.min(r.w, r.h)).toBeGreaterThanOrEqual(27);
      }
      for (const r of [hudLayout(w, h, true).minimap, crossRects(w, h).move, actionButton(w, h, false), ...Object.values(stickRects(w, h))]) expect(overlaps(button, r)).toBe(false);
      cells.forEach((a, i) => cells.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false)));
    });
});
