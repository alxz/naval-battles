import { describe, expect, it } from 'vitest';
import type { ShipState, SimEvent, WoundKind } from '../sim/types';
import { createWorld } from '../sim/world';
import { targetRows } from './targetInfo';
import { nextWound, woundCry, WOUND_INK, woundList, WOUND_SIGNS } from './woundView';

const hurt = (wounds: Partial<Record<WoundKind, number>>, mendFirst?: WoundKind): ShipState => ({ ...createWorld(1, 0).ships[0]!, wounds, ...(mendFirst ? { mendFirst } : {}) });
const ALL = { fire: 0.4, leak: 1, rudder: 0.5, mast: 1 };

describe('ST-2: the wounds in signs and words', () => {
  it('J goes round the open wounds', () => {
    expect(nextWound(hurt({ leak: 1 }))).toBeNull();
    expect(nextWound(hurt(ALL))).toBe('leak');
    expect(nextWound(hurt(ALL, 'mast'))).toBe('fire');
  });

  it('cries: yours first, then what you did, then what is mended', () => {
    const e = (shipId: number, byShipId: number, kind: WoundKind, stage: 'hit' | 'mended' | 'sank'): SimEvent => ({ type: 'wound', shipId, byShipId, kind, stage });
    expect(woundCry([e(2, 1, 'mast', 'hit'), e(1, 2, 'fire', 'hit')], 1)).toEqual({ words: 'FIRE ABOARD!', good: false });
    expect(woundCry([e(1, 2, 'leak', 'mended'), e(2, 1, 'mast', 'hit')], 1)).toEqual({ words: 'HER MAST IS HIT', good: true });
    expect(woundCry([e(1, 2, 'leak', 'mended')], 1)!.good).toBe(true);
    expect(woundCry([e(3, 2, 'leak', 'hit')], 1)).toBeNull();
    expect(woundCry([{ ...e(1, 2, 'gun', 'hit'), side: 'port' } as SimEvent], 1)!.words).toBe('A PORT GUN IS BROKEN'); // BT-1
  });

  it('the signs are whole pictures; the window of a near ship lists her wounds', () => {
    for (const rows of Object.values(WOUND_SIGNS)) {
      expect(rows.length).toBe(11);
      for (const r of rows) {
        expect(r.length).toBe(11);
        for (const ch of r) expect(ch === '.' || ch in WOUND_INK).toBe(true);
      }
    }
    expect(woundList(hurt({}))).toBe('NONE SEEN');
    expect(woundList({ ...hurt({ gun: 1, jib: 1 }), gunsOut: [{ side: 'port', gun: 0 }, { side: 'port', gun: 1 }] })).toBe('FORE SAIL, GUNS: 2');
    const f = { shipClass: 'frigate', best: 4, detail: 2 as const, distanceM: 200, headingRad: 0, speedMps: 5, hullShare: 1, sailShare: 1, crewShare: 1, flag: null, flagSure: true, wounds: woundList(hurt(ALL)), sunk: false, repairing: false, friend: false };
    expect(targetRows(f).find((r) => r[0] === 'DAMAGE')?.[1]).toBe('FIRE, LEAK, RUDDER, MAST');
    expect(targetRows({ ...f, detail: 1 }).some((r) => r[0] === 'DAMAGE')).toBe(false);
  });
});
