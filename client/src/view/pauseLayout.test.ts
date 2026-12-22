import { describe, expect, it } from 'vitest';
import { overlaps } from './hudLayout';
import type { Rect } from './hudLayout';
import { pauseLayout, pauseThumb } from './pauseLayout';

const inside = (r: Rect, o: Rect): boolean => r.x >= o.x && r.y >= o.y && r.x + r.w <= o.x + o.w && r.y + r.h <= o.y + o.h;

describe('the PAUSED window (LIFE-1)', () => {
  for (const [name, w, h, touch] of [['computer', 711, 400, false], ['phone', 519, 240, true], ['small phone', 426, 240, true], ['tall window', 480, 640, false]] as const) {
    for (const lines of [2, 12, 40]) {
      it(`${name}, ${lines} rows: the buttons in a column on the screen, clear of the statistics`, () => {
        const l = pauseLayout(w, h, 290, 3, lines, 104, 6, touch);
        expect(inside(l.panel, { x: 0, y: 0, w, h })).toBe(true);
        expect(l.buttons).toHaveLength(6);
        const body: Rect = { x: l.body.x, y: l.body.y, w: l.body.w, h: (3 + l.rows) * l.rowH };
        expect(inside(body, l.panel)).toBe(true);
        l.buttons.forEach((b, i) => {
          expect(inside(b, l.panel)).toBe(true);
          expect(overlaps(b, body)).toBe(false);
          expect(b.h).toBeGreaterThanOrEqual(22);
          if (i > 0) expect(b.y).toBeGreaterThanOrEqual(l.buttons[i - 1]!.y + l.buttons[i - 1]!.h + 6);
          if (l.track) expect(overlaps(b, l.track)).toBe(false);
        });
        expect(l.track !== null).toBe(l.rows < lines);
      });
    }
  }
  it('the thumb goes from the top to the bottom of the track', () => {
    const t = { x: 0, y: 10, w: 5, h: 100 };
    expect(pauseThumb(t, 0, 10, 40)).toMatchObject({ y: 10, h: 25 });
    const end = pauseThumb(t, 30, 10, 40);
    expect(end.y + end.h).toBe(110);
  });
});
