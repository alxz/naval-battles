import { describe, expect, it } from 'vitest';
import { onSea, PinchTracker } from './pinch';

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
