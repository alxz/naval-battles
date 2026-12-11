import { afterEach, describe, expect, it } from 'vitest';
import { devUnlocked, handOffUnlock, lockDevForTest, soloAddress, takeHandOff, unlockDev, type SmallStore } from './devUnlock';

function store(): SmallStore & { data: Record<string, string> } {
  const data: Record<string, string> = {};
  return { data, getItem: (k) => data[k] ?? null, setItem: (k, v) => void (data[k] = v), removeItem: (k) => void delete data[k] };
}

afterEach(() => lockDevForTest());

describe('MP-12b: unlock handed to a new tab', () => {
  it('an unlocked page leaves a note; the new tab takes it once, the same day, within 30 s', () => {
    const s = store();
    unlockDev();
    handOffUnlock(s, '2026-12-11', 1000);
    lockDevForTest();
    expect(takeHandOff(s, '2026-12-11', 20_000)).toBe(true);
    expect(devUnlocked()).toBe(true);
    lockDevForTest();
    expect(takeHandOff(s, '2026-12-11', 20_000)).toBe(false); // used up
  });
  it('a locked page leaves nothing; an old or other-day note unlocks nothing', () => {
    const s = store();
    handOffUnlock(s, '2026-12-11', 0);
    expect(Object.keys(s.data)).toEqual([]);
    unlockDev();
    handOffUnlock(s, '2026-12-11', 0);
    lockDevForTest();
    expect(takeHandOff(s, '2026-12-11', 31_000)).toBe(false);
    unlockDev();
    handOffUnlock(s, '2026-12-11', 0);
    lockDevForTest();
    expect(takeHandOff(s, '2026-12-12', 1000)).toBe(false);
  });
  it('the new address drops ?join and keeps the host', () => {
    expect(soloAddress('http://192.168.0.21:4200/?join#x', true)).toBe('http://192.168.0.21:4200/?arena');
    expect(soloAddress('http://192.168.0.21:4200/?join=a:1', false)).toBe('http://192.168.0.21:4200/');
  });
});
