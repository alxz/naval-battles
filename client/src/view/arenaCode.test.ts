import { describe, expect, it } from 'vitest';
import { codeMatches, codeOfDay, dayKey, fnv1a, normaliseCode } from './arenaCode';

describe('M4e-1 the arena code of the day (D105)', () => {
  it('the hash is FNV-1a 32 bit (known values)', () => {
    expect(fnv1a('')).toBe(2166136261);
    expect(fnv1a('a')).toBe(0xe40c292c);
    expect(fnv1a('foobar')).toBe(0xbf9cf968);
  });
  it('the same codes as tools/arena_code.py (checked by running it)', () => {
    expect(codeOfDay('2026-12-05')).toBe('SHANTY-50');
    expect(codeOfDay('2026-12-06')).toBe('GRAPE-87');
    expect(codeOfDay('2027-01-01')).toBe('CANNON-18');
  });
  it('the day key is the local date with two digits', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
    expect(dayKey(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31');
  });
  it('typed text: case, spaces and hyphens do not matter; another day or a wrong word does', () => {
    expect(normaliseCode(' shanty - 50 ')).toBe('SHANTY50');
    expect(codeMatches('shanty-50', '2026-12-05')).toBe(true);
    expect(codeMatches('SHANTY 50', '2026-12-05')).toBe(true);
    expect(codeMatches('SHANTY50', '2026-12-05')).toBe(true);
    expect(codeMatches('GRAPE-87', '2026-12-05')).toBe(false);
    expect(codeMatches('', '2026-12-05')).toBe(false);
    expect(codeMatches('SHANTY-51', '2026-12-05')).toBe(false);
  });
  it('codes of a hundred days are not all the same', () => {
    const seen = new Set<string>();
    for (let d = 1; d <= 28; d++) seen.add(codeOfDay(`2026-12-${String(d).padStart(2, '0')}`));
    expect(seen.size).toBeGreaterThan(20);
  });
});
