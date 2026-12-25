import { describe, expect, it } from 'vitest';
import { AssaultFight, FIGHT_T, brokenRoad, fallen, homes, route } from './assaultFight';
import type { RoundShow } from './assaultFight';

const show = (over: Partial<RoundShow> = {}): RoundShow => ({
  round: 1, phase: 'roads', next: 'roads', aStyle: 'rush', dStyle: 'volley', beforeA: [6, 10, 8, 0], beforeD: [5, 8, 4, 0], afterA: [5, 8, 7, 0], afterD: [3, 6, 2, 0],
  lostA: 4, lostD: 6, means: ['smoke', 'fire', 'grenades'], repelled: [false, false, false], end: 'next', ...over,
});
const run = (f: AssaultFight, seconds: number): void => {
  for (let t = 0; t < seconds; t += 1 / 30) f.update(1 / 30);
};
const up = (f: AssaultFight, side: 'a' | 'd', group?: number): number => f.men.filter((m) => m.side === side && m.pose !== 'lie' && !m.leaves && (group === undefined || m.group === group)).length;

describe('VB-1c: a round acted out by little men', () => {
  it('losses fall on the roads where they were, and a loss is always seen', () => {
    expect(fallen([6, 10, 8, 0], [5, 8, 7, 0], 4, [6, 10, 8, 0])).toEqual([1, 2, 1, 0]);
    expect(fallen([6, 10, 8, 0], [0, 0, 0, 20], 4, [6, 10, 8, 0]).reduce((s, n) => s + n, 0)).toBeGreaterThan(2); // they moved: shared by numbers
    expect(fallen([60, 0, 0, 0], [59, 0, 0, 0], 1, [12, 0, 0, 0])).toEqual([1, 0, 0, 0]);
    expect(fallen([5, 0, 0, 0], [5, 0, 0, 0], 0, [5, 0, 0, 0])).toEqual([0, 0, 0, 0]);
  });

  it('nobody crosses the palisade but by a road', () => {
    const way = route({ x: 320, y: 230 }, { x: 318, y: 120 }, 2);
    expect(way.some((p) => p.x === 518 && p.y === 186)).toBe(true);
    expect(route({ x: 120, y: 230 }, { x: 320, y: 240 }, -1)).toEqual([{ x: 320, y: 240 }]);
    expect(brokenRoad([6, 0, 12, 0], [5, 8, 3, 0])).toBe(2);
  });

  it('after a round as many stand as the numbers say', () => {
    const f = new AssaultFight();
    f.reset('garrison');
    f.place([6, 10, 8, 0], [5, 8, 4, 0], 'roads');
    expect(up(f, 'a')).toBe(24);
    f.play(show());
    expect(f.playing).toBe(true);
    run(f, FIGHT_T.done + 0.2);
    expect(f.playing).toBe(false);
    expect([up(f, 'a', 0), up(f, 'a', 1), up(f, 'a', 2)]).toEqual([5, 8, 7]);
    expect([up(f, 'd', 0), up(f, 'd', 1), up(f, 'd', 2)]).toEqual([3, 6, 2]);
    expect(f.men.filter((m) => m.pose === 'lie')).toHaveLength(10);
  });

  it('smoke, fire, grenades and shots are seen and heard', () => {
    const f = new AssaultFight();
    f.reset('garrison');
    f.place([6, 10, 8, 0], [5, 8, 4, 0], 'roads');
    f.play(show());
    const seen = new Set<string>();
    const heard = new Set<string>();
    for (let t = 0; t < FIGHT_T.over; t += 1 / 30) {
      f.update(1 / 30);
      for (const e of f.fx) seen.add(e.type);
      for (const s of f.sounds) heard.add(s.key);
    }
    expect([...seen].sort()).toEqual(['boom', 'chip', 'flash', 'pot', 'puff', 'spark'].filter((k) => k !== 'chip' || seen.has('chip')));
    for (const k of ['musket', 'roar', 'steel', 'bs-grenade', 'bs-fire']) expect(heard.has(k)).toBe(true);
    expect(f.burning[1]).toBeGreaterThan(0); // the gate burns on
  });

  it('a road broken: all run to the square; the watch of the strong house goes inside', () => {
    const f = new AssaultFight();
    f.reset('garrison');
    f.place([0, 12, 0, 0], [0, 8, 0, 0], 'roads');
    f.play(show({ beforeA: [0, 12, 0, 0], beforeD: [0, 8, 0, 0], afterA: [0, 0, 0, 10], afterD: [0, 0, 0, 5], lostA: 2, lostD: 3, next: 'square', means: ['axes', 'powder', 'axes'] }));
    run(f, 9);
    expect(f.broken[1]).toBe(true);
    expect(up(f, 'a', 3)).toBe(10);
    expect(f.men.filter((m) => m.side === 'a' && m.pose !== 'lie').every((m) => m.y < 175)).toBe(true);
    f.place([0, 0, 0, 10], [0, 0, 0, 5], 'citadel');
    run(f, 6);
    expect(up(f, 'd')).toBe(0);
  });

  it('beaten: the men run back to the boats', () => {
    const f = new AssaultFight();
    f.reset('hamlet');
    f.place([3, 3, 3, 0], [4, 4, 4, 0], 'roads');
    f.play(show({ beforeA: [3, 3, 3, 0], afterA: [1, 1, 1, 0], afterD: [4, 4, 4, 0], lostA: 6, lostD: 0, end: 'lost' }));
    run(f, 8);
    expect(up(f, 'a')).toBe(0);
    expect(homes('d', 1, 'roads', 9, 'garrison').every((p) => p.y < 175)).toBe(true);
  });
});
