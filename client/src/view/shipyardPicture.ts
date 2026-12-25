// SH-1: the picture of the shipyard, painted by code: your ship on the slip, seen from the side. What the yard did to her can be seen:
// thicker planking (a wale, then copper and iron), longer and heavier guns, more and taller canvas. Pure: no Phaser, no page.
import type { RefitPlace } from '../sim/types';

export const YARD_W = 128;
export const YARD_H = 112;
type Rgb = readonly [number, number, number];

const C = {
  sky: [142, 190, 214], skyLow: [196, 214, 204], hill: [92, 128, 92], hillDark: [70, 104, 78], water: [44, 104, 138], foam: [120, 176, 190],
  sand: [206, 178, 122], sandDark: [170, 140, 90], beam: [110, 74, 40], beamDark: [72, 46, 24], hull: [138, 84, 44], hullDark: [104, 60, 30], hullLight: [170, 110, 60],
  wale: [74, 42, 20], stripe: [214, 172, 84], copper: [186, 108, 66], copperDark: [146, 78, 48], iron: [58, 60, 68], port: [26, 18, 14], mast: [96, 62, 32],
  sail: [238, 228, 200], sailShade: [206, 192, 158], rope: [70, 50, 34], flag: [196, 62, 44], man: [60, 44, 60], skin: [214, 160, 116],
} as const satisfies Record<string, Rgb>;

export interface YardPicture {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

/** The deck line and the keel of the hull at column x (28..104). */
const deckY = (x: number): number => Math.round(66 + 5 * (1 - ((x - 66) / 40) ** 2) - (x > 92 ? (x - 92) * 0.35 : 0) - (x < 40 ? (40 - x) * 0.5 : 0));
const keelY = (x: number): number => Math.round(92 - Math.max(0, x - 86) ** 1.45 * 0.28 - Math.max(0, 36 - x) ** 1.4 * 0.5);

export function yardPicture(levels: Record<RefitPlace, number>): YardPicture {
  const rgba = new Uint8ClampedArray(YARD_W * YARD_H * 4);
  const dot = (x: number, y: number, c: Rgb): void => {
    if (x < 0 || y < 0 || x >= YARD_W || y >= YARD_H) return;
    rgba.set([c[0], c[1], c[2], 255], (Math.round(y) * YARD_W + Math.round(x)) * 4);
  };
  const box = (x: number, y: number, w: number, h: number, c: Rgb): void => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x + i, y + j, c);
  };
  const line = (x0: number, y0: number, x1: number, y1: number, c: Rgb): void => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) dot(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), c);
  };
  // the bay and the beach
  box(0, 0, YARD_W, 60, C.sky);
  box(0, 40, YARD_W, 20, C.skyLow);
  for (let x = 0; x < YARD_W; x++) {
    const h = Math.round(9 + 6 * Math.sin(x / 17) + 3 * Math.sin(x / 6));
    box(x, 60 - h, 1, h, x % 7 < 3 ? C.hillDark : C.hill);
  }
  box(0, 60, YARD_W, 14, C.water);
  for (let x = 2; x < YARD_W; x += 9) box(x, 62 + ((x * 5) % 9), 4, 1, C.foam);
  box(0, 74, YARD_W, YARD_H - 74, C.sand);
  for (let x = 1; x < YARD_W; x += 5) box(x, 78 + ((x * 7) % 32), 2, 1, C.sandDark);
  // masts and canvas: every level hangs more of it, and higher
  const tall = [0, 4, 8][Math.min(2, levels.sails)]!;
  const wide = [0, 2, 4][Math.min(2, levels.sails)]!;
  for (const [mx, half, top] of [[54, 11, 18], [80, 10, 23]] as const) {
    const t = top - tall;
    box(mx, t - 5, 2, 74 - t, C.mast);
    const w = half + wide;
    const sail = (y0: number, y1: number, a: number, b: number): void => {
      for (let y = y0; y <= y1; y++) {
        const k = (y - y0) / Math.max(1, y1 - y0);
        const hw = Math.round(a + (b - a) * k + Math.sin(k * Math.PI) * 1.5);
        box(mx - hw + 1, y, hw * 2, 1, y === y0 || y === y1 ? C.rope : C.sail);
        box(mx + hw - 3, y, 3, 1, y === y0 || y === y1 ? C.rope : C.sailShade);
      }
    };
    sail(t + 16, t + 34 + Math.round(tall / 2), w - 1, w + 1);
    sail(t + 3, t + 14, w - 4, w - 2);
    if (levels.sails >= 2) sail(t - 4, t + 1, w - 7, w - 6); // the third yard
    line(mx, t, mx - w - 6, 66, C.rope);
    line(mx + 1, t, mx + w + 7, 66, C.rope);
  }
  if (levels.sails >= 1) {
    // a jib: the three-cornered sail over the bow
    const top = 34 - tall;
    for (let y = top; y <= 60; y++) {
      const k = (y - top) / (60 - top);
      const from = Math.round(88 + 12 * k);
      const to = Math.round(88 + 27 * k);
      for (let x = from; x <= to; x++) dot(x, y, x === from || x === to || y === 60 ? C.rope : x > to - 4 ? C.sailShade : C.sail);
    }
  }
  line(98, 64, 118, 56, C.mast);
  line(98, 65, 118, 57, C.mast);
  box(55, 6 - Math.min(5, tall), 8, 4, C.flag);
  // the hull
  for (let x = 28; x <= 104; x++) {
    const top = deckY(x);
    const keel = keelY(x);
    for (let y = top; y <= keel; y++) {
      const k = (y - top) / Math.max(1, keel - top);
      let c: Rgb = (y - top) % 4 === 3 ? C.hullDark : k < 0.25 ? C.hullLight : C.hull;
      if (y === top) c = C.wale;
      if (y === top + 2) c = C.stripe;
      if (levels.hull >= 1 && (y - top === 11 || y - top === 12 || y - top === 5)) c = C.wale; // the second skin of oak
      if (levels.hull >= 2 && k > 0.6) c = (x + (y % 2) * 3) % 6 === 0 ? C.copperDark : C.copper; // copper below the water line
      if (levels.hull >= 2 && y - top === 11 && x % 5 === 0) c = C.iron; // iron bolts
      dot(x, y, c);
    }
  }
  // the guns: longer and thicker by level
  const len = [4, 6, 8][Math.min(2, levels.guns)]!;
  const thick = [2, 3, 4][Math.min(2, levels.guns)]!;
  for (let i = 0; i < 5; i++) {
    const x = 39 + i * 12;
    const y = deckY(x) + 6;
    box(x, y, 5, 5, C.port);
    box(x + 2, y + Math.floor((5 - thick) / 2) + 1, len, thick, C.iron);
    if (levels.guns >= 2) box(x + 1 + len, y + Math.floor((5 - thick) / 2), 1, thick + 2, C.iron); // the swell of the muzzle
  }
  // the slip: keel blocks, props, a stage with two shipwrights
  box(24, 94, 88, 3, C.beam);
  for (let x = 28; x < 108; x += 11) box(x, 97, 5, 7, C.beamDark);
  for (const x of [36, 66, 94]) line(x, keelY(x) - 6, x + 9, 104, C.beamDark);
  box(4, 82, 22, 2, C.beam);
  box(6, 84, 2, 20, C.beamDark);
  box(21, 84, 2, 20, C.beamDark);
  for (const [x, y] of [[10, 76], [18, 76], [116, 98]] as const) {
    box(x, y, 3, 6, C.man);
    box(x, y - 3, 3, 3, C.skin);
    line(x + 3, y + 1, x + 6, y - 2, C.beamDark);
  }
  return { width: YARD_W, height: YARD_H, rgba };
}
