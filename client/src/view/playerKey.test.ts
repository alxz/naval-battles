import { describe, expect, it } from 'vitest';
import { inviteIn, keepInvite, keptInvite, playerKey } from './playerKey';
import type { StorageLike } from './sessionSave';

function memory(): StorageLike {
  const map = new Map<string, string>();
  return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, v), removeItem: (k) => void map.delete(k) };
}

describe('MOB-5: the key and the invite of a browser', () => {
  it('the key is made once and kept; another browser has another', () => {
    const a = memory();
    const key = playerKey(a);
    expect(key).toMatch(/^[0-9a-f]{32}$/);
    expect(playerKey(a)).toBe(key);
    expect(playerKey(memory())).not.toBe(key);
    expect(playerKey(null)).toMatch(/^[0-9a-f]{32}$/);
  });
  it('reads the code after the # of a link, in any case of letters', () => {
    expect(inviteIn('#invite=abc234')).toBe('ABC234');
    expect(inviteIn('#x=1&invite=ABC234')).toBe('ABC234');
    expect(inviteIn('#invite=<b>')).toBe('');
    expect(inviteIn('')).toBe('');
  });
  it('keeps the code', () => {
    const s = memory();
    expect(keptInvite(s)).toBe('');
    keepInvite(s, ' abc234 ');
    expect(keptInvite(s)).toBe('ABC234');
  });
});
