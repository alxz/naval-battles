// LS-2: the night on the screen (pure parts).
import { describe, expect, it } from 'vitest';
import { clockWords, lanternSpots, nightPicture, nightShade, phaseMessage, skyDial } from './night';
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

describe('LS-3b: lanterns and the sky dial', () => {
  it('two lanterns for a small ship, three for a middle one, four for a big one', () => {
    expect(lanternSpots(2)).toHaveLength(2);
    const three = lanternSpots(3);
    expect(three).toHaveLength(3);
    expect(three.filter((l) => l.f > 0)).toHaveLength(1); // one forward
    expect(three.filter((l) => l.f < -0.3 && l.side !== 0)).toHaveLength(2); // two in the rear third
    const four = lanternSpots(4);
    expect(four.map((l) => l.side).sort()).toEqual([-1, 0, 0, 1]); // bow, port, starboard, stern
    expect(Math.max(...four.map((l) => l.f))).toBeGreaterThan(0.5);
    expect(Math.min(...four.map((l) => l.f))).toBeLessThan(-0.5);
  });
  it('the sun climbs over the top by day and the moon goes under at night', () => {
    const d = DAYLIGHT.dayLengthS;
    expect(skyDial(0).angle).toBeCloseTo(Math.PI, 5); // dawn: left
    const noon = skyDial(d * (DAYLIGHT.morningShare + DAYLIGHT.dayShare + DAYLIGHT.eveningShare) * 0.5).angle;
    expect(noon).toBeCloseTo(1.5 * Math.PI, 5); // the middle of the lit part: the top
    const midnight = skyDial(d * (1 - (1 - DAYLIGHT.morningShare - DAYLIGHT.dayShare - DAYLIGHT.eveningShare) / 2)).angle;
    expect(midnight).toBeCloseTo(0.5 * Math.PI, 5); // the middle of the night: the bottom
    const e = skyDial(0).edges;
    expect(e.morning).toBeLessThan(e.day);
    expect(e.day).toBeLessThan(e.evening);
    expect(e.evening).toBeLessThan(e.night);
  });
});
