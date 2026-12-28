// HYD-1: the words, the marks and the shape of the hydra.
import { describe, expect, it } from 'vitest';
import { LEGENDS } from '../sim/legends';
import type { ShipState, SimEvent, World } from '../sim/types';
import { NECK_M, arcHeight, beastParts, facing, neckPoints } from './hydraShape';
import { legendMarks, legendMessage } from './legendUi';
import { WORDS_MAX, shortMessage } from './shortMessage';

const me = { id: 1, x: 0, y: 0, headingRad: 0 } as ShipState;
const at = { id: 3, x: 200, y: 0 };
const all: SimEvent[] = [
  { type: 'hydraBorn', ...at, activeInSeconds: 20 }, { type: 'hydraRises', ...at }, { type: 'hydraHit', shipId: 1, hydraId: 3, head: 0, hp: 0, cut: true, left: 3 },
  { type: 'hydraGrown', ...at, head: 0 }, { type: 'hydraSlain', id: 3, shipId: 1, gold: 900, shares: 1 }, { type: 'hydraGone', ...at, slain: false },
];

describe('the hydra on the screen', () => {
  it('every event near you has words, short enough for a phone; far away nothing is told', () => {
    for (const e of all) {
      const m = legendMessage(e, 1, me)!;
      expect(m, e.type).not.toBeNull();
      expect(shortMessage(m).words.length).toBeLessThanOrEqual(WORDS_MAX);
    }
    expect(legendMessage(all[0]!, 1, { ...me, x: 9000 })).toBeNull();
    expect(legendMessage({ ...all[2]!, left: 0 } as SimEvent, 1, me)).toBeNull();
  });

  it('a mark on the chart; only standing heads can be aimed at, and none while the sea boils', () => {
    const head = (more: object): object => ({ x: 1, y: 2, hp: 40, spitTick: 0, ...more });
    const w = { tick: 100, legends: { whirlpools: [], hydra: { id: 1, x: 10, y: 10, activeTick: 50, heads: [head({}), head({ growTick: 500 })] } } } as unknown as World;
    expect(legendMarks(w, me, false)).toEqual([{ kind: 'hydra', x: 10, y: 10, active: true }]);
    expect(beastParts(w)).toHaveLength(1);
    w.tick = 10;
    expect(beastParts(w)).toHaveLength(0);
  });

  it('a neck starts at the water, bends over to its prey and mirrors; the fire starts at the mouth and ends in the water', () => {
    const [r, l] = [neckPoints(1, 0, 1), neckPoints(1, 0, -1)];
    expect(r[0]).toMatchObject({ r: 0, u: 0 });
    expect(r.at(-1)!.u).toBeGreaterThan(NECK_M * 0.9);
    expect(r.at(-1)!.r).toBeGreaterThan(Math.min(...r.map((p) => p.r)) + 5);
    expect(l.at(-1)!.r).toBeCloseTo(-r.at(-1)!.r);
    expect(neckPoints(0.45, 0, 1).at(-1)!.u).toBeLessThan(NECK_M * 0.75);
    expect(arcHeight(0)).toBe(NECK_M);
    expect(arcHeight(1)).toBe(0);
    expect(facing({ x: 0, y: 0 }, { x: -5, y: 3 }, { x: 1, y: 0 })).toBe(-1);
    expect(LEGENDS.hydra.ammoDamage.chain).toBeGreaterThanOrEqual(LEGENDS.hydra.headHp);
  });
});
