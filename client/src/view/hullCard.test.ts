import { describe, expect, it } from 'vitest';
import { SHIP_CLASSES } from '../sim/data';
import type { BrokenGun, ShipState, WoundKind } from '../sim/types';
import { createWorld } from '../sim/world';
import { HULL_H, HULL_W, gunX, hullCard, hullPicture, pickPart } from './hullCard';
import { crossRects, hudLayout, overlaps } from './hudLayout';

const hurt = (wounds: Partial<Record<WoundKind, number>>, gunsOut?: BrokenGun[], shipClass = 'brigantine'): ShipState => ({ ...createWorld(1, 0).ships[0]!, shipClass, wounds: { ...wounds, ...(gunsOut ? { gun: 1 } : {}) }, ...(gunsOut ? { gunsOut } : {}) });
const ALL: Partial<Record<WoundKind, number>> = { fire: 0.4, leak: 1, rudder: 0.5, mast: 1, jib: 1 };
const GUNS: BrokenGun[] = [{ side: 'starboard', gun: 1 }, { side: 'port', gun: 4 }];

describe('BT-1: the picture of your ship', () => {
  it('a sound ship has none; the words say what the crew does', () => {
    const l = hudLayout(640, 360, false);
    const card = (s: ShipState) => hullCard(s, l, false, 640, 360);
    expect(card(createWorld(1, 0).ships[0]!)).toBeNull();
    expect(card(hurt(ALL))!.words).toMatch(/^FIGHTING THE FIRE \d+ S$/);
    expect(card(hurt({}, GUNS))!.words).toMatch(/^MENDING GUN \d+ S$/);
    expect(card(hurt({}, GUNS))!.help).not.toBe('');
    expect(card(hurt({ jib: 1 }))!.help).toBe('');
    expect(card(hurt({}, GUNS))!.key).not.toBe(card(hurt({}, [GUNS[1]!, GUNS[0]!]))!.key);
  });

  it('stands free of the panels, the crosses and the map on every screen, its words too', () => {
    for (const [w, h, touch] of [[640, 360, false], [960, 540, false], [563, 260, true], [466, 215, true], [422, 195, true], [590, 410, true], [500, 800, false]] as const) {
      const l = hudLayout(w, h, touch);
      const c = hullCard(hurt(ALL, GUNS), l, touch, w, h)!;
      const words = { x: c.textX, y: c.textY, w: 105, h: 18 };
      for (const r of [c.r, words]) {
        expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h, `${w}x${h}`).toBe(true);
        for (const o of [l.ship, l.minimap, ...(touch ? [crossRects(w, h).move, crossRects(w, h).fire] : [l.guns, l.sound])]) expect(overlaps(r, o), `${w}x${h}`).toBe(false);
      }
      expect(overlaps(c.r, words)).toBe(false);
    }
  });

  it('the picture has its size for every class; a broken gun turns red, the one in work green', () => {
    for (const shipClass of Object.keys(SHIP_CLASSES)) {
      const p = hullPicture(hurt(ALL, undefined, shipClass));
      expect(p.length).toBe(HULL_H);
      expect(p.every((r) => r.length === HULL_W)).toBe(true);
    }
    const inks = (s: ShipState, side: 'port' | 'starboard', gun: number): Set<number> => {
      const n = SHIP_CLASSES[s.shipClass]!.gunsPerSide;
      const x = gunX(gun, n);
      const rows = hullPicture(s).slice(side === 'port' ? 0 : HULL_H - 7, side === 'port' ? 7 : HULL_H);
      return new Set(rows.flatMap((r) => r.slice(x - 1, x + 2)));
    };
    for (const c of ['brigantine', 'frigate']) {
      const s = hurt({}, GUNS, c);
      expect(inks(s, 'starboard', 1).has(0x7ae868)).toBe(true);
      expect(inks(s, 'port', 4).has(0xd63c2c)).toBe(true);
      expect(inks(s, 'port', 2).has(0xffd44a)).toBe(true);
    }
  });

  it('a press picks the nearest broken part, never a whole one', () => {
    const s = hurt({ rudder: 1 }, GUNS);
    expect(pickPart(s, 50, 2)).toEqual({ wound: 'gun', side: 'port' });
    expect(pickPart(s, 50, 44)).toEqual({ wound: 'gun', side: 'starboard' });
    expect(pickPart(s, 5, 23)).toEqual({ wound: 'rudder' });
    expect(pickPart(hurt({ rudder: 1 }), 110, 40)).toEqual({ wound: 'rudder' });
    expect(pickPart(hurt({}), 50, 20)).toBeNull();
  });
});
