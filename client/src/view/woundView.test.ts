import { describe, expect, it } from 'vitest';
import type { ShipState, SimEvent, WoundKind } from '../sim/types';
import { createWorld } from '../sim/world';
import { hudLayout, crossRects, overlaps } from './hudLayout';
import { targetRows } from './targetInfo';
import { nextWound, woundCry, WOUND_INK, woundList, woundRow, WOUND_SIGNS } from './woundView';

const hurt = (wounds: Partial<Record<WoundKind, number>>, mendFirst?: WoundKind): ShipState => ({ ...createWorld(1, 0).ships[0]!, wounds, ...(mendFirst ? { mendFirst } : {}) });
const ALL = { fire: 0.4, leak: 1, rudder: 0.5, mast: 1 };

describe('ST-2: the row of wounds', () => {
  it('a sound ship has none; else the wound in work stands first', () => {
    const l = hudLayout(640, 360, false);
    expect(woundRow(createWorld(1, 0).ships[0]!, l, false)).toBeNull();
    const r = woundRow(hurt(ALL, 'mast'), l, false)!;
    expect(r.cells.map((c) => c.kind)).toEqual(['mast', 'fire', 'leak', 'rudder']);
    expect(r.cells.map((c) => c.now)).toEqual([true, false, false, false]);
    expect(r.words).toMatch(/^MENDING MAST \d+ S$/);
    expect(woundRow(hurt({ fire: 0.4 }), l, false)!.words).toMatch(/^FIGHTING THE FIRE \d+ S$/);
  });

  it('stands free of the panels, the crosses and the map on every screen; a finger can hit it', () => {
    for (const [w, h, touch] of [[640, 360, false], [960, 540, false], [563, 260, true], [466, 215, true], [590, 410, true], [500, 800, false]] as const) {
      const l = hudLayout(w, h, touch);
      const row = woundRow(hurt(ALL), l, touch)!;
      for (const c of row.cells) {
        expect(c.r.x >= 0 && c.r.y >= 0 && c.r.x + c.r.w <= w && c.r.y + c.r.h <= h).toBe(true);
        for (const o of [l.ship, l.minimap, ...(touch ? [crossRects(w, h).move, crossRects(w, h).fire] : [l.guns, l.sound])]) expect(overlaps(c.r, o), `${w}x${h} ${c.kind}`).toBe(false);
        if (touch) expect(c.r.w).toBeGreaterThanOrEqual(30);
      }
    }
  });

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
    const f = { shipClass: 'frigate', best: 4, detail: 2 as const, distanceM: 200, headingRad: 0, speedMps: 5, hullShare: 1, sailShare: 1, crewShare: 1, flag: null, flagSure: true, wounds: woundList(hurt(ALL)), sunk: false, repairing: false, friend: false };
    expect(targetRows(f).find((r) => r[0] === 'DAMAGE')?.[1]).toBe('FIRE, LEAK, RUDDER, MAST');
    expect(targetRows({ ...f, detail: 1 }).some((r) => r[0] === 'DAMAGE')).toBe(false);
  });
});
