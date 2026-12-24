import { describe, expect, it } from 'vitest';
import boarding from '../data/boarding.json';
import tune from '../data/boardScreen.json';
import { BATTLE_SOUNDS, SHARK_SECONDS, WAVE_T, arcAt, crySound, flames, screams, sharkAt, soundFirst, soundSeconds, soundSlot } from './boardFx';

describe('BS-1c the sounds', () => {
  it('has a horn and words for every cry of the data', () => {
    for (const style of ['rush', 'volley', 'hold'] as const) {
      boarding.cries[style].forEach((_, line) => expect(crySound(style, line)).toBe(`bs-cry-${style}-${line}`));
      expect(crySound(style, boarding.cries[style].length)).toBeUndefined();
    }
  });

  it('has a file in public/assets/sounds for every name', () => {
    const files = Object.keys(import.meta.glob('../../public/assets/sounds/bs-*.wav', { query: '?url' }));
    for (const key of BATTLE_SOUNDS) expect(files.some((f) => f.endsWith(`/${key}.wav`))).toBe(true);
  });

  it('keeps no more than the limit at once, but cries always', () => {
    let ends: number[] = [];
    for (let i = 0; i < 7; i++) ends = soundSlot(ends, 0, 1, 7, false)!;
    expect(ends.length).toBe(7);
    expect(soundSlot(ends, 0.5, 1, 7, false)).toBeNull();
    expect(soundSlot(ends, 0.5, 1, 7, true)!.length).toBe(8);
    expect(soundSlot(ends, 1.5, 1, 7, false)).toEqual([2.5]); // the old ones have ended
    expect(soundFirst('bs-cry-rush-0')).toBe(true);
    expect(soundFirst('bs-agh-2')).toBe(true);
    expect(soundFirst('musket')).toBe(false);
    expect(soundSeconds('bs-cry-hold-2')).toBeGreaterThan(soundSeconds('musket'));
  });

  it('screams at most three times a wave, on the side of those who fell, inside the fight', () => {
    expect(screams(0, 0, 1)).toEqual([]);
    expect(screams(0, 1, 1).map((s) => s.side)).toEqual(['d']);
    const many = screams(8, 9, 5);
    expect(many.length).toBe(3);
    expect(new Set(many.map((s) => s.side)).size).toBe(2);
    expect(new Set(many.map((s) => s.key)).size).toBe(3);
    for (const s of many) {
      expect(s.at).toBeGreaterThan(WAVE_T.over);
      expect(s.at).toBeLessThan(WAVE_T.fightEnd);
    }
    expect(screams(5, 0, 2).every((s) => s.side === 'a')).toBe(true);
  });
});

describe('BS-1c the look', () => {
  it('lets a fire grow and die with the wave', () => {
    expect(flames(0, 3, 1)).toEqual([]);
    expect(flames(1, 0, 1)).toEqual([]);
    const full = flames(1, 3, 1);
    expect(full.length).toBe(5);
    expect(Math.max(...full.map((f) => f.h))).toBeGreaterThan(Math.max(...flames(0.1, 3, 1).map((f) => f.h)));
    expect(tune.waveSeconds).toBeGreaterThan(WAVE_T.grenade + 1);
  });

  it('brings a shark up, lets it circle and takes it down', () => {
    expect(sharkAt(0, 0, 10, 5).show).toBe(0);
    expect(sharkAt(2, 0, 10, 5).show).toBe(1);
    expect(sharkAt(SHARK_SECONDS, 0, 10, 5).show).toBe(0);
    const p = sharkAt(0, 0, 10, 5);
    expect(p.x).toBeCloseTo(10);
    expect(p.y).toBeCloseTo(0);
  });

  it('throws along an arch', () => {
    expect(arcAt({ x: 0, y: 0 }, { x: 10, y: 0 }, 0.5, 8)).toEqual({ x: 5, y: -8 });
    expect(arcAt({ x: 0, y: 0 }, { x: 10, y: 4 }, 2, 8).x).toBe(10);
  });
});
