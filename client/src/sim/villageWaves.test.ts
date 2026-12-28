import { describe, expect, it } from 'vitest';
import { VILLAGES } from './villages';
import { defenderChoice, habitStyle } from './villageWaves';
import type { Village } from './types';

const mid = (): number => 0.5;

describe('VIL-4: the garrison picks a style', () => {
  const v = { id: 3, owner: 'locals' } as Village;
  it('a village has one habit, always the same', () => {
    expect(habitStyle(v)).toBe(habitStyle({ ...v }));
  });
  it('with habitShare 1 it always uses its habit; with 0 and counter 1 it counters your last style', () => {
    expect(defenderChoice(v, 'rush', 1, mid, { ...VILLAGES, habitShare: 1 }).style).toBe(habitStyle(v));
    expect(defenderChoice(v, 'rush', 1, () => 0.9, { ...VILLAGES, habitShare: 0 }).style).toBe('hold'); // hold beats rush
    expect(defenderChoice(v, 'hold', 1, () => 0.9, { ...VILLAGES, habitShare: 0 }).style).toBe('volley');
  });
  it('in the first wave (nothing to counter) it picks at random', () => {
    const seen = new Set<string>();
    let i = 0;
    const seq = [0.9, 0.9, 0.1, 0.9, 0.9, 0.5, 0.9, 0.9, 0.9];
    for (let k = 0; k < 3; k++) seen.add(defenderChoice(v, undefined, 1, () => seq[i++] ?? 0.5, { ...VILLAGES, habitShare: 0 }).style);
    expect(seen.size).toBe(3);
  });
});
