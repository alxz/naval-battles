// AU2-3: the clock of the world. One step is 1/30 of a second; the number stands here and nowhere else.
// This file imports nothing but a type, so everybody may import it (before, many files kept a number of their own because `step.ts` imports them).
import type { World } from './types';

export const STEPS_PER_SECOND = 30;
/** One simulation step in seconds. */
export const STEP_SECONDS = 1 / STEPS_PER_SECOND;
export const STEPS_PER_MINUTE = 60 * STEPS_PER_SECOND;

/** The age of the world in seconds. */
export function worldSeconds(world: Pick<World, 'tick'>): number {
  return world.tick / STEPS_PER_SECOND;
}

/** Is this the step on which the things of "once a second" are done? */
export function onTheSecond(world: Pick<World, 'tick'>): boolean {
  return world.tick % STEPS_PER_SECOND === 0;
}
