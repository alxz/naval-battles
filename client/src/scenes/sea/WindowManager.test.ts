import { describe, expect, it } from 'vitest';
import { WindowManager, type SeaWindow, type WindowKind } from './WindowManager';

function fake(kind: WindowKind, open: boolean, escapes = true): SeaWindow & { open: boolean } {
  const w = { kind, open, isOpen: () => w.open, bounds: () => (w.open ? { x: 1, y: 2, w: 3, h: 4 } : null), ...(escapes ? { back: () => void (w.open = false) } : {}) };
  return w;
}

describe('the windows of the sea scene (AU2-4)', () => {
  it('answers by kind: only the kinds asked for count', () => {
    const m = new WindowManager();
    m.add(fake('chart', true), fake('house', false));
    expect(m.any('chart')).toBe(true);
    expect(m.any('house', 'fight')).toBe(false);
    expect(m.any('house', 'chart')).toBe(true);
  });

  it('ESC closes one window at a time, in the order of the list', () => {
    const m = new WindowManager();
    const card = fake('card', true);
    const chart = fake('chart', true);
    m.add(card, chart);
    expect(m.back()).toBe(true);
    expect([card.open, chart.open]).toEqual([false, true]);
    expect(m.back()).toBe(true);
    expect(chart.open).toBe(false);
    expect(m.back()).toBe(false);
  });

  it('a window that ESC does not close lets ESC through to the next one', () => {
    const m = new WindowManager();
    const chart = fake('chart', true);
    m.add(fake('fight', true, false), chart);
    m.back();
    expect(chart.open).toBe(false);
  });

  it('gives the rectangles of the open windows only', () => {
    const m = new WindowManager();
    m.add(fake('chart', true), fake('card', false), fake('list', true));
    expect(m.bounds()).toHaveLength(2);
    expect(m.bounds('list')).toEqual([{ x: 1, y: 2, w: 3, h: 4 }]);
    m.clear();
    expect(m.bounds()).toEqual([]);
  });
});
