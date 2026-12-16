// UI-6 (your wish 16 Dec): the picture of a port for its card. Made by code, once per port, from the port's name: the same
// port always looks the same, no two look alike. Pure: it fills a pixel buffer (no Phaser, no page), so a test can look at it
// and the card can paint it on a canvas. Art by code (the project's rule): a harbour seen from the sea, in the old way of pixel
// painters: a few shades for each material, ordered dither for the soft parts, the light from one side.
//
// What decides the look (data/portPictures.json): the landmark (a castle, a cathedral, a sugar mill, a wreck, a cove ...),
// the light (day, dawn, dusk, overcast, night), the side the land lies on, the hills and the number of ships. The flag and the
// style of the houses come from the owner's nation.

import picturesJson from '../data/portPictures.json';
import { FLAGS, FLAG_COLOURS } from './flags';
import type { FlagKey } from './flags';

export const PICTURE_W = 160;
export const PICTURE_H = 120;

export type Landmark = 'none' | 'morro' | 'fortWalls' | 'cathedral' | 'sugarMill' | 'dockyard' | 'wreck' | 'cove' | 'hillFort';
export type Light = 'day' | 'dawn' | 'dusk' | 'overcast' | 'night';
type Hills = 'green' | 'dry' | 'rocky';

export interface PictureStyle {
  landmark: Landmark;
  time: Light;
  side: number;
  hills: Hills;
  ships: number;
  caption?: string; // one line under the name on the card
}

export interface PictureSpec {
  name: string;
  nation: string; // owner: spain, france, england, netherlands, pirates
  size: string; // small, medium, large
}

export interface Picture {
  width: number;
  height: number;
  /** r, g, b, a for every pixel, row by row. */
  rgba: Uint8ClampedArray;
}

interface StyleTable {
  fixedLight?: Light | '';
  default: PictureStyle;
  ports: Record<string, PictureStyle>;
}
const TABLE = picturesJson as unknown as StyleTable;

/** The style of a port: its line in the data, or one worked out from its name (a port the table does not know). */
export function styleOf(name: string): PictureStyle {
  const light = TABLE.fixedLight ? { time: TABLE.fixedLight } : {}; // no day and night in the world yet: one light for all
  const own = TABLE.ports[name];
  if (own) return { ...own, ...light };
  const r = rng(hashOf(name));
  const lights: Light[] = ['day', 'dawn', 'dusk', 'overcast'];
  const marks: Landmark[] = ['fortWalls', 'cathedral', 'hillFort', 'sugarMill'];
  return { ...TABLE.default, landmark: marks[Math.floor(r() * marks.length)]!, time: lights[Math.floor(r() * lights.length)]!, side: r() < 0.5 ? -1 : 1, ...light };
}

// ---------------------------------------------------------------- small tools

export function hashOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A small seeded random generator (mulberry32): the same seed, the same row of numbers. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Colour = number;

function mix(a: Colour, b: Colour, t: number): Colour {
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round(((a >> 16) & 255) * (1 - k) + ((b >> 16) & 255) * k);
  const g = Math.round(((a >> 8) & 255) * (1 - k) + ((b >> 8) & 255) * k);
  const bl = Math.round((a & 255) * (1 - k) + (b & 255) * k);
  return (r << 16) | (g << 8) | bl;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

class Pix {
  readonly d: Int32Array;
  readonly w: number;
  readonly h: number;
  sunX: number | undefined;
  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.d = new Int32Array(w * h).fill(0x000000);
  }
  set(x: number, y: number, c: Colour): void {
    x = Math.floor(x);
    y = Math.floor(y);
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = c;
  }
  get(x: number, y: number): Colour {
    return this.d[Math.max(0, Math.min(this.h - 1, Math.floor(y))) * this.w + Math.max(0, Math.min(this.w - 1, Math.floor(x)))]!;
  }
  rect(x: number, y: number, w: number, h: number, c: Colour): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, c);
  }
  line(x0: number, y0: number, x1: number, y1: number, c: Colour): void {
    x0 = Math.round(x0);
    y0 = Math.round(y0);
    x1 = Math.round(x1);
    y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0);
    const dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (let n = 0; n < 4000; n++) {
      this.set(x0, y0, c);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y0 += sy;
      }
    }
  }
  disc(cx: number, cy: number, r: number, c: Colour): void {
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r + 0.3) this.set(x, y, c);
  }
  /** A filled polygon (even-odd, scan lines). `shade` may pick a colour for each pixel. */
  poly(pts: readonly [number, number][], c: Colour | ((x: number, y: number) => Colour)): void {
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      minY = Math.min(minY, p[1]);
      maxY = Math.max(maxY, p[1]);
    }
    for (let y = Math.ceil(minY); y <= Math.floor(maxY); y++) {
      const xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i]!;
        const b = pts[(i + 1) % pts.length]!;
        if ((a[1] <= y && b[1] > y) || (b[1] <= y && a[1] > y)) xs.push(a[0] + ((y - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
      }
      xs.sort((p, q) => p - q);
      for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.round(xs[i]!); x < Math.round(xs[i + 1]!); x++) this.set(x, y, typeof c === 'number' ? c : c(x, y));
    }
  }
  /** Ordered dither: colour a where the pattern is below t (0-1), else b. */
  dither(x: number, y: number, a: Colour, b: Colour, t: number): Colour {
    return t * 16 > BAYER[(Math.floor(y) & 3) * 4 + (Math.floor(x) & 3)]! ? b : a;
  }
}

// ---------------------------------------------------------------- the light

interface Palette {
  sky: Colour[]; // top to horizon
  sea: Colour[]; // horizon to the bottom
  sun: Colour;
  haze: Colour; // the colour far things fade into
  warm: Colour; // the tint of lit walls
  shadow: Colour; // the tint of walls in shade
  ambient: number; // 0-1, how bright the walls are
  windows: boolean; // lit windows
  stars: boolean;
  sunY: number; // where the sun (or moon) hangs, 0 top - 1 horizon
}

const PALETTES: Record<Light, Palette> = {
  day: { sky: [0x2f6bb8, 0x4a86cc, 0x6aa3dc, 0x8fc0e6, 0xb5d9ee, 0xd6ecf2], sea: [0x3a97a8, 0x2b8aa0, 0x23788f, 0x1c6680, 0x155470, 0x10445c], sun: 0xfff1b0, haze: 0xb9d6e4, warm: 0xfff3d0, shadow: 0x4a5f86, ambient: 1, windows: false, stars: false, sunY: 0.35 },
  dawn: { sky: [0x2c3a78, 0x56508f, 0x9a5f98, 0xd9769a, 0xf0a07c, 0xf8cf9a], sea: [0xc9887e, 0x8a6f95, 0x5a6f9a, 0x4a5f8c, 0x3d5079, 0x2f4068], sun: 0xffe2a8, haze: 0xe8b79c, warm: 0xffd9b0, shadow: 0x4c4a7a, ambient: 0.92, windows: true, stars: false, sunY: 0.78 },
  dusk: { sky: [0x1f2a5e, 0x4a3478, 0x8a3f84, 0xc65a6e, 0xea8a52, 0xf6c06a], sea: [0xd69a62, 0x9a5a6a, 0x6a4a78, 0x563d6a, 0x45325a, 0x30243f], sun: 0xffd890, haze: 0xd88a6e, warm: 0xffc890, shadow: 0x3b2e5e, ambient: 0.85, windows: true, stars: false, sunY: 0.82 },
  overcast: { sky: [0x66717f, 0x78838f, 0x8c96a1, 0xa0a9b3, 0xb3bbc3, 0xc5cbd1], sea: [0x6c8590, 0x58727e, 0x4a626f, 0x3f5562, 0x34495a, 0x2b3e4e], sun: 0xe0e4e8, haze: 0xaab4bb, warm: 0xe6e2d6, shadow: 0x59626e, ambient: 0.85, windows: false, stars: false, sunY: -1 },
  night: { sky: [0x060a1c, 0x0b1230, 0x121b42, 0x1a2552, 0x253262, 0x34427a], sea: [0x2a3e66, 0x1b2c4e, 0x15233f, 0x101c34, 0x0b1528, 0x070e1c], sun: 0xe8eefc, haze: 0x2c3a62, warm: 0x8d9bc8, shadow: 0x161d3a, ambient: 0.5, windows: true, stars: true, sunY: 0.3 },
};

/** A colour of the world in this light: lit (the side that faces the sun) or in shade. */
function lit(c: Colour, p: Palette, face: 'lit' | 'mid' | 'shade'): Colour {
  if (face === 'lit') return mix(mix(c, p.warm, 0.18), 0xffffff, 0.08 * p.ambient);
  if (face === 'mid') return mix(c, p.shadow, 0.28 * (1.3 - p.ambient));
  return mix(c, p.shadow, 0.55 + (1 - p.ambient) * 0.25);
}

// ---------------------------------------------------------------- the town's style by nation

interface Style {
  walls: Colour[];
  roof: Colour[];
  roofKind: 'tile' | 'slate' | 'mansard' | 'plank';
  trim: Colour; // window frames, doors
  arches: boolean;
}

const STYLES: Record<string, Style> = {
  spain: { walls: [0xe8d3a0, 0xdcb97c, 0xe2a77f, 0xd29a64], roof: [0xb8532f, 0x93401f], roofKind: 'tile', trim: 0x4a3322, arches: true },
  england: { walls: [0xa4533c, 0x8e4632, 0xb56a4c, 0x9a5a40], roof: [0x56606c, 0x3e4651], roofKind: 'slate', trim: 0xf2eee0, arches: false },
  france: { walls: [0xe9dfc5, 0xdccfae, 0xd8c6a0, 0xe3d6bb], roof: [0x41567a, 0x2f4160], roofKind: 'mansard', trim: 0x3d5f8e, arches: false },
  netherlands: { walls: [0xa95a40, 0xb86a48, 0x9a5238], roof: [0x6a3f2a, 0x4e2e1e], roofKind: 'tile', trim: 0xf2eee0, arches: false },
  pirates: { walls: [0x7b5a3a, 0x6a4b2e, 0x8a6a44, 0x5e4228], roof: [0x5a4a2c, 0x45381f], roofKind: 'plank', trim: 0x2b1d10, arches: false },
};

// ---------------------------------------------------------------- the pieces

function drawSky(P: Pix, pal: Palette, horizon: number, r: () => number, style: PictureStyle): void {
  const n = pal.sky.length;
  for (let y = 0; y < horizon; y++) {
    const t = (y / horizon) * (n - 1);
    const i = Math.min(n - 2, Math.floor(t));
    for (let x = 0; x < P.w; x++) P.set(x, y, P.dither(x, y, pal.sky[i]!, pal.sky[i + 1]!, t - i));
  }
  if (pal.stars) {
    for (let k = 0; k < 40; k++) {
      const x = Math.floor(r() * P.w);
      const y = Math.floor(r() * horizon * 0.7);
      P.set(x, y, k % 5 === 0 ? 0xffffff : 0xaab6e0);
    }
  }
  // the sun, or the moon: a disc with a soft glow
  if (pal.sunY >= 0) {
    const sx = style.side > 0 ? P.w * (0.2 + r() * 0.12) : P.w * (0.68 + r() * 0.12);
    const sy = Math.max(6, horizon * pal.sunY - 4);
    const glow = style.time === 'night' ? 12 : 18;
    for (let y = -glow; y <= glow; y++) for (let x = -glow; x <= glow; x++) {
      const d = Math.hypot(x, y);
      if (d < glow && d > 6) {
        const here = P.get(sx + x, sy + y);
        P.set(sx + x, sy + y, P.dither(sx + x, sy + y, here, mix(here, pal.sun, 0.55), (1 - d / glow) * 0.8));
      }
    }
    P.disc(sx, sy, 5, pal.sun);
    if (style.time === 'night') P.disc(sx + 2, sy - 1, 4, pal.sky[2]!); // a crescent
    P.sunX = sx;
  }
  // clouds: flat blobs, the top lit, the belly in shade
  const clouds = style.time === 'overcast' ? 7 : style.time === 'night' ? 3 : 4;
  for (let k = 0; k < clouds; k++) {
    const cx = r() * P.w;
    const cy = 8 + r() * (horizon * 0.5);
    const len = 14 + r() * 22;
    const top = style.time === 'night' ? 0x34427a : mix(0xffffff, pal.warm, 0.3);
    const belly = style.time === 'night' ? 0x1a2552 : mix(pal.haze, pal.shadow, 0.35);
    for (let i = 0; i < len; i++) {
      const h = Math.max(1, Math.round(Math.sin((i / len) * Math.PI) * (2 + r() * 2)));
      for (let j = 0; j < h; j++) P.set(cx + i, cy - j, j === h - 1 ? top : mix(top, belly, 0.45));
      P.set(cx + i, cy + 1, belly);
    }
  }
}

function drawSea(P: Pix, pal: Palette, horizon: number, r: () => number): void {
  const n = pal.sea.length;
  const span = P.h - horizon;
  for (let y = horizon; y < P.h; y++) {
    const t = ((y - horizon) / span) * (n - 1);
    const i = Math.min(n - 2, Math.floor(t));
    for (let x = 0; x < P.w; x++) P.set(x, y, P.dither(x, y, pal.sea[i]!, pal.sea[i + 1]!, t - i));
  }
  // the horizon line, a little lighter
  for (let x = 0; x < P.w; x++) P.set(x, horizon, mix(P.get(x, horizon), pal.haze, 0.5));
  // the glitter of the sun: short bright dashes in a column under it
  const sx = P.sunX;
  for (let k = 0; k < 90; k++) {
    const y = horizon + 2 + Math.floor(r() * (span - 2));
    const spread = 3 + (y - horizon) * 0.35;
    const x = Math.floor((sx ?? r() * P.w) + (r() - 0.5) * spread * 2);
    const len = 2 + Math.floor(r() * 4);
    for (let i = 0; i < len; i++) P.set(x + i, y, sx === undefined ? mix(P.get(x + i, y), pal.haze, 0.35) : mix(P.get(x + i, y), pal.sun, 0.7));
  }
  // small waves, darker dashes
  for (let k = 0; k < 70; k++) {
    const y = horizon + 3 + Math.floor(r() * (span - 3));
    const x = Math.floor(r() * P.w);
    const len = 2 + Math.floor((y - horizon) / 12) + Math.floor(r() * 3);
    for (let i = 0; i < len; i++) P.set(x + i, y, mix(P.get(x + i, y), pal.shadow, 0.3));
  }
}

/** The ridge of a hill range: a smooth line of sums of waves, seeded. */
function ridge(r: () => number, base: number, amp: number): (x: number) => number {
  const waves = [0, 1, 2].map((k) => ({ f: (1.2 + k * 1.6 + r()) * 0.03, p: r() * 6.28, a: amp / (k * 0.8 + 1) }));
  return (x) => base - waves.reduce((s, w) => s + (Math.sin(x * w.f + w.p) * 0.5 + 0.5) * w.a, 0);
}

interface Land {
  x0: number;
  x1: number; // the stretch of the picture the land covers
  water: number; // the waterline of the town, y
}

function drawHills(P: Pix, pal: Palette, land: Land, horizon: number, style: PictureStyle, r: () => number): void {
  const green = style.hills === 'green' ? [0x3e7a3a, 0x4e8f44, 0x2c5e2e] : style.hills === 'dry' ? [0x8a8a4a, 0x9e9a54, 0x6a6a38] : [0x7b7468, 0x8d8576, 0x58534a];
  const layers = [
    { r: ridge(r, horizon + 8, 20), fade: 0.62, col: green[2]! },
    { r: ridge(r, horizon + 16, 14), fade: 0.3, col: green[0]! },
  ];
  for (const layer of layers) {
    for (let x = Math.max(0, land.x0 - 10); x < Math.min(P.w, land.x1 + 10); x++) {
      // the land falls off at its ends into the sea
      const edge = Math.min(1, Math.min(x - land.x0 + 10, land.x1 + 10 - x) / 22);
      const top = Math.round(land.water - (land.water - layer.r(x)) * Math.max(0, edge));
      for (let y = top; y < land.water; y++) {
        const depth = (y - top) / Math.max(1, land.water - top);
        const base = mix(layer.col, pal.haze, layer.fade);
        const c = lit(P.dither(x, y, base, mix(base, green[1]!, 0.5), 0.25 + depth * 0.2), pal, y - top < 2 ? 'lit' : 'mid');
        P.set(x, y, c);
      }
    }
  }
  // far trees: dark dots on the hills
  for (let k = 0; k < 80; k++) {
    const x = Math.floor(land.x0 + r() * (land.x1 - land.x0));
    const y = Math.floor(land.water - 8 - r() * 22);
    if (P.get(x, y) !== 0 && y > horizon - 25) P.set(x, y, lit(green[2]!, pal, 'shade'));
  }
}

function palm(P: Pix, pal: Palette, x: number, y: number, h: number, lean: number, r: () => number, dark = false): void {
  const trunk = dark ? 0x241a10 : lit(0x7a5a34, pal, 'mid');
  const top = [x + lean, y - h] as const;
  for (let i = 0; i <= h; i++) {
    const tx = x + (lean * i * i) / (h * h);
    P.set(tx, y - i, trunk);
    if (h > 30) P.set(tx + 1, y - i, trunk);
  }
  const f1 = dark ? 0x142410 : lit(0x3f8a3a, pal, 'mid');
  const f2 = dark ? 0x1d3216 : lit(0x6fb04a, pal, 'lit');
  for (let k = 0; k < 7; k++) {
    const a = -Math.PI + (k / 6) * Math.PI;
    const len = (h > 30 ? 13 : 6) + (k % 2) * 2 + r() * 2;
    for (let i = 1; i <= len; i++) {
      const fx = top[0] + Math.cos(a) * i;
      const fy = top[1] + Math.sin(a) * i * 0.6 + (i * i) / (len * 2.2);
      P.set(fx, fy, k % 2 ? f1 : f2);
    }
  }
  P.set(top[0], top[1] + 1, 0x4a3318);
}

interface House {
  x: number;
  y: number; // the foot
  w: number;
  h: number;
}

function drawHouse(P: Pix, pal: Palette, s: Style, hs: House, side: number, r: () => number, back: boolean): void {
  const wall = s.walls[Math.floor(r() * s.walls.length)]!;
  const roof = s.roof[Math.floor(r() * s.roof.length)]!;
  const hazeK = back ? 0.35 : 0;
  const fix = (c: Colour, face: 'lit' | 'mid' | 'shade'): Colour => mix(lit(c, pal, face), pal.haze, hazeK);
  const { x, y, w, h } = hs;
  const top = y - h;
  // the wall: the side facing the sun lighter, a darker foot
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const toSun = side > 0 ? w - 1 - i : i;
      const face = toSun < 2 ? 'lit' : toSun > w - 3 ? 'shade' : 'mid';
      P.set(x + i, top + j, fix(P.dither(x + i, top + j, wall, mix(wall, 0x3a2a1a, 0.18), j > h - 3 ? 0.6 : 0.05), face));
    }
  }
  // the roof
  const rh = s.roofKind === 'mansard' ? Math.round(w * 0.42) : s.roofKind === 'slate' ? Math.round(w * 0.38) : Math.round(w * 0.32);
  const peakX = x + w / 2;
  for (let j = 0; j < rh; j++) {
    const t = j / rh;
    const half = (w / 2 + 1) * (s.roofKind === 'mansard' ? (t < 0.55 ? 1 - t * 0.4 : 0.78 - (t - 0.55) * 1.7) : 1 - t);
    for (let i = -Math.ceil(half); i <= Math.ceil(half); i++) {
      if (Math.abs(i) > half) continue;
      const toSun = side > 0 ? i : -i;
      const c = P.dither(peakX + i, top - j, roof, mix(roof, 0x000000, 0.25), s.roofKind === 'plank' ? ((peakX + i + j) % 3 === 0 ? 0.9 : 0.1) : (j % 2) * 0.55);
      P.set(peakX + i, top - 1 - j, fix(c, toSun > 0 ? 'lit' : 'mid'));
    }
  }
  if (s.roofKind === 'slate' && w > 9) P.rect(x + 2, top - rh - 2, 2, 3, fix(0x6a3a2a, 'mid')); // a chimney
  // windows and a door
  const cols = Math.max(1, Math.floor((w - 2) / 4));
  const storeys = Math.max(1, Math.floor((h - 3) / 6));
  for (let sj = 0; sj < storeys; sj++) {
    for (let ci = 0; ci < cols; ci++) {
      const wx = x + 2 + ci * 4 + Math.floor((w - 2 - cols * 4 + 2) / 2);
      const wy = top + 2 + sj * 6;
      if (sj === storeys - 1 && ci === Math.floor(cols / 2)) {
        // the door
        P.rect(wx, y - 4, 2, 4, fix(s.trim, 'shade'));
        if (s.arches) P.set(wx, y - 4, fix(wall, 'mid'));
        continue;
      }
      const glow = pal.windows && r() < 0.7;
      P.rect(wx, wy, 2, 3, glow ? 0xffd25a : fix(0x2a3342, 'shade'));
      if (!back && s.trim !== 0x4a3322 && s.trim !== 0x2b1d10) {
        P.set(wx - 1, wy + 1, fix(s.trim, 'lit'));
        P.set(wx + 2, wy + 1, fix(s.trim, 'lit'));
      }
    }
  }
}

function drawTown(P: Pix, pal: Palette, land: Land, nation: string, size: string, r: () => number, side: number): void {
  const s = STYLES[nation] ?? STYLES.spain!;
  const count = size === 'large' ? 14 : size === 'medium' ? 9 : 5;
  const span = land.x1 - land.x0 - 8;
  // two rows: the back row higher up (hazier), the front row on the shore
  for (const row of [0, 1]) {
    const n = row === 0 ? Math.ceil(count * 0.55) : count;
    const xs: number[] = [];
    for (let k = 0; k < n; k++) xs.push(land.x0 + 4 + (k / Math.max(1, n - 1)) * (span - 12) + (r() - 0.5) * 4);
    for (const bx of xs) {
      const w = 9 + Math.floor(r() * 6);
      const h = (row === 0 ? 11 : 8) + Math.floor(r() * (size === 'large' ? 14 : 8));
      // the town rises towards the middle of the land
      const mid = (land.x0 + land.x1) / 2;
      const rise = Math.round(Math.max(0, 1 - Math.abs(bx - mid) / (span / 2)) * 5);
      drawHouse(P, pal, s, { x: Math.round(bx), y: land.water - (row === 0 ? 7 + rise : 1 + Math.round(rise * 0.4)) - Math.floor(r() * 2), w, h }, side, r, row === 0);
    }
  }
}

function drawShore(P: Pix, pal: Palette, land: Land, style: PictureStyle, nation: string, r: () => number): void {
  const sand = [0xd8c28a, 0xc4ad74, 0xa89560];
  for (let x = Math.max(0, land.x0 - 6); x < Math.min(P.w, land.x1 + 6); x++) {
    const edge = Math.min(1, Math.min(x - land.x0 + 6, land.x1 + 6 - x) / 8);
    const th = Math.max(0, Math.round(3 * edge));
    for (let j = 0; j < th; j++) P.set(x, land.water + j, lit(P.dither(x, land.water + j, sand[0]!, sand[1]!, j / 3), pal, 'mid'));
    if (th > 0) P.set(x, land.water + th, lit(sand[2]!, pal, 'shade')); // wet sand
  }
  // a quay of planks with posts, in front of the middle of the town
  const q0 = Math.round(land.x0 + (land.x1 - land.x0) * 0.3);
  const q1 = Math.round(land.x0 + (land.x1 - land.x0) * 0.7);
  const plank = nation === 'pirates' ? 0x6a4b2e : 0x7d6040;
  P.rect(q0, land.water + 2, q1 - q0, 2, lit(plank, pal, 'lit'));
  P.rect(q0, land.water + 4, q1 - q0, 2, lit(plank, pal, 'shade'));
  for (let x = q0; x <= q1; x += 5) P.rect(x, land.water + 4, 1, 4, lit(0x2e2010, pal, 'shade'));
  // barrels and a crate on the quay
  for (let k = 0; k < 3; k++) {
    const bx = q0 + 4 + Math.floor(r() * (q1 - q0 - 10));
    P.rect(bx, land.water - 1, 3, 3, lit(0x8a5a2a, pal, 'mid'));
    P.set(bx, land.water, lit(0xc8a060, pal, 'lit'));
  }
  // palms along the shore
  const palms = style.hills === 'rocky' ? 2 : 5;
  for (let k = 0; k < palms; k++) palm(P, pal, land.x0 + 4 + r() * (land.x1 - land.x0 - 8), land.water, 10 + r() * 8, (r() - 0.5) * 6, r);
}

// ---------------------------------------------------------------- landmarks

function battlements(P: Pix, x: number, y: number, w: number, c: Colour): void {
  for (let i = 0; i < w; i += 3) P.rect(x + i, y - 2, 2, 2, c);
}

function flagOn(P: Pix, x: number, y: number, nation: string, wave: number): void {
  const rows = FLAGS[(nation in FLAGS ? nation : 'struck') as FlagKey];
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 6; i++) {
      const ch = rows[j * 2]![i * 2]!;
      const c = FLAG_COLOURS[ch];
      if (c !== undefined) P.set(x + i, y + j + (i > 2 ? wave : 0), c);
    }
  }
}

function pole(P: Pix, x: number, y0: number, y1: number): void {
  for (let y = y0; y <= y1; y++) P.set(x, y, 0x2a1d10);
}

function drawLandmark(P: Pix, pal: Palette, land: Land, style: PictureStyle, nation: string, r: () => number): void {
  const side = style.side;
  const end = side > 0 ? land.x1 - 30 : land.x0 + 30; // the landmark stands near the land's far end
  const stone = [0xcfc4a8, 0xb5aa8e, 0x8d8878];
  const w = land.water;
  const st = (c: Colour, face: 'lit' | 'mid' | 'shade'): Colour => lit(c, pal, face);
  switch (style.landmark) {
    case 'morro': {
      // a rocky headland with a castle and a lighthouse tower
      const rx = side > 0 ? land.x1 - 36 : land.x0 + 4;
      P.poly([[rx - 4, w + 2], [rx + 6, w - 22], [rx + 22, w - 26], [rx + 34, w - 14], [rx + 40, w + 2]], (x, y) => st(P.dither(x, y, 0x8d8070, 0x6f6458, ((y + x) & 7) / 14), x < rx + 14 ? 'lit' : 'mid'));
      P.rect(rx + 4, w - 36, 28, 11, st(stone[1]!, pal.ambient > 0.8 ? 'mid' : 'shade'));
      P.rect(rx + 4, w - 36, 28, 2, st(stone[0]!, 'lit'));
      battlements(P, rx + 4, w - 36, 28, st(stone[0]!, 'lit'));
      for (let i = 0; i < 5; i++) P.rect(rx + 7 + i * 5, w - 31, 2, 3, 0x20242c); // gun ports
      P.rect(rx + 24, w - 54, 7, 20, st(stone[0]!, 'lit')); // the tower
      P.rect(rx + 28, w - 54, 3, 20, st(stone[2]!, 'shade'));
      P.rect(rx + 23, w - 57, 9, 3, st(stone[2]!, 'shade'));
      P.rect(rx + 25, w - 61, 5, 4, 0xffe27a); // the lamp
      P.set(rx + 27, w - 62, 0xffffff);
      P.rect(rx + 24, w - 63, 7, 2, st(0x6a3a2a, 'mid'));
      pole(P, rx + 8, w - 52, w - 36);
      flagOn(P, rx + 9, w - 52, nation, 1);
      break;
    }
    case 'fortWalls': {
      const fx = side > 0 ? land.x1 - 52 : land.x0 + 6;
      const brick = nation === 'england' ? 0xa4533c : stone[1]!;
      P.rect(fx, w - 15, 46, 14, st(brick, 'mid'));
      P.rect(fx + 38, w - 15, 8, 14, st(brick, 'shade'));
      P.rect(fx, w - 17, 46, 2, st(mix(brick, 0xffffff, 0.25), 'lit'));
      battlements(P, fx, w - 17, 46, st(mix(brick, 0xffffff, 0.2), 'lit'));
      for (let i = 0; i < 6; i++) {
        P.rect(fx + 5 + i * 7, w - 10, 3, 2, 0x1a1c22);
        P.rect(fx + 7 + i * 7, w - 10, 3, 1, 0x30343c); // a gun barrel
      }
      pole(P, fx + 22, w - 36, w - 17);
      flagOn(P, fx + 23, w - 36, nation, 1);
      break;
    }
    case 'hillFort': {
      const hx = end - 4;
      P.poly([[hx - 18, w], [hx - 8, w - 26], [hx + 8, w - 28], [hx + 20, w]], (x, y) => st(P.dither(x, y, 0x7b7468, 0x5a554a, (y & 3) / 6), x < hx ? 'lit' : 'shade'));
      P.rect(hx - 9, w - 36, 18, 10, st(stone[1]!, 'mid'));
      battlements(P, hx - 9, w - 36, 18, st(stone[0]!, 'lit'));
      P.rect(hx - 2, w - 44, 5, 8, st(stone[0]!, 'lit'));
      pole(P, hx, w - 54, w - 44);
      flagOn(P, hx + 1, w - 54, nation, 1);
      break;
    }
    case 'cathedral': {
      const cx = Math.round((land.x0 + land.x1) / 2 + side * 6);
      P.rect(cx - 12, w - 32, 24, 30, st(0xe6dcc0, 'mid'));
      P.rect(cx - 12, w - 32, 4, 30, st(0xf4ecd6, 'lit'));
      P.rect(cx + 8, w - 32, 4, 30, st(0xcabf9e, 'shade'));
      P.rect(cx - 13, w - 46, 8, 14, st(0xe6dcc0, 'mid')); // two towers
      P.rect(cx + 5, w - 46, 8, 14, st(0xdcd0b0, 'shade'));
      P.poly([[cx - 14, w - 46], [cx - 9, w - 54], [cx - 4, w - 46]], st(0x8a4a30, 'mid'));
      P.poly([[cx + 4, w - 46], [cx + 9, w - 54], [cx + 14, w - 46]], st(0x7a3f2a, 'shade'));
      P.rect(cx - 3, w - 27, 6, 10, st(0x3a2a20, 'shade')); // the great door
      P.set(cx, w - 28, st(0x3a2a20, 'shade'));
      P.disc(cx, w - 38, 2, st(0x6a8aa8, 'mid')); // the round window
      pole(P, cx + 9, w - 62, w - 54);
      break;
    }
    case 'sugarMill': {
      const mx = end;
      P.poly([[mx - 6, w], [mx - 4, w - 30], [mx + 4, w - 30], [mx + 6, w]], (x) => st(stone[0]!, x < mx ? 'lit' : 'shade'));
      P.rect(mx - 5, w - 33, 11, 3, st(0x7a3f2a, 'mid'));
      const ax = mx;
      const ay = w - 28;
      const turn = r() * 1.2;
      for (let k = 0; k < 4; k++) {
        const a = turn + (k * Math.PI) / 2;
        P.line(ax, ay, ax + Math.cos(a) * 14, ay + Math.sin(a) * 14, 0x3a2a1a);
        P.line(ax + Math.cos(a) * 5, ay + Math.sin(a) * 5, ax + Math.cos(a) * 14 - Math.sin(a) * 3, ay + Math.sin(a) * 14 + Math.cos(a) * 3, st(0xe8e0c8, 'lit'));
      }
      // the boiling house with a chimney and its smoke
      P.rect(mx + 10, w - 14, 14, 13, st(0xd9c3a0, 'mid'));
      P.rect(mx + 20, w - 28, 3, 14, st(0x8a4a30, 'mid'));
      for (let k = 0; k < 6; k++) P.set(mx + 21 + k * 1.5, w - 30 - k * 3 + (r() - 0.5) * 2, mix(pal.haze, 0xffffff, 0.5));
      break;
    }
    case 'dockyard': {
      const dx = side > 0 ? land.x1 - 46 : land.x0 + 6;
      P.rect(dx, w - 12, 40, 3, st(0x6a4b2e, 'mid')); // the slip
      P.poly([[dx + 4, w - 12], [dx + 34, w - 12], [dx + 30, w - 1], [dx + 6, w - 1]], st(0x4a2f1c, 'shade')); // a hull on the slip
      for (let i = 0; i < 6; i++) P.line(dx + 7 + i * 4, w - 12, dx + 7 + i * 4, w - 22, st(0x9a6a3a, 'lit')); // the ribs
      P.line(dx + 6, w - 22, dx + 34, w - 22, st(0x9a6a3a, 'lit'));
      P.rect(dx + 40, w - 26, 10, 25, st(0xb89a70, 'mid')); // the sail loft
      P.poly([[dx + 38, w - 26], [dx + 45, w - 34], [dx + 52, w - 26]], st(0x4b5663, 'mid'));
      P.line(dx - 2, w - 2, dx - 2, w - 36, 0x2a1d10); // a crane
      P.line(dx - 2, w - 36, dx + 12, w - 32, 0x2a1d10);
      P.line(dx + 12, w - 32, dx + 12, w - 20, 0x4a3a2a);
      pole(P, dx + 46, w - 48, w - 34);
      flagOn(P, dx + 47, w - 48, nation, 1);
      break;
    }
    case 'wreck': {
      // the hulk of a ship on the shore: broken ribs, a stump of a mast, a black flag
      const wx = side > 0 ? land.x1 - 40 : land.x0 + 10;
      P.poly([[wx, w - 6], [wx + 30, w - 12], [wx + 36, w - 4], [wx + 4, w + 1]], (x, y) => st(P.dither(x, y, 0x4a2f1c, 0x2e1c10, (y & 1) * 0.5), x > wx + 18 ? 'shade' : 'mid'));
      for (let i = 0; i < 6; i++) P.line(wx + 4 + i * 5, w - 8 - (i % 2) * 2, wx + 5 + i * 5, w - 20 + i, st(0x6a4b2e, 'mid'));
      P.line(wx + 16, w - 10, wx + 18, w - 34, 0x2a1d10);
      P.line(wx + 18, w - 34, wx + 30, w - 30, 0x2a1d10);
      flagOn(P, wx + 19, w - 36, 'pirates', 1);
      // stilt shacks over the water
      for (const sx of [wx - 20, wx - 34]) {
        P.rect(sx, w - 8, 12, 7, st(0x6a4b2e, 'mid'));
        P.poly([[sx - 1, w - 8], [sx + 6, w - 14], [sx + 13, w - 8]], st(0x45381f, 'shade'));
        P.rect(sx + 2, w - 1, 1, 6, 0x2a1d10);
        P.rect(sx + 9, w - 1, 1, 6, 0x2a1d10);
        if (pal.windows) P.rect(sx + 5, w - 6, 2, 2, 0xffd25a);
      }
      break;
    }
    case 'cove': {
      // a cliff with a dark cave mouth, a rope ladder and a skull flag
      const cx = side > 0 ? land.x1 - 38 : land.x0 + 8;
      P.poly([[cx, w + 2], [cx + 4, w - 28], [cx + 20, w - 36], [cx + 36, w - 24], [cx + 38, w + 2]], (x, y) => st(P.dither(x, y, 0x7a7266, 0x4f4a42, ((x + y) & 3) / 6), x < cx + 18 ? 'lit' : 'shade'));
      P.poly([[cx + 12, w + 1], [cx + 14, w - 9], [cx + 22, w - 11], [cx + 26, w + 1]], 0x07060a);
      P.line(cx + 4, w - 26, cx + 8, w - 2, 0x8a6a44);
      for (let y = w - 24; y < w - 3; y += 3) P.line(cx + 4 + (w - 24 - y) / -6, y, cx + 7 + (w - 24 - y) / -6, y, 0x6a4b2e);
      pole(P, cx + 22, w - 46, w - 34);
      flagOn(P, cx + 23, w - 46, 'pirates', 1);
      break;
    }
    default:
      break;
  }
}

// ---------------------------------------------------------------- ships

function drawShip(P: Pix, pal: Palette, x: number, y: number, len: number, face: number, nation: string, full: boolean): void {
  const h = Math.max(4, Math.round(len * 0.2));
  const f = (u: number): number => x + u * face;
  const hullDark = lit(0x3a2414, pal, 'shade');
  const hullMid = lit(0x5a3a22, pal, 'mid');
  const wale = lit(0xb48a4a, pal, 'lit');
  // the reflection: a darker smear under the hull
  for (let i = -len / 2; i < len / 2; i += 2) P.set(f(i), y + 2 + ((i / 2) & 1), mix(P.get(f(i), y + 2), 0x000000, 0.35));
  // the hull
  P.poly([[f(-len * 0.5), y - h * 1.35], [f(-len * 0.38), y - h * 1.35], [f(-len * 0.32), y - h], [f(len * 0.45), y - h], [f(len * 0.62), y - h * 1.25], [f(len * 0.4), y], [f(-len * 0.4), y]], (px, py) => (py > y - h * 0.4 ? hullDark : py < y - h * 0.85 ? wale : P.dither(px, py, hullMid, hullDark, (py - (y - h)) / h)));
  P.line(f(-len * 0.5), y - h * 1.35, f(-len * 0.4), y - 1, hullDark);
  if (len > 28) for (let i = -len * 0.25; i < len * 0.35; i += 4) P.set(f(i), y - h * 0.6, 0x14100c); // gun ports
  // the masts and the sails
  const masts = len > 44 ? 3 : len > 26 ? 2 : 1;
  const cloth = lit(0xefe6cc, pal, 'lit');
  const clothShade = lit(0xefe6cc, pal, 'shade');
  for (let m = 0; m < masts; m++) {
    const mx = f(-len * 0.28 + ((m + 0.5) / masts) * len * 0.78);
    const mh = len * (m === 1 && masts === 3 ? 0.95 : 0.78);
    P.line(mx, y - h, mx, y - h - mh, 0x2a1d10);
    if (full) {
      const sw = Math.max(6, Math.round(len * 0.26));
      const rows: [number, number][] = masts === 1 ? [[0.12, 0.5], [0.55, 0.9]] : [[0.1, 0.45], [0.5, 0.82]];
      for (const [a, b] of rows) {
        const top = y - h - mh * b;
        const bot = y - h - mh * a;
        for (let yy = Math.round(top); yy <= bot; yy++) {
          const t = (yy - top) / Math.max(1, bot - top);
          const belly = Math.round(Math.sin(t * Math.PI) * 2);
          const half = Math.round(sw / 2 * (0.72 + t * 0.28));
          for (let xx = -half; xx <= half; xx++) P.set(mx + xx * face + belly * face, yy, xx * face * face > half * 0.2 ? P.dither(mx + xx, yy, cloth, clothShade, (xx / half + 1) / 2 * 0.8) : cloth);
          P.set(mx - (half + 1) * face, yy, mix(clothShade, 0x000000, 0.2));
        }
        P.line(mx - (sw / 2) * face, top, mx + (sw / 2) * face, top, 0x2a1d10); // the yard
      }
    }
    if (m === masts - 1) flagOn(P, mx + face, y - h - mh - 4, nation, 1);
  }
  // the bowsprit and the stays
  P.line(f(len * 0.55), y - h * 1.2, f(len * 0.86), y - h * 1.7, 0x2a1d10);
}

function drawShips(P: Pix, pal: Palette, land: Land, horizon: number, style: PictureStyle, nation: string, r: () => number): void {
  const n = style.ships;
  for (let k = 0; k < n; k++) {
    const rank = k / Math.max(1, n - 1);
    const y = Math.round(horizon + 13 + rank * 42 + r() * 4);
    const len = Math.round(20 + rank * 20 + r() * 5);
    // ships lie in the open water, away from the land (the near one may lie before its edge)
    const free = style.side > 0 ? [30 + len / 2, land.x0 + (k === n - 1 ? 14 : -6)] : [land.x1 - (k === n - 1 ? 14 : -6), P.w - 30 - len / 2];
    const x = free[0]! + r() * Math.max(6, free[1]! - free[0]!);
    const nat = k === n - 1 ? nation : (['spain', 'england', 'france', 'netherlands'] as const)[Math.floor(r() * 4)]!;
    drawShip(P, pal, Math.round(Math.max(len / 2 + 3, Math.min(P.w - len / 2 - 3, x))), y, len, style.side > 0 ? 1 : -1, style.landmark === 'wreck' || nation === 'pirates' ? (k === n - 1 ? 'pirates' : nat) : nat, k !== 1 || n < 3);
  }
}

function drawForeground(P: Pix, pal: Palette, style: PictureStyle, r: () => number): void {
  // a dark palm in the near corner, on the side away from the land
  const x = style.side > 0 ? 5 : P.w - 6;
  palm(P, pal, x, P.h + 2, 62, style.side > 0 ? 6 : -6, r, true);
  palm(P, pal, x + (style.side > 0 ? 9 : -9), P.h + 2, 40, style.side > 0 ? 5 : -5, r, true);
  // the corners fall into shade (a light vignette by dither)
  for (let y = 0; y < P.h; y++) {
    for (let xx = 0; xx < P.w; xx++) {
      const d = Math.max(Math.abs(xx - P.w / 2) / (P.w / 2), Math.abs(y - P.h / 2) / (P.h / 2));
      if (d > 0.82) {
        const c = P.get(xx, y);
        P.set(xx, y, P.dither(xx, y, c, mix(c, 0x000000, 0.4), (d - 0.82) * 4));
      }
    }
  }
}

// ---------------------------------------------------------------- the whole picture

const cache = new Map<string, Picture>();

/** The picture of a port. The same name and nation always give the same picture. */
export function portPicture(spec: PictureSpec): Picture {
  const key = `${spec.name}|${spec.nation}|${spec.size}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const style = styleOf(spec.name);
  const r = rng(hashOf(spec.name));
  const pal = PALETTES[style.time];
  const P = new Pix(PICTURE_W, PICTURE_H);
  const horizon = 50;
  const land: Land = style.side > 0 ? { x0: 62, x1: PICTURE_W + 4, water: 76 } : { x0: -4, x1: 98, water: 76 };
  drawSky(P, pal, horizon, r, style);
  drawSea(P, pal, horizon, r);
  drawHills(P, pal, land, horizon, style, r);
  drawTown(P, pal, land, spec.nation, spec.size, r, style.time === 'dusk' || style.time === 'dawn' ? style.side : -style.side);
  drawLandmark(P, pal, land, style, spec.nation, r);
  drawShore(P, pal, land, style, spec.nation, r);
  drawShips(P, pal, land, horizon, style, spec.nation, r);
  drawForeground(P, pal, style, r);
  const rgba = new Uint8ClampedArray(PICTURE_W * PICTURE_H * 4);
  for (let i = 0; i < P.d.length; i++) {
    const c = P.d[i]!;
    rgba[i * 4] = (c >> 16) & 255;
    rgba[i * 4 + 1] = (c >> 8) & 255;
    rgba[i * 4 + 2] = c & 255;
    rgba[i * 4 + 3] = 255;
  }
  const out: Picture = { width: PICTURE_W, height: PICTURE_H, rgba };
  cache.set(key, out);
  return out;
}
