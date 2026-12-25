// CR-2: the portrait of the captain in his cabin, painted by code. He changes with what he knows: combat hangs a cutlass and pistols on the
// wall, navigation gives him a spyglass and a globe, trade fills the table with gold, the surgeon has his chest there; fame gives him a better
// hat and coat. Pure: no Phaser, no page.
import type { CaptainSkill } from '../sim/types';
import type { LevelsPicture } from './levels';

export const CABIN_W = 128;
export const CABIN_H = 112;
type Rgb = readonly [number, number, number];

const C = {
  wall: [92, 60, 36], wallDark: [72, 46, 28], beam: [54, 34, 20], sky: [126, 178, 204], sea: [44, 104, 138], frame: [40, 26, 16], table: [126, 82, 44], tableDark: [98, 62, 32],
  skin: [222, 170, 124], skinDark: [190, 134, 92], hair: [58, 38, 26], eye: [28, 22, 20], white: [240, 234, 218], coat: [70, 72, 84], coatFine: [44, 62, 118], coatDark: [34, 40, 66],
  gold: [226, 176, 58], goldDark: [176, 126, 34], hat: [38, 34, 38], feather: [204, 58, 44], steel: [196, 204, 212], steelDark: [128, 138, 150], wood: [138, 88, 46], brass: [208, 158, 72],
  globe: [66, 132, 158], land: [104, 150, 82], chest: [150, 48, 40], cloth: [226, 220, 204], paper: [232, 216, 168], ink: [96, 68, 44],
} as const satisfies Record<string, Rgb>;

export function captainPicture(points: Record<CaptainSkill, number>, level: number): LevelsPicture {
  const rgba = new Uint8ClampedArray(CABIN_W * CABIN_H * 4);
  const dot = (x: number, y: number, c: Rgb): void => {
    if (x < 0 || y < 0 || x >= CABIN_W || y >= CABIN_H) return;
    rgba.set([c[0], c[1], c[2], 255], (Math.round(y) * CABIN_W + Math.round(x)) * 4);
  };
  const box = (x: number, y: number, w: number, h: number, c: Rgb): void => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x + i, y + j, c);
  };
  const disc = (cx: number, cy: number, rx: number, ry: number, c: Rgb): void => {
    for (let y = -ry; y <= ry; y++) for (let x = -rx; x <= rx; x++) if ((x / (rx + 0.3)) ** 2 + (y / (ry + 0.3)) ** 2 <= 1) dot(cx + x, cy + y, c);
  };
  const line = (x0: number, y0: number, x1: number, y1: number, thick: number, c: Rgb): void => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) box(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), thick, thick, c);
  };
  // the cabin: planks, a stern window with the sea
  box(0, 0, CABIN_W, 90, C.wall);
  for (let y = 9; y < 90; y += 10) box(0, y, CABIN_W, 1, C.wallDark);
  box(0, 0, CABIN_W, 4, C.beam);
  box(6, 14, 30, 34, C.frame);
  box(8, 16, 26, 30, C.sky);
  box(8, 34, 26, 12, C.sea);
  box(20, 16, 2, 30, C.frame);
  box(8, 30, 26, 2, C.frame);
  // combat: a cutlass, a second one crossed, a pistol, a shield of honour
  if (points.combat >= 1) {
    line(92, 40, 116, 16, 2, C.steel);
    line(90, 38, 96, 44, 2, C.gold);
    line(88, 44, 91, 41, 2, C.wood);
  }
  if (points.combat >= 3) {
    line(116, 40, 92, 16, 2, C.steelDark);
    line(113, 44, 119, 38, 2, C.gold);
    line(117, 42, 120, 45, 2, C.wood);
  }
  if (points.combat >= 5) {
    disc(105, 29, 7, 8, C.chest);
    disc(105, 29, 4, 5, C.gold);
  } else if (points.combat >= 2) {
    box(96, 50, 16, 3, C.steelDark);
    box(110, 51, 6, 3, C.wood);
    box(113, 53, 4, 5, C.wood);
  }
  // the man: a coat (blue with gold from level 4), a shirt, a face, a hat (a feather from level 3, gold braid from level 7)
  const fine = level >= 4;
  const coat = fine ? C.coatFine : C.coat;
  for (let y = 62; y < 92; y++) {
    const half = Math.min(27, 11 + Math.round((y - 60) * 1.3));
    box(64 - half, y, half * 2, 1, coat);
    box(64 - half, y, 2, 1, C.coatDark);
    box(62 + half, y, 2, 1, C.coatDark);
  }
  box(59, 60, 10, 32, C.white);
  box(57, 62, 2, 30, fine ? C.gold : C.coatDark);
  box(69, 62, 2, 30, fine ? C.gold : C.coatDark);
  box(62, 62, 4, 8, C.cloth);
  if (level >= 6) {
    disc(41, 70, 6, 2, C.gold);
    disc(87, 70, 6, 2, C.gold);
    for (let i = 0; i < 5; i++) {
      box(36 + i * 3, 73, 1, 4, C.goldDark);
      box(81 + i * 3, 73, 1, 4, C.goldDark);
    }
  }
  if (level >= 9) disc(79, 80, 3, 3, C.gold); // a star of honour
  box(59, 54, 10, 8, C.skinDark);
  disc(64, 44, 12, 14, C.skin);
  box(51, 40, 3, 18, C.hair);
  box(74, 40, 3, 18, C.hair);
  box(57, 43, 5, 2, C.white);
  box(67, 43, 5, 2, C.white);
  box(59, 43, 2, 2, C.eye);
  box(68, 43, 2, 2, C.eye);
  box(56, 40, 6, 1, C.hair);
  box(67, 40, 6, 1, C.hair);
  box(63, 45, 3, 5, C.skinDark);
  box(58, 51, 12, 2, C.hair); // the moustache
  box(61, 54, 6, 1, C.chest);
  if (level >= 5) box(62, 56, 5, 4, C.hair); // and a beard
  disc(64, 31, 21, 4, C.hat);
  disc(64, 25, 13, 7, C.hat);
  box(52, 29, 25, 2, level >= 7 ? C.gold : C.wallDark);
  if (level >= 3) {
    line(76, 27, 90, 14, 3, C.feather);
    line(80, 21, 88, 12, 2, C.feather);
  }
  // the table and what lies on it
  box(0, 90, CABIN_W, CABIN_H - 90, C.table);
  box(0, 90, CABIN_W, 2, C.tableDark);
  for (let y = 97; y < CABIN_H; y += 6) box(0, y, CABIN_W, 1, C.tableDark);
  // navigation: a chart, then a spyglass, then a globe
  if (points.navigation >= 1) {
    box(44, 93, 34, 14, C.paper);
    line(48, 103, 58, 96, 1, C.ink);
    line(58, 96, 72, 101, 1, C.ink);
    box(71, 100, 3, 3, C.chest);
  }
  if (points.navigation >= 2) {
    box(46, 104, 12, 4, C.brass);
    box(58, 103, 10, 6, C.wood);
    box(68, 102, 3, 8, C.brass);
  }
  if (points.navigation >= 4) {
    disc(15, 78, 11, 11, C.globe);
    disc(12, 75, 4, 5, C.land);
    disc(20, 82, 3, 4, C.land);
    box(14, 65, 2, 3, C.brass);
    box(8, 89, 15, 3, C.wood);
  }
  // trade: heaps of coins, higher with every point
  for (let i = 0; i < points.trade * 2; i++) {
    const x = 84 + (i % 5) * 8;
    const h = 2 + Math.floor((points.trade * 2 - i) / 2);
    for (let k = 0; k < h; k++) box(x, 106 - k * 2, 7, 2, k % 2 ? C.goldDark : C.gold);
  }
  // the surgeon: a chest with a cross, then bottles
  if (points.surgeon >= 1) {
    box(22, 95, 18, 12, C.chest);
    box(22, 95, 18, 2, C.beam);
    box(30, 97, 3, 9, C.white);
    box(27, 100, 9, 3, C.white);
  }
  for (let i = 0; i < points.surgeon - 1; i++) {
    box(2 + i * 5, 98, 4, 8, i % 2 ? C.globe : C.land);
    box(3 + i * 5, 95, 2, 3, C.cloth);
  }
  return { width: CABIN_W, height: CABIN_H, rgba, above: '#5c3c24', below: '#7e522c' };
}
