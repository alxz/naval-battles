// CR-2, UI-10: the portrait of the captain in his cabin, painted by code (view/pixelPaint.ts). He changes with what he knows: combat hangs
// blades and pistols on the wall, navigation gives him a chart, a spyglass, a compass and a globe, trade fills the table with gold, the
// surgeon has his chest and bottles on the shelf. Fame dresses him: a scar, a feather, a red coat, a beard, epaulettes, gold braid, a star.
// The picture takes the shape of its frame: a tall frame gets more wall. Pure: no Phaser, no page.
import type { CaptainSkill } from '../sim/types';
import type { LevelsPicture } from './levels';
import { PixelPaint, dithered, grain } from './pixelPaint';
import type { Stop } from './pixelPaint';

export const CABIN_W = 168;
export const CABIN_H = 262;
/** The man: his own layer, this big. */
const MAN_W = 150;
const MAN_H = 190;
const TABLE_H = 34;

// Ramps from dark to light: three to six tones of each stuff, lit from the window on the left.
const SK = ['#6e3a2c', '#96543c', '#bd7651', '#dc9a6c', '#eebb8b', '#f8d6ab'] as const; // skin
const HR = ['#1d1214', '#33201c', '#4c3024', '#6b4632'] as const; // hair
const RED = ['#3a1218', '#5a1a20', '#7d2526', '#a03430', '#bd4a3c'] as const; // his good coat (level 4)
const GREY = ['#23242c', '#353742', '#4b4e5a', '#626672', '#7c808a'] as const; // and the one before it
const GD = ['#7a4a1c', '#b0762a', '#dba53c', '#f6d774'] as const; // gold
const NV = ['#12131f', '#1d2033', '#2b3048', '#414a66'] as const; // navy blue
const LN = ['#8d8a96', '#bab6b8', '#ded9d0', '#f7f2e4'] as const; // linen
const WD = ['#24140f', '#371f16', '#4d2d1e', '#653d27', '#7d4f31'] as const; // wood
const INK = '#181014';

/** The captain himself, three quarters to the left. */
function paintMan(p: PixelPaint, level: number): void {
  const CT = level >= 4 ? RED : GREY;
  const lace = level >= 4 ? GD[2] : CT[4];
  const laceDark = level >= 4 ? GD[1] : CT[2];
  // back hair, tied
  p.fill(HR[0], [[92, 56], [112, 60, 116, 92, 110, 122], [108, 134], [96, 140], [86, 124]]);
  p.line(HR[2], 1, [[104, 74], [110, 92, 109, 108, 104, 124]]);
  p.line(HR[2], 1, [[99, 78], [105, 94, 104, 112, 99, 128]]);
  p.line(HR[1], 2, [[107, 72], [114, 92, 112, 108, 107, 126]]);
  // coat
  const body: Stop[] = [[8, 190], [10, 164], [14, 146, 30, 138, 54, 130], [96, 128], [120, 134, 136, 142, 141, 160], [146, 190]];
  p.fill(CT[2], body);
  p.clip(body);
  p.fill(CT[3], [[14, 190], [16, 160], [24, 146], [50, 134], [44, 190]]);
  p.fill(CT[4], [[20, 160], [30, 146], [50, 136], [46, 144], [30, 154]]);
  p.fill(CT[1], [[108, 132], [142, 150], [150, 190], [118, 190]]);
  p.fill(CT[0], [[130, 160], [150, 160], [150, 190], [134, 190]]);
  p.line(CT[0], 1.2, [[28, 190], [27, 174], [31, 164]]);
  p.line(CT[0], 1.2, [[121, 190], [122, 176], [118, 164]]);
  p.line(CT[1], 1, [[20, 190], [21, 178]]);
  p.line(CT[3], 1, [[113, 190], [112, 172]]);
  // waistcoat
  p.fill('#c9a56a', [[56, 134], [94, 132], [100, 190], [50, 190]]);
  p.fill('#a37f4c', [[80, 134], [94, 132], [100, 190], [82, 190]]);
  p.line('#7a5b36', 1, [[74, 142], [74, 190]]);
  for (const y of [156, 167, 178]) {
    p.oval(GD[1], 70, y, 2.4);
    p.oval(GD[3], 69.5, y - 0.6, 1.2);
  }
  // lapels with gold lace
  p.fill(NV[2], [[54, 130], [62, 140], [52, 190], [36, 190], [40, 150]]);
  p.fill(NV[1], [[92, 128], [102, 140], [114, 190], [98, 190], [90, 146]]);
  p.line(lace, 1.4, [[61, 141], [51, 190]]);
  p.line(laceDark, 1.4, [[91, 146], [98, 190]]);
  for (const y of [152, 164, 176]) {
    const l = -(y - 152) * 0.12;
    const r = (y - 152) * 0.18;
    p.oval(GD[1], 47 + l, y, 2.6);
    p.box(GD[3], 46 + l, y - 2, 2, 2);
    p.line(lace, 1, [[35.5, y], [43, y]]);
    p.oval(GD[0], 103 + r, y, 2.4);
    p.box(GD[2], 102 + r, y - 2, 2, 1);
    p.line(GD[0], 1, [[106 + r, y], [112 + r, y]]);
  }
  p.endClip();
  if (level >= 6) {
    // epaulettes with a gold fringe
    p.fill(GD[1], [[12, 150], [18, 143], [38, 136], [42, 140], [28, 148], [14, 154]]);
    p.fill(GD[2], [[14, 149], [20, 143], [38, 137], [38, 139], [24, 146]]);
    p.line(GD[3], 1, [[20, 144], [34, 138.5]]);
    for (let i = 0; i < 7; i++) p.line(i % 2 ? GD[2] : GD[1], 1.5, [[13 + i * 2.6, 153 - i], [11.5 + i * 2.6, 164 - i * 0.8]]);
    p.fill(GD[0], [[112, 134], [134, 144], [140, 152], [136, 154], [122, 146], [110, 138]]);
    p.fill(GD[1], [[114, 134], [132, 143], [136, 149], [120, 141]]);
    for (let i = 0; i < 6; i++) p.line(i % 2 ? GD[1] : GD[0], 1.5, [[140 - i * 2.6, 154 - i * 1.6], [141.5 - i * 2.6, 164 - i * 1.3]]);
  }
  // neck, cravat
  p.fill(SK[1], [[62, 106], [92, 100], [94, 132], [62, 134]]);
  const cr: Stop[] = [[56, 124], [64, 128, 84, 128, 95, 119], [98, 130], [90, 136], [84, 138], [86, 158], [76, 163], [66, 158], [66, 138], [57, 134]];
  p.fill(LN[2], cr);
  p.clip(cr);
  p.fill(LN[3], [[56, 124], [74, 129], [76, 134], [58, 132]]);
  p.fill(LN[1], [[82, 128], [98, 118], [98, 140], [84, 140]]);
  p.fill(LN[0], [[64, 137], [88, 137], [86, 140], [66, 140]]);
  p.fill(LN[3], [[67, 142], [74, 142], [73, 158], [69, 156]]);
  p.line(LN[1], 1, [[77, 141], [76, 161]]);
  p.line(LN[1], 1, [[81, 141], [82, 158]]);
  p.line(LN[1], 1, [[60, 130], [76, 133], [94, 126]]);
  p.endClip();
  // collar
  p.fill(CT[3], [[48, 122], [56, 120], [62, 140], [52, 138], [46, 132]]);
  p.fill(CT[4], [[48, 122], [54, 121], [56, 130], [50, 131]]);
  p.fill(CT[1], [[96, 114], [106, 122], [108, 134], [94, 142], [92, 134]]);
  p.line(GD[1], 1.2, [[97, 115], [106, 123], [107, 133]]);
  p.line(GD[2], 1.2, [[48, 122], [46.5, 131]]);
  // face: three quarter to the left
  const face: Stop[] = [[46, 54], [44, 64], [44.5, 72], [42.5, 80], [45, 90], [46, 100], [50, 111, 57, 119, 66, 120], [76, 120, 88, 112, 94, 100], [98, 86], [98, 52]];
  p.fill(SK[3], face);
  p.clip(face);
  p.fill(SK[4], [[46, 54], [78, 54], [77, 72], [80, 82], [76, 90], [66, 94], [48, 92], [43, 80], [45, 70]]);
  p.fill(SK[5], [[50, 56], [66, 56], [64, 64], [52, 66]]);
  p.fill(SK[5], [[66, 81], [76, 81], [74, 87], [66, 88]]);
  p.fill(SK[2], [[88, 54], [100, 54], [98, 100], [84, 114], [86, 98], [90, 84]]);
  p.fill(SK[1], [[95, 60], [100, 54], [99, 96], [93, 100]]);
  p.fill(SK[2], [[44, 53], [98, 50], [98, 58], [80, 59], [46, 59]]);
  p.fill(SK[1], [[44, 50], [98, 48], [98, 55], [46, 56]]);
  p.fill(SK[2], [[44, 71], [50, 72], [48, 80], [43, 78]]);
  p.fill(SK[2], [[62, 71], [78, 70], [79, 79], [74, 81], [64, 80]]);
  p.endClip();
  // ear and side hair
  p.fill(SK[2], [[93, 74], [98, 72], [100, 78], [97, 88], [93, 87]]);
  p.box(SK[1], 96, 77, 1, 7);
  p.box(SK[4], 94, 74, 2, 2);
  p.fill(HR[1], [[88, 50], [104, 50], [108, 72], [108, 96], [102, 108], [98, 96], [98, 72], [92, 72], [90, 62]]);
  p.fill(HR[2], [[92, 52], [100, 54], [103, 72], [101, 92], [99, 74], [94, 66]]);
  p.line(HR[3], 1, [[96, 55], [101, 68], [102, 82]]);
  p.line(HR[0], 1, [[104, 60], [105, 80], [103, 100]]);
  p.oval(GD[1], 97, 91, 2, 2.4);
  p.oval(SK[1], 97, 90.6, 1, 1.2);
  // the eyes: one nearer to us, one turned away
  for (const [x, y, w, far] of [[46, 75, 8, true], [64, 75, 11, false]] as const) {
    p.fill('#f4efe4', [[x, y + 1], [x + 2, y - 1.5], [x + w - 2, y - 1.5], [x + w, y + 1.5], [x + w - 2, y + 3], [x + 2, y + 3]]);
    const ix = x + (far ? 1.5 : 2.5);
    p.box('#3f6b78', ix, y - 1, 4, 4);
    p.box('#14161c', ix + 1, y - 1, 2, 3);
    p.box('#ffffff', ix + 2, y - 1);
    p.line('#2a1713', 1.4, [[x - 0.5, y + 0.5], [x + 2, y - 2], [x + w - 2, y - 2], [x + w + 1, y + 1]]);
    p.line(SK[1], 1, [[x + 1, y + 4], [x + w - 1, y + 4]]);
    p.line(SK[2], 1, [[x + 2, y + 6.5], [x + w - 2, y + 6]]);
  }
  p.fill(HR[0], [[44.5, 69], [47, 66], [55, 68], [56, 71], [50, 70]]);
  p.fill(HR[0], [[62, 70], [66, 66.5], [76, 65], [82, 69], [76, 68.5], [66, 70]]);
  p.line(HR[2], 1, [[66, 67.5], [75, 66]]);
  p.line(SK[1], 1, [[81, 77], [84, 75]]);
  p.line(SK[1], 1, [[81, 79], [84, 81]]);
  // nose
  p.fill(SK[4], [[55, 69], [59, 69], [60, 82], [62, 90], [56, 93], [49, 91], [51, 86]]);
  p.fill(SK[5], [[55, 71], [57, 71], [56, 84], [53, 88], [51, 88]]);
  p.fill(SK[2], [[59, 70], [62, 74], [63, 84], [66, 90], [62, 94], [57, 94], [60, 90], [60, 82]]);
  p.box(SK[0], 52, 92, 3, 1);
  p.box(SK[0], 58, 93, 4, 1);
  p.line(SK[1], 1, [[65, 88], [66, 91], [64, 94]]);
  // cheek lines
  p.line(SK[2], 1, [[68, 92], [72, 97], [73, 103]]);
  // the beard comes with the years (level 5); before it a day's stubble and a moustache
  const beard: Stop[] = [[46.5, 99], [50, 96], [56, 95], [64, 95], [72, 98], [78, 100], [86, 96], [93, 86], [97, 88], [95, 102], [89, 114], [76, 123], [66, 125], [56, 121], [49, 111]];
  if (level >= 5) {
    p.fill(HR[1], beard);
    p.clip(beard);
    p.fill(HR[2], [[48, 99], [60, 97], [70, 102], [72, 116], [62, 122], [54, 117]]);
    p.fill(HR[0], [[80, 108], [96, 90], [96, 108], [78, 125], [66, 125]]);
    for (const [x, y, x2, y2] of [[55, 112, 57, 120], [60, 113, 61, 122], [65, 114, 65, 123], [70, 112, 72, 121], [76, 109, 79, 117], [83, 103, 86, 111], [89, 96, 91, 104], [51, 107, 53, 113]] as const) p.line(x < 70 ? HR[3] : HR[2], 1, [[x, y], [x2, y2]]);
    p.endClip();
  } else {
    p.clip(face);
    for (let y = 96; y < 121; y++) for (let x = 45; x < 98; x++) if ((x + y * 2) % 4 === 0 && y > 122 - (x - 45) * 0.2 - 22 && !(x > 66 && y < 100)) p.box(x < 76 ? SK[2] : SK[1], x, y);
    p.fill(SK[2], [[56, 112], [63, 111.5], [66, 113], [60, 114.5]]); // the chin
    p.endClip();
  }
  p.fill('#a85748', [[52, 104], [58, 102.5], [66, 104], [64, 107], [58, 108], [53, 107]]);
  p.line('#4a1d1c', 1.2, [[51, 104], [58, 105], [67, 104]]);
  p.box('#cf8068', 55, 106, 5, 1);
  p.fill(HR[1], [[47, 101], [52, 97], [57, 96], [63, 96], [70, 99], [75, 104], [68, 103], [58, 102], [51, 103]]);
  p.line(HR[3], 1, [[49, 101], [55, 98]]);
  p.line(HR[3], 1, [[60, 98], [69, 101]]);

  if (level >= 2) {
    // the first scar
    p.line(SK[5], 1, [[84, 84], [87, 92]]);
    p.line(SK[1], 1, [[85.5, 84], [88.5, 92]]);
  }
  // hat: a wide captain's hat, turned up at the side
  p.fill(NV[0], [[30, 48], [40, 40], [96, 36], [118, 42], [124, 50], [108, 58], [98, 54], [70, 52], [46, 57], [34, 56]]);
  const crown: Stop[] = [[44, 46], [42, 30, 46, 16, 58, 13], [72, 9, 90, 12, 97, 20], [104, 28, 104, 40, 102, 48]];
  p.fill(NV[1], crown);
  p.clip(crown);
  p.fill(NV[2], [[44, 46], [43, 26], [56, 14], [74, 12], [66, 28], [64, 46]]);
  p.fill(NV[3], [[50, 24], [58, 16], [68, 14], [60, 22], [54, 34]]);
  p.fill('#8b2a2a', [[40, 38], [70, 35], [106, 36], [106, 44], [70, 43], [40, 47]]);
  p.fill('#b8443a', [[40, 38], [66, 35.5], [66, 39], [40, 42]]);
  p.endClip();
  const brim: Stop[] = [[14, 38], [16, 46], [30, 54, 46, 54, 62, 50], [84, 46, 108, 50, 122, 56], [134, 60], [140, 54], [140, 42], [130, 46, 112, 44, 100, 41], [70, 38, 40, 48, 26, 42]];
  p.fill(NV[1], brim);
  p.clip(brim);
  p.fill(NV[2], [[14, 38], [26, 42], [40, 48], [70, 38], [76, 42], [50, 50], [30, 50]]);
  p.fill(NV[3], [[18, 41], [28, 45], [42, 48], [34, 49], [22, 47]]);
  p.endClip();
  if (level >= 7) {
    p.line(GD[1], 2.2, [[14, 39], [26, 43], [40, 49, 70, 39, 100, 42], [112, 45, 130, 47, 140, 43]]); // gold braid
    p.line(GD[2], 1.2, [[15, 39], [26, 42.5], [40, 48.5, 66, 39.5, 90, 41]]);
    p.line(GD[3], 1, [[22, 41], [30, 44]]);
  } else p.line(NV[3], 1, [[15, 39], [26, 43], [40, 49, 70, 39, 100, 42], [112, 45, 130, 47, 140, 43]]);

  if (level >= 3) {
    const f: Stop[] = [[92, 38], [100, 22, 112, 10, 134, 6], [142, 8], [138, 16], [144, 18], [134, 24], [138, 28], [124, 31], [126, 35], [108, 38], [98, 42]];
    p.fill(LN[2], f);
    p.clip(f);
    p.fill(LN[3], [[94, 34], [104, 20], [122, 9], [138, 7], [116, 20], [102, 34]]);
    p.fill(LN[1], [[100, 42], [112, 30], [130, 22], [144, 18], [140, 32], [118, 40]]);
    p.endClip();
    p.line(LN[0], 1, [[95, 39], [106, 26, 118, 16, 134, 10]]);
    for (const [x, y, x2, y2] of [[112, 20, 116, 30], [120, 15, 126, 24], [105, 27, 109, 36]] as const) p.line(LN[1], 1, [[x, y], [x2, y2]]);
  }
  p.oval(level >= 3 ? GD[1] : HR[2], 95, 40, 4);
  p.oval(level >= 3 ? GD[2] : HR[3], 94.5, 39.5, 2.8);
  if (level >= 3) p.box(GD[3], 93, 38, 2, 2);
  if (level >= 9) {
    // a star of honour on his chest
    for (const [x, y] of [[0, -7], [7, 0], [0, 7], [-7, 0], [4.5, -4.5], [4.5, 4.5], [-4.5, 4.5], [-4.5, -4.5]] as const) p.line(GD[3], 1.6, [[31, 170], [31 + x, 170 + y]]);
    p.oval(GD[1], 31, 170, 3.6);
    p.oval('#a03430', 31, 170, 2.2);
  }

}

/** The cabin: planks, beams, the stern window with the evening sea. */
function paintCabin(p: PixelPaint): void {
  const { w, h } = p;
  const rnd = grain(4);
  p.box(WD[2], 0, 0, w, h);
  for (let y = 0; y < h; y += 13) {
    p.box(WD[1], 0, y, w, 1);
    p.box(WD[3], 0, y + 1, w, 1);
  }
  for (let i = 0; i < h * 0.35; i++) p.box(WD[1], rnd(w), rnd(h), 4 + rnd(10), 1);
  const x0 = 10;
  const y0 = 20;
  const ww = 78;
  const hh = 84;
  p.box(WD[0], x0 - 5, y0 - 5, ww + 10, hh + 10);
  p.box(WD[3], x0 - 4, y0 - 4, ww + 8, hh + 8);
  p.box(WD[4], x0 - 4, y0 - 4, ww + 8, 1);
  const sky = ['#4f7fae', '#6d9ec2', '#94bdd0', '#c4d6cf', '#f0d9a8', '#f4c083'];
  for (let y = 0; y < hh; y++) for (let x = 0; x < ww; x++) p.box(y < 52 ? dithered(sky, (y / 52) * 5, x, y) : dithered(['#3f8ba0', '#2f7590', '#235f7c', '#1b4c68'], ((y - 52) / 32) * 3, x, y), x0 + x, y0 + y);
  for (let i = 0; i < 46; i++) {
    const y = 53 + rnd(hh - 53);
    p.box(y < 66 ? '#7fc0c4' : '#4f97a8', x0 + rnd(ww - 6), y0 + y, 2 + rnd(4), 1);
  }
  p.oval('#fff3c4', x0 + 22, y0 + 40, 6);
  for (let y = 53; y < 72; y += 2) p.box('#ffe6a4', x0 + 22 - (y % 5), y0 + y, 5 + (y % 4), 1);
  for (const [cx, cy] of [[52, 14], [16, 20], [66, 27]] as const) {
    p.oval('#eef2ea', x0 + cx, y0 + cy, 9, 2.5);
    p.oval('#ffffff', x0 + cx - 2, y0 + cy - 2, 5, 2.5);
  }
  for (const x of [25, 52]) {
    p.box(WD[0], x0 + x - 1, y0, 4, hh);
    p.box(WD[3], x0 + x, y0, 2, hh);
  }
  for (const y of [27, 55]) {
    p.box(WD[0], x0, y0 + y - 1, ww, 4);
    p.box(WD[3], x0, y0 + y, ww, 2);
  }
  p.box(WD[0], 0, 0, w, 9);
  p.box(WD[3], 0, 0, w, 6);
  p.box(WD[4], 0, 0, w, 1);
}

/** A cutlass across (cx, cy); `s`: 1 the point to the right, -1 to the left. */
function cutlass(p: PixelPaint, cx: number, cy: number, s: 1 | -1): void {
  p.line('#5f6a78', 3, [[cx - s * 15, cy + 17], [cx - s * 2, cy + 4, cx + s * 10, cy - 10, cx + s * 13, cy - 22]]);
  p.line('#dfe6ea', 1.2, [[cx - s * 15, cy + 16], [cx - s * 2, cy + 3, cx + s * 9, cy - 10, cx + s * 12.5, cy - 21]]);
  p.line(GD[2], 2.4, [[cx - s * 18, cy + 12], [cx - s * 11, cy + 20]]);
  p.line(HR[3], 3, [[cx - s * 16, cy + 18], [cx - s * 20, cy + 23]]);
}

function pistol(p: PixelPaint, x: number, y: number): void {
  p.line(INK, 5, [[x, y + 1], [x + 22, y - 3]]);
  p.line('#8f9aa6', 2.4, [[x, y + 0.5], [x + 21, y - 3.5]]);
  p.line(WD[0], 6, [[x + 18, y - 2], [x + 27, y + 1], [x + 30, y + 9]]);
  p.line(WD[4], 3, [[x + 18, y - 2], [x + 27, y + 1], [x + 30, y + 9]]);
  p.oval(GD[2], x + 30, y + 10, 2);
  p.line(GD[1], 1, [[x + 17, y + 1], [x + 19, y + 5], [x + 23, y + 3]]);
}

/** What he knows, to be seen on the wall. */
function paintWall(p: PixelPaint, points: Record<CaptainSkill, number>): void {
  const low = p.h - TABLE_H; // the things beside his head stand with him
  if (points.combat >= 3) cutlass(p, 134, 44, -1);
  if (points.combat >= 1) cutlass(p, 134, 44, 1);
  if (points.combat >= 5) {
    p.oval(INK, 134, 46, 11);
    p.oval(GD[1], 134, 46, 10);
    p.oval(RED[2], 134, 46, 8);
    p.oval(RED[3], 133, 45, 6);
    p.oval(GD[3], 133, 45, 2.6);
  }
  if (points.combat >= 2) pistol(p, 6, low - 96);
  if (points.combat >= 4) pistol(p, 6, low - 76);
  if (points.navigation >= 1) {
    // a chart on the wall, over the shelf
    const y = low - 118;
    p.box(INK, 127, y - 1, 38, 28);
    p.box('#e8d8a8', 128, y, 36, 26);
    p.fill('#a9b98a', [[131, y + 6], [140, y + 3], [146, y + 8], [139, y + 13], [133, y + 11]]);
    p.fill('#a9b98a', [[148, y + 15], [160, y + 13], [161, y + 20], [151, y + 22]]);
    p.line('#a03430', 1, [[142, y + 11], [146, y + 14], [150, y + 12], [156, y + 17]]);
    p.box('#a03430', 156, y + 16, 2, 2);
    p.box('#cbb681', 128, y + 25, 36, 1);
  }
  if (points.surgeon >= 1) {
    const y = low - 62;
    p.box(INK, 125, y, 43, 5);
    p.box(WD[4], 125, y + 1, 43, 2);
    p.box(INK, 127, y - 15, 21, 15);
    p.box('#8b2a2a', 128, y - 14, 19, 14);
    p.box('#b8443a', 128, y - 14, 19, 3);
    p.box(LN[3], 136, y - 10, 3, 9);
    p.box(LN[3], 133, y - 7, 9, 3);
    for (let i = 0; i < Math.min(4, points.surgeon - 1); i++) {
      const x = 150 + i * 4.5;
      p.box(INK, x - 1, y - 9, 5, 9);
      p.box(['#5f9a6a', '#5a95bd', '#b0762a', '#8a5a9a'][i]!, x, y - 8, 3, 8);
      p.box('#ffffff', x, y - 7, 1, 3);
      p.box('#d8c39c', x, y - 11, 3, 2);
    }
  }
}

/** The table in front of him. */
function paintTable(p: PixelPaint, points: Record<CaptainSkill, number>): void {
  const y0 = p.h - TABLE_H;
  p.box(INK, 0, y0 - 1, p.w, 1);
  p.box('#8a5a34', 0, y0, p.w, TABLE_H);
  p.box('#b37a48', 0, y0, p.w, 2);
  const rnd = grain(9);
  for (let i = 0; i < 40; i++) p.box(i % 3 ? '#7a4c2a' : '#99673d', rnd(p.w), y0 + 3 + rnd(TABLE_H - 3), 6 + rnd(16), 1);
  const things = new PixelPaint(p.w, p.h);
  if (points.navigation >= 4) {
    things.box(WD[3], 10, y0 + 12, 16, 3);
    things.box(GD[1], 17, y0 + 7, 2, 6);
    things.oval('#3f8ba0', 18, y0 - 6, 14);
    things.oval('#6fb3b4', 15, y0 - 10, 8);
    things.fill('#7f9a5c', [[8, y0 - 8], [14, y0 - 15], [19, y0 - 10], [14, y0 - 3]]);
    things.fill('#647d48', [[20, y0 - 4], [28, y0 - 6], [27, y0 + 2], [21, y0 + 4]]);
    things.line(GD[2], 1.4, [[3, y0 - 4], [10, y0 + 1, 26, y0 - 3, 33, y0 - 9]]);
  }
  if (points.navigation >= 2) {
    things.line(GD[0], 7, [[42, y0 + 24], [54, y0 + 20]]);
    things.line(WD[2], 6, [[52, y0 + 21], [66, y0 + 16]]);
    things.line(GD[1], 5, [[66, y0 + 16], [76, y0 + 12.5]]);
    things.line(GD[3], 1, [[42, y0 + 21.5], [76, y0 + 10]]);
  }
  if (points.navigation >= 3) {
    things.oval(GD[1], 90, y0 + 21, 8, 6);
    things.oval(LN[3], 90, y0 + 20.5, 6, 4.4);
    things.line('#a03430', 1.2, [[90, y0 + 20], [94, y0 + 18]]);
    things.line(NV[2], 1.2, [[90, y0 + 20], [86, y0 + 22]]);
  }
  if (points.navigation >= 5) {
    // an astrolabe
    things.oval(GD[1], 25, y0 + 23, 8);
    things.oval('#8a5a34', 25, y0 + 23, 5.5);
    things.line(GD[2], 1.6, [[19, y0 + 27], [31, y0 + 19]]);
    things.line(GD[2], 1.2, [[25, y0 + 16], [25, y0 + 30]]);
  }
  for (let i = 0; i < points.trade * 2; i++) {
    const row = i % 2;
    const x = 106 + Math.floor(i / 2) * 11 + row * 5;
    const tall = 2 + Math.floor((points.trade * 2 - i) * 0.9);
    for (let k = 0; k < tall; k++) {
      things.box(GD[k % 2 ? 1 : 2], x, y0 + 16 + row * 9 - k * 2, 9, 2);
      things.box(GD[0], x + 7, y0 + 16 + row * 9 - k * 2, 2, 2);
    }
    things.box(GD[3], x + 1, y0 + 16 + row * 9 - tall * 2 + 2, 6, 1);
  }
  things.outline(INK);
  p.lay(things);
}

export function captainPicture(points: Record<CaptainSkill, number>, level: number, h: number = CABIN_H): LevelsPicture {
  const p = new PixelPaint(CABIN_W, h);
  paintCabin(p);
  paintWall(p, points);
  const man = new PixelPaint(CABIN_W, h);
  man.shift((CABIN_W - MAN_W) / 2, h - MAN_H - 10);
  paintMan(man, level);
  man.outline(INK);
  p.lay(man);
  paintTable(p, points);
  return { width: CABIN_W, height: h, rgba: p.rgba, keep: 'bottom' };
}
