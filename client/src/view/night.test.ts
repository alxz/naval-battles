// LS-2: the night on the screen (pure parts).
import { describe, expect, it } from 'vitest';
import { clockWords, nightPicture, nightShade, phaseMessage } from './night';
import { DAYLIGHT } from '../sim/daylight';

describe('LS-2: the night on the screen', () => {
  it('the veil is clear by day and darkest at night', () => {
    expect(nightShade(1)).toBe(0);
    expect(nightShade(DAYLIGHT.nightLight)).toBeCloseTo(0.58);
  });
  it('a ship clock: dawn at 05:00', () => {
    expect(clockWords(0)).toBe('05:00');
    expect(clockWords(DAYLIGHT.dayLengthS / 2)).toBe('17:00');
  });
  it('the picture gets darker at night but lamps stay lit', () => {
    const px = [100, 150, 200, 255, 250, 200, 80, 255];
    const n = nightPicture(px, 1);
    expect(n[0]).toBeLessThan(40);
    expect(n[4]).toBe(250); // a warm lamp
    expect(n[7]).toBe(255);
  });
  it('messages at nightfall and dawn', () => {
    expect(phaseMessage('night', true)?.title).toBe('NIGHT FALLS');
    expect(phaseMessage('morning', null)?.title).toBe('DAWN');
    expect(phaseMessage('day', null)).toBeNull();
  });
});
