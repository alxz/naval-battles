import { describe, expect, it } from 'vitest';
import { onAimSea, onSea, PinchTracker } from './pinch';

describe('pinch zoom', () => {
  it('fingers apart zoom in, together zoom out, a small move does nothing', () => {
    const t = new PinchTracker();
    expect(t.move(100)).toBe(0);
    expect(t.move(110)).toBe(0);
    expect(t.move(135)).toBe(1);
    expect(t.move(130)).toBe(0);
    expect(t.move(90)).toBe(-1);
    t.end();
    expect(t.move(50)).toBe(0); // a new pinch starts afresh
  });
  it('only a finger on the sea counts, not one on a button', () => {
    expect(onSea(400, 200, 800, 400)).toBe(true);
    expect(onSea(40, 380, 800, 400)).toBe(false);
    expect(onSea(400, 10, 800, 400)).toBe(false);
  });
});

describe('GN-1b: onAimSea', () => {
  it('the lower half of the sea is a valid click (the old box lost it)', () => {
    expect(onAimSea(640, 480, 1280, 720)).toBe(true); // 67% of the height: below the old limit of 70%? still inside
    expect(onAimSea(640, 520, 1280, 720)).toBe(true); // 72%
    expect(onAimSea(300, 560, 1280, 720)).toBe(true); // 78%, between compass and gun panel
  });
  it('panels are left out', () => {
    expect(onAimSea(640, 650, 1280, 720)).toBe(false); // gun panel
    expect(onAimSea(100, 650, 1280, 720)).toBe(false); // compass
    expect(onAimSea(1200, 40, 1280, 720)).toBe(false); // roster
    expect(onAimSea(640, 20, 1280, 720)).toBe(false); // icon row
  });
});
