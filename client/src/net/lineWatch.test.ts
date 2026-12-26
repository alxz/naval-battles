import { describe, expect, it } from 'vitest';
import { backWords, clearAway, LINE, lineStep, markAway, retryAfter, sameBerth, takeAway } from './lineWatch';
import type { MarkStore } from './lineWatch';

function memory(): MarkStore {
  const map = new Map<string, string>();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}

describe('MOB-4: the line to the host', () => {
  const now = { silent: 0, sinceTry: 0, tries: 0 };
  it('aboard: a word from the host keeps it fine, silence means a new line, also when the socket says nothing', () => {
    expect(lineStep({ ...now, status: 'joined', silent: 0.03 })).toBe('fine');
    expect(lineStep({ ...now, status: 'joined', silent: LINE.silentSeconds + 0.1 })).toBe('connect');
    expect(lineStep({ ...now, status: 'lobby', silent: LINE.silentSeconds + 0.1 })).toBe('connect');
    expect(lineStep({ ...now, status: 'idle', silent: 999 })).toBe('fine');
  });
  it('a lost line: the first try at once, the next ones further apart, never further than the last number', () => {
    expect(lineStep({ ...now, status: 'closed' })).toBe('connect');
    expect(lineStep({ ...now, status: 'closed', tries: 2, sinceTry: 1.5 })).toBe('wait');
    expect(lineStep({ ...now, status: 'closed', tries: 2, sinceTry: 2 })).toBe('connect');
    expect(lineStep({ ...now, status: 'rejected', tries: 1, sinceTry: 0.5 })).toBe('wait');
    expect(retryAfter(50)).toBe(LINE.retrySeconds.at(-1));
  });
  it('a try that hangs is given up', () => {
    expect(lineStep({ ...now, status: 'connecting', sinceTry: 1 })).toBe('wait');
    expect(lineStep({ ...now, status: 'connecting', sinceTry: LINE.trySeconds + 0.1 })).toBe('connect');
  });
  it('the woken phone notices a dead line sooner than the host cuts it twice', () => {
    expect(LINE.wakeSeconds).toBeLessThan(LINE.silentSeconds);
  });
  it('goes on only in the same sea on the same ship', () => {
    const b = { seed: 5, shipId: 2, tick: 900 };
    expect(sameBerth(b, { ...b, tick: 1800 })).toBe(true);
    expect(sameBerth(b, { ...b, tick: 30 })).toBe(false); // the host started again with the same seed
    expect(sameBerth(b, { ...b, seed: 6, tick: 1800 })).toBe(false);
    expect(sameBerth(b, { ...b, shipId: 3, tick: 1800 })).toBe(false);
  });
  it('tells how long and what it cost', () => {
    expect(backWords(42.4, 80, 62, false)).toEqual({ title: 'BACK ABOARD', line: 'Away 42 s. Hull -18%. Set your course again', good: false, short: 'BACK ABOARD. HULL -18%' });
    expect(backWords(300, 80, 80, true).line).toBe('Away 5 min. No damage');
    expect(backWords(9, 40, 100, false).short).toBe('BACK ABOARD. SET YOUR COURSE');
    expect(backWords(9, 40, 100, true).good).toBe(true); // a new sloop
  });
  it('the mark of a sleeping page: this host, a short time, once', () => {
    const s = memory();
    markAway(s, 'a:4200', 1000);
    expect(takeAway(s, 'b:4200', 2000)).toBe(false);
    markAway(s, 'a:4200', 1000);
    expect(takeAway(s, 'a:4200', 2000)).toBe(true);
    expect(takeAway(s, 'a:4200', 2000)).toBe(false);
    markAway(s, 'a:4200', 1000);
    expect(takeAway(s, 'a:4200', 1000 + LINE.returnMinutes * 60000)).toBe(false);
    markAway(s, 'a:4200', 1000);
    clearAway(s);
    expect(takeAway(s, 'a:4200', 2000)).toBe(false);
    expect(takeAway(null, 'a:4200', 2000)).toBe(false);
  });
});
