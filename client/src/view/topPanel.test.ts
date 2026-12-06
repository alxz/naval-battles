import { describe, expect, it } from 'vitest';
import { overlaps } from './hudLayout';
import { hudLayout, touchButtonRects } from './hudLayout';
import { newTopPanel, panelRect, PANEL_SECONDS, panelVisible, slideOffset, stepTopPanel, tabRect, toggleTopPanel, touchTopPanel } from './topPanel';

describe('topPanel', () => {
  it('starts hidden, slides out on a tap and in again', () => {
    const s = newTopPanel();
    expect(panelVisible(s)).toBe(false);
    expect(slideOffset(s, 240)).toBeLessThan(0);
    toggleTopPanel(s);
    for (let i = 0; i < 30; i++) stepTopPanel(s, 0.02);
    expect(s.f).toBe(1);
    expect(slideOffset(s, 240)).toBe(0);
    toggleTopPanel(s);
    for (let i = 0; i < 30; i++) stepTopPanel(s, 0.02);
    expect(panelVisible(s)).toBe(false);
  });

  it('closes by itself after PANEL_SECONDS, and a touch keeps it open', () => {
    const s = newTopPanel();
    toggleTopPanel(s);
    for (let i = 0; i < 20; i++) stepTopPanel(s, 0.02); // fully out
    for (let t = 0; t < PANEL_SECONDS - 1; t += 0.5) stepTopPanel(s, 0.5);
    expect(s.open).toBe(true);
    touchTopPanel(s);
    for (let t = 0; t < PANEL_SECONDS - 1; t += 0.5) stepTopPanel(s, 0.5);
    expect(s.open).toBe(true);
    for (let t = 0; t < 2; t += 0.5) stepTopPanel(s, 0.5);
    expect(s.open).toBe(false);
  });

  for (const [w, h] of [[520, 240], [633, 292], [590, 410]] as const) {
    it(`${w}x${h}: the plate holds the five buttons and the tab is clear of the other panels`, () => {
      const p = panelRect(w, h);
      const b = touchButtonRects(w, h);
      for (const r of [b.gear, b.pause, b.speed]) { // M4e-5c: the gear took the spyglass's place (the binoculars are at the right edge)
        expect(r.x).toBeGreaterThanOrEqual(p.x);
        expect(r.x + r.w).toBeLessThanOrEqual(p.x + p.w);
        expect(r.y + r.h).toBeLessThanOrEqual(p.y + p.h);
      }
      const l = hudLayout(w, h, true);
      for (const r of [l.sound, l.autoZoom]) {
        expect(r.x).toBeGreaterThanOrEqual(p.x);
        expect(r.x + r.w).toBeLessThanOrEqual(p.x + p.w);
      }
      const open = newTopPanel();
      open.f = 1;
      for (const s of [newTopPanel(), open]) {
        const t = tabRect(s, w, h);
        expect(t.x).toBeGreaterThanOrEqual(0);
        expect(t.x + t.w).toBeLessThanOrEqual(w);
        expect(overlaps(t, l.ship)).toBe(false);
        expect(overlaps(t, l.minimap)).toBe(false);
      }
    });
  }
});
