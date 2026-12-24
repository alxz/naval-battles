import { describe, expect, it } from 'vitest';
import { ICONS, ICON_COLOURS, iconSize } from './boardingIcons';
import type { IconKey } from './boardingIcons';
import { labelModeName, nextLabelMode } from './labelMode';

describe('boarding pictograms', () => {
  const keys = Object.keys(ICONS) as IconKey[];
  it('every icon is a rectangle of at most 12 x 12 pixels and has colours', () => {
    for (const k of keys) {
      const rows = ICONS[k];
      expect(rows.length, k).toBeGreaterThan(0);
      expect(rows.length, k).toBeLessThanOrEqual(12);
      for (const r of rows) {
        expect(r.length, k).toBe(rows[0]!.length);
        expect(/^[.#awb]+$/.test(r), k).toBe(true);
      }
      expect(iconSize(k).w, k).toBeLessThanOrEqual(12);
      expect(ICON_COLOURS[k], k).toBeDefined();
    }
  });
  it('the label modes cycle: icons and words, icons, words', () => {
    expect(nextLabelMode('both')).toBe('icons');
    expect(nextLabelMode('icons')).toBe('text');
    expect(nextLabelMode('text')).toBe('both');
    expect(labelModeName('both')).toContain('WORDS');
  });
});
