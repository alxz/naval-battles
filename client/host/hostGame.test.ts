import { describe, expect, it } from 'vitest';
import type { HostSettings } from './adminSettings';
import { makeGame } from './hostGame';

const settings: HostSettings = { bots: 4, speed: null, snap: null, seed: 5, choice: 'spain', mode: 'battle', rate: 1, finance: true };

describe('AUD-1a: every new sea has all the settings', () => {
  it('port money works from the first moment', () => {
    expect(makeGame(settings, 5, 'spain', () => undefined).showFinance).toBe(true);
    expect(makeGame({ ...settings, finance: false }, 5, 'spain', () => undefined).showFinance).toBe(false);
  });

  it('the side, the mode and the time speed too', () => {
    expect(makeGame(settings, 5, 'pirate', () => undefined).side).toBe('pirate');
    const arena = makeGame({ ...settings, mode: 'arena', rate: 4 }, 5, 'spain', () => undefined);
    expect(arena.arenaMode).toBe(true);
    expect(arena.rate).toBe(4);
  });
});
