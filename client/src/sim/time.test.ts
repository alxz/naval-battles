import { describe, expect, it } from 'vitest';
import { STEPS_PER_MINUTE, STEPS_PER_SECOND, STEP_SECONDS, onTheSecond, worldSeconds } from './time';

describe('AU2-3: the clock of the world', () => {
  it('counts the steps of a second and of a minute', () => {
    expect(STEP_SECONDS * STEPS_PER_SECOND).toBe(1);
    expect(worldSeconds({ tick: STEPS_PER_MINUTE })).toBe(60);
    expect([0, 1, 29, 30, 31, 60].filter((tick) => onTheSecond({ tick }))).toEqual([0, 30, 60]);
  });
});
