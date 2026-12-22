import { describe, expect, it } from 'vitest';
import { overlaps, touchButtonRects } from './hudLayout';
import { padDirection } from './movePad';

const pad = { x: 0, y: 0, w: 100, h: 100 };

describe('the movement pad (HC-8)', () => {
  it('four positions and a quiet middle', () => {
    expect(padDirection(pad, 10, 50)).toBe('left');
    expect(padDirection(pad, 90, 55)).toBe('right');
    expect(padDirection(pad, 50, 5)).toBe('up');
    expect(padDirection(pad, 45, 95)).toBe('down');
    expect(padDirection(pad, 53, 48)).toBeNull();
  });
  it('a thumb that slides off the pad still steers', () => {
    expect(padDirection(pad, 190, 60)).toBe('right');
  });
  it('near the diagonal the held position stays', () => {
    expect(padDirection(pad, 80, 17, 'right')).toBe('right');
    expect(padDirection(pad, 80, 17, null)).toBe('up');
    expect(padDirection(pad, 80, 17, 'up')).toBe('up');
    expect(padDirection(pad, 60, 5, 'right')).toBe('up'); // clearly up
  });
  it('the fire cross: port, shot kind, starboard in a row, bow over it, stern under it; far from the pad', () => {
    for (const [w, h] of [[520, 240], [563, 260], [633, 292], [590, 410], [1180, 400]] as const) {
      const b = touchButtonRects(w, h);
      expect(b.firePort.y).toBe(b.ammo.y);
      expect(b.fireStarboard.y).toBe(b.ammo.y);
      expect(b.firePort.x).toBeLessThan(b.ammo.x);
      expect(b.ammo.x).toBeLessThan(b.fireStarboard.x);
      expect([b.fireBow.x, b.fireStern.x]).toEqual([b.ammo.x, b.ammo.x]);
      expect(b.fireBow.y).toBeLessThan(b.ammo.y);
      expect(b.fireStern.y).toBeGreaterThan(b.ammo.y);
      expect(b.fireStern.y + b.fireStern.h).toBeLessThanOrEqual(h);
      expect(b.move.x).toBeLessThan(10);
      expect(b.move.y + b.move.h).toBeLessThanOrEqual(h);
      expect(b.firePort.x - (b.move.x + b.move.w)).toBeGreaterThan(130); // the target card stands between them
      expect(overlaps(b.move, b.firePort)).toBe(false);
    }
  });
});
