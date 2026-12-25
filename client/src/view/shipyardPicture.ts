// SH-1, UI-10: the picture of the shipyard, painted by code (view/pixelPaint.ts): your ship on the slip by the bay. What the yard did to her can be
// seen: a second skin of oak, then copper; bigger guns; more canvas. A sloop has one mast, a frigate three. The picture takes the shape of its
// frame: a tall frame gets more sky and beach. Pure: no Phaser, no page.
import type { RefitPlace } from '../sim/types';
import type { LevelsPicture } from './levels';
import { PixelPaint, dithered, grain } from './pixelPaint';
import type { Stop } from './pixelPaint';

export const YARD_W = 170;
export const YARD_H = 272;

const WD = ['#26150f', '#3d2417', '#5b3620', '#7b4c2b', '#9c6637', '#bd8549', '#d9a860'] as const; // wood
const GD = ['#7a4a1c', '#b0762a', '#dba53c', '#f6d774'] as const; // gold
const CL = ['#a89a78', '#c8bb9b', '#d3c7a8', '#e6dcc2', '#f8f1dc'] as const; // canvas
const IRON = ['#17110f', '#2b2f38', '#4a505c', '#6a7280', '#8b949e'] as const;
const ROPE = '#2a1b16';
const INK = '#1e1210';

/** How many masts a class has. */
export const MASTS: Readonly<Record<string, 1 | 2 | 3>> = { sloop: 1, brigantine: 2, caravel: 2, fluyt: 3, frigate: 3 };

/** The sky, the hills with the town, the bay, the beach. Everything below the sky moves down by `down`. */
function paintBay(p: PixelPaint, down: number): void {
  const { w, h } = p;
  const rnd = grain(7);
  const horizon = 130 + down;
  const sky = ['#3f78a8', '#5a95bd', '#82b4cc', '#b0cfd0', '#e0d9b4', '#f3c88c'];
  for (let y = 0; y < horizon; y++) for (let x = 0; x < w; x++) p.box(dithered(sky, (y / horizon) ** 1.2 * 5, x, y), x, y);
  for (const [cx, cy, r] of [[26, 24, 16], [44, 28, 12], [132, 40, 18], [150, 44, 11]] as const) {
    p.oval('#cfdcdc', cx, cy + 2, r, 3.4);
    p.oval('#f6f3e6', cx - 1, cy, r * 0.85, 3);
    p.oval('#ffffff', cx - 3, cy - 3, r * 0.45, 3);
  }
  p.shift(0, down);
  p.fill('#6f9a96', [[0, 108], [20, 92, 40, 90, 60, 100], [90, 84, 120, 78, w, 96], [w, 132], [0, 132]]);
  p.fill('#4d8068', [[0, 118], [30, 98, 60, 104, 80, 112], [110, 104, 140, 98, w, 112], [w, 134], [0, 134]]);
  p.fill('#61957a', [[8, 113], [30, 101, 48, 104, 60, 109], [40, 112], [20, 117]]);
  const green = ['#2f5f4c', '#3b7058', '#4d8068'];
  for (let i = 0; i < 150; i++) p.oval(green[rnd(3)]!, rnd(w), 112 + rnd(18), 2 + rnd(2), 2);
  for (const [x, y, ww, hh, c] of [[4, 116, 14, 14, '#e9dcc0'], [19, 112, 12, 18, '#d8c39c'], [33, 117, 15, 13, '#efe6d0'], [132, 114, 15, 16, '#e9dcc0'], [148, 110, 14, 20, '#d8c39c']] as const) {
    p.box(c, x, y, ww, hh);
    p.box('#a99572', x + ww - 3, y, 3, hh);
    p.fill('#a5482f', [[x - 1, y], [x + 3, y - 5], [x + ww - 2, y - 5], [x + ww + 1, y]]);
    p.box('#c8643f', x + 2, y - 4, ww - 5, 1);
    for (let i = 3; i < ww - 4; i += 5) {
      p.box('#40434f', x + i, y + 4, 2, 3);
      p.box('#40434f', x + i, y + 9, 2, 3);
    }
  }
  const sea = ['#6fb3b4', '#4b98a6', '#357f95', '#276a83'];
  for (let y = 130; y < 196; y++) for (let x = 0; x < w; x++) p.box(dithered(sea, ((y - 130) / 60) * 3, x, y), x, y);
  for (let i = 0; i < 150; i++) p.box(rnd(10) < 4 ? '#a6d8cf' : '#4b98a6', rnd(w), 131 + rnd(64), 2 + rnd(6), 1);
  const end = h + 4;
  p.fill('#f3ead0', [[0, 183], [30, 175, 60, 187, 90, 183], [130, 177, 150, 187, w, 181], [w, end], [0, end]]);
  p.fill('#d8b67a', [[0, 186], [30, 178, 60, 190, 90, 186], [130, 180, 150, 190, w, 184], [w, end], [0, end]]);
  p.fill('#c39c62', [[0, 232], [60, 222, 110, 240, w, 226], [w, end], [0, end]]);
  p.fill('#ad8550', [[0, 256], [70, 246, 120, 262, w, 250], [w, end], [0, end]]);
  const sand = ['#e8cd98', '#b98f58', '#cda76b'];
  for (let i = 0; i < 260; i++) p.box(sand[rnd(3)]!, rnd(w), 190 + rnd(Math.max(1, h - down - 190)), 1 + rnd(2), 1);
  // the slip and its shadow
  p.fill('#8d6a3f', [[12, 226], [40, 218], [150, 218], [164, 228], [140, 236], [30, 236]]);
  for (let x = 22; x < 156; x += 15) {
    p.box(WD[0], x - 1, 212, 9, 20);
    p.box(WD[2], x, 212, 7, 19);
    p.box(WD[4], x, 212, 2, 19);
  }
  p.box(WD[0], 10, 205, 152, 8);
  p.box(WD[3], 11, 206, 150, 6);
  p.box(WD[5], 11, 206, 150, 1);
  p.box(WD[1], 11, 211, 150, 1);
}

/** The rig of a sloop: a big gaff sail, a jib; then a second jib; then a topsail. */
function sloopRig(s: PixelPaint, sails: number): void {
  s.box(WD[1], 78, 28, 5, 126);
  s.box(WD[4], 78, 28, 2, 126);
  s.box(WD[2], 80, 16, 2, 14);
  const main: Stop[] = [[76, 46], [28, 62], [16, 140], [50, 147, 66, 146, 76, 142]];
  s.fill(CL[3], main);
  s.clip(main);
  s.fill(CL[4], [[76, 46], [44, 57], [38, 144], [76, 142]]);
  s.fill(CL[1], [[28, 62], [16, 140], [26, 143], [38, 62]]);
  s.fill(CL[2], [[70, 46], [76, 46], [76, 143], [68, 144]]);
  s.line(CL[1], 1, [[60, 51], [56, 146]]);
  s.line(CL[1], 1, [[44, 57], [36, 145]]);
  for (const y of [72, 98, 122]) for (let x = 24; x < 74; x += 6) s.box(CL[0], x, y + Math.floor((74 - x) / 9), 1, 4);
  s.endClip();
  s.line(WD[1], 3, [[78, 44], [26, 61]]);
  s.line(WD[5], 1, [[77, 43], [26, 60]]);
  s.line(WD[1], 3.4, [[79, 146], [12, 141]]);
  s.line(WD[5], 1, [[78, 145], [12, 140]]);
  if (sails >= 2) {
    const top: Stop[] = [[64, 24], [98, 24], [104, 46], [82, 49], [58, 46]];
    s.fill(CL[3], top);
    s.clip(top);
    s.fill(CL[4], [[64, 24], [84, 24], [84, 50], [58, 46]]);
    s.fill(CL[1], [[94, 24], [98, 24], [104, 46], [96, 48]]);
    s.endClip();
    s.line(WD[1], 2.4, [[61, 24], [101, 24]]);
    s.line(WD[5], 1, [[61, 23.4], [101, 23.4]]);
  }
  s.fill(CL[2], [[86, 50], [126, 146], [92, 142], [90, 100]]);
  s.fill(CL[4], [[86, 54], [108, 106], [94, 138], [90, 100]]);
  if (sails >= 1) {
    s.fill(CL[3], [[90, 38], [158, 133], [128, 140], [104, 86]]);
    s.fill(CL[1], [[118, 86], [158, 133], [128, 140], [116, 110]]);
  }
  for (const [x, y, x2, y2] of [[82, 30, 162, 131], [82, 50, 130, 150], [78, 34, 16, 142]] as const) s.line(ROPE, 1, [[x, y], [x2, y2]]);
  for (const x of [40, 52, 64, 94, 106]) s.line(ROPE, 1, [[80, 60], [x, 158]]);
  flag(s, 82, 14);
}

function flag(s: PixelPaint, x: number, y: number): void {
  s.fill('#a03430', [[x, y], [x + 10, y - 3, x + 16, y + 4, x + 26, y], [x + 25, y + 10], [x + 16, y + 13, x + 10, y + 6, x, y + 10]]);
  s.line('#d2604a', 1, [[x + 1, y + 1], [x + 10, y - 1.5, x + 16, y + 5, x + 25, y + 1.5]]);
}

/** One mast with square sails: two, and the third with more canvas; wider with every level. */
function squareMast(s: PixelPaint, x: number, top: number, half: number, sails: number): void {
  s.box(WD[1], x - 2, top, 4, 156 - top);
  s.box(WD[4], x - 2, top, 1, 156 - top);
  const wide = half + sails;
  const sheet = (y0: number, y1: number, a: number, b: number): void => {
    const cloth: Stop[] = [[x - a, y0], [x + a, y0], [x + b + 2, (y0 + y1) / 2, x + b + 1, y1 - 3, x + b, y1], [x, y1 - 4], [x - b, y1], [x - b - 1, y1 - 3, x - b - 2, (y0 + y1) / 2, x - a, y0]];
    s.fill(CL[3], cloth);
    s.clip(cloth);
    s.fill(CL[4], [[x - a * 0.7, y0], [x + a * 0.3, y0], [x + b * 0.4, y1], [x - b * 0.8, y1]]);
    s.fill(CL[1], [[x + a * 0.75, y0], [x + b + 3, y0], [x + b + 3, y1], [x + b * 0.7, y1]]);
    s.line(CL[2], 1, [[x - a * 0.25, y0], [x - b * 0.3, y1]]);
    for (let q = x - b + 3; q < x + b - 1; q += 5) s.box(CL[0], q, y0 + 5, 1, 3);
    s.endClip();
    s.line(WD[1], 2.4, [[x - a - 2, y0], [x + a + 2, y0]]);
    s.line(WD[5], 1, [[x - a - 2, y0 - 0.6], [x + a + 2, y0 - 0.6]]);
  };
  const tall = 142 - top;
  sheet(top + tall * 0.55, 142, wide, wide + 2);
  sheet(top + tall * 0.22, top + tall * 0.52, wide - 4, wide);
  if (sails >= 2) sheet(top + 3, top + tall * 0.2, wide - 8, wide - 5);
  for (const dx of [-half - 2, -half / 2, half / 2 + 1, half + 3]) s.line(ROPE, 1, [[x, top + tall * 0.2], [x + dx, 158]]);
}

function squareRig(s: PixelPaint, masts: 2 | 3, sails: number): void {
  if (sails >= 1) {
    s.fill(CL[3], [[118, 60], [158, 133], [130, 142], [122, 100]]);
    s.fill(CL[1], [[134, 92], [158, 133], [130, 142], [131, 112]]);
  }
  s.line(ROPE, 1, [[masts === 3 ? 114 : 106, 40], [162, 131]]);
  if (masts === 2) {
    squareMast(s, 48, 22, 23, sails);
    squareMast(s, 105, 30, 21, sails);
    flag(s, 49, 12);
    s.box(WD[1], 47, 12, 2, 12);
  } else {
    squareMast(s, 32, 44, 14, sails);
    squareMast(s, 72, 20, 18, sails);
    squareMast(s, 114, 32, 16, sails);
    flag(s, 73, 10);
    s.box(WD[1], 71, 10, 2, 12);
  }
}

function paintHull(s: PixelPaint, levels: Record<RefitPlace, number>): void {
  const hull: Stop[] = [[10, 146], [14, 150], [40, 157], [100, 157], [134, 146], [146, 142], [142, 160], [134, 184, 122, 198, 106, 204], [34, 204], [20, 196, 12, 176, 10, 146]];
  s.fill(WD[3], hull);
  s.clip(hull);
  s.fill(WD[4], [[8, 150], [40, 159], [100, 159], [146, 144], [142, 160], [100, 172], [40, 172], [12, 166]]);
  for (let i = 0; i < 9; i++) s.line(WD[2], 1, [[8, 157 + i * 5], [40, 163 + i * 5, 100, 163 + i * 5, 150, 151 + i * 5]]);
  if (levels.hull >= 1) {
    // a second skin of oak: two dark wales with iron bolts
    for (const dy of [0, 9]) {
      s.line(WD[1], 4, [[6, 174 + dy], [50, 180 + dy, 100, 180 + dy, 146, 166 + dy]]);
      s.line(WD[3], 1, [[6, 172.6 + dy], [50, 178.6 + dy, 100, 178.6 + dy, 146, 164.6 + dy]]);
      for (let x = 18; x < 138; x += 8) s.box(IRON[4], x, 178 + dy - Math.max(0, x - 100) * 0.22 - Math.max(0, 40 - x) * 0.1);
    }
  }
  if (levels.hull >= 2) {
    // copper below the water line
    s.fill('#c98a3a', [[6, 186], [50, 192, 100, 192, 140, 180], [140, 206], [6, 206]]);
    for (let i = 0; i < 5; i++) s.line('#98602a', 1, [[6, 190 + i * 4.5], [50, 195 + i * 4.2, 100, 195 + i * 4.2, 146, 184 + i * 4.5]]);
    for (let x = 14; x < 136; x += 9) s.line('#98602a', 1, [[x, 188], [x - 2, 206]]);
    s.line('#efb868', 1.4, [[6, 186], [50, 192, 100, 192, 142, 179]]);
  }
  s.fill('#2d4666', [[8, 150], [40, 159], [100, 159], [148, 143], [146, 150], [100, 166], [40, 166], [8, 157]]);
  s.line(GD[2], 1.6, [[8, 157.5], [40, 166], [100, 166], [148, 150]]);
  s.line(GD[3], 1, [[8, 149.5], [40, 158.4], [100, 158.4], [148, 143]]);
  s.endClip();
  // the guns: longer and thicker by level
  const g = Math.min(2, levels.guns);
  for (const [x, y] of [[38, 163], [56, 164], [74, 164], [92, 164], [110, 160]] as const) {
    s.box(IRON[0], x - 1, y + 4, 10, 9);
    s.box('#8b2a2a', x - 1, y + 1, 10, 3);
    s.box('#b8443a', x - 1, y + 1, 10, 1);
    const long = 5 + g * 3;
    const r = 2 + g * 0.7;
    s.line(IRON[0], r * 2 + 2, [[x + 3, y + 8], [x + 3 + long * 0.6, y + 8 + long * 0.5]]);
    s.line(IRON[2], r * 2, [[x + 3, y + 8], [x + 3 + long * 0.6, y + 8 + long * 0.5]]);
    s.line(IRON[4], 1, [[x + 4, y + 6.5], [x + 4 + long * 0.6, y + 6.5 + long * 0.5]]);
    if (g >= 2) s.oval(IRON[1], x + 3 + long * 0.6, y + 8 + long * 0.5, 2.6);
  }
  // the rudder, a cabin window, the lantern
  s.box(WD[1], 8, 150, 3, 50);
  s.box(GD[2], 12, 152, 6, 6);
  s.box('#7fc0c4', 13, 153, 4, 4);
  s.box(WD[1], 10, 136, 1, 10);
  s.box('#fbe08a', 8, 132, 5, 5);
  s.box(GD[0], 8, 131, 5, 1);
}

function man(f: PixelPaint, x: number, y: number, shirt: string, hat: string, arm: 1 | -1): void {
  f.box('#2b3048', x - 2, y - 8, 2, 8);
  f.box('#2b3048', x + 1, y - 8, 2, 8);
  f.box(shirt, x - 3, y - 17, 7, 9);
  f.box(WD[1], x - 3, y - 9, 7, 1);
  f.box('#d99a6c', x - 2, y - 22, 5, 5);
  f.box(hat, x - 3, y - 24, 7, 3);
  f.line(shirt, 2.4, [[x + arm * 2, y - 15], [x + arm * 8, y - 18]]);
  f.box('#d99a6c', x + arm * 8 - 1, y - 20, 2, 3);
}

/** Before the ship: props, a stage, two shipwrights, timber, a barrel, a gun that waits. */
function paintYard(f: PixelPaint): void {
  for (const [x0, x1] of [[24, 14], [60, 52], [104, 116], [124, 142]] as const) {
    f.line(WD[0], 4, [[x0, 186], [x1, 212]]);
    f.line(WD[4], 2, [[x0, 186], [x1, 212]]);
  }
  f.box(WD[0], 126, 176, 40, 5);
  f.box(WD[5], 127, 177, 38, 2);
  for (const x of [131, 158]) {
    f.box(WD[0], x - 1, 180, 5, 52);
    f.box(WD[3], x, 180, 3, 52);
  }
  f.line(WD[2], 2, [[132, 184], [159, 222]]);
  man(f, 146, 176, '#efe6d0', '#8b2a2a', -1);
  f.line(WD[3], 1.6, [[137, 158], [133, 165]]);
  f.box(IRON[3], 131, 163, 5, 3);
  man(f, 24, 250, '#7d9cb0', WD[1], 1);
  f.box(WD[3], 32, 226, 2, 14);
  f.box(IRON[4], 29, 224, 8, 4);
  [[98, 252], [100, 246], [102, 240]].forEach(([x, y], i) => {
    f.box(WD[0], x!, y!, 58 - 4 * i, 6);
    f.box(WD[4], x! + 1, y! + 1, 56 - 4 * i, 4);
    f.box(WD[6], x! + 1, y! + 1, 56 - 4 * i, 1);
  });
  f.fill(WD[1], [[52, 238], [64, 238], [66, 246], [64, 256], [52, 256], [50, 246]]);
  f.fill(WD[4], [[53, 239], [59, 239], [59, 255], [53, 255], [51, 247]]);
  f.box(IRON[4], 51, 242, 14, 1);
  f.box(IRON[4], 51, 251, 14, 1);
  f.fill(IRON[1], [[70, 248], [90, 244], [91, 250], [72, 256]]);
  f.line(IRON[3], 1, [[71, 249], [89, 245]]);
  f.oval(WD[1], 76, 257, 4);
  f.oval(WD[4], 76, 257, 2);
}

export function yardPicture(levels: Record<RefitPlace, number>, shipClass = 'sloop', h: number = YARD_H): LevelsPicture {
  const p = new PixelPaint(YARD_W, h);
  const down = Math.round(Math.max(0, h - YARD_H) * 0.7); // more room: more sky, and a little more beach
  paintBay(p, down);
  const ship = new PixelPaint(YARD_W, h);
  ship.shift(0, down);
  ship.line(WD[1], 4, [[128, 152], [163, 132]]);
  ship.line(WD[4], 1.4, [[128, 150.5], [163, 130.5]]);
  const masts = MASTS[shipClass] ?? 1;
  if (masts === 1) sloopRig(ship, levels.sails);
  else squareRig(ship, masts, levels.sails);
  paintHull(ship, levels);
  ship.outline(INK);
  p.lay(ship);
  const front = new PixelPaint(YARD_W, h);
  front.shift(0, down);
  paintYard(front);
  front.outline(INK);
  p.lay(front);
  return { width: YARD_W, height: h, rgba: p.rgba, keep: 'top' };
}
