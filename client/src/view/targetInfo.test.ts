import { describe, expect, it } from 'vitest';
import { classWords, pickTarget, targetAsk, targetRows } from './targetInfo';
import type { TargetFacts } from './targetInfo';

const base: TargetFacts = { shipClass: 'frigate', best: 4, detail: 2, distanceM: 183, headingRad: 0, speedMps: 7.2, hullShare: 0.734, sailShare: 1, crewShare: 0.5, flag: 'england', flagSure: true, name: 'Stubborn Rose', sunk: false, repairing: false, friend: false };
const row = (f: TargetFacts, k: string): string | undefined => targetRows(f).find((r) => r[0] === k)?.[1];

describe('the target card and window (JOB-1)', () => {
  it('a sure class from the flag distance on, a presumed one by the silhouette, only the size of a dot', () => {
    expect(classWords({ shipClass: 'frigate', best: 3 })).toBe('FRIGATE');
    expect(classWords({ shipClass: 'frigate', best: 2 })).toBe('FRIGATE?');
    expect(classWords({ shipClass: 'frigate', best: 1 })).toBe('LARGE SHIP?');
    expect(classWords({ shipClass: 'sloop', best: 1 })).toBe('SMALL SHIP?');
  });
  it('writes all of a ship seen well', () => {
    expect(row(base, 'NAME')).toBe('STUBBORN ROSE');
    expect(row(base, 'GUNS')).toBe('12 A SIDE, 2 BOW');
    expect(row(base, 'HULL')).toBe('73%');
    expect(row(base, 'COURSE')).toBe('EAST');
    expect(row(base, 'DISTANCE')).toBe('180 M');
  });
  it('writes only what is known or presumed of a far one', () => {
    const far: TargetFacts = { ...base, best: 2, detail: 0, flag: null, name: undefined, distanceM: 700 };
    expect(row(far, 'CLASS')).toBe('FRIGATE? (BY HER SHAPE)');
    expect(row(far, 'NAME')).toBe('NOT READ YET');
    expect(row(far, 'FLAG')).toBe('NOT SEEN YET');
    expect(row(far, 'GUNS')).toBe('ABOUT 12 A SIDE');
    expect(row(far, 'HULL')).toBe('TOO FAR TO SEE');
    expect(row(far, 'SAILS, CREW')).toBeUndefined();
    const dot: TargetFacts = { ...far, best: 1 };
    expect(row(dot, 'CLASS')).toBe('NOT KNOWN, A LARGE SHIP');
    expect(row(dot, 'GUNS')).toBe('NOT KNOWN');
    expect(row({ ...base, flag: 'france', flagSure: false }, 'FLAG')).toBe('FRANCE (MAY BE FALSE)');
  });
  it('asks to chase a foe, to stop a chase, and nothing of a friend or a wreck', () => {
    expect(targetAsk(base, false)).toBe('chase');
    expect(targetAsk(base, true)).toBe('stop');
    expect(targetAsk({ sunk: false, friend: true }, false)).toBeNull();
    expect(targetAsk({ sunk: true, friend: false }, false)).toBeNull();
  });
  it('shows the ship you chase, then the one you aim at, then the nearest foe, then a friend', () => {
    const list = [
      { id: 1, distanceM: 90, shown: true, dot: false, friend: true },
      { id: 2, distanceM: 300, shown: true, dot: false, friend: false },
      { id: 3, distanceM: 600, shown: true, dot: false, friend: false },
      { id: 4, distanceM: 900, shown: false, dot: true, friend: false },
      { id: 5, distanceM: 50, shown: false, dot: false, friend: false },
    ];
    expect(pickTarget(list, 4, 3)).toBe(4);
    expect(pickTarget(list, 5, 3)).toBe(3); // a chased ship out of sight is not shown
    expect(pickTarget(list, null, null)).toBe(2);
    expect(pickTarget(list.slice(0, 1), null, null)).toBe(1);
    expect(pickTarget([], null, null)).toBeNull();
  });
});
