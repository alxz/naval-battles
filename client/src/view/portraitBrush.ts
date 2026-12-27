// CR-3a: tools for a painted portrait of an elderly man (view/governorPicture.ts), over the pixel brush (view/pixelPaint.ts). A head is
// modelled like clay: a rounded skull with bumps and hollows (a brow, a nose, bags under the eyes, jowls), then a lamp at the upper left
// says how light every pixel is, and that picks one of eight tones. So five heads are five lists of numbers. Pure: no Phaser, no page.
import { PixelPaint, dithered } from './pixelPaint';
import type { Stop } from './pixelPaint';

export type Ramp = readonly string[]; // from dark to light

/** A bump (or a hollow, high < 0): its place on the face, its half sizes, all in shares of the half head; `lean`: turned by so many radians. */
export interface Bump {
  u: number;
  v: number;
  su: number;
  sv: number;
  high: number;
  lean?: number;
}

export interface HeadShape {
  /** The middle of the face between the eyes and the mouth, the half width and half height, pixels. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** How far he looks to the side, pixels (below 0: to the left). */
  turn: number;
  /** 2 = a pointed chin .. 4 = a square one; and how far the cheeks hang out over it. */
  jaw: number;
  jowl: number;
  skin: Ramp;
  /** Red cheeks and nose: the same tones, redder. */
  blood: Ramp;
  /** 0..1. */
  ruddy: number;
  bumps: readonly Bump[];
}

/** The place of (u, v) of this face on the picture: the far half of a turned face is narrower. */
export function onFace(s: HeadShape, u: number, v: number): { x: number; y: number } {
  const far = u * s.turn > 0;
  const room = far ? 1 - Math.abs(s.turn) / s.w : 1 + (0.35 * Math.abs(s.turn)) / s.w;
  return { x: s.x + s.turn * (1 - 0.25 * Math.abs(v)) + u * s.w * room, y: s.y + v * s.h };
}

/** Half the width of the head at the height v (-1 the top, 1 the chin), a share of `w`. */
export function headWidth(s: HeadShape, v: number): number {
  if (v <= -1 || v >= 1) return 0;
  if (v < 0) return Math.sqrt(1 - Math.abs(v) ** 2.4);
  return (1 - v ** s.jaw) ** 0.5 * (1 - 0.16 * v) + s.jowl * Math.exp(-(((v - 0.55) / 0.22) ** 2));
}

function clay(s: HeadShape, x: number, y: number): number {
  const v = (y - s.y) / s.h;
  const half = Math.max(0.05, headWidth(s, Math.max(-0.98, Math.min(0.98, v)))) * s.w;
  const across = (x - s.x) / half;
  let z = s.w * 0.92 * Math.sqrt(Math.max(0, 1 - Math.min(1, Math.abs(across)) ** 2.3)) * Math.sqrt(Math.max(0.05, 1 - 0.55 * v * v));
  for (const b of s.bumps) {
    const at = onFace(s, b.u, b.v);
    let dx = (x - at.x) / (b.su * s.w);
    let dy = (y - at.y) / (b.sv * s.h);
    if (b.lean) {
      const px = (x - at.x) * Math.cos(b.lean) + (y - at.y) * Math.sin(b.lean);
      const py = -(x - at.x) * Math.sin(b.lean) + (y - at.y) * Math.cos(b.lean);
      dx = px / (b.su * s.w);
      dy = py / (b.sv * s.h);
    }
    const r = dx * dx + dy * dy;
    if (r < 9) z += b.high * Math.exp(-r);
  }
  return z;
}

const LAMP = [-0.52, -0.5, 0.69] as const;

/** Model the head and light it. */
export function sculptHead(p: PixelPaint, s: HeadShape): void {
  const nose = onFace(s, 0, 0.2);
  const cheeks = [onFace(s, -0.56, 0.3), onFace(s, 0.56, 0.3)];
  for (let y = Math.floor(s.y - s.h); y <= s.y + s.h; y++) {
    const half = headWidth(s, (y + 0.5 - s.y) / s.h) * s.w;
    for (let x = Math.ceil(s.x - half); x <= s.x + half - 0.5; x++) {
      const e = 0.8;
      const dzx = (clay(s, x + 0.5 + e, y + 0.5) - clay(s, x + 0.5 - e, y + 0.5)) / (2 * e);
      const dzy = (clay(s, x + 0.5, y + 0.5 + e) - clay(s, x + 0.5, y + 0.5 - e)) / (2 * e);
      const len = Math.hypot(dzx, dzy, 1);
      const light = Math.max(0, (-dzx * LAMP[0] - dzy * LAMP[1] + LAMP[2]) / len);
      const t = 0.1 + 0.95 * light ** 1.15;
      const red = s.ruddy * Math.max(Math.exp(-(((x - nose.x) / 6) ** 2) - ((y - nose.y) / 8) ** 2), ...cheeks.map((c) => 0.9 * Math.exp(-(((x - c.x) / (s.w * 0.26)) ** 2) - ((y - c.y) / (s.h * 0.16)) ** 2)));
      const ramp = dithered(['0', '1'], red, x, y) === '1' ? s.blood : s.skin;
      p.box(tone(ramp, t, x, y), x, y);
    }
  }
}

/** A tone of the ramp for 0..1; only a narrow edge between two tones is mixed, so the picture keeps clean planes. */
export function tone(ramp: Ramp, t: number, x: number, y: number): string {
  const k = Math.max(0, Math.min(0.999, t)) * (ramp.length - 1);
  const i = Math.floor(k);
  const part = k - i;
  const sharp = part < 0.36 ? 0 : part > 0.64 ? 1 : (part - 0.36) / 0.28;
  return dithered(ramp, i + sharp * 0.999, x, y);
}

/** Paint a shape with a tone for every pixel: cloth with folds, steel. */
export function shaded(p: PixelPaint, stops: readonly Stop[], ramp: Ramp, light: (x: number, y: number) => number, box: readonly [number, number, number, number]): void {
  p.clip(stops);
  for (let y = box[1]; y < box[3]; y++) for (let x = box[0]; x < box[2]; x++) p.box(tone(ramp, light(x, y), x, y), x, y);
  p.endClip();
}

/** A round lock of hair, lit from the upper left. */
export function curl(p: PixelPaint, x: number, y: number, r: number, hair: Ramp, lift = 0): void {
  const n = hair.length;
  const c = (i: number): string => hair[Math.max(0, Math.min(n - 1, i + lift))]!;
  p.oval(c(0), x, y, r + 1, r * 0.85 + 1);
  p.oval(c(1), x - 0.3, y - 0.3, r, r * 0.85);
  p.oval(c(2), x - r * 0.2, y - r * 0.22, r * 0.72, r * 0.56);
  p.oval(c(0), x + r * 0.15, y + r * 0.2, r * 0.34, r * 0.26);
  p.line(c(3), 1, [[x - r * 0.62, y + r * 0.05], [x - r * 0.6, y - r * 0.6, x + r * 0.1, y - r * 0.75, x + r * 0.42, y - r * 0.42]]);
}

/** A hanging ringlet: a rope of slanting turns. */
export function ringlet(p: PixelPaint, x: number, y0: number, y1: number, r: number, hair: Ramp, lean = 0, lift = 0): void {
  const n = hair.length;
  const c = (i: number): string => hair[Math.max(0, Math.min(n - 1, i + lift))]!;
  const step = r * 0.95;
  for (let y = y0, k = 0; y < y1; y += step, k++) {
    const left = (y1 - y) / (y1 - y0);
    const rr = r * (0.72 + 0.28 * Math.min(1, left * 3));
    const xx = x + lean * (1 - left) + (k % 2 ? 0.8 : -0.8);
    p.oval(c(0), xx, y, rr + 0.9, rr * 0.78 + 0.6);
    p.oval(c(1), xx - 0.4, y - 0.6, rr * 0.9, rr * 0.55);
    p.line(c(2), 1.4, [[xx - rr * 0.8, y], [xx - rr * 0.4, y - rr * 0.6, xx + rr * 0.2, y - rr * 0.5, xx + rr * 0.6, y - rr * 0.15]]);
    p.line(c(3), 1, [[xx - rr * 0.65, y - 0.8], [xx - rr * 0.3, y - rr * 0.6, xx, y - rr * 0.55, xx + rr * 0.15, y - rr * 0.45]]);
  }
}

export interface EyeLook {
  iris: string;
  /** Half the width, pixels. */
  half: number;
  /** How far the upper lid hangs, pixels (0 awake, 2 heavy). */
  lid: number;
  /** Where he looks, pixels. */
  gaze: number;
  skin: Ramp;
}

/** An old man's eye: the lid with its fold, the white, the iris with a spark, the bag under it. */
export function eye(p: PixelPaint, x: number, y: number, o: EyeLook): void {
  const { half: w, skin } = o;
  const shape: Stop[] = [[x - w, y + 0.8], [x - w * 0.5, y - 3 + o.lid * 0.6, x + w * 0.4, y - 3.2 + o.lid * 0.6, x + w, y + 0.6], [x + w * 0.5, y + 3, x - w * 0.5, y + 3, x - w, y + 0.8]];
  p.fill('#e9dfd0', shape);
  p.clip(shape);
  p.fill('#bfae9f', [[x - w, y - 4], [x + w, y - 4], [x + w, y - 0.9 + o.lid * 0.4], [x - w, y - 0.6 + o.lid * 0.4]]);
  p.oval('#1b1412', x + o.gaze, y + 0.2, 2.7);
  p.oval(o.iris, x + o.gaze, y + 0.3, 2);
  p.box('#0f0c0c', x + o.gaze - 1, y - 0.6, 2, 2);
  p.box('#ffffff', x + o.gaze - 1.4, y - 1.4, 1, 1);
  p.box('#c98d78', x - w, y + 0.4, 1, 1);
  p.endClip();
  p.line('#2a1512', 1.3, [[x - w - 0.4, y + 1], [x - w * 0.5, y - 3 + o.lid * 0.6, x + w * 0.4, y - 3.2 + o.lid * 0.6, x + w + 0.6, y + 0.8]]);
  p.line(skin[2]!, 1, [[x - w + 0.5, y - 3 + o.lid * 0.3], [x - w * 0.4, y - 5.6 + o.lid * 0.5, x + w * 0.5, y - 5.4 + o.lid * 0.5, x + w + 1, y - 1.6]]);
  p.line(skin[2]!, 1, [[x - w * 0.8, y + 3], [x - w * 0.3, y + 4.2, x + w * 0.4, y + 4, x + w * 0.9, y + 2.6]]);
  p.line(skin[1]!, 1, [[x - w * 0.9, y + 5.4], [x - w * 0.3, y + 8, x + w * 0.5, y + 7.6, x + w * 1.05, y + 4.4]]);
}

/** Many thin hairs along the way from a to b: brows, a moustache, a beard. */
export function hairs(p: PixelPaint, list: readonly (readonly [number, number, number, number, number, number])[], colours: Ramp, width = 1): void {
  list.forEach(([x0, y0, x1, y1, x2, y2], i) => p.line(colours[i % colours.length]!, width, [[x0, y0], [x1, y1, x1, y1, x2, y2]]));
}
