import { medianRatio } from './arenaLog';
import { afterEach, describe, expect, it } from 'vitest';
import { devUnlocked, lockDevForTest, unlockDev } from './devUnlock';
import { seaTapAction } from './doubleTap';

describe('audit 5 Dec: the developer lock and the sea double tap', () => {
  afterEach(() => lockDevForTest());
  it('starts locked in every build; one right code opens it until the page is loaded again', () => {
    expect(devUnlocked()).toBe(false);
    unlockDev();
    expect(devUnlocked()).toBe(true);
  });
  it('a double tap on the open sea first shows the fire buttons, then fires', () => {
    expect(seaTapAction(false)).toBe('reveal');
    expect(seaTapAction(true)).toBe('fire');
  });
});

describe('audit 5 Dec: the arena summary', () => {
  it('the median strength ratio of the grapples', () => {
    expect(medianRatio([])).toBe('-');
    expect(medianRatio([3, 1, 2])).toBe('2.0');
    expect(medianRatio([1, 2, 3, 10])).toBe('2.5');
  });
});
