import { afterEach, describe, expect, it } from 'vitest';
import { clockText, spanWords } from './timeSpan';
import { speak } from './lang';

afterEach(() => speak(null));

describe('UI-12: hours and days instead of 172 minutes', () => {
  it('in the narrow column of MESSAGES', () => {
    expect([0, 75.9, -3, 3599].map(clockText)).toEqual(['00:00', '01:15', '00:00', '59:59']);
    expect([3600, 10331, 27 * 3600].map(clockText)).toEqual(['1:00:00', '2:52:11', '1D 3:00']);
  });
  it('in words', () => {
    expect([0, 59, 60, 162, 1440, 1620].map(spanWords)).toEqual(['0 MIN', '59 MIN', '1 H', '2 H 42 MIN', '1 D', '1 D 3 H']);
  });
  it('in Russian, and never longer than its column', () => {
    speak('ru');
    expect([clockText(10331), spanWords(162)]).toEqual(['2:52:11', '2 ЧАС 42 МИН']);
    for (const s of [7, 35999, 86399, 9 * 86400 + 86399]) expect(clockText(s).length).toBeLessThanOrEqual(8);
  });
});
