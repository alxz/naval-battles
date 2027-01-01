import { beforeAll, describe, expect, it } from 'vitest';
import { offersFor } from '../sim/contracts';
import { chooseGoal, sameErrand } from '../sim/goals';
import type { Goal } from '../sim/goals';
import type { Port } from '../sim/port';
import type { World } from '../sim/types';
import { createWorld, enemiesFor } from '../sim/world';
import { errandPays, goalNumberOf, nextGoal } from './nextGoal';

const port = (name: string, x: number): Port => ({ name, x, y: 0, owner: 'pirates', haven: true }) as unknown as Port;
const HAVENS = [port('Pirate Haven', -9000), port('Cutlass Cove', 12000)];

describe('FIX-2: the next goal of a Solo battle', () => {
  let world: World;
  beforeAll(() => {
    world = createWorld(5, enemiesFor(5, 6));
    world.ships.forEach((s, i) => Object.assign(s, { team: i, nation: i === 0 ? 'pirates' : 'spain' }));
  });
  const at = { x: 0, y: 0 };
  const draw = (seed: number, number: number, was?: Goal, w = world): Goal => nextGoal({ seed, number, was, world: w, myId: w.ships[0]!.id, side: 'pirate', at }, HAVENS)!.goal;

  it('never the errand that the board of that port pays for now', () => {
    let twins = 0;
    for (let seed = 1; seed < 1500; seed++) {
      const plain = chooseGoal(seed, world.ships, world.ships[0]!.id, 'pirate', HAVENS, 0, true, at)!.goal;
      if (errandPays(world, world.ships[0]!.id, plain, HAVENS)) twins++;
      const g = draw(seed, 0);
      if (g.kind === 'carry') expect(offersFor(world, world.ships[0]!, g.fromPort, HAVENS).some((o) => sameErrand(g, o))).toBe(false);
    }
    expect(twins).toBeGreaterThan(20); // (two havens only: it happened often)
  });

  it('never the job you have taken already', () => {
    const w = { ...world, contracts: [{ shipId: world.ships[0]!.id, kind: 'spy', fromPort: 0, toPort: 1, pay: 1510, acceptedTick: 0, toName: 'Cutlass Cove' }] } as World;
    for (let seed = 1; seed < 800; seed++) {
      const g = draw(seed, 0, undefined, w);
      expect(g.kind === 'carry' && g.what === 'spy' && g.toPort === 1).toBe(false);
    }
  });

  it('another kind than the goal before', () => {
    for (let seed = 1; seed < 300; seed++) {
      const first = draw(seed, 0);
      expect(draw(seed, 1, first).kind).not.toBe(first.kind);
    }
  });

  it('a reload keeps the number of the goals, so an old one does not come back; an old save guesses high', () => {
    expect(goalNumberOf(2, 7000)).toBe(2);
    expect(goalNumberOf(undefined, 95 * 60)).toBe(95);
  });
});
