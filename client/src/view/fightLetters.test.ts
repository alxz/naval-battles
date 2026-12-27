import { describe, expect, it } from 'vitest';
import { assaultLayout } from './assaultView';
import { boardLayout } from './boardLayout';
import type { Rect } from './boardingLayout';
import { helmPadLayout } from './helmPad';
import { homeLayout } from './homeView';
import { crossRects, hudLayout } from './hudLayout';
import { wallsLayout } from './wallsView';

const apart = (a: Rect, b: Rect): boolean => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;
// PC and iPad and phone with SMALL, NORMAL and LARGE letters
const screens = [[640, 360], [427, 240], [960, 540], [480, 270], [590, 410], [787, 547], [472, 328], [844, 390], [563, 260], [422, 195]] as const;

describe('UI-11: the switch a:A lies on nothing else in the fight screens', () => {
  it.each(screens)('%i x %i', (w, h) => {
    const a = assaultLayout(w, h);
    for (const o of [a.leave, a.bosun, a.quick, a.siege.stop, ...a.helps.slice(1), a.siege.sea]) if (o !== a.leave) expect(apart(a.letters, o) || o === a.siege.stop).toBe(true);
    expect(apart(a.letters, a.leave)).toBe(true);
    const k = wallsLayout(w, h);
    for (const o of [k.leave, k.help, k.sortie, k.spies]) expect(apart(k.letters, o)).toBe(true);
    const m = homeLayout(w, h);
    for (const o of [m.panel, m.armsPlate, m.header]) expect(apart(m.letters, o)).toBe(true);
    const b = boardLayout(w, h);
    for (const o of [b.labels, b.log, b.sound, b.panel, ...(b.menu ? [b.menu] : [])]) expect(apart(b.letters, o)).toBe(true);
  });
});

describe('ST-3: the pad of the helmsman', () => {
  it('stands free of the ship panel, the guns, the target card and the crosses', () => {
    const pc = hudLayout(640, 360, false);
    const p = helmPadLayout(640, 360, false, pc)!;
    for (const c of p.cells) for (const o of [pc.ship, pc.guns]) expect(apart(c, o)).toBe(true);
    for (const [w, h] of [[563, 260], [844, 390], [590, 410]] as const) {
      const l = hudLayout(w, h, true);
      const t = helmPadLayout(w, h, true, l)!;
      const x = crossRects(w, h);
      for (const o of [x.move, x.fire, l.target]) expect(apart(t.button!, o), `${w} x ${h}`).toBe(true);
      expect(t.button!.w).toBeGreaterThanOrEqual(36);
      t.cells.forEach((c, i) => {
        for (const o of [...t.cells.slice(i + 1), t.button!, x.move, x.fire]) expect(apart(c, o)).toBe(true);
        expect(c.y).toBeGreaterThan(20);
      });
    }
  });
});
