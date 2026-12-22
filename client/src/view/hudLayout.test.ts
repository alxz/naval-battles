import { describe, expect, it } from 'vitest';
import { AMMO_ROW_H, EDGE_GAP, barColour, hudLayout, isCompact, mapFrame, overlaps, panelCovers, touchButtonRects } from './hudLayout';
import type { Rect } from './hudLayout';

// Logical screen sizes we use: computer, iPad, iPhone (landscape).
const screens = {
  computer: { w: 683, h: 384, touch: false },
  ipad: { w: 590, h: 410, touch: true },
  iphone: { w: 520, h: 240, touch: true },
  iphoneWide: { w: 633, h: 292, touch: true },
  computerTall: { w: 320, h: 427, touch: false }, // a browser window taller than wide (M3 step 4c)
  computerTall2: { w: 480, h: 640, touch: false },
};

function inside(r: Rect, w: number, h: number): boolean {
  return r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;
}

describe('hudLayout', () => {
  for (const [name, sc] of Object.entries(screens)) {
    it(`${name}: panels on the screen and not on top of each other`, () => {
      const l = hudLayout(sc.w, sc.h, sc.touch);
      for (const r of [l.ship, l.target, l.guns, l.sound, l.chart]) expect(inside(r, sc.w, sc.h)).toBe(true);
      for (const r of [l.ship, l.target, l.guns]) {
        expect(overlaps(l.sound, r)).toBe(false);
        expect(overlaps(l.chart, r)).toBe(false);
      }
      expect(overlaps(l.sound, l.chart)).toBe(false);
      expect(inside(l.minimap, sc.w, sc.h)).toBe(true);
      for (const r of [l.ship, l.target, l.guns, l.sound]) expect(overlaps(l.minimap, r)).toBe(false);
      expect(overlaps(l.ship, l.target)).toBe(false);
      expect(overlaps(l.ship, l.guns)).toBe(false);
      expect(overlaps(l.target, l.guns)).toBe(false);
      if (!sc.touch) {
        // The ammunition row above the guns panel is free too (M3 step 4c).
        const ammoRow = { x: l.guns.x, y: l.guns.y - AMMO_ROW_H, w: l.guns.w, h: AMMO_ROW_H };
        for (const r of [l.ship, l.target, l.minimap]) expect(overlaps(ammoRow, r)).toBe(false);
        expect(l.status.y).toBeLessThan(sc.touch ? sc.h : Math.min(l.ship.y, ammoRow.y));
      }
    });
  }

  it('computer: the target card at the top right; a tall window stacks the guns above my ship', () => {
    const wide = hudLayout(683, 384, false);
    expect(wide.target.x + wide.target.w).toBe(683 - 8);
    expect(wide.narrow).toBe(false);
    const tall = hudLayout(320, 427, false);
    expect(tall.narrow).toBe(true);
    expect(tall.guns.y + tall.guns.h).toBeLessThanOrEqual(tall.ship.y);
  });

  for (const name of ['ipad', 'iphone', 'iphoneWide'] as const) {
    it(`${name}: no panel under a touch button, buttons do not overlap`, () => {
      const sc = screens[name];
      const l = hudLayout(sc.w, sc.h, true);
      const buttons = [...Object.values(touchButtonRects(sc.w, sc.h)), l.sound, l.chart];
      for (const b of buttons) {
        expect(inside(b, sc.w, sc.h)).toBe(true);
        for (const r of [l.ship, l.target, l.guns]) expect(overlaps(b, r)).toBe(false);
      }
      // The big minimap (M3 step 4b) is under no button and at least twice a button wide.
      for (const btn of [...Object.values(touchButtonRects(sc.w, sc.h)), l.sound, l.autoZoom, l.spyglass]) expect(overlaps(l.minimap, btn)).toBe(false);
      expect(l.minimap.w).toBeGreaterThanOrEqual(2 * l.buttonSize);
      for (let i = 0; i < buttons.length; i++)
        for (let j = i + 1; j < buttons.length; j++) expect(overlaps(buttons[i]!, buttons[j]!)).toBe(false);
    });
  }

  it('M4e-5c: the binoculars stand at the right edge, under the minimap and above the gun strip; the gear is in the top row', () => {
    for (const [w, h] of [[520, 240], [633, 292], [590, 410], [1180, 400]] as const) {
      const b = touchButtonRects(w, h);
      const l = hudLayout(w, h, true);
      expect(b.zoom.x + b.zoom.w).toBe(w - EDGE_GAP);
      expect(b.zoom.y).toBeGreaterThanOrEqual(l.minimap.y + l.minimap.h);
      expect(b.zoom.y + b.zoom.h).toBeLessThanOrEqual(b.gunsUp.y);
      expect(b.gear.y).toBe(b.pause.y);
      expect(l.spyglass).toEqual(b.zoom);
    }
  });

  it('the gun-up button is straight above the gun-down button', () => {
    const b = touchButtonRects(590, 410);
    expect(b.gunsUp.x).toBe(b.gunsDown.x);
    expect(b.gunsUp.y).toBeLessThan(b.gunsDown.y);
  });
});

describe('HC-8: the two crosses of a phone', () => {
  it('the elevation strip stands at the right edge, over the starboard button and beside the bow button', () => {
    const b = touchButtonRects(844, 390);
    expect(b.gunsDown.x + b.gunsDown.w).toBeGreaterThanOrEqual(844 - 3);
    expect(b.gunsDown.y + b.gunsDown.h).toBeLessThanOrEqual(b.fireStarboard.y);
    expect(b.gunsDown.x).toBeGreaterThanOrEqual(b.fireBow.x + b.fireBow.w);
  });
  it('a button of the cross is at least 44 CSS px on a phone (844 x 390 = 1.5 a logical px)', () => {
    expect(touchButtonRects(563, 260).firePort.w * 1.5).toBeGreaterThanOrEqual(44);
  });
});

describe('panelCovers', () => {
  const panel = { x: 100, y: 100, w: 50, h: 20 };
  it('a ship under the panel or close to its edge counts; one far away does not', () => {
    expect(panelCovers(panel, [{ x: 120, y: 110 }])).toBe(true);
    expect(panelCovers(panel, [{ x: 90, y: 110 }], 18)).toBe(true); // 10 px left of the edge: its hull reaches in
    expect(panelCovers(panel, [{ x: 40, y: 110 }, { x: 300, y: 300 }])).toBe(false);
    expect(panelCovers(panel, [])).toBe(false);
  });
});

describe('barColour', () => {
  it('green, yellow, red', () => {
    expect(barColour(0.8)).toBe(0x5cc85a);
    expect(barColour(0.4)).toBe(0xf2c94c);
    expect(barColour(0.1)).toBe(0xe0533d);
  });
});

describe('Squadrons 3 (UI): the minimap frame and the clock', () => {
  it('computer: the lower roll of the map frame stands on the bottom line of my ship panel; the clock follows the top row of icons', () => {
    for (const [w, h] of [[683, 384], [900, 500], [1280, 720]] as const) {
      const l = hudLayout(w, h, false);
      const f = mapFrame(h);
      expect(l.minimap.y + l.minimap.h + f.y).toBe(l.ship.y + l.ship.h);
      expect(l.minimap.x + l.minimap.w + f.x).toBe(w - 8);
      expect(l.shipCard.x).toBe(l.autoZoom.x + l.autoZoom.w + 6); // 13c: the ship card icon stands in the row
      expect(l.clock.x).toBe(l.shipCard.x + l.shipCard.w + 6);
      expect(l.clock.y).toBe(l.autoZoom.y);
      for (const r of [l.sound, l.chart, l.spyglass, l.autoZoom, l.shipCard]) expect(overlaps(l.clock, r)).toBe(false);
    }
  });
  it('touch: the clock stands right above the binoculars at the right edge (a compact phone: left of them); the map keeps its frame on the screen', () => {
    for (const name of ['ipad', 'iphone', 'iphoneWide'] as const) {
      const sc = screens[name];
      const b = touchButtonRects(sc.w, sc.h);
      const l = hudLayout(sc.w, sc.h, true);
      const f = mapFrame(sc.h);
      expect(l.clock).toEqual(b.speed);
      if (!isCompact(sc.h)) {
        expect(b.speed.x).toBe(b.zoom.x);
        expect(b.speed.y + b.speed.h).toBeLessThan(b.zoom.y);
      } else expect(b.speed.x + b.speed.w).toBeLessThan(b.zoom.x);
      expect(overlaps(b.speed, b.zoom)).toBe(false);
      expect(overlaps(b.speed, l.minimap)).toBe(false);
      expect(l.minimap.y - f.y).toBeGreaterThanOrEqual(0);
      expect(l.minimap.x + l.minimap.w + f.x).toBeLessThanOrEqual(sc.w);
    }
  });
});
