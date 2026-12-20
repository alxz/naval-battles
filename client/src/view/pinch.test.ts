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

describe('GN-2b: onAimSea', () => {
  const panels = [
    { x: 430, y: 600, w: 420, h: 100 }, // gun panel
    { x: 16, y: 600, w: 240, h: 100 }, // my ship
    { x: 1030, y: 590, w: 240, h: 110 }, // minimap
  ];
  it('the sea behind and beside the panels is a valid click (a far target on the lower side)', () => {
    expect(onAimSea(640, 560, 1280, 720, panels)).toBe(true);
    expect(onAimSea(300, 650, 1280, 720, panels)).toBe(true); // between my ship panel and the gun panel
    expect(onAimSea(900, 650, 1280, 720, panels)).toBe(true);
  });
  it('only the real panels block', () => {
    expect(onAimSea(640, 650, 1280, 720, panels)).toBe(false);
    expect(onAimSea(100, 650, 1280, 720, panels)).toBe(false);
    expect(onAimSea(1100, 650, 1280, 720, panels)).toBe(false);
  });
  it('touch keeps a wider edge for the strips', () => {
    expect(onAimSea(30, 200, 844, 390, [], true)).toBe(false);
    expect(onAimSea(30, 200, 1280, 720, [], false)).toBe(true);
  });
});
