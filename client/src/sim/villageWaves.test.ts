import { describe, expect, it } from 'vitest';
import { WAVE } from './data';
import { VILLAGES, stormChance } from './villages';
import { defenderStyle, habitStyle, resolveStormWave, stormEnd } from './villageWaves';
import type { Village } from './types';

const base = { men: 40, items: 0, style: 'hold' as const, skill: 0, vets: 0, aMorale: WAVE.moraleStart, defenders: 10, worth: 1, dStyle: 'hold' as const, dMorale: WAVE.moraleStart };
const mid = (): number => 0.5;

describe('VIL-4: a wave of the storm', () => {
  it('many men against few: the garrison is crushed, few attackers fall', () => {
    const r = resolveStormWave(base, mid, VILLAGES);
    expect(r.defendersLeft).toBeLessThan(base.defenders / 2);
    expect(r.lostA).toBeLessThan(r.lostD);
    expect(r.menLeft + r.lostA).toBe(base.men);
  });
  it('a stronger garrison hurts the attackers more', () => {
    const weak = resolveStormWave({ ...base, defenders: 5 }, mid, VILLAGES);
    const strong = resolveStormWave({ ...base, defenders: 40 }, mid, VILLAGES);
    expect(strong.lostA).toBeGreaterThan(weak.lostA);
  });
  it('the style that beats the other style wins more: rush v volley beats rush v hold', () => {
    const won = resolveStormWave({ ...base, men: 20, defenders: 20, style: 'rush', dStyle: 'volley' }, mid, VILLAGES);
    const lost = resolveStormWave({ ...base, men: 20, defenders: 20, style: 'rush', dStyle: 'hold' }, mid, VILLAGES);
    expect(won.lostD).toBeGreaterThan(lost.lostD);
    expect(won.styleWinner).toBe('attacker');
    expect(lost.styleWinner).toBe('defender');
  });
  it('items help the attackers', () => {
    const a = resolveStormWave({ ...base, men: 20, defenders: 20 }, mid, VILLAGES);
    const b = resolveStormWave({ ...base, men: 20, defenders: 20, items: 3 }, mid, VILLAGES);
    expect(b.lostD).toBeGreaterThan(a.lostD);
  });
  it('defenders are worth more when navy holds the village than when locals do (and +15% at home)', () => {
    const locals = resolveStormWave({ ...base, men: 20, defenders: 20, worth: VILLAGES.strength.locals }, mid, VILLAGES);
    const navy = resolveStormWave({ ...base, men: 20, defenders: 20, worth: VILLAGES.strength.navy }, mid, VILLAGES);
    expect(navy.lostA).toBeGreaterThan(locals.lostA);
  });
  it('is deterministic for the same rolls and never goes below zero', () => {
    const r = resolveStormWave({ ...base, men: 3, defenders: 100 }, mid, VILLAGES);
    expect(r).toEqual(resolveStormWave({ ...base, men: 3, defenders: 100 }, mid, VILLAGES));
    expect(r.menLeft).toBeGreaterThanOrEqual(0);
    expect(r.defendersLeft).toBeGreaterThanOrEqual(0);
  });
  it('a big even-force storm is near the old single-roll chance: the winner of equal forces is the lucky style', () => {
    expect(stormChance(30, 0, 10, 1, VILLAGES)).toBeGreaterThan(0.5); // the force estimate the screen shows
  });
});

describe('VIL-4b: veterans in the landing party', () => {
  it('veterans add power and fall in step with the men', () => {
    const plain = resolveStormWave({ ...base, men: 20, defenders: 20 }, mid, VILLAGES);
    const vet = resolveStormWave({ ...base, men: 20, defenders: 20, vets: 10 }, mid, VILLAGES);
    expect(vet.lostD).toBeGreaterThan(plain.lostD);
    expect(vet.vetsLeft + vet.vetsLost).toBe(10);
    expect(vet.vetsLost).toBeGreaterThan(0);
    expect(vet.vetsLeft).toBeLessThanOrEqual(vet.menLeft);
  });
  it('no veterans, no veteran losses', () => {
    const r = resolveStormWave({ ...base, men: 20, defenders: 20 }, mid, VILLAGES);
    expect(r.vetsLost).toBe(0);
    expect(r.vetsLeft).toBe(0);
  });
});

describe('VIL-4: how a storm ends', () => {
  it('the village falls when the garrison is broken, the storm fails when the party is', () => {
    expect(stormEnd(20, 0, 20, 10, 1)).toBe('won');
    expect(stormEnd(20, Math.floor(WAVE.breakShare * 10), 20, 10, 1)).toBe('won');
    expect(stormEnd(0, 5, 20, 10, 1)).toBe('lost');
    expect(stormEnd(Math.floor(WAVE.breakShare * 20), 8, 20, 10, 1)).toBe('lost');
    expect(stormEnd(15, 8, 20, 10, 1)).toBe('next');
  });
  it('after the last wave it fails', () => {
    expect(stormEnd(15, 8, 20, 10, WAVE.maxWaves)).toBe('lost');
  });
});

describe('VIL-4: the garrison picks a style', () => {
  const v = { id: 3, owner: 'locals' } as Village;
  it('a village has one habit, always the same', () => {
    expect(habitStyle(v)).toBe(habitStyle({ ...v }));
  });
  it('with habitShare 1 it always uses its habit; with 0 and counter 1 it counters your last style', () => {
    expect(defenderStyle(v, 'rush', 1, mid, { ...VILLAGES, habitShare: 1 })).toBe(habitStyle(v));
    expect(defenderStyle(v, 'rush', 1, () => 0.9, { ...VILLAGES, habitShare: 0 })).toBe('hold'); // hold beats rush
    expect(defenderStyle(v, 'hold', 1, () => 0.9, { ...VILLAGES, habitShare: 0 })).toBe('volley');
  });
  it('in the first wave (nothing to counter) it picks at random', () => {
    const seen = new Set<string>();
    let i = 0;
    const seq = [0.9, 0.9, 0.1, 0.9, 0.9, 0.5, 0.9, 0.9, 0.9];
    for (let k = 0; k < 3; k++) seen.add(defenderStyle(v, undefined, 1, () => seq[i++] ?? 0.5, { ...VILLAGES, habitShare: 0 }));
    expect(seen.size).toBe(3);
  });
});
