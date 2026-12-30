import { describe, expect, it } from 'vitest';
import shipArt from '../data/shipArt.json';
import { FLAG_CLASSES, flagPlace, flagTile } from './flagArt';
import { FLAG_KEYS } from './flags';
import { SHIP_CLASSES } from '../sim/data';
import { shipBar } from './shipBar';

describe('FLAG-1: the flag on the picture of a ship', () => {
  it('every class has every flag in every direction, inside the picture of the ship', () => {
    expect([...FLAG_CLASSES].sort()).toEqual([...shipArt.classes].sort());
    for (const c of FLAG_CLASSES) {
      for (const detail of shipArt.details) {
        const size = (shipArt.frames as Record<string, number>)[c]! * detail;
        const t = flagTile(c, detail)!;
        expect(t.at).toHaveLength(32);
        for (const [x, y] of t.at) expect(x! >= 0 && y! >= 0 && x! + t.w <= size && y! + t.h <= size, `${c} ${detail}`).toBe(true);
        for (const key of FLAG_KEYS) expect(flagPlace(c, detail, key, 0, 32, { x: size / 2, y: size * 0.6 }), `${c} ${key}`).not.toBeNull();
      }
    }
  });

  it('stands on its place in the picture; 16 directions take every second one', () => {
    const t = flagTile('sloop', 1)!;
    const p = flagPlace('sloop', 1, 'spain', 5, 32, { x: 40, y: 48 })!;
    expect(40 - p.originX * t.w).toBeCloseTo(t.at[5]![0]!, 6);
    expect(48 - p.originY * t.h).toBeCloseTo(t.at[5]![1]!, 6);
    expect(p.frame).toBe(32 + 5);
    expect(flagPlace('sloop', 1, 'england', 3, 16, { x: 40, y: 48 })!.frame).toBe(6);
  });

  it('an unknown class has none', () => {
    expect(flagPlace('raft', 1, 'spain', 0, 32, { x: 0, y: 0 })).toBeNull();
  });
});

describe('FLAG-1: the bars', () => {
  it('stand over the flag of every class, in every direction', () => {
    for (const c of FLAG_CLASSES) {
      const y = shipBar(SHIP_CLASSES[c]!, 0, 0, 0, 1, 1, c).y;
      const top = Math.min(...flagTile(c, 1)!.at.map((p) => p[1]!)) - (shipArt.frames as Record<string, number>)[c]! * shipArt.anchorY;
      expect(y + 3, c).toBeLessThan(top);
    }
  });
});
