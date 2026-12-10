import { describe, expect, it } from 'vitest';
import { clampScroll, resultCell, scrollThumb } from './arenaResults';
import type { ResultRow } from './arenaResults';

const row: ResultRow = { place: 4, roman: 'IV', shipId: 9, number: 9, name: 'Sea Wolf', shipClass: 'sloop', wins: 5, escapes: 1, score: 5.5, losses: 2, captures: 3, gold: 1234.4, prizesSold: 2, convoys: 3, convoysDone: 2, hitsPerBall: 0.426 };

describe('results table (M4-10)', () => {
  it('cells', () => {
    expect(resultCell(row, 'ship')).toBe('#9 Sea Wolf');
    expect(resultCell(row, 'gold')).toBe('1234');
    expect(resultCell(row, 'convoys')).toBe('2/3');
    expect(resultCell(row, 'hits')).toBe('43%');
  });
  it('scroll stays inside the list; the thumb moves from top to bottom', () => {
    expect(clampScroll(-3, 20, 8)).toBe(0);
    expect(clampScroll(50, 20, 8)).toBe(12);
    expect(clampScroll(5, 6, 8)).toBe(0);
    expect(scrollThumb(0, 20, 8, 100)).toEqual({ top: 0, h: 40 });
    expect(scrollThumb(12, 20, 8, 100)).toEqual({ top: 60, h: 40 });
    expect(scrollThumb(0, 5, 8, 100)).toEqual({ top: 0, h: 100 });
  });
});
