// CR-3a: the portraits of the men who speak for each side: the governors of England, Spain and France, the agent of the Dutch guild and the
// chief of the Brotherhood. Painted by code like the captain's (view/captainPicture.ts), in the manner of portraits of about 1680: heavy old
// men, big wigs, lace, dark rooms with a light from the upper left. The men are invented; the clothes are of the time. Pure: no Phaser, no page.
import type { Faction } from '../sim/career';
import type { LevelsPicture } from './levels';
import { PixelPaint, dithered, grain } from './pixelPaint';
import type { Stop } from './pixelPaint';
import { curl, eye, hairs, onFace, ringlet, sculptHead, shaded, tone } from './portraitBrush';
import type { Bump, HeadShape, Ramp } from './portraitBrush';

export const HOST_W = 168;
export const HOST_H = 262;
export const HOSTS: readonly Faction[] = ['england', 'spain', 'france', 'netherlands', 'pirates'];

const INK = '#150f10';
const SKIN: Ramp = ['#4a261d', '#6b3a2b', '#8e523a', '#b0704e', '#cb8f68', '#e0ad84', '#efc9a2', '#f8dfc0'];
const BLOOD: Ramp = ['#4f211c', '#74302a', '#9a4238', '#bd5c4a', '#d67c64', '#e59a80', '#f0b89c', '#f8d3b8'];
const PALE: Ramp = ['#43281f', '#64402f', '#876048', '#a98066', '#c5a083', '#dabca0', '#ead4bb', '#f5e6d3'];
const TAN: Ramp = ['#351a12', '#54291a', '#743d25', '#935434', '#ae6e46', '#c68a5d', '#daa779', '#ebc59a'];
const GOLD: Ramp = ['#4d2c12', '#7a4a1c', '#a86f26', '#d09a38', '#ecc458', '#fbe79a'];
const LINEN: Ramp = ['#6e6a72', '#96919a', '#bbb6b8', '#d8d3cf', '#ede8df', '#fbf7ec'];
const RED: Ramp = ['#2e0d12', '#4d141a', '#711e22', '#962c2b', '#b74236', '#d05f48'];
const BLUE: Ramp = ['#0f1630', '#182449', '#243766', '#335084', '#4a6ea2', '#6d92bf'];
const BLACK: Ramp = ['#0b0a0d', '#141318', '#1f1e25', '#2d2c35', '#3e3d48', '#54535f'];
const STEEL: Ramp = ['#1b1f27', '#323946', '#525c6c', '#7a8595', '#a8b2bd', '#dfe6ea'];
const LEATHER: Ramp = ['#1c0f0a', '#341d12', '#50301c', '#6f4628', '#906039', '#b07e4e'];

const BROWN: Ramp = ['#1c100c', '#352018', '#523425', '#735038'];
const RAVEN: Ramp = ['#0d0a0d', '#1c171b', '#322a2e', '#544847'];
const SILVER: Ramp = ['#39373b', '#66636a', '#97949a', '#cbc8c8'];
const GREY: Ramp = ['#2c2523', '#564b45', '#857870', '#b8aca0'];

/** The bumps every old face has; the rest is his own. */
export function oldFace(nose: number, more: readonly Bump[]): Bump[] {
  const both = (b: Bump): Bump[] => [b, { ...b, u: -b.u, ...(b.lean ? { lean: -b.lean } : {}) }];
  return [
    ...both({ u: 0.4, v: -0.2, su: 0.32, sv: 0.075, high: 3.4 }),
    ...both({ u: 0.41, v: -0.05, su: 0.26, sv: 0.1, high: -5.5 }),
    ...both({ u: 0.42, v: 0.09, su: 0.22, sv: 0.045, high: 1.9 }),
    ...both({ u: 0.6, v: 0.18, su: 0.24, sv: 0.13, high: 3.4 }),
    { u: 0, v: -0.06, su: 0.11, sv: 0.16, high: 4.5 },
    { u: 0, v: 0.12, su: 0.13, sv: 0.17, high: 8 * nose },
    { u: 0, v: 0.25, su: 0.17 * nose, sv: 0.085, high: 8.5 * nose },
    ...both({ u: 0.19 * nose, v: 0.285, su: 0.085, sv: 0.055, high: 5 }),
    { u: 0, v: 0.385, su: 0.13, sv: 0.04, high: -2.5 },
    ...both({ u: 0.4, v: 0.43, su: 0.055, sv: 0.17, high: -3.6, lean: -0.42 }),
    { u: 0, v: 0.47, su: 0.24, sv: 0.045, high: 2.4 },
    { u: 0, v: 0.575, su: 0.2, sv: 0.045, high: 3 },
    { u: 0, v: 0.665, su: 0.24, sv: 0.04, high: -3 },
    { u: 0, v: 0.82, su: 0.24, sv: 0.13, high: 5 },
    ...[-0.4, -0.5, -0.6].map((v, i): Bump => ({ u: 0.02 * i, v, su: 0.46, sv: 0.014, high: -1 })),
    ...more,
  ];
}

/** The mouth: the dark line, a red lower lip. `bend` > 0: the corners hang. */
export function mouth(p: PixelPaint, s: HeadShape, wide: number, bend: number, lips = '#a5574a'): void {
  const l = onFace(s, -wide, 0.525);
  const r = onFace(s, wide, 0.525);
  const m = onFace(s, 0, 0.52);
  p.fill(lips, [[l.x + 1, l.y + bend], [m.x - 2, m.y - 2.4], [m.x, m.y - 1.6], [m.x + 2, m.y - 2.4], [r.x - 1, r.y + bend], [m.x + 4, m.y + 4, m.x - 4, m.y + 4, l.x + 1, l.y + bend]]);
  p.line('#cf8672', 1, [[m.x - 5, m.y + 2.6], [m.x + 2, m.y + 2.6]]);
  p.line('#3f1714', 1.2, [[l.x, l.y + bend], [m.x - 4, m.y - 0.6, m.x + 4, m.y - 0.6, r.x, r.y + bend]]);
  p.box(s.skin[1]!, l.x - 1, l.y + bend);
  p.box(s.skin[1]!, r.x, r.y + bend);
}

export function nostrils(p: PixelPaint, s: HeadShape, nose: number): void {
  for (const u of [-0.1, 0.11]) {
    const n = onFace(s, u * nose, 0.325);
    p.line('#3a1713', 1.3, [[n.x - 1.6, n.y], [n.x + 1.6, n.y + (u < 0 ? -0.4 : -0.6)]]);
  }
}

export function eyes(p: PixelPaint, s: HeadShape, iris: string, lid: number, half: number): void {
  const left = onFace(s, -0.41, -0.045);
  const right = onFace(s, 0.41, -0.045);
  const g = Math.sign(s.turn || 1);
  eye(p, left.x, left.y, { iris, half: s.turn < 0 ? half * 0.88 : half, lid, gaze: -g * 0.9, skin: s.skin });
  eye(p, right.x, right.y, { iris, half: s.turn > 0 ? half * 0.88 : half, lid, gaze: -g * 0.9, skin: s.skin });
}

/** Bushy brows: `raise` lifts the inner ends (a sad look), below 0 they come down (stern). */
export function brows(p: PixelPaint, s: HeadShape, hair: Ramp, raise: number, thick = 1.5): void {
  for (const side of [-1, 1] as const) {
    const a = onFace(s, side * 0.16, -0.17);
    const b = onFace(s, side * 0.4, -0.26);
    const c = onFace(s, side * 0.7, -0.15);
    p.line(hair[1]!, thick + 1, [[a.x, a.y - raise], [b.x - side * 3, b.y - raise * 0.4, b.x + side * 2, b.y, c.x, c.y]]);
    p.line(hair[2]!, thick, [[a.x, a.y - raise - 0.6], [b.x - side * 3, b.y - raise * 0.4 - 0.6, b.x + side * 2, b.y - 0.6, c.x, c.y - 0.8]]);
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const x = a.x + (c.x - a.x) * t;
      const y = a.y - raise * (1 - t) - Math.sin(t * Math.PI) * 3.4;
      p.line(hair[i % 2 ? 3 : 2]!, 1, [[x, y + 1], [x + side * 2.4, y - 1.4]]);
    }
  }
}

/** A roll of fat (a second chin) or a thick neck: a lit barrel. */
export function roll(p: PixelPaint, x: number, y: number, rx: number, ry: number, ramp: Ramp, dark = 0): void {
  const o: Stop[] = [[x - rx, y], [x - rx, y - ry * 1.3, x + rx, y - ry * 1.3, x + rx, y], [x + rx, y + ry * 1.3, x - rx, y + ry * 1.3, x - rx, y]];
  shaded(p, o, ramp, (px, py) => 0.62 - dark - 0.36 * ((px - x) / rx) - 0.3 * ((py - y) / ry) ** 2, [Math.floor(x - rx), Math.floor(y - ry * 1.3), Math.ceil(x + rx), Math.ceil(y + ry * 1.3)]);
}

/** Folds that hang from the shoulders, darker to the right and downwards. */
const folds = (x0: number, w: number, base: number, seed: number) => (x: number, y: number): number => {
  const a = (x - x0 - w / 2) / (y - 92); // the way it hangs from the neck
  return base - 0.4 * ((x - x0) / w - 0.4) + (0.13 * Math.sin(a * 21 + seed) + 0.06 * Math.sin(a * 47 + seed * 2 + y / 40)) * Math.min(1, (y - 160) / 24 + 0.35) - 0.1 * ((y - 170) / 90);
};

function room(p: PixelPaint, tones: Ramp, glowX: number, glowY: number, strong: number): void {
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) p.box(dithered(tones, (tones.length - 1) * Math.max(0, strong - Math.hypot((x - glowX) / 120, (y - glowY) / 150) * 0.75), x, y), x, y);
}

/** A heavy curtain down one side, gathered by a cord. */
function curtain(p: PixelPaint, x0: number, x1: number, ramp: Ramp, tie: number): void {
  const dir = x1 > x0 ? 1 : -1;
  const w = Math.abs(x1 - x0);
  for (let y = 0; y < p.h; y++) {
    const near = Math.exp(-(((y - tie) / 26) ** 2));
    const wide = w * (1 - 0.55 * near) + Math.sin(y / 19) * 2;
    for (let i = 0; i < wide; i++) {
      const t = i / wide;
      const l = 0.42 + 0.4 * Math.sin(t * 15 + Math.sin(y / 33) * 0.8) - 0.3 * near - 0.25 * (dir > 0 ? 1 - t : t);
      p.box(tone(ramp, l, x0 + dir * i, y), x0 + dir * i, y);
    }
    p.box(INK, x0 + dir * wide, y);
  }
  p.line(GOLD[1]!, 5, [[x0, tie - 1], [x0 + dir * w * 0.3, tie + 3], [x0 + dir * w * 0.46, tie]]);
  p.line(GOLD[4]!, 1.4, [[x0, tie - 3], [x0 + dir * w * 0.3, tie + 1], [x0 + dir * w * 0.46, tie - 2]]);
  for (let i = 0; i < 6; i++) p.line(GOLD[i % 2 ? 2 : 4]!, 1.4, [[x0 + dir * (w * 0.22 + i * 1.6), tie + 4], [x0 + dir * (w * 0.2 + i * 1.8), tie + 22]]);
  p.oval(GOLD[3]!, x0 + dir * w * 0.28, tie + 5, 5, 3.4);
}

/** A window with the bay: light, water, a ship at anchor under this flag's colours. */
function bay(p: PixelPaint, x0: number, y0: number, w: number, h: number, flag: readonly string[]): void {
  p.box(INK, x0 - 5, y0 - 5, w + 10, h + 10);
  p.box('#5e4330', x0 - 4, y0 - 4, w + 8, h + 8);
  p.box('#8a6747', x0 - 4, y0 - 4, w + 8, 1);
  const sky: Ramp = ['#5b86ad', '#7ea6c2', '#a9c6cd', '#d9dcc4', '#f2d7a4'];
  const sea = Math.round(h * 0.6);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) p.box(y < sea ? dithered(sky, (y / sea) * 4, x, y) : dithered(['#4e93a3', '#36788f', '#255d78'], ((y - sea) / (h - sea)) * 2, x, y), x0 + x, y0 + y);
  p.oval('#f6f3e6', x0 + w * 0.3, y0 + h * 0.2, w * 0.2, 3);
  p.oval('#ffffff', x0 + w * 0.42, y0 + h * 0.17, w * 0.14, 3);
  p.fill('#5f7f57', [[x0, y0 + sea], [x0, y0 + sea - 6], [x0 + w * 0.2, y0 + sea - 9], [x0 + w * 0.42, y0 + sea]]);
  const sx = x0 + w * 0.62;
  const sy = y0 + sea + 5;
  p.fill('#3a2417', [[sx - 11, sy - 3], [sx + 11, sy - 4], [sx + 8, sy + 2], [sx - 8, sy + 2]]);
  for (const m of [-6, 0, 6]) {
    p.line('#3a2417', 1, [[sx + m, sy - 3], [sx + m, sy - 21 + Math.abs(m) * 0.5]]);
    p.box('#efe6cc', sx + m - 2, sy - 18, 5, 5);
    p.box('#d9cba6', sx + m - 2, sy - 12, 5, 6);
  }
  flag.forEach((c, i) => p.box(c, sx + 8, sy - 10 + i * 2, 6, 2));
  for (let i = 0; i < 10; i++) p.box('#8cc4c8', x0 + ((i * 17) % (w - 5)), y0 + sea + 3 + ((i * 7) % (h - sea - 4)), 4, 1);
  p.box('#5e4330', x0 + w / 2 - 1, y0, 3, h);
  p.box('#8a6747', x0 + w / 2 - 1, y0, 1, h);
}

function lace(p: PixelPaint, x: number, y: number, w: number, h: number, light = 0): void {
  // a fall of lace: a cloth with holes and a toothed edge
  const o: Stop[] = [[x - w * 0.34, y], [x + w * 0.34, y], [x + w * 0.5, y + h * 0.6, x + w * 0.42, y + h, x + w * 0.4, y + h], [x + w * 0.2, y + h + 4, x - w * 0.2, y + h + 4, x - w * 0.42, y + h], [x - w * 0.42, y + h, x - w * 0.5, y + h * 0.6, x - w * 0.34, y]];
  shaded(p, o, LINEN, (px, py) => 0.74 + light - 0.45 * ((px - x) / w) + 0.18 * Math.sin((px - x) / 1.9 + (py - y) / 14), [Math.floor(x - w * 0.6), Math.floor(y), Math.ceil(x + w * 0.6), Math.ceil(y + h + 6)]);
  p.clip(o);
  for (let j = 0; j < h * 0.42; j += 4) for (let i = -w * 0.5; i < w * 0.5; i += 4) p.box(LINEN[1]!, x + i + (j % 8 ? 2 : 0), y + h - j, 1, 1);
  p.endClip();
  for (let i = 0; i < w * 0.8; i += 3) p.box(LINEN[i % 2 ? 4 : 3]!, x - w * 0.4 + i, y + h + 2 + (Math.sin((i / (w * 0.8)) * Math.PI) * 2), 2, 2);
}

const BUTTON = (p: PixelPaint, x: number, y: number, r = 2.4): void => {
  p.oval(GOLD[0]!, x + 0.5, y + 0.6, r + 0.6);
  p.oval(GOLD[3]!, x, y, r);
  p.box(GOLD[5]!, x - 1, y - 1, 1, 1);
};

// ---------------------------------------------------------------- England: a stout soldier of the old king, in red with a breastplate

function england(p: PixelPaint): void {
  room(p, ['#17100e', '#231815', '#33231d', '#463127', '#5b4232'], 60, 70, 1.05);
  bay(p, 8, 26 + p.h - HOST_H, 40, 74, ['#c03028', '#f3efe2', '#c03028']);
  curtain(p, 167, 118, RED, p.h - 120);
  const m = new PixelPaint(p.w, p.h);
  m.shift(0, p.h - HOST_H);
  const s: HeadShape = {
    x: 82, y: 106, w: 34, h: 41, turn: -5, jaw: 3.1, jowl: 0.12, skin: SKIN, blood: BLOOD, ruddy: 0.85,
    bumps: oldFace(1.12, [{ u: -0.6, v: 0.6, su: 0.26, sv: 0.18, high: 4.5 }, { u: 0.62, v: 0.6, su: 0.26, sv: 0.18, high: 4.5 }]),
  };
  // the wig behind him
  m.fill(BROWN[0]!, [[34, 96], [28, 50, 56, 42, 82, 42], [110, 42, 136, 52, 131, 98], [144, 130, 146, 168, 134, 190], [108, 184], [60, 186], [30, 192], [18, 168, 22, 128, 34, 96]]);
  // coat
  const coat: Stop[] = [[-4, 262], [-2, 214], [4, 186, 34, 172, 58, 164], [110, 162], [140, 170, 164, 184, 168, 210], [172, 262]];
  shaded(m, coat, RED, folds(0, 168, 0.55, 3), [0, 150, 168, 262]);
  // breastplate
  const plate: Stop[] = [[44, 178], [60, 168, 104, 168, 122, 178], [130, 206, 128, 240, 124, 262], [42, 262], [36, 236, 36, 204, 44, 178]];
  shaded(m, plate, STEEL, (x, y) => 0.5 + 0.55 * Math.exp(-(((x - 62 - (y - 170) * 0.03) / 8) ** 2)) - 0.42 * ((x - 84) / 46) + 0.22 * Math.exp(-(((x - 112) / 5) ** 2)) - 0.15 * ((y - 210) / 60), [30, 160, 134, 262]);
  m.line(GOLD[2]!, 2.4, [[44, 178], [60, 169, 104, 169, 122, 178]]);
  m.line(GOLD[4]!, 1, [[44, 177], [60, 168, 104, 168, 122, 177]]);
  m.line(STEEL[1]!, 1, [[86, 176], [87, 262]]);
  m.line(STEEL[4]!, 1, [[85, 176], [86, 262]]);
  // a crimson sash over the shoulder
  const sash: Stop[] = [[104, 166], [124, 172], [108, 210, 76, 246, 52, 266], [24, 266], [58, 240, 92, 200, 104, 166]];
  shaded(m, sash, RED, (x, y) => 0.72 + 0.22 * Math.sin((x + y) / 4.2) - 0.25 * ((y - 170) / 90), [20, 160, 128, 262]);
  m.line(GOLD[3]!, 1.2, [[124, 172], [108, 210, 76, 246, 52, 266]]);
  m.line(GOLD[2]!, 1.2, [[104, 167], [92, 200, 58, 240, 24, 266]]);
  // the open coat's gold edges and buttons
  for (const [a, b, c, d] of [[42, 172, 32, 262], [126, 172, 136, 262]] as const) {
    m.line(GOLD[1]!, 5, [[a, b], [(a + c) / 2 + (a < 80 ? -4 : 4), 214], [c, d]]);
    m.line(GOLD[3]!, 2, [[a - 1, b], [(a + c) / 2 + (a < 80 ? -5 : 3), 214], [c - 1, d]]);
    for (let i = 0; i < 5; i++) BUTTON(m, a + (c - a) * (i / 4.6) + (a < 80 ? -8 : 8), 192 + i * 15);
  }
  roll(m, 81, 143, 28, 15, SKIN, 0.06);
  // cravat
  roll(m, 82, 158, 28, 9, LINEN, -0.12);
  lace(m, 80, 160, 36, 38);
  sculptHead(m, s);
  mouth(m, s, 0.27, 1.6);
  nostrils(m, s, 1.12);
  eyes(m, s, '#5d7f93', 1.6, 6.4);
  brows(m, s, GREY, -0.6, 1.8);
  // a thin grey moustache
  const lip = onFace(s, 0, 0.42);
  hairs(m, [-1, 1].flatMap((d) => [0, 1, 2, 3, 4].map((i) => [lip.x + d * (1 + i), lip.y + 0.5, lip.x + d * (5 + i), lip.y + 1.5, lip.x + d * (8 + i * 1.3), lip.y + 4] as const)), [GREY[1]!, GREY[2]!, GREY[3]!]);
  // the wig in front: a parting, two heavy falls of brown curls
  m.fill(BROWN[0]!, [[46, 86], [46, 62, 60, 50, 80, 52], [100, 50, 118, 62, 119, 96], [114, 86, 104, 78, 80, 77], [62, 78, 54, 86, 46, 96]]);
  for (const [x, y, r] of [[50, 66, 7], [60, 57, 8], [73, 52, 8], [89, 51, 8], [102, 56, 8], [113, 67, 7], [55, 77, 5.5], [65, 72, 6], [77, 69, 6], [90, 69, 6], [102, 72, 6], [111, 78, 5.5]] as const) curl(m, x, y, r, BROWN);
  for (const [x, y0, y1, r, lean] of [[118, 74, 190, 6.5, 8], [126, 82, 196, 6.5, 10], [112, 92, 182, 5, 6], [45, 76, 188, 6.5, -12], [38, 84, 200, 7, -12], [52, 100, 178, 5, -10], [132, 100, 190, 5.5, 8], [31, 108, 194, 5.5, -8]] as const) ringlet(m, x, y0, y1, r, BROWN, lean);
  m.outline(INK);
  p.lay(m);
}

// ---------------------------------------------------------------- Spain: a grave old knight in black, a white golilla, the red cross

function spain(p: PixelPaint): void {
  room(p, ['#0e0b0c', '#181213', '#241a19', '#332420', '#452f28'], 44, 80, 1);
  curtain(p, 0, 46, ['#200a0c', '#371013', '#54191a', '#742622', '#913a2c', '#a8543c'], p.h - 128);
  // a shield of towers and lions on the wall
  const gy = p.h - HOST_H + 38;
  p.fill(INK, [[121, gy - 2], [161, gy - 2], [161, gy + 26], [158, gy + 40, 146, gy + 48, 141, gy + 50], [136, gy + 48, 124, gy + 40, 121, gy + 26]]);
  p.fill(GOLD[2]!, [[122, gy - 1], [160, gy - 1], [160, gy + 26], [157, gy + 39, 146, gy + 47, 141, gy + 49], [136, gy + 47, 125, gy + 39, 122, gy + 26]]);
  p.clip([[124, gy + 1], [158, gy + 1], [158, gy + 26], [155, gy + 37, 146, gy + 44, 141, gy + 46], [136, gy + 44, 127, gy + 37, 124, gy + 26]]);
  p.box('#8d2a24', 124, gy + 1, 17, 22);
  p.box('#cfc4ae', 141, gy + 1, 17, 22);
  p.box('#cfc4ae', 124, gy + 23, 17, 24);
  p.box('#8d2a24', 141, gy + 23, 17, 24);
  p.endClip();
  for (const [x, y] of [[132, gy + 7], [149, gy + 27]] as const) {
    p.box(GOLD[4]!, x - 4, y + 3, 9, 9);
    for (const i of [-4, 0, 4]) p.box(GOLD[4]!, x + i - (i === 4 ? 1 : 0), y - 1, 2, 5);
    p.box('#40221a', x, y + 7, 2, 5);
  }
  for (const [x, y] of [[149, gy + 6], [132, gy + 27]] as const) p.fill('#7a3a55', [[x - 5, y + 11], [x - 3, y + 3], [x - 5, y], [x + 1, y + 1], [x + 5, y - 1], [x + 3, y + 4], [x + 5, y + 11], [x + 1, y + 7]]);
  const m = new PixelPaint(p.w, p.h);
  m.shift(0, p.h - HOST_H);
  const s: HeadShape = {
    x: 85, y: 104, w: 33, h: 45, turn: 5, jaw: 2.7, jowl: 0.09, skin: PALE, blood: ['#4a251f', '#6d3b31', '#925a4a', '#b47a66', '#cd9a83', '#e0b7a0', '#edd0bb', '#f6e3d3'], ruddy: 0.45,
    bumps: oldFace(1.05, [{ u: 0, v: 0.0, su: 0.09, sv: 0.09, high: 3 }, { u: -0.6, v: 0.42, su: 0.2, sv: 0.16, high: -3 }, { u: 0.6, v: 0.42, su: 0.2, sv: 0.16, high: -3 }]),
  };
  // long grey hair behind
  const back: Stop[] = [[50, 96], [44, 58, 64, 50, 86, 50], [110, 50, 126, 62, 121, 98], [126, 120, 128, 142, 122, 156], [50, 156], [42, 140, 44, 116, 50, 96]];
  m.fill(GREY[0]!, back);
  // doublet and cape
  const body: Stop[] = [[-6, 262], [-2, 220], [6, 190, 32, 176, 60, 164], [112, 164], [142, 174, 164, 188, 170, 216], [174, 262]];
  shaded(m, body, BLACK, folds(0, 168, 0.5, 11), [0, 158, 168, 262]);
  shaded(m, [[-6, 262], [-2, 220], [6, 190, 28, 178, 48, 170], [36, 200, 32, 232, 36, 262]], BLACK, (x, y) => 0.66 + 0.3 * Math.sin((x * 1.1 + y * 0.12) / 4) - 0.2 * ((y - 180) / 80), [0, 160, 60, 262]);
  shaded(m, [[174, 262], [170, 216], [164, 188, 144, 176, 124, 170], [134, 200, 138, 232, 134, 262]], BLACK, (x, y) => 0.3 + 0.2 * Math.sin((x - y * 0.1) / 4) - 0.15 * ((y - 180) / 80), [118, 160, 168, 262]);
  m.line(BLACK[5]!, 1, [[48, 170], [36, 200, 32, 232, 36, 262]]);
  m.line(BLACK[4]!, 1, [[86, 176], [87, 262]]);
  for (let y = 184; y < 262; y += 10) {
    m.oval(BLACK[0]!, 91, y, 2.6);
    m.oval(BLACK[5]!, 90.4, y - 0.6, 1.6);
  }
  // brocade: a pale pattern in the black
  for (let y = 178; y < 260; y += 12) for (let x = 44; x < 130; x += 13) if (Math.abs(x - 88) > 7) for (const [a, b] of [[0, -3], [-2, 0], [2, 0], [0, 3], [0, 0]] as const) m.box(BLACK[a === 0 && b === 0 ? 5 : 4]!, x + ((y / 12) % 2 ? 6 : 0) + a, y + b, 1, 2);
  // a gold chain with a medal, and the red cross of a knight
  for (let i = 0; i <= 26; i++) {
    const t = i / 26;
    const x = 46 + 84 * t;
    const y = 176 + Math.sin(t * Math.PI) * 44;
    m.oval(GOLD[0]!, x, y + 0.6, 2.7, 2.4);
    m.oval(GOLD[i % 2 ? 3 : 4]!, x, y, 2, 1.7);
  }
  m.oval(GOLD[0]!, 88, 227, 7.6);
  m.oval(GOLD[3]!, 88, 226.4, 6.6);
  m.oval('#7f1d20', 88, 226.4, 4.4);
  m.box(GOLD[5]!, 85, 223, 2, 2);
  const cx = 56;
  const cy = 214;
  m.fill('#b3262a', [[cx - 2, cy - 9], [cx - 5, cy - 15], [cx, cy - 19], [cx + 5, cy - 15], [cx + 2, cy - 9], [cx + 2, cy - 3], [cx + 8, cy - 4], [cx + 12, cy - 8], [cx + 13, cy - 1], [cx + 12, cy + 5], [cx + 8, cy + 1], [cx + 2, cy + 1], [cx + 2, cy + 10], [cx, cy + 24], [cx - 2, cy + 10], [cx - 2, cy + 1], [cx - 8, cy + 1], [cx - 12, cy + 5], [cx - 13, cy - 1], [cx - 12, cy - 8], [cx - 8, cy - 4], [cx - 2, cy - 3]]);
  m.line('#dc5148', 1, [[cx - 1, cy - 14], [cx - 1, cy + 14]]);
  m.line('#dc5148', 1, [[cx - 11, cy - 3], [cx + 9, cy - 3]]);
  roll(m, 86, 144, 24, 14, PALE, 0.14);
  // the golilla: a stiff white plate of a collar
  const gol: Stop[] = [[38, 153], [50, 146, 66, 153, 86, 154], [106, 153, 122, 146, 134, 153], [134, 164, 114, 171, 106, 173], [97, 171], [87, 177], [77, 171], [66, 173], [58, 171, 38, 164, 38, 153]];
  shaded(m, gol, LINEN, (x, y) => 0.98 - 0.5 * ((x - 42) / 88) - 0.22 * ((y - 154) / 18), [34, 142, 138, 182]);
  m.line(LINEN[1]!, 1, [[40, 157], [58, 168], [77, 169.5], [87, 175.5], [97, 169.5], [114, 168], [132, 157]]);
  sculptHead(m, s);
  mouth(m, s, 0.24, 1.2, '#94594d');
  nostrils(m, s, 1.05);
  eyes(m, s, '#4a3423', 1.9, 6.2);
  brows(m, s, GREY, 0.8, 1.4);
  // a full grey moustache, its ends brushed up a little, and a pointed beard
  const lip = onFace(s, 0, 0.42);
  for (const d of [-1, 1]) {
    m.fill(GREY[1]!, [[lip.x, lip.y - 1], [lip.x + d * 6, lip.y - 1.5, lip.x + d * 11, lip.y + 3, lip.x + d * 16, lip.y + 1], [lip.x + d * 14, lip.y + 7, lip.x + d * 6, lip.y + 6.5, lip.x, lip.y + 3.4]]);
    hairs(m, [0, 1, 2, 3].map((i) => [lip.x + d * (0.5 + i), lip.y + i * 0.4, lip.x + d * (7 + i), lip.y + 1.5 + i * 1.1, lip.x + d * (15.5 - i), lip.y + 1 + i * 0.9] as const), [GREY[2]!, GREY[3]!, GREY[0]!]);
  }
  const chin = onFace(s, 0, 0.72);
  m.fill(GREY[1]!, [[chin.x - 8, chin.y - 1], [chin.x, chin.y - 3], [chin.x + 8, chin.y - 1], [chin.x + 9, chin.y + 12, chin.x + 3, chin.y + 24, chin.x, chin.y + 27], [chin.x - 3, chin.y + 24, chin.x - 9, chin.y + 12, chin.x - 8, chin.y - 1]]);
  hairs(m, [-6, -4, -2, 0, 2, 4, 6].map((d) => [chin.x + d, chin.y, chin.x + d * 0.9, chin.y + 10, chin.x + d * 0.25, chin.y + 24 - Math.abs(d)] as const), [GREY[2]!, GREY[3]!, GREY[0]!]);
  // his own hair: thin on top, combed back, straight to the collar
  m.fill(GREY[1]!, [[52, 92], [50, 64, 66, 55, 86, 55], [106, 55, 120, 66, 118, 96], [114, 86], [112, 74, 102, 72, 92, 71], [88, 78], [82, 72], [72, 72, 62, 76, 57, 88]]);
  hairs(m, [...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [86 - i * 3.6, 74 - i * 0.6, 76 - i * 4, 55 + i * 2.2, 52 + i * 0.3, 78 + i * 1.5] as const), ...[0, 1, 2, 3, 4, 5, 6].map((i) => [90 + i * 4, 74 - i * 0.6, 98 + i * 3.4, 55 + i * 2.2, 121 - i * 0.3, 78 + i * 1.5] as const)], [GREY[2]!, GREY[3]!, GREY[2]!, GREY[0]!]);
  for (const [x, d] of [[50, -1], [122, 1]] as const) {
    m.fill(GREY[1]!, [[x - 3, 84], [x + 6 * -d + 3, 82], [x + 4 * -d + 2, 120], [x + 3 * -d, 152], [x - 6 + d * 3, 154], [x - 5 + d * 2, 120]]);
    hairs(m, [0, 1, 2, 3, 4, 5].map((i) => [x - 3 + i * 1.6, 84 + i, x - 4 + i * 1.5 + d, 118, x - 5 + i * 1.7 + d * 2, 153 - (i % 3) * 2] as const), [GREY[2]!, GREY[0]!, GREY[3]!]);
  }
  m.outline(INK);
  p.lay(m);
}

// ---------------------------------------------------------------- France: a courtier under a mountain of black curls

function france(p: PixelPaint): void {
  room(p, ['#131522', '#1c2133', '#283048', '#38435f', '#4c5a78'], 110, 60, 1);
  const top = p.h - HOST_H;
  // a pilaster with gilding
  p.box('#2b3148', 118, 0, 40, p.h);
  p.box('#56617f', 118, 0, 2, p.h);
  for (const x of [126, 134, 142, 150]) p.box('#1d2236', x, 0, 3, p.h);
  p.box(GOLD[2]!, 114, top + 18, 48, 4);
  p.box(GOLD[4]!, 114, top + 18, 48, 1);
  curtain(p, 0, 52, BLUE, p.h - 130);
  for (let y = 16; y < p.h; y += 26) for (const x of [9 + ((y / 26) % 2 ? 14 : 0), 37 + ((y / 26) % 2 ? 14 : 0)]) {
    if (x > 40 || Math.abs(y - (p.h - 130)) < 30) continue;
    // a lily of gold
    p.line(GOLD[3]!, 2, [[x, y - 5], [x, y + 5]]);
    p.line(GOLD[3]!, 1.4, [[x - 1, y + 1], [x - 5, y + 1, x - 5, y - 5, x - 2, y - 3]]);
    p.line(GOLD[3]!, 1.4, [[x + 1, y + 1], [x + 5, y + 1, x + 5, y - 5, x + 2, y - 3]]);
    p.box(GOLD[4]!, x - 3, y + 2, 7, 1);
  }
  const m = new PixelPaint(p.w, p.h);
  m.shift(0, p.h - HOST_H);
  const s: HeadShape = {
    x: 84, y: 112, w: 31, h: 41, turn: 6, jaw: 2.8, jowl: 0.1, skin: PALE, blood: ['#4c231f', '#71372f', '#985248', '#bd7264', '#d89384', '#eab2a3', '#f3cdc0', '#f9e2d8'], ruddy: 0.9,
    bumps: oldFace(0.98, [{ u: -0.58, v: 0.56, su: 0.24, sv: 0.18, high: 4 }, { u: 0.58, v: 0.56, su: 0.24, sv: 0.18, high: 4 }, { u: 0, v: 0.02, su: 0.09, sv: 0.07, high: 2.5 }]),
  };
  m.fill(RAVEN[0]!, [[36, 100], [30, 44, 52, 26, 72, 28], [84, 34], [96, 26, 124, 30, 134, 58], [132, 100], [150, 130, 152, 180, 140, 204], [104, 196], [62, 198], [28, 206], [14, 180, 18, 130, 36, 100]]);
  const coat: Stop[] = [[-6, 262], [-4, 216], [4, 188, 34, 176, 58, 168], [112, 166], [142, 174, 166, 188, 170, 214], [174, 262]];
  shaded(m, coat, BLUE, folds(0, 168, 0.58, 7), [0, 160, 168, 262]);
  // gold embroidery down the front and round the cuffs of light
  for (const [a, dir] of [[62, -1], [108, 1]] as const) {
    m.line(GOLD[0]!, 13, [[a, 176], [a + dir * 7, 214], [a + dir * 9, 264]]);
    m.line(GOLD[2]!, 11, [[a, 176], [a + dir * 7, 214], [a + dir * 9, 264]]);
    for (let y = 180; y < 262; y += 9) {
      const x = a + dir * (y < 214 ? ((y - 176) / 38) * 7 : 7 + ((y - 214) / 50) * 2);
      m.line(BLUE[1]!, 1.2, [[x - 4, y + 4], [x - 4, y - 2, x + 3, y - 3, x + 3, y + 1]]);
      m.line(GOLD[5]!, 1, [[x - 3, y], [x - 1, y - 3, x + 2, y - 3, x + 4, y - 1]]);
      m.box(GOLD[4]!, x + 1, y + 3, 2, 2);
    }
  }
  shaded(m, [[68, 176], [102, 176], [108, 214], [110, 262], [58, 262], [62, 214]], ['#5d5244', '#857659', '#aa9b78', '#cbbd98', '#e4d9b9', '#f4ecd4'], (x) => 0.75 - 0.5 * ((x - 58) / 52), [56, 174, 112, 262]);
  for (let y = 206; y < 262; y += 11) BUTTON(m, 85, y, 2.8);
  // the pale blue ribbon of an order, with a star
  shaded(m, [[112, 172], [128, 180], [104, 220, 78, 246, 58, 266], [36, 266], [66, 240, 98, 206, 112, 172]], ['#20405e', '#2f5d82', '#4581a6', '#66a3c2', '#92c4d8', '#c3e2ea'], (x, y) => 0.66 + 0.2 * Math.sin((x + y) / 4.4) - 0.3 * ((y - 176) / 90), [30, 168, 130, 262]);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    m.line(i % 2 ? '#dfe6ea' : GOLD[5]!, 2, [[136, 222], [136 + Math.cos(a) * 9, 222 + Math.sin(a) * 9]]);
  }
  m.oval(GOLD[3]!, 136, 222, 4);
  m.oval('#dfe6ea', 136, 222, 2.6);
  roll(m, 86, 148, 26, 14, PALE, 0.08);
  roll(m, 85, 163, 25, 8, LINEN, -0.1);
  lace(m, 85, 166, 38, 36);
  m.fill(RED[3]!, [[74, 166], [85, 171], [96, 166], [97, 173], [85, 174], [73, 173]]); // a red bow
  m.fill(RED[4]!, [[70, 164], [83, 170], [72, 176]]);
  m.fill(RED[4]!, [[100, 164], [87, 170], [98, 176]]);
  sculptHead(m, s);
  mouth(m, s, 0.22, 0.9, '#b04f52');
  nostrils(m, s, 0.98);
  eyes(m, s, '#5a4630', 1.4, 6);
  brows(m, s, RAVEN, 1.4, 1);
  const lip = onFace(s, 0, 0.42);
  for (const d of [-1, 1]) m.line(RAVEN[1]!, 1.5, [[lip.x + d * 1.5, lip.y + 0.6], [lip.x + d * 5, lip.y + 1, lip.x + d * 8, lip.y + 2, lip.x + d * 9.5, lip.y + 2.6]]);
  const mole = onFace(s, -0.52, 0.42);
  m.box('#2a1513', mole.x, mole.y, 2, 2);
  // the wig: two peaks over the brow, then curls down to the breast
  m.fill(RAVEN[0]!, [[46, 96], [42, 60, 62, 40, 80, 46], [86, 56], [92, 42, 118, 44, 124, 70], [122, 98], [116, 90, 106, 83, 86, 82], [66, 84, 56, 90, 46, 100]]);
  for (const [x, y, r] of [[47, 78, 7.5], [44, 62, 8], [52, 47, 9], [66, 38, 9], [78, 44, 7], [94, 42, 8], [107, 40, 9], [120, 50, 9], [127, 65, 8], [124, 80, 7.5], [60, 60, 8], [73, 58, 7], [97, 58, 7], [111, 62, 8], [54, 72, 6], [116, 76, 6], [66, 74, 6], [77, 71, 6], [88, 68, 6], [98, 72, 6], [107, 76, 6], [57, 82, 5]] as const) curl(m, x, y, r, RAVEN);
  for (const [x, y0, y1, r, lean] of [[43, 88, 206, 7.5, -14], [36, 98, 214, 7.5, -12], [51, 98, 194, 6, -10], [27, 116, 208, 6.5, -6], [124, 90, 204, 7.5, 10], [132, 98, 212, 7.5, 10], [117, 104, 192, 6, 6], [141, 116, 206, 6, 6]] as const) ringlet(m, x, y0, y1, r, RAVEN, lean);
  m.outline(INK);
  p.lay(m);
}

// ---------------------------------------------------------------- the Dutch guild: a merchant in black under a wide hat

function dutch(p: PixelPaint): void {
  // a white wall in the light of a window, a map on it
  room(p, ['#4a4436', '#6a6250', '#8b826c', '#aca28a', '#c9c0a7', '#dfd8c2'], 0, 60, 1.05);
  const top = p.h - HOST_H;
  p.box(INK, 78, top + 9, 84, 62);
  p.box('#d9c794', 79, top + 10, 82, 60);
  p.box('#b9a46c', 79, top + 66, 82, 4);
  p.box('#8fb0a8', 83, top + 14, 74, 48);
  p.fill('#c4b478', [[84, top + 16], [104, top + 14], [116, top + 26], [108, top + 40], [92, top + 36], [84, top + 44]]);
  p.fill('#c4b478', [[122, top + 44], [140, top + 36], [156, top + 42], [156, top + 61], [128, top + 61]]);
  p.fill('#b08a5a', [[128, top + 20], [138, top + 18], [144, top + 24], [134, top + 28]]);
  p.line('#8d3a2c', 1, [[108, top + 40], [118, top + 48], [130, top + 30], [150, top + 28]]);
  p.box(INK, 74, top + 6, 92, 4);
  // the window at the left edge
  p.box(INK, 0, top + 14, 19, 104);
  p.box('#5e4330', 0, top + 15, 18, 102);
  for (let j = 0; j < 7; j++) for (let i = 0; i < 2; i++) p.box(['#dfeef0', '#cfe3e6', '#eef6f2'][(i + j) % 3]!, 1 + i * 8, top + 18 + j * 14, 7, 12);
  const m = new PixelPaint(p.w, p.h);
  m.shift(0, p.h - HOST_H);
  const s: HeadShape = {
    x: 82, y: 108, w: 33, h: 41, turn: -6, jaw: 3, jowl: 0.09, skin: SKIN, blood: BLOOD, ruddy: 1,
    bumps: oldFace(1.2, [{ u: -0.58, v: 0.3, su: 0.24, sv: 0.16, high: 3 }, { u: 0.58, v: 0.3, su: 0.24, sv: 0.16, high: 3 }]),
  };
  m.fill(SILVER[0]!, [[48, 84], [120, 84], [124, 110, 124, 132, 118, 146], [48, 146], [42, 130, 42, 108, 48, 84]]);
  const body: Stop[] = [[-6, 262], [-4, 218], [2, 188, 30, 174, 56, 164], [112, 162], [144, 172, 168, 186, 172, 214], [174, 262]];
  shaded(m, body, BLACK, folds(0, 168, 0.55, 19), [0, 158, 168, 262]);
  // a fur edge of brown sable
  for (const [a, dir] of [[52, -1], [116, 1]] as const) {
    m.line(BROWN[0]!, 20, [[a, 178], [a + dir * 10, 220], [a + dir * 10, 266]]);
    const rnd = grain(5 + a);
    for (let i = 0; i < 150; i++) {
      const y = 172 + rnd(92);
      const x = a + dir * Math.min(10, (y - 178) * 0.24) - 9 + rnd(18);
      m.line(BROWN[1 + (i % 3)]!, 1, [[x, y], [x + dir * 1.5, y + 4]]);
    }
  }
  for (let y = 196; y < 262; y += 9) {
    m.oval(BLACK[0]!, 84, y, 2.6);
    m.oval(BLACK[5]!, 83.4, y - 0.6, 1.5);
  }
  roll(m, 82, 150, 27, 15, SKIN, 0.18);
  // the falling band: a flat collar of white linen with a lace edge
  const band: Stop[] = [[52, 152], [66, 162, 98, 162, 114, 150], [126, 160, 134, 172, 134, 182], [114, 192, 98, 192, 88, 188], [84, 176], [78, 189], [66, 194, 46, 192, 32, 184], [32, 172, 40, 160, 52, 152]];
  shaded(m, band, LINEN, (x, y) => 1.02 - 0.48 * ((x - 32) / 102) - 0.12 * ((y - 160) / 30) + 0.05 * Math.sin((x - y) / 6), [28, 146, 138, 198]);
  m.clip(band);
  for (let i = 0; i < 46; i++) {
    const t = i / 45;
    const x = 33 + t * 101;
    const y = t < 0.5 ? 184 + Math.sin(t * 2 * Math.PI) * 5 : 187 - (t - 0.5) * 9 + Math.sin((t - 0.5) * 2 * Math.PI) * 3;
    m.box(LINEN[1]!, x, y - 3 - (i % 2) * 2, 1, 1);
    m.box(LINEN[2]!, x, y, 1, 1);
  }
  m.endClip();
  m.line(LINEN[1]!, 1, [[84, 164], [84, 178]]);
  m.line('#efe9dc', 1.4, [[82, 164], [80, 174], [77, 182]]);
  m.line('#efe9dc', 1.4, [[86, 164], [88, 174], [90, 182]]);
  m.oval('#efe9dc', 77, 184, 2.4);
  m.oval('#d8d3cf', 90, 184, 2.4);
  sculptHead(m, s);
  // his grey hair under the hat, over the ears
  for (const [x, y0, y1, d] of [[47, 78, 142, -1], [116, 78, 142, 1]] as const) {
    m.fill(SILVER[1]!, [[x - 6, y0], [x + 6, y0], [x + 5 - d * 2, y0 + 30], [x + 4 + d * 2, y1], [x - 7 + d * 2, y1 + 2], [x - 7, y0 + 30]]);
    hairs(m, [0, 1, 2, 3, 4, 5, 6].map((i) => [x - 5 + i * 1.7, y0, x - 7 + i * 1.8, y0 + 34, x - 7 + i * 2 + d * 2, y1 - (i % 3)] as const), [SILVER[2]!, SILVER[0]!, SILVER[3]!]);
  }
  mouth(m, s, 0.25, -0.8, '#b3604f');
  nostrils(m, s, 1.2);
  eyes(m, s, '#4f86a8', 1.1, 6.4);
  brows(m, s, SILVER, 0.4, 1.8);
  // a full white moustache and a short square beard
  const chin = onFace(s, 0, 0.7);
  m.fill(SILVER[1]!, [[chin.x - 15, chin.y - 6], [chin.x - 8, chin.y], [chin.x, chin.y - 2], [chin.x + 9, chin.y], [chin.x + 17, chin.y - 6], [chin.x + 19, chin.y + 10, chin.x + 12, chin.y + 24, chin.x + 6, chin.y + 26], [chin.x - 6, chin.y + 26], [chin.x - 12, chin.y + 23, chin.x - 18, chin.y + 10, chin.x - 15, chin.y - 6]]);
  hairs(m, Array.from({ length: 19 }, (_, i) => { const d = i * 1.8 - 16; return [chin.x + d, chin.y - 3 + Math.abs(d) * -0.1, chin.x + d * 1.04, chin.y + 10, chin.x + d * 0.6, chin.y + 25 - Math.abs(d) * 0.3] as const; }), [SILVER[2]!, SILVER[3]!, SILVER[0]!, SILVER[3]!]);
  const lip = onFace(s, 0, 0.42);
  for (const d of [-1, 1]) {
    m.fill(SILVER[1]!, [[lip.x, lip.y - 1], [lip.x + d * 8, lip.y - 1, lip.x + d * 16, lip.y + 2, lip.x + d * 19, lip.y + 9], [lip.x + d * 12, lip.y + 8, lip.x + d * 6, lip.y + 5, lip.x, lip.y + 3]]);
    hairs(m, [0, 1, 2, 3, 4].map((i) => [lip.x + d * (1 + i), lip.y + i * 0.2, lip.x + d * (8 + i), lip.y + i * 0.6, lip.x + d * (13 + i * 1.3), lip.y + 5 + i * 0.7] as const), [SILVER[3]!, SILVER[2]!, SILVER[3]!]);
  }
  // the hat
  const crown: Stop[] = [[52, 72], [54, 50], [56, 32, 62, 28, 72, 27], [96, 26], [106, 27, 110, 34, 112, 50], [115, 72]];
  shaded(m, crown, BLACK, (x, y) => 0.75 - 0.6 * ((x - 52) / 62) + 0.12 * ((60 - y) / 30), [48, 24, 118, 76]);
  m.fill('#3a2a1e', [[52, 72], [53, 62], [70, 66, 98, 66, 114, 62], [115, 72]]);
  m.line(GOLD[2]!, 1, [[53, 62], [70, 66, 98, 66, 114, 62]]);
  m.box(GOLD[3]!, 78, 62, 11, 11);
  m.box('#3a2a1e', 81, 65, 5, 5);
  const brim: Stop[] = [[16, 74], [30, 62, 54, 66, 60, 68], [74, 71, 96, 71, 108, 67], [124, 62, 144, 64, 154, 76], [146, 88, 122, 88, 108, 84], [92, 80, 74, 80, 60, 84], [44, 90, 24, 88, 16, 74]];
  shaded(m, brim, BLACK, (x, y) => 0.8 - 0.5 * ((x - 16) / 138) - 0.4 * ((y - 70) / 18), [12, 58, 158, 94]);
  m.line(BLACK[5]!, 1, [[18, 73], [32, 64, 52, 67, 60, 69], [74, 72, 96, 72, 108, 68], [122, 63, 140, 65, 152, 75]]);
  m.outline(INK);
  p.lay(m);
  // his table: a ledger, scales, a pile of gulden
  const y0 = p.h - 24;
  p.box(INK, 0, y0 - 1, p.w, 1);
  for (let y = y0; y < p.h; y++) for (let x = 0; x < p.w; x++) p.box(tone(RED, 0.5 + 0.18 * Math.sin((x + y) / 6) + 0.12 * Math.sin((x - y * 2) / 5), x, y), x, y);
  const t = new PixelPaint(p.w, p.h);
  t.fill('#efe6cc', [[52, y0 + 14], [84, y0 + 4], [114, y0 + 10], [86, y0 + 22]]);
  t.fill('#d8c9a2', [[82, y0 + 5], [86, y0 + 5], [90, y0 + 21], [84, y0 + 22]]);
  for (let i = 0; i < 4; i++) t.line('#7d6b52', 1, [[60 + i * 5, y0 + 13 - i * 1.4], [78 + i * 2, y0 + 17 - i * 2.4]]);
  for (const [x, n] of [[124, 5], [136, 8], [148, 4]] as const) for (let k = 0; k < n; k++) {
    t.box(GOLD[k % 2 ? 2 : 4]!, x, y0 + 14 - k * 2, 10, 2);
    t.box(GOLD[1]!, x + 8, y0 + 14 - k * 2, 2, 2);
  }
  t.line(GOLD[3]!, 1.6, [[24, y0 - 16], [24, y0 + 14]]);
  t.line(GOLD[4]!, 1.4, [[10, y0 - 12], [38, y0 - 15]]);
  for (const [x, y] of [[10, y0 - 12], [38, y0 - 15]] as const) {
    t.line(GOLD[1]!, 1, [[x, y], [x - 5, y + 13]]);
    t.line(GOLD[1]!, 1, [[x, y], [x + 5, y + 13]]);
    t.fill(GOLD[2]!, [[x - 7, y + 13], [x + 7, y + 13], [x + 3, y + 18], [x - 3, y + 18]]);
  }
  t.box(GOLD[2]!, 17, y0 + 14, 15, 3);
  t.outline(INK);
  p.lay(t);
}

// ---------------------------------------------------------------- the Brotherhood: an old sea wolf by the light of a lantern

function pirates(p: PixelPaint): void {
  // a cellar of rough stones, a lantern, a black flag
  room(p, ['#120d0b', '#1f1510', '#332114', '#503319', '#784c20', '#a56e2c'], 22, 60, 1.02);
  const rnd = grain(31);
  for (let y = 0; y < p.h; y += 17) for (let x = -((y / 17) % 2) * 13; x < p.w; x += 27) {
    p.box('#150e0b', x, y, 27, 1);
    p.box('#150e0b', x, y, 1, 17);
    for (let i = 0; i < 4; i++) p.box(rnd(2) ? '#1a120d' : '#40291a', x + 3 + rnd(20), y + 3 + rnd(12), 2 + rnd(3), 1);
  }
  const top = p.h - HOST_H;
  p.fill('#0b0a0c', [[112, top + 12], [164, top + 8], [168, top + 74], [150, top + 68], [138, top + 78], [124, top + 70], [114, top + 76]]);
  p.line('#2a2a30', 1, [[124, top + 14], [126, top + 40, 122, top + 56, 124, top + 69]]);
  p.oval('#d8d0bc', 141, top + 34, 9, 8);
  p.box('#d8d0bc', 136, top + 40, 10, 6);
  p.oval('#0b0a0c', 137.5, top + 35, 2.4);
  p.oval('#0b0a0c', 145, top + 35, 2.4);
  for (let i = 0; i < 3; i++) p.box('#0b0a0c', 137 + i * 3, top + 43, 1, 3);
  p.line('#d8d0bc', 2.6, [[128, top + 50], [155, top + 62]]);
  p.line('#d8d0bc', 2.6, [[154, top + 50], [128, top + 62]]);
  p.line(LEATHER[1]!, 2, [[22, 0], [22, top + 36]]);
  p.oval('#7a4a18', 22, top + 56, 20, 24);
  p.box(INK, 11, top + 36, 22, 40);
  p.box('#ffcf5a', 13, top + 42, 18, 28);
  p.oval('#fff3b8', 22, top + 58, 5, 9);
  p.box('#e08a28', 20, top + 64, 4, 6);
  for (const x of [11, 21, 31]) p.box('#3b2a18', x, top + 40, 2, 32);
  p.box('#3b2a18', 9, top + 36, 26, 5);
  p.box('#3b2a18', 9, top + 71, 26, 5);
  const m = new PixelPaint(p.w, p.h);
  m.shift(0, p.h - HOST_H);
  const s: HeadShape = {
    x: 84, y: 108, w: 34, h: 41, turn: -4, jaw: 3.3, jowl: 0.06, skin: TAN, blood: ['#3b140f', '#5f211a', '#873327', '#a94a36', '#c3664c', '#d78468', '#e5a287', '#f0bfa6'], ruddy: 0.75,
    bumps: oldFace(1.22, [{ u: 0.05, v: 0.06, su: 0.1, sv: 0.05, high: 2.5, lean: 0.5 }, { u: 0, v: -0.27, su: 0.06, sv: 0.06, high: -2 }]),
  };
  // wild grey hair behind
  m.fill(GREY[0]!, [[46, 72], [122, 72], [138, 104, 146, 140, 134, 172], [112, 164], [58, 166], [32, 174], [22, 142, 30, 104, 46, 72]]);
  hairs(m, Array.from({ length: 34 }, (_, i) => { const left = i % 2 === 0; const k = Math.floor(i / 2); return left ? ([50 - k * 0.5, 78 + k * 2, 34 - (k % 5) * 2, 116 + k, 38 - (k % 7) * 2 + k * 0.6, 160 + (k % 4) * 4] as const) : ([118 + k * 0.5, 78 + k * 2, 134 + (k % 5) * 1.6, 116 + k, 130 + (k % 7) * 1.4 - k * 0.5, 158 + (k % 4) * 4] as const); }), [GREY[1]!, GREY[2]!, GREY[1]!, GREY[3]!]);
  // a sea coat of worn leather, a dirty shirt open on the chest
  const coat: Stop[] = [[-6, 262], [-4, 212], [4, 184, 34, 172, 56, 162], [112, 160], [146, 170, 168, 186, 172, 212], [174, 262]];
  shaded(m, coat, ['#170b0c', '#2e1315', '#4a1d1d', '#692b27', '#874036', '#a55b47'], folds(0, 168, 0.55, 23), [0, 154, 168, 262]);
  const shirt: Stop[] = [[58, 160], [110, 158], [112, 200, 104, 236, 104, 262], [64, 262], [60, 236, 50, 200, 58, 160]];
  shaded(m, shirt, ['#57493a', '#7c6b55', '#a08f74', '#c0b092', '#d9ccae', '#ebe1c8'], (x, y) => 0.72 - 0.5 * ((x - 56) / 54) + 0.16 * Math.sin((x * 1.2 + y * 0.3) / 3.6), [48, 154, 116, 262]);
  shaded(m, [[70, 158], [100, 158], [92, 188], [84, 206], [76, 188]], TAN, (x, y) => 0.62 - 0.5 * ((x - 70) / 30) - 0.2 * ((y - 160) / 40), [66, 154, 104, 210]);
  hairs(m, Array.from({ length: 12 }, (_, i) => [78 + (i * 5) % 13, 176 + (i * 7) % 20, 79 + (i * 5) % 13, 179 + (i * 7) % 20, 81 + (i * 5) % 12, 180 + (i * 7) % 20] as const), [GREY[1]!, GREY[0]!]);
  for (const [a, dir] of [[54, -1], [114, 1]] as const) {
    m.fill('#2e1315', [[a, 164], [a + dir * 18, 176], [a + dir * 14, 214], [a + dir * 4, 262], [a - dir * 6, 262], [a - dir * 2, 210]]);
    m.line('#874036', 1.4, [[a + dir * 18, 177], [a + dir * 14, 214], [a + dir * 5, 262]]);
    for (let y = 190; y < 262; y += 14) BUTTON(m, a + dir * (18 - (y - 190) * 0.12), y, 2.6);
  }
  // a bandolier with a pistol
  m.line(INK, 14, [[118, 172], [96, 212], [44, 264]]);
  m.line(LEATHER[2]!, 12, [[118, 172], [96, 212], [44, 264]]);
  m.line(LEATHER[4]!, 1.4, [[112, 172], [91, 209], [38, 262]]);
  for (const [x, y] of [[111, 182], [102, 199], [68, 238], [54, 252]] as const) m.oval(GOLD[3]!, x, y, 1.8);
  m.line(INK, 9, [[70, 220], [92, 242]]);
  m.line(STEEL[2]!, 4, [[88, 238], [106, 256]]);
  m.line(STEEL[4]!, 1.2, [[88, 236], [106, 254]]);
  m.line(LEATHER[4]!, 7, [[68, 219], [74, 222], [90, 240]]);
  m.oval(GOLD[3]!, 66, 217, 4.4);
  m.oval(GOLD[5]!, 65, 216, 1.8);
  // coins and a tooth on a string
  m.line(LEATHER[1]!, 1.4, [[66, 160], [72, 178, 84, 184, 86, 184], [94, 180, 100, 170, 104, 158]]);
  m.oval(GOLD[1]!, 85, 188, 4.6);
  m.oval(GOLD[4]!, 84.6, 187.4, 3.6);
  m.fill('#efe6cc', [[75, 180], [79, 181], [75, 189]]);
  roll(m, 84, 148, 28, 16, TAN, 0.2);
  sculptHead(m, s);
  mouth(m, s, 0.3, 0.6, '#8d4a3c');
  const lm = onFace(s, -0.12, 0.525);
  m.box(GOLD[4]!, lm.x, lm.y, 2, 2); // a gold tooth
  nostrils(m, s, 1.22);
  eyes(m, s, '#6f8a5a', 0.9, 6.6);
  brows(m, s, GREY, -1.8, 2.2);
  // the scar from the brow to the cheek
  const a = onFace(s, -0.58, -0.16);
  const b = onFace(s, -0.38, 0.32);
  m.line(TAN[2]!, 2, [[a.x, a.y], [a.x + 1, a.y + 14, b.x - 4, b.y - 8, b.x, b.y]]);
  m.line('#efc4a4', 1, [[a.x - 0.6, a.y], [a.x + 0.4, a.y + 14, b.x - 4.6, b.y - 8, b.x - 0.6, b.y]]);
  // the great beard in two plaits with beads
  const c = onFace(s, 0, 0.6);
  m.fill(GREY[0]!, [[c.x - 33, c.y - 26], [c.x - 24, c.y - 8], [c.x - 12, c.y - 3], [c.x, c.y + 1], [c.x + 12, c.y - 3], [c.x + 25, c.y - 8], [c.x + 34, c.y - 26], [c.x + 38, c.y + 4, c.x + 34, c.y + 26, c.x + 22, c.y + 40], [c.x + 8, c.y + 48], [c.x - 8, c.y + 48], [c.x - 22, c.y + 40], [c.x - 34, c.y + 26, c.x - 37, c.y + 4, c.x - 33, c.y - 26]]);
  hairs(m, Array.from({ length: 46 }, (_, i) => { const d = (i / 45) * 2 - 1; const e = Math.abs(d); return [c.x + d * 31, c.y - 2 - e * 17 + (i % 3) * 3, c.x + d * 36, c.y + 14 + (i % 4) * 2, c.x + d * 20, c.y + 46 - e * 9 - (i % 5) * 2] as const; }), [GREY[1]!, GREY[2]!, GREY[1]!, GREY[3]!, GREY[2]!]);
  for (const d of [-1, 1]) {
    const px = c.x + d * 10;
    for (let k = 0; k < 7; k++) {
      m.oval(GREY[0]!, px + d * k * 0.5, c.y + 48 + k * 5, 5.4 - k * 0.35, 3.6);
      m.line(GREY[2]!, 1.6, [[px - 3 + d * k * 0.5, c.y + 49 + k * 5], [px + d * k * 0.5, c.y + 45.5 + k * 5], [px + 3 + d * k * 0.5, c.y + 48 + k * 5]]);
      m.line(GREY[3]!, 1, [[px - 2 + d * k * 0.5, c.y + 47.6 + k * 5], [px + d * k * 0.5, c.y + 45.4 + k * 5]]);
    }
    m.oval('#b3262a', px + d * 3.4, c.y + 83, 3.4, 3);
    m.box('#ef8a70', px + d * 3.4 - 1.5, c.y + 81.5, 1, 1);
  }
  const lip = onFace(s, 0, 0.42);
  for (const d of [-1, 1]) {
    m.fill(GREY[0]!, [[lip.x, lip.y - 1], [lip.x + d * 9, lip.y - 1, lip.x + d * 19, lip.y + 3, lip.x + d * 24, lip.y + 14], [lip.x + d * 14, lip.y + 11, lip.x + d * 8, lip.y + 6, lip.x, lip.y + 3.4]]);
    hairs(m, [0, 1, 2, 3, 4, 5].map((i) => [lip.x + d * (1 + i), lip.y + i * 0.2, lip.x + d * (10 + i), lip.y + i * 0.7, lip.x + d * (17 + i * 1.1), lip.y + 8 + i] as const), [GREY[3]!, GREY[2]!, GREY[1]!]);
  }
  // an earring; a red kerchief, over it a battered three-cornered hat
  m.oval(GOLD[1]!, 117.5, 126, 4.4);
  m.oval(GREY[0]!, 117.5, 126, 2.6);
  m.line(GOLD[5]!, 1, [[114, 125], [115, 122.4]]);
  shaded(m, [[48, 88], [48, 66], [84, 58], [120, 66], [119, 88], [104, 80, 66, 78, 48, 88]], RED, (x, y) => 0.8 - 0.55 * ((x - 48) / 72) + 0.14 * Math.sin((x + y * 2) / 5), [44, 56, 124, 90]);
  for (let i = 0; i < 9; i++) m.box('#efe6cc', 54 + i * 7.4, 80 - Math.sin((i / 8) * Math.PI) * 5 + (i % 2) * 2, 2, 2);
  shaded(m, [[46, 62], [48, 34, 64, 26, 84, 26], [106, 26, 118, 38, 120, 62]], LEATHER, (x) => 0.55 - 0.45 * ((x - 46) / 74), [42, 22, 124, 66]);
  const brim: Stop[] = [[14, 52], [30, 62, 52, 48, 84, 40], [116, 48, 136, 62, 154, 50], [152, 66, 130, 80, 112, 74], [100, 68, 66, 68, 56, 74], [36, 80, 16, 68, 14, 52]];
  shaded(m, brim, LEATHER, (x, y) => 0.62 - 0.4 * ((x - 14) / 140) - 0.35 * ((y - 60) / 20) + 0.06 * Math.sin(x / 3), [10, 36, 158, 82]);
  m.line(GOLD[1]!, 2, [[15, 53], [31, 63, 52, 49, 84, 41], [116, 49, 136, 63, 153, 51]]);
  for (let x = 20; x < 150; x += 9) m.box(GOLD[3]!, x, 53 - 12 * Math.exp(-(((x - 84) / 26) ** 2)) + 4 * Math.exp(-(((x - 34) / 12) ** 2)) + 4 * Math.exp(-(((x - 136) / 12) ** 2)), 3, 1);
  m.oval('#d8d0bc', 84, 54, 5, 4.6); // a little skull for a badge
  m.box('#d8d0bc', 81, 57, 6, 4);
  m.box(INK, 81, 53, 2, 2);
  m.box(INK, 85, 53, 2, 2);
  m.outline(INK);
  p.lay(m);
}

const PAINTERS: Record<Faction, (p: PixelPaint) => void> = { england, spain, france, netherlands: dutch, pirates };

export function hostPicture(who: Faction, h: number = HOST_H): LevelsPicture {
  const p = new PixelPaint(HOST_W, h);
  PAINTERS[who](p);
  return { width: HOST_W, height: h, rgba: p.rgba, keep: 'bottom' };
}
