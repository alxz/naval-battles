import { describe, expect, it } from 'vitest';
import { CARAVAN_COLOURS, markColour, markCss, markLabel, markTag, WAIT_COLOUR } from './caravanMark';

describe('caravan badge words and colours', () => {
  it('a number and a question mark', () => {
    expect(markLabel({ no: 12 })).toBe('12');
    expect(markLabel({ wait: true })).toBe('?');
    expect(markTag({ no: 3 })).toBe('[C3]');
    expect(markTag({ wait: true })).toBe('[C?]');
    expect(markTag(null)).toBe('');
  });
  it('one caravan one colour; the colours repeat after the palette; waiting is grey', () => {
    expect(markColour({ no: 1 })).toBe(CARAVAN_COLOURS[0]);
    expect(markColour({ no: 1 + CARAVAN_COLOURS.length })).toBe(CARAVAN_COLOURS[0]);
    expect(markColour({ no: 2 })).not.toBe(markColour({ no: 1 }));
    expect(markColour({ wait: true })).toBe(WAIT_COLOUR);
    expect(markCss({ no: 1 })).toMatch(/^#[0-9a-f]{6}$/);
  });
});
