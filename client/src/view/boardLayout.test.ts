// BS-1b: the layout of the new boarding screen.
import { describe, expect, it } from 'vitest';
import { boardLayout, boxes, offerBack } from './boardLayout';
import type { BoardLayout } from './boardLayout';
import type { Rect } from './boardingLayout';

const overlap = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Every set of buttons that can be on the screen at the same time. */
function pages(l: BoardLayout): Record<string, Rect[]> {
  const corner = l.big ? [l.log, l.sound, l.labels] : [];
  const styles = l.big ? [...l.posts, ...l.cards, l.ready, l.auto, l.gold, l.strike, l.details] : [l.men!, ...l.cards, l.ready];
  const out: Record<string, Rect[]> = {
    styles: [...corner, ...styles],
    details: [...corner, ...l.sliders, ...l.items, l.back],
    offer: [...corner, ...l.sums, l.offer, offerBack(l)],
    demand: [l.pay, l.fight],
    end: [l.go, l.story],
  };
  if (!l.big) {
    out['menu closed'] = [...styles, l.menu!];
    out['menu open'] = [...styles, l.auto, l.strike, l.log, l.gold, l.details, l.sound, l.labels];
    out['men open'] = [...styles, ...l.posts, ...l.aims];
  }
  return out;
}

describe('BS-1b layout', () => {
  for (const [w, h] of [[640, 360], [711, 400], [512, 384], [1024, 400], [519, 240], [422, 195], [379, 214], [422, 240]] as const) {
    it(`${w} x ${h}: every page fits, no button over another`, () => {
      const l = boardLayout(w, h);
      expect(l.big).toBe(h >= 330);
      expect(l.header.h + l.scene.h + l.panel.h).toBe(h);
      expect(l.scene.h).toBeGreaterThan(h * 0.55);
      for (const [name, list] of Object.entries(pages(l))) {
        list.forEach((r, i) => {
          expect(r.x, name).toBeGreaterThanOrEqual(0);
          expect(r.y, name).toBeGreaterThanOrEqual(0);
          expect(r.x + r.w, name).toBeLessThanOrEqual(w);
          expect(r.y + r.h, name).toBeLessThanOrEqual(h);
          expect(r.w, name).toBeGreaterThan(20);
          expect(r.h, name).toBeGreaterThan(12);
          for (let j = i + 1; j < list.length; j++) expect(overlap(r, list[j]!), `${name} ${i} ${j}`).toBe(false);
        });
      }
    });
  }
  it('boxes fill the row to the last pixel', () => {
    const b = boxes(3, 10, 0, 101, 5, 4);
    expect(b[2]!.x + b[2]!.w).toBe(111);
    expect(b[0]!.w).toBe(31);
  });
});
