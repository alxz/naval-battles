// M3c: a course that is poor for the wind is replaced by a better angle.
import { describe, expect, it } from 'vitest';
import { slowCourseHeading, steerWithTacks } from './bot';
import { BOTS, SHIP_CLASSES } from './data';
import { twaDeg } from './angles';

const fluyt = SHIP_CLASSES['fluyt']!; // square rig, no-go 55
const wind = { fromRad: 0, strength: 0.8 };

describe('slowCourseHeading (M3c)', () => {
  it('a goal 62 degrees off the wind (a square rig makes almost nothing) is sailed on a wider angle', () => {
    const bot = { tack: 0 as const, tackSeconds: 0 };
    const goal = (62 * Math.PI) / 180;
    const h = slowCourseHeading(goal, fluyt, wind, bot, BOTS)!;
    expect(h).not.toBeNull();
    expect(twaDeg(h, wind.fromRad)).toBeGreaterThan(75);
    expect(bot.tack).toBe(1);
  });
  it('a good course (goal 130 degrees off the wind) stays straight', () => {
    const bot = { tack: 0 as const, tackSeconds: 0 };
    expect(slowCourseHeading((130 * Math.PI) / 180, fluyt, wind, bot, BOTS)).toBeNull();
    expect(steerWithTacks((130 * Math.PI) / 180, fluyt, wind, bot, BOTS)).toBeCloseTo((130 * Math.PI) / 180, 6);
  });
  it('slowShare 0 switches it off', () => {
    expect(slowCourseHeading((62 * Math.PI) / 180, fluyt, wind, { tack: 0, tackSeconds: 0 }, { ...BOTS, slowShare: 0 })).toBeNull();
  });
});
