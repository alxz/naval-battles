// FIX-2 (your test 1 Jan): which goal the Solo battle gives next. The goal of the voyage pays nothing, the quest board does: so the goal is never
// an errand that the board offers in that port now, or that you already carry as a job. Pure: no Phaser (scenes/sea/GoalKeeper.ts keeps the goal).
import { contractOf, offersFor } from '../sim/contracts';
import { chooseGoal, sameErrand } from '../sim/goals';
import type { Goal, GoalState } from '../sim/goals';
import { safePortIndex } from '../sim/law';
import { PORTS } from '../sim/port';
import type { Port } from '../sim/port';
import type { PlayerSide } from '../sim/sides';
import type { World } from '../sim/types';

export interface NextGoalInput {
  /** The seed of the battle, and how many goals it had before this one. */
  seed: number;
  number: number;
  was: Goal | undefined;
  world: World;
  myId: number;
  side: PlayerSide;
  at: { x: number; y: number };
}

/** Is this errand on the board of its port now, or in your hands as a job? */
export function errandPays(world: World, myId: number, goal: Goal, ports: readonly Port[] = PORTS): boolean {
  if (goal.kind !== 'carry') return false;
  const me = world.ships.find((s) => s.id === myId);
  return sameErrand(goal, contractOf(world, myId)) || (!!me && offersFor(world, me, goal.fromPort, ports).some((o) => sameErrand(goal, o)));
}

/** The next goal: another kind than the one before, no port you lie in already, no errand that the board pays for. */
export function nextGoal(i: NextGoalInput, ports: readonly Port[] = PORTS): GoalState | null {
  let made: GoalState | null = null;
  for (let k = 0; k < 12; k++) {
    made = chooseGoal(i.seed + i.number * 7 + k * 5, i.world.ships, i.myId, i.side, ports, i.world.villages?.length ?? 0, true, i.at);
    const g = made?.goal;
    if (!g) break;
    if (g.kind === 'reachPort' && safePortIndex(i.at.x, i.at.y, ports) === g.port) continue;
    if (i.number > 0 && i.was && g.kind === i.was.kind) continue;
    if (errandPays(i.world, i.myId, g, ports)) continue;
    break;
  }
  return made;
}

/** A battle saved before FIX-2 did not keep the number of its goals: a number that it has hardly reached, so that no old goal comes again. */
export const goalNumberOf = (saved: number | undefined, seconds: number): number => saved ?? Math.ceil(seconds / 60);
