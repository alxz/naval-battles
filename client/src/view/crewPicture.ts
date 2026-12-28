// FUN-1: small painted pictures of the crew, square: Old Tom, One-eyed Pierre and Jack the boy at the dice, and the pictures of the incidents on
// board (the stowaway, the cook with the rat in his soup, the parrot of two masters). The same brush as the governors (view/portraitBrush.ts):
// a head modelled like clay and lit from the upper left. Pure: no Phaser, no page.
import { brows, eyes, mouth, nostrils, oldFace, roll } from './governorPicture';
import { PixelPaint, dithered, grain } from './pixelPaint';
import type { Stop } from './pixelPaint';
import { eye, hairs, onFace, sculptHead, shaded } from './portraitBrush';
import type { Bump, HeadShape, Ramp } from './portraitBrush';

export const FACE_SIZE = 104;
export type FaceKey = 'tom' | 'pierre' | 'jack' | 'stowaway' | 'rat' | 'parrot' | 'water' | 'letter' | 'brother';

const INK = '#150f10';
const TANNED: Ramp = ['#3f2017', '#5f3020', '#83482e', '#a4633f', '#bf7f55', '#d59b6e', '#e6b78c', '#f2d0a9'];
const RUDDY: Ramp = ['#451a16', '#6b2822', '#924033', '#b45a46', '#cc7559', '#dd9275', '#ebb092', '#f4cbb0'];
const DARK: Ramp = ['#2e160f', '#4a2417', '#693722', '#875033', '#a26a47', '#bb865e', '#d0a37a', '#e2bf98'];
const YOUNG: Ramp = ['#5a3024', '#7d4735', '#a4674b', '#c58a66', '#dca57e', '#ecbd96', '#f6d3b0', '#fde6cb'];
const BLUSH: Ramp = ['#5e2a22', '#863d32', '#b05c49', '#d07b63', '#e4967b', '#f0af94', '#f8c8ae', '#fddfc8'];
const SILVER: Ramp = ['#4a484c', '#7d7a80', '#b1aeb2', '#e6e3e0'];
const RAVEN: Ramp = ['#0d0a0d', '#1c171b', '#322a2e', '#544847'];
const FAIR: Ramp = ['#6a4218', '#99682a', '#c99542', '#ecc673'];
const BROWN: Ramp = ['#2a1710', '#4a2c1c', '#6f4629', '#93643d'];
const WOOL_RED: Ramp = ['#3a0f12', '#5e191b', '#862725', '#ab3a31', '#c65846'];
const WOOL_BLUE: Ramp = ['#101a33', '#1b2b50', '#2a4274', '#3f5f97', '#6385b6'];
const CLOTH: Ramp = ['#1e2430', '#303a4b', '#47556a', '#64758b', '#8797aa'];
const HEMP: Ramp = ['#362616', '#564024', '#7a5f38', '#9f8152', '#c0a273'];
const GREEN: Ramp = ['#17261c', '#26402c', '#3a6040', '#558258', '#7aa677'];
const LINEN: Ramp = ['#6e6a72', '#96919a', '#bbb6b8', '#d8d3cf', '#ede8df', '#fbf7ec'];
const WOOD: Ramp = ['#1a0f0a', '#2b1a11', '#3d2618', '#523422', '#6a4630'];
const GOLD: Ramp = ['#4d2c12', '#7a4a1c', '#a86f26', '#d09a38', '#ecc458', '#fbe79a'];

/** Below deck: planks, a beam, the glow of a lantern at the left. */
function hold(p: PixelPaint, glowX: number, glowY: number, strong = 1): void {
  const rnd = grain(11);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) p.box(dithered(WOOD, 4 * Math.max(0, strong - Math.hypot(x - glowX, y - glowY) / 88), x, y), x, y);
  for (let y = 14; y < p.h; y += 15) p.box(WOOD[0]!, 0, y, p.w, 1);
  for (let i = 0; i < 26; i++) p.box(i % 2 ? WOOD[1]! : WOOD[0]!, rnd(p.w), rnd(p.h), 3 + rnd(9), 1);
}

function lantern(p: PixelPaint, x: number, y: number): void {
  p.line(INK, 1, [[x, 0], [x, y - 8]]);
  p.box(INK, x - 5, y - 8, 11, 17);
  p.box('#f6b73c', x - 3, y - 5, 7, 11);
  p.box('#ffe9a0', x - 1, y - 3, 3, 7);
  p.box(GOLD[2]!, x - 5, y - 8, 11, 2);
  p.box(GOLD[2]!, x - 5, y + 7, 11, 2);
}

/** Shoulders in a shirt or a jacket. */
function shoulders(p: PixelPaint, cloth: Ramp, x: number, top: number, wide: number, seed: number): void {
  const o: Stop[] = [[x - wide, 106], [x - wide + 1, top + 18], [x - wide * 0.75, top + 6, x - wide * 0.45, top + 4, x - 13, top], [x + 13, top], [x + wide * 0.45, top + 4, x + wide * 0.75, top + 6, x + wide - 1, top + 18], [x + wide, 106]];
  shaded(p, o, cloth, (px, py) => 0.62 - 0.42 * ((px - x) / wide) + 0.13 * Math.sin((px - x) / 4.5 + seed) - 0.14 * ((py - top) / 30), [0, Math.floor(top - 2), p.w, p.h]);
}

function openCollar(p: PixelPaint, skin: Ramp, x: number, top: number): void {
  p.fill(skin[3]!, [[x - 11, top - 2], [x + 11, top - 2], [x + 2, top + 17]]);
  p.fill(skin[4]!, [[x - 11, top - 2], [x + 2, top - 2], [x + 1, top + 14]]);
  p.fill(LINEN[4]!, [[x - 15, top - 1], [x - 10, top - 4], [x + 2, top + 17], [x - 3, top + 18]]);
  p.fill(LINEN[2]!, [[x + 15, top - 1], [x + 10, top - 4], [x + 1, top + 17], [x + 6, top + 18]]);
}

const head = (skin: Ramp, blood: Ramp, turn: number, bumps: readonly Bump[], more: Partial<HeadShape> = {}): HeadShape => ({ x: 52, y: 49, w: 26, h: 32, turn, jaw: 2.9, jowl: 0.04, skin, blood, ruddy: 0.6, bumps, ...more });

const youngFace = (nose: number): Bump[] => [
  ...[-1, 1].flatMap((d): Bump[] => [{ u: 0.41 * d, v: -0.03, su: 0.27, sv: 0.12, high: -3 }, { u: 0.55 * d, v: 0.26, su: 0.3, sv: 0.18, high: 2.6 }, { u: 0.14 * nose * d, v: 0.29, su: 0.08, sv: 0.05, high: 2.6 }]),
  { u: 0, v: 0.14, su: 0.11, sv: 0.18, high: 4 * nose },
  { u: 0, v: 0.26, su: 0.14, sv: 0.07, high: 5 * nose },
  { u: 0, v: 0.66, su: 0.22, sv: 0.04, high: -1.6 },
  { u: 0, v: 0.84, su: 0.2, sv: 0.12, high: 3 },
];

/** A knitted cap down to the brow. */
function knitCap(p: PixelPaint, s: HeadShape, wool: Ramp): void {
  const y = s.y - s.h * 0.42;
  const o: Stop[] = [[s.x - s.w - 2, y + 5], [s.x - s.w - 1, s.y - s.h - 8, s.x - 10, s.y - s.h - 14, s.x + 4, s.y - s.h - 13], [s.x + 20, s.y - s.h - 12, s.x + s.w + 3, s.y - s.h, s.x + s.w + 2, y + 5]];
  shaded(p, o, wool, (px, py) => 0.72 - 0.5 * ((px - s.x) / s.w) - 0.2 * ((py - (y - 14)) / 22) + ((px + Math.floor(py / 2)) % 4 === 0 ? -0.12 : 0.03), [0, 0, p.w, Math.ceil(y + 7)]);
  const band: Stop[] = [[s.x - s.w - 3, y + 1], [s.x - 12, y - 6, s.x + 12, y - 6, s.x + s.w + 3, y + 1], [s.x + s.w + 3, y + 8], [s.x + 12, y + 1, s.x - 12, y + 1, s.x - s.w - 3, y + 8]];
  shaded(p, band, wool, (px) => 0.85 - 0.5 * ((px - s.x) / s.w) + (px % 3 === 0 ? -0.28 : 0), [0, Math.floor(y - 8), p.w, Math.ceil(y + 10)]);
}

function tom(p: PixelPaint): void {
  hold(p, 14, 20);
  lantern(p, 13, 20);
  const m = new PixelPaint(p.w, p.h);
  const s = head(TANNED, RUDDY, -3, oldFace(1.05, []), { ruddy: 0.9 });
  shoulders(m, CLOTH, 52, 80, 45, 1);
  roll(m, 52, 80, 19, 9, TANNED, 0.12);
  sculptHead(m, s);
  m.fill(TANNED[3]!, [[s.x + s.w - 3, 44], [s.x + s.w + 3, 42], [s.x + s.w + 3, 55], [s.x + s.w - 3, 57]]);
  m.oval(GOLD[4]!, s.x + s.w, 59, 2.4);
  nostrils(m, s, 1.05);
  eyes(m, s, '#4f7f95', 1.5, 5);
  brows(m, s, SILVER, 0.4, 1.3);
  // a full white beard with a moustache over it
  const beard: Stop[] = [[27, 52], [30, 62], [36, 63, 42, 60, 50, 61], [60, 60, 68, 62, 74, 60], [78, 50], [80, 70, 72, 92, 52, 97], [34, 94, 24, 74, 27, 52]];
  m.fill(SILVER[1]!, beard);
  m.clip(beard);
  shaded(m, beard, SILVER, (x, y) => 0.92 - 0.55 * ((x - 34) / 44) + 0.2 * Math.sin(x / 2.1 + y / 9) - 0.12 * ((y - 60) / 36), [20, 48, 84, 98]);
  hairs(m, Array.from({ length: 13 }, (_, i) => [30 + i * 3.6, 63, 31 + i * 3.4, 76, 36 + i * 2.6, 94 - Math.abs(i - 6)] as const), [SILVER[3]!, SILVER[1]!, SILVER[2]!]);
  m.endClip();
  mouth(m, s, 0.2, -0.6, '#a05246');
  const lip = onFace(s, 0, 0.42);
  hairs(m, [-1, 1].flatMap((d) => [0, 1, 2, 3, 4, 5].map((i) => [lip.x + d * i, lip.y + 0.5 + i * 0.2, lip.x + d * (6 + i), lip.y + 1 + i * 0.5, lip.x + d * (12 + i), lip.y + 7 - i * 0.5] as const)), [SILVER[3]!, SILVER[2]!, SILVER[3]!]);
  knitCap(m, s, WOOL_RED);
  m.outline(INK);
  p.lay(m);
}

function pierre(p: PixelPaint): void {
  hold(p, 90, 26, 0.85);
  const m = new PixelPaint(p.w, p.h);
  const s = head(DARK, RUDDY, 4, oldFace(1, [{ u: 0, v: 0.85, su: 0.3, sv: 0.12, high: 3 }]), { jaw: 3.4, ruddy: 0.25 });
  shoulders(m, HEMP, 52, 79, 46, 4);
  roll(m, 53, 79, 20, 9, DARK, 0.12);
  openCollar(m, DARK, 53, 82);
  sculptHead(m, s);
  nostrils(m, s, 1);
  const good = onFace(s, -0.41, -0.045);
  eye(m, good.x, good.y, { iris: '#3a2a1c', half: 5.4, lid: 1.9, gaze: 1.6, skin: DARK }); // he looks aside
  brows(m, s, RAVEN, -1.4, 1.7);
  // the patch and its band
  const bad = onFace(s, 0.42, -0.04);
  m.line(INK, 2, [[s.x - s.w + 1, 33], [bad.x, bad.y - 5], [s.x + s.w, bad.y - 3]]);
  m.fill(INK, [[bad.x - 7, bad.y - 6], [bad.x + 7, bad.y - 6], [bad.x + 6, bad.y + 3, bad.x + 2, bad.y + 7, bad.x, bad.y + 7], [bad.x - 3, bad.y + 7, bad.x - 7, bad.y + 2, bad.x - 7, bad.y - 6]]);
  m.line('#3d3a42', 1, [[bad.x - 5, bad.y - 4], [bad.x + 4, bad.y - 4]]);
  // a scar out of the patch, a black beard, a gold tooth in the grin
  m.line(DARK[6]!, 1, [[bad.x + 1, bad.y + 7], [bad.x + 4, bad.y + 15]]);
  const beard: Stop[] = [[27, 54], [32, 66], [40, 62, 48, 60, 53, 62], [60, 60, 68, 62, 74, 64], [79, 52], [80, 70, 72, 85, 53, 88], [36, 86, 25, 72, 27, 54]];
  shaded(m, beard, RAVEN, (x, y) => 0.62 - 0.5 * ((x - 34) / 44) + 0.24 * Math.sin(x / 1.9 - y / 6), [20, 50, 84, 90]);
  const a = onFace(s, -0.26, 0.5);
  const b = onFace(s, 0.3, 0.46);
  m.fill('#3a1210', [[a.x, a.y], [a.x + 5, a.y + 2, b.x - 5, b.y + 3, b.x, b.y], [b.x - 3, b.y + 6, a.x + 5, a.y + 6, a.x, a.y]]);
  for (let i = 0; i < 5; i++) m.box(i === 3 ? GOLD[4]! : '#e8dcc0', a.x + 3 + i * 2.6, a.y + 2, 2, 2);
  const lip = onFace(s, 0, 0.41);
  for (const d of [-1, 1]) m.line(RAVEN[1]!, 3, [[lip.x, lip.y], [lip.x + d * 6, lip.y, lip.x + d * 10, lip.y + 3, lip.x + d * 15, lip.y - 1]]);
  // a blue headcloth, knotted at the side
  const cloth: Stop[] = [[24, 42], [24, 14, 40, 7, 54, 7], [72, 7, 82, 20, 81, 40], [66, 30, 40, 29, 24, 42]];
  shaded(m, cloth, WOOL_BLUE, (x, y) => 0.8 - 0.55 * ((x - 30) / 50) + 0.15 * Math.sin((x + y * 1.4) / 4), [18, 4, 86, 44]);
  for (const [x, y] of [[36, 20], [48, 14], [60, 16], [70, 24], [52, 25], [32, 31]] as const) m.oval('#e9e2cc', x, y, 1.6);
  m.fill(WOOL_BLUE[2]!, [[80, 34], [92, 38], [96, 50], [88, 46], [90, 58], [82, 46]]);
  m.line(WOOL_BLUE[4]!, 1, [[82, 37], [90, 41]]);
  m.outline(INK);
  p.lay(m);
}

function youth(p: PixelPaint, o: { hair: Ramp; iris: string; turn: number; shirt: Ramp; sad: boolean; dirt: boolean }): void {
  const m = new PixelPaint(p.w, p.h);
  const s = head(YOUNG, BLUSH, o.turn, youngFace(o.sad ? 0.8 : 1), { w: 24, h: 30, y: 51, jaw: 2.3, jowl: 0.02, ruddy: 0.75 });
  m.fill(o.hair[0]!, [[25, 48], [22, 28, 36, 14, 52, 14], [70, 14, 82, 28, 79, 50], [82, 62], [76, 70], [70, 54], [34, 54], [28, 70], [22, 62]]);
  shoulders(m, o.shirt, 52, 82, 38, 2);
  roll(m, 52, 81, 13, 9, YOUNG, 0.14);
  openCollar(m, YOUNG, 52, 84);
  sculptHead(m, s);
  nostrils(m, s, 0.75);
  // big eyes, thin raised brows
  for (const d of [-1, 1] as const) {
    const e = onFace(s, 0.41 * d, -0.02);
    m.oval(YOUNG[2]!, e.x, e.y, 6.3, 5);
    m.oval('#f7f1e6', e.x, e.y + 0.3, 5.3, 4.2);
    m.oval('#1b1412', e.x + (o.sad ? -1 : 0.6), e.y + 0.4, 3.3);
    m.oval(o.iris, e.x + (o.sad ? -1 : 0.6), e.y + 0.6, 2.5);
    m.box('#0f0c0c', e.x + (o.sad ? -2 : -0.4), e.y - 0.4, 2, 2);
    m.box('#ffffff', e.x + (o.sad ? -2.4 : -0.8), e.y - 1.8, 2, 1);
    m.line('#4a2a1c', 1.2, [[e.x - 6, e.y + 0.5], [e.x - 3, e.y - 5, e.x + 3, e.y - 5, e.x + 6, e.y + 0.5]]);
    const inner = o.sad ? -9.5 : -8;
    const outer = o.sad ? -6 : -7;
    m.line(o.hair[1]!, 1.8, [[e.x - d * 5, e.y + inner], [e.x, e.y - 10, e.x + d * 2, e.y - 9.5, e.x + d * 6, e.y + outer]]);
  }
  const c = onFace(s, 0, 0.55);
  if (o.sad) {
    m.line('#6b2c25', 1.4, [[c.x - 6, c.y + 1.5], [c.x - 2, c.y - 1, c.x + 2, c.y - 1, c.x + 6, c.y + 1.5]]);
    m.line('#d98f78', 1, [[c.x - 3, c.y + 2.6], [c.x + 3, c.y + 2.6]]);
  } else {
    m.fill('#6b2620', [[c.x - 8, c.y - 1.5], [c.x - 3, c.y + 0.5, c.x + 3, c.y + 0.5, c.x + 8, c.y - 1.5], [c.x + 5, c.y + 6, c.x - 5, c.y + 6, c.x - 8, c.y - 1.5]]);
    m.box('#fbf4e4', c.x - 5, c.y, 10, 2);
    m.box('#6b2620', c.x - 0.5, c.y, 1, 2); // a gap between the front teeth
  }
  const nose = onFace(s, 0, 0.22);
  if (!o.sad) for (const [dx, dy] of [[-9, 1], [-12, 3], [-7, 4], [8, 1], [11, 3], [7, 4], [-10, 6], [10, 6]] as const) m.box(YOUNG[3]!, nose.x + dx, nose.y + dy);
  if (o.dirt) {
    m.line(YOUNG[2]!, 3, [[37, 63], [44, 66]]);
    m.line(YOUNG[2]!, 2, [[62, 34], [68, 37]]);
  }
  // the hair in front
  if (!o.dirt) {
    m.fill(o.hair[1]!, [[26, 46], [24, 26, 38, 14, 54, 14], [70, 15, 80, 28, 78, 46], [74, 38], [70, 30, 62, 28, 58, 33], [54, 26, 46, 28, 44, 35], [40, 28, 34, 34, 32, 44]]);
    hairs(m, [[50, 16, 38, 20, 33, 40], [52, 16, 46, 22, 44, 33], [54, 16, 58, 22, 58, 32], [57, 16, 68, 20, 74, 36], [60, 16, 74, 24, 77, 44], [46, 17, 32, 24, 28, 44], [48, 16, 42, 24, 40, 31], [56, 16, 64, 22, 66, 30]], [o.hair[2]!, o.hair[3]!, o.hair[2]!], 1.6);
    m.line(o.hair[2]!, 2, [[52, 15], [56, 8, 60, 8, 62, 10]]);
  } else {
    // a cap too big for him
    const cap: Stop[] = [[20, 40], [16, 18, 34, 6, 54, 6], [76, 6, 90, 20, 84, 40], [66, 31, 38, 31, 20, 40]];
    shaded(m, cap, HEMP, (x, y) => 0.72 - 0.5 * ((x - 30) / 52) + 0.1 * Math.sin((x - y) / 5) - 0.15 * ((y - 10) / 30), [12, 4, 92, 42]);
    m.fill(HEMP[1]!, [[20, 40], [38, 31, 66, 31, 84, 40], [86, 44], [66, 36, 38, 36, 18, 45]]);
    m.line(HEMP[0]!, 1, [[52, 6], [46, 16, 44, 24, 44, 32]]);
    m.oval(HEMP[1]!, 53, 7, 2.4, 1.8);
    hairs(m, [[27, 42, 26, 50, 28, 58], [30, 41, 29, 48, 31, 54], [77, 42, 79, 50, 77, 60], [74, 41, 76, 48, 74, 54]], [o.hair[1]!, o.hair[2]!], 2);
  }
  m.outline(INK);
  p.lay(m);
}

function stowaway(p: PixelPaint): void {
  hold(p, 20, 30, 0.8);
  // casks of biscuit behind him
  for (const [x, y] of [[4, 44], [78, 36]] as const) {
    p.box(INK, x - 1, y - 1, 26, 62);
    for (let i = 0; i < 24; i++) p.box(HEMP[Math.max(0, Math.min(3, Math.round(3 - i / 8)))]!, x + i, y, 1, 60);
    for (const k of [6, 40]) p.box('#2d2f36', x, y + k, 24, 4);
    p.box(HEMP[4]!, x, y, 24, 2);
  }
  youth(p, { hair: BROWN, iris: '#5b7a4a', turn: -2, shirt: HEMP, sad: true, dirt: true });
}

/** A rat in the soup, and a cook who has only now seen it. */
function rat(p: PixelPaint): void {
  hold(p, 50, 60, 0.95);
  const m = new PixelPaint(p.w, p.h);
  m.shift(0, -14);
  const s = head(TANNED, RUDDY, 2, oldFace(1.15, []), { w: 27, h: 30, jaw: 3.3, jowl: 0.14, ruddy: 1 });
  shoulders(m, LINEN, 52, 78, 46, 3);
  sculptHead(m, s);
  nostrils(m, s, 1.15);
  for (const d of [-1, 1] as const) {
    const e = onFace(s, 0.41 * d, -0.03);
    m.oval('#4a1f18', e.x, e.y, 6.2, 5.6);
    m.oval('#f7f1e6', e.x, e.y, 5.3, 4.8);
    m.oval('#1b1412', e.x, e.y + 2, 2);
  }
  brows(m, s, BROWN, 2.4, 1.6);
  const c = onFace(s, 0, 0.58);
  m.oval('#3a1210', c.x, c.y + 1, 5, 4);
  m.oval('#a5473d', c.x, c.y + 3, 3, 1.6);
  const lip = onFace(s, 0, 0.42);
  for (const d of [-1, 1]) m.line(BROWN[1]!, 3, [[lip.x, lip.y], [lip.x + d * 6, lip.y - 1, lip.x + d * 9, lip.y + 1, lip.x + d * 13, lip.y + 6]]);
  const hat: Stop[] = [[24, 34], [14, 14, 30, 8, 38, 14], [44, 4, 62, 4, 66, 14], [78, 8, 92, 18, 80, 34], [64, 27, 40, 27, 24, 34]];
  shaded(m, hat, LINEN, (x, y) => 0.95 - 0.5 * ((x - 26) / 54) + 0.14 * Math.sin(x / 3.2) - 0.1 * ((y - 10) / 24), [8, 0, 94, 40]);
  m.outline(INK);
  p.lay(m);
  // the pot in front, soup, and the guest
  const f = new PixelPaint(p.w, p.h);
  const pot: Stop[] = [[8, 78], [10, 100, 14, 106, 20, 108], [84, 108], [90, 106, 94, 100, 96, 78]];
  shaded(f, pot, ['#0f1014', '#1c1e25', '#2c303a', '#434955', '#646c7a'], (x) => 0.7 - 0.6 * Math.abs((x - 36) / 60), [4, 76, 100, 104]);
  f.oval('#2c303a', 52, 78, 46, 9);
  f.oval('#8a5a24', 52, 79, 42, 7);
  f.oval('#b47c34', 46, 77.5, 28, 3.6);
  for (const [x, y] of [[22, 78], [82, 80], [30, 82], [74, 76]] as const) f.oval('#d98a3a', x, y, 3, 1.6);
  const FUR: Ramp = ['#2a2422', '#453b37', '#665853', '#8a7a73', '#ab9b93'];
  const body: Stop[] = [[40, 80], [38, 64, 44, 54, 53, 53], [64, 54, 69, 66, 67, 80]];
  shaded(f, body, FUR, (x, y) => 0.75 - 0.5 * ((x - 42) / 26) - 0.12 * ((y - 54) / 26) + (((x * 3 + y * 5) % 7) < 2 ? -0.1 : 0), [36, 50, 72, 82]);
  for (const [x, r] of [[43, 5], [63, 5]] as const) {
    f.oval(FUR[1]!, x, 53, r);
    f.oval('#d59a8c', x, 53.4, r - 1.8);
  }
  f.oval('#f3e7d8', 53.5, 73, 6, 7);
  for (const x of [48.5, 58.5]) {
    f.oval('#0f0c0c', x, 60, 2.2, 2.4);
    f.box('#ffffff', x - 1.4, 58.4);
  }
  f.oval('#d9827a', 53.5, 65, 2.2, 1.6);
  for (const d of [-1, 1]) for (const k of [-1, 1, 3]) f.line('#e9dfd4', 1, [[53.5 + d * 4, 66 + k * 0.5], [53.5 + d * 14, 64.5 + k * 1.6]]);
  f.box('#f7f1e6', 52, 68, 3, 3);
  for (const x of [45, 60]) f.oval('#d59a8c', x, 77, 3, 2); // his hands on a dumpling
  f.line('#d59a8c', 2, [[68, 78], [78, 74, 82, 68, 78, 62]]);
  f.outline(INK);
  p.lay(f);
}

/** The parrot, and the hands of two masters. */
function parrot(p: PixelPaint): void {
  hold(p, 52, 40, 1.05);
  const m = new PixelPaint(p.w, p.h);
  // perch
  m.line(WOOD[4]!, 5, [[8, 84], [96, 84]]);
  m.line('#8d6242', 1.4, [[8, 82.6], [96, 82.6]]);
  const RD: Ramp = ['#4b0f12', '#7c1a1b', '#ad2a26', '#d4442f', '#ee6f45'];
  const tail: Stop[] = [[44, 82], [58, 82], [58, 104], [50, 110], [42, 104]];
  shaded(m, tail, RD, (x) => 0.7 - 0.6 * ((x - 46) / 14), [40, 80, 62, 104]);
  const body: Stop[] = [[34, 82], [28, 60, 32, 44, 40, 34], [64, 34], [74, 46, 76, 62, 68, 82], [60, 90, 42, 90, 34, 82]];
  shaded(m, body, RD, (x, y) => 0.8 - 0.55 * ((x - 36) / 38) + (((x + Math.floor(y / 3) * 3) % 6) < 1 ? -0.16 : 0.02) - 0.1 * ((y - 40) / 40), [26, 30, 78, 90]);
  // wings: red, yellow, blue
  for (const d of [-1, 1] as const) {
    const X = (x: number): number => 52 + d * x;
    m.fill(d < 0 ? '#d4442f' : '#ad2a26', [[X(12), 42], [X(24), 48, X(26), 60, X(22), 70], [X(12), 66]]);
    m.fill(d < 0 ? '#eec24a' : '#c4922c', [[X(12), 56], [X(24), 60], [X(23), 72], [X(12), 70]]);
    m.fill(d < 0 ? '#3f7fc4' : '#2a5a94', [[X(12), 66], [X(23), 68], [X(20), 82], [X(13), 88]]);
    for (const k of [15, 18, 21]) m.line(d < 0 ? '#7fb2e6' : '#4c80b8', 1, [[X(k), 70], [X(k - 1), 82]]);
  }
  // head
  const hd: HeadShape = { x: 52, y: 30, w: 19, h: 20, turn: 0, jaw: 2.2, jowl: 0, skin: ['#4b0f12', '#6c1518', '#8f2020', '#b22e28', '#cf4030', '#e25a3c', '#f07a52', '#f9a27a'], blood: ['#4b0f12', '#6c1518', '#8f2020', '#b22e28', '#cf4030', '#e25a3c', '#f07a52', '#f9a27a'], ruddy: 0, bumps: [] };
  sculptHead(m, hd);
  for (const d of [-1, 1] as const) {
    m.oval('#f4ead8', 52 + d * 10, 28, 6.6, 7);
    m.oval('#d9c8ae', 52 + d * 10.5, 31, 5, 3.4);
    m.oval('#e8b430', 52 + d * 10, 27, 3.6);
    m.oval('#0f0c0c', 52 + d * 9.4, 27, 2);
    m.box('#ffffff', 52 + d * 9.4 - 1.4, 25.4);
  }
  m.line('#3a0c10', 1.6, [[36, 20], [46, 22]]);
  m.line('#3a0c10', 1.6, [[68, 18], [58, 22]]);
  const beak: Stop[] = [[45, 29], [48, 24, 56, 24, 59, 29], [60, 38, 55, 44, 51, 47], [48, 42, 45, 38, 45, 29]];
  shaded(m, beak, ['#1a1719', '#2c282c', '#46414a', '#6a6470', '#9a93a0'], (x, y) => 0.8 - 0.5 * ((x - 45) / 14) - 0.2 * ((y - 26) / 20), [43, 22, 62, 48]);
  for (const x of [44, 58]) for (const k of [0, 3, 6]) m.line('#3b363c', 2.2, [[x + k - 2, 80], [x + k - 2, 87]]);
  // the hands
  const hand = (d: 1 | -1, sleeve: Ramp, skin: Ramp): void => {
    const X = (x: number): number => (d < 0 ? x : 104 - x);
    m.fill(sleeve[2]!, [[X(-2), 58], [X(12), 56], [X(12), 74], [X(-2), 78]]);
    m.line(sleeve[4]!, 1.4, [[X(0), 60], [X(11), 58]]);
    m.fill(skin[5]!, [[X(12), 58], [X(20), 56], [X(21), 73], [X(12), 73]]);
    for (const k of [0, 1, 2, 3]) m.line(skin[k === 3 ? 4 : 6]!, 3.4, [[X(19), 58.5 + k * 4.4], [X(28 - (k === 3 ? 2 : 0)), 59.5 + k * 4]]);
    for (const k of [0, 1, 2]) m.line(skin[2]!, 1, [[X(19), 60.8 + k * 4.4], [X(27), 61.6 + k * 4]]);
  };
  hand(-1, CLOTH, TANNED);
  hand(1, HEMP, DARK);
  m.outline(INK);
  p.lay(m);
}

/** FUN-2: the deck of another ship: sky, sea, her rail and a shroud. */
function deck(p: PixelPaint, sky: Ramp, sea: Ramp): void {
  for (let y = 0; y < 62; y++) for (let x = 0; x < p.w; x++) p.box(dithered(sky, 4 * (y / 62), x, y), x, y);
  for (let y = 62; y < p.h; y++) for (let x = 0; x < p.w; x++) p.box(dithered(sea, 3.4 - 3 * ((y - 62) / 42) + 0.5 * Math.sin(x / 5 + y), x, y), x, y);
  for (const [x, y, w] of [[8, 14, 26], [14, 11, 14], [70, 24, 28], [78, 21, 12]] as const) p.box('#dfe8ea', x, y, w, 3);
  for (const d of [0, 7]) p.line(WOOD[1]!, 1.6, [[92 + d, 0], [78 + d * 1.6, 88]]);
  for (let y = 10; y < 88; y += 11) p.line(WOOD[2]!, 1, [[91 - y * 0.16, y], [99 - y * 0.08, y]]);
}
const DAY: Ramp = ['#5f93b8', '#78a8c6', '#93bdd2', '#b2d0da', '#cfe0dc'];
const DUSK: Ramp = ['#4b6590', '#7383a4', '#a898a8', '#d2ab98', '#ecc79a'];
const SEA: Ramp = ['#173f5c', '#1f5474', '#2c6b8c', '#4687a4'];

/** The master of a merchant ship in a round hat. `grey`: an old one. */
function skipper(p: PixelPaint, grey: boolean): void {
  const m = new PixelPaint(p.w, p.h);
  const hair = grey ? SILVER : BROWN;
  const s = head(grey ? RUDDY : TANNED, RUDDY, grey ? 3 : -3, oldFace(grey ? 1.1 : 0.95, []), { ruddy: 0.8, x: 50 });
  shoulders(m, grey ? WOOL_BLUE : GREEN, 50, 80, 45, 2);
  openCollar(m, grey ? RUDDY : TANNED, 50, 82);
  m.fill(hair[1]!, [[25, 40], [22, 60, 24, 70, 30, 74], [70, 74], [76, 68, 78, 58, 76, 40]]);
  sculptHead(m, s);
  nostrils(m, s, 1);
  eyes(m, s, grey ? '#5a86a0' : '#5a4a2a', 1.4, 5);
  brows(m, s, hair, grey ? 1.6 : 0.3, 1.5);
  mouth(m, s, 0.22, grey ? 1.2 : -1.2, '#a05246');
  const lip = onFace(s, 0, 0.42);
  for (const d of [-1, 1]) m.line(hair[2]!, 3, [[lip.x, lip.y], [lip.x + d * 5, lip.y - 1, lip.x + d * 9, lip.y, lip.x + d * 13, lip.y + (grey ? 6 : -2)]]);
  if (grey) {
    const beard: Stop[] = [[30, 62], [36, 72, 42, 74, 50, 73], [58, 74, 66, 72, 72, 60], [74, 76, 62, 92, 51, 92], [38, 92, 28, 78, 30, 62]];
    shaded(m, beard, SILVER, (x, y) => 0.9 - 0.5 * ((x - 32) / 40) + 0.2 * Math.sin(x / 2.2 + y / 8), [24, 58, 78, 94]);
  }
  const crown: Stop[] = [[29, 30], [29, 12, 36, 6, 50, 6], [66, 6, 73, 12, 73, 30], [60, 25, 42, 25, 29, 30]];
  shaded(m, crown, WOOD, (x, y) => 0.95 - 0.6 * ((x - 28) / 46) - 0.15 * ((y - 6) / 24), [22, 2, 80, 32]);
  const brim: Stop[] = [[8, 34], [26, 22, 76, 22, 94, 34], [76, 32, 28, 32, 8, 34], [8, 38], [28, 36, 76, 36, 94, 38], [94, 34], [76, 40, 28, 40, 8, 38]];
  shaded(m, brim, WOOD, (x) => 0.8 - 0.4 * ((x - 10) / 84), [6, 20, 96, 42]);
  m.line(GOLD[3]!, 2, [[29, 27], [42, 22, 60, 22, 73, 27]]);
  m.outline(INK);
  p.lay(m);
}

function fingers(m: PixelPaint, x: number, y: number, skin: Ramp): void {
  for (const k of [0, 1, 2, 3]) m.line(skin[k === 3 ? 4 : 6]!, 3.6, [[x, y + k * 4.2], [x + 10 - (k === 3 ? 2 : 0), y + 0.6 + k * 4]]);
  for (const k of [0, 1, 2]) m.line(skin[2]!, 1, [[x, y + 2.2 + k * 4.2], [x + 9, y + 2.6 + k * 4]]);
}

/** Green water in a glass, and a frog who likes it. */
function water(p: PixelPaint): void {
  deck(p, DAY, SEA);
  skipper(p, true);
  const m = new PixelPaint(p.w, p.h);
  m.fill('#bcd8c8', [[66, 62], [94, 62], [91, 100], [69, 100]]);
  m.fill('#5f8f3e', [[67, 72], [93, 72], [91, 98], [69, 98]]);
  m.fill('#86b354', [[67, 72], [93, 72], [93, 75], [67, 75]]);
  m.line('#e9f6ec', 1.6, [[70, 65], [72, 96]]);
  m.oval('#3d7a34', 80, 71, 7, 4.6);
  for (const x of [76, 84]) {
    m.oval('#4e9440', x, 66, 3);
    m.oval('#f2e9a4', x, 65.6, 1.9);
    m.box('#0f0c0c', x - 0.5, 65, 1, 2);
  }
  m.line('#22481e', 1, [[75, 72], [78, 74, 82, 74, 85, 72]]);
  fingers(m, 62, 80, RUDDY);
  m.outline(INK);
  p.lay(m);
}

/** A sealed letter in the hand of a master who misses his wife. */
function letter(p: PixelPaint): void {
  deck(p, DUSK, SEA);
  skipper(p, false);
  const m = new PixelPaint(p.w, p.h);
  m.fill(LINEN[4]!, [[52, 68], [96, 62], [100, 90], [56, 97]]);
  m.fill(LINEN[5]!, [[52, 68], [96, 62], [77, 81]]);
  m.line(LINEN[1]!, 1, [[52, 68], [77, 81], [96, 62]]);
  m.line(LINEN[2]!, 1, [[56, 97], [72, 79]]);
  m.line(LINEN[2]!, 1, [[100, 90], [82, 78]]);
  m.oval('#7c1a1b', 77, 81, 5.4);
  m.oval('#c5352c', 76.4, 80.4, 4);
  m.oval('#ee7a5a', 75, 79, 1.4);
  fingers(m, 48, 78, TANNED);
  m.outline(INK);
  p.lay(m);
}

/** The sister: a red shawl over dark hair, wet eyes. */
function brother(p: PixelPaint): void {
  deck(p, DUSK, SEA);
  const back = new PixelPaint(p.w, p.h);
  const hood: Stop[] = [[20, 108], [14, 70, 14, 40, 24, 26], [34, 8, 68, 6, 80, 24], [92, 42, 92, 74, 88, 108]];
  shaded(back, hood, WOOL_RED, (x, y) => 0.7 - 0.5 * ((x - 18) / 72) + 0.13 * Math.sin((x + y) / 6), [10, 4, 96, 104]);
  back.outline(INK);
  p.lay(back);
  youth(p, { hair: RAVEN, iris: '#4a6a5a', turn: 2, shirt: LINEN, sad: true, dirt: false });
  const m = new PixelPaint(p.w, p.h);
  // the edge of the shawl over the hair, and its ends on her shoulders
  const edge: Stop[] = [[22, 58], [20, 26, 36, 9, 53, 9], [72, 9, 86, 26, 83, 58], [79, 34, 70, 19, 53, 19], [36, 19, 27, 34, 22, 58]];
  shaded(m, edge, WOOL_RED, (x, y) => 0.95 - 0.5 * ((x - 22) / 62) + 0.12 * Math.sin((x - y) / 4), [16, 6, 90, 60]);
  for (const d of [-1, 1] as const) {
    const o: Stop[] = [[52 + d * 31, 56], [52 + d * 34, 76, 52 + d * 30, 88, 52 + d * 8, 106], [52 + d * 42, 108], [52 + d * 44, 88, 52 + d * 40, 70, 52 + d * 31, 56]];
    shaded(m, o, WOOL_RED, (x, y) => 0.75 - 0.4 * ((x - 14) / 76) + 0.18 * Math.sin((x * 1.4 + y) / 5), [4, 52, 100, 104]);
  }
  m.outline(INK);
  p.lay(m);
  p.box('#dff1fa', 41, 60, 2, 4); // a tear
}

const made = new Map<FaceKey, PixelPaint>();
/** The picture, painted once: FACE_SIZE x FACE_SIZE. */
export function facePicture(key: FaceKey): PixelPaint {
  let p = made.get(key);
  if (p) return p;
  p = new PixelPaint(FACE_SIZE, FACE_SIZE);
  if (key === 'jack') {
    hold(p, 24, 60, 0.95);
    youth(p, { hair: FAIR, iris: '#4f86ab', turn: 2, shirt: GREEN, sad: false, dirt: false });
  } else ({ tom, pierre, stowaway, rat, parrot, water, letter, brother })[key](p);
  made.set(key, p);
  return p;
}
