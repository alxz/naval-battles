import { describe, expect, it } from 'vitest';
import { assaultLayout, deedRow } from './assaultView';
import type { Rect } from './boardingLayout';
import { peopleNews, spyWatchWords, trickButtons, whisperWords } from './spyView';
import { trickRow, wallsLayout } from './wallsView';

const apart = (a: Rect, b: Rect): boolean => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
const screens = [[640, 360], [422, 195], [590, 410]] as const;

describe('VB-2f: the screens', () => {
  it('nothing lies on anything else, on PC, phone and iPad', () => {
    for (const [w, h] of screens) {
      const l = assaultLayout(w, h);
      for (const o of [l.cry, l.line, l.relief, l.bosun, ...l.helps]) expect(apart(l.whisper, o)).toBe(true);
      const five = deedRow(l, 5);
      five.forEach((a, i) => [...five.slice(i + 1), l.ready].forEach((b) => expect(apart(a, b)).toBe(true)));
      expect(deedRow(l, 4)).toEqual(l.cards);
      const k = wallsLayout(w, h);
      for (const o of [k.help, k.armsPlate, k.tricksPlate, k.sortie, k.leave]) expect(apart(k.spies, o)).toBe(true);
      const all = trickButtons(['none', 'ambush', 'fire', 'burn', 'grape', 'dummies']);
      expect(all).not.toContain('none');
      const row = trickRow(k, all);
      expect(row[4]!.x + row[4]!.w).toBeLessThanOrEqual(k.tricksPlate.x + k.tricksPlate.w);
    }
    expect(trickButtons(['none', 'dummies'])).toEqual(['none', 'dummies']);
  });

  it('says what each side should hear', () => {
    expect(whisperWords('rush', false)[0]).toBe('YOUR MAN: "RUSH"');
    expect(whisperWords('rush', false, 2)[0]).toContain('WRONG 2X');
    expect(whisperWords(null, true)[0]).toContain('LISTENS');
    expect(peopleNews({}, true)).toBeNull();
    expect(peopleNews({ straw: { road: 0, men: 7 } }, true)!.text).toContain('LEFT');
    expect(peopleNews({ straw: { road: 0, men: 7 }, revolt: 5 }, true)).toEqual({ text: 'THE VILLAGERS RISE! 5 OF THE GUARD HOLD THEM', good: true });
    expect(peopleNews({ revolt: 5 }, false)!.good).toBe(false);
    expect(spyWatchWords('off', 40)[1]).toContain('40');
    expect(spyWatchWords('found', 40)[0]).toContain('BOUGHT');
  });
});
