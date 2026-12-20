// GN-2d (your wish 20 Dec): the reward of a job on the quest board, as a little pixel picture: a pile of gold doubloons (the more gold,
// the bigger the pile) and, beside it, what lies on the tavern table: a lit candle and a mug of beer in the evening and at night, a glass
// of wine and a ham by day. Pure: it returns the pixels (RGBA) for a canvas; the port card paints them.

export interface RewardPicture {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

type Rgb = readonly [number, number, number];

const GOLD: Rgb = [232, 186, 58];
const GOLD_LIGHT: Rgb = [255, 232, 140];
const GOLD_DARK: Rgb = [150, 102, 24];
const RIM: Rgb = [92, 58, 14];

/** How many coins a pay of `gold` makes (3 .. 45). */
export function coinsFor(gold: number): number {
  return Math.max(3, Math.min(45, Math.round((Number.isFinite(gold) ? gold : 0) / 25)));
}

/** The picture: `props` false gives the pile alone (the small icon of a row of the board). */
export function rewardPicture(gold: number, dark: number, props = true): RewardPicture {
  const width = props ? 72 : 30;
  const height = props ? 44 : 22;
  const rgba = new Uint8ClampedArray(width * height * 4);
  const put = (x: number, y: number, c: Rgb, a = 255): void => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const i = (Math.round(y) * width + Math.round(x)) * 4;
    rgba[i] = c[0];
    rgba[i + 1] = c[1];
    rgba[i + 2] = c[2];
    rgba[i + 3] = a;
  };
  const rect = (x: number, y: number, w: number, h: number, c: Rgb): void => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, c);
  };
  // One doubloon seen a little from above: a flat oval 5 x 3 with a dark rim, a light top and a dark edge below.
  const coin = (cx: number, cy: number): void => {
    for (let i = -2; i <= 2; i++) put(cx + i, cy, GOLD);
    for (let i = -1; i <= 1; i++) put(cx + i, cy - 1, GOLD_LIGHT);
    for (let i = -1; i <= 1; i++) put(cx + i, cy + 1, GOLD_DARK);
    put(cx - 2, cy - 1, RIM);
    put(cx + 2, cy - 1, RIM);
    put(cx - 2, cy + 1, RIM);
    put(cx + 2, cy + 1, RIM);
    for (let i = -1; i <= 1; i++) put(cx + i, cy - 2, RIM);
    for (let i = -1; i <= 1; i++) put(cx + i, cy + 2, RIM);
  };
  // The pile: rows from the bottom, each row a coin shorter, a fixed little shuffle so it looks heaped and not stacked.
  const n = coinsFor(gold);
  const base = props ? 18 : 14;
  const groundY = height - 4;
  let left = n;
  let row = 0;
  let perRow = Math.max(2, Math.min(9, Math.ceil(Math.sqrt(n * 2))));
  while (left > 0 && row < 12) {
    const k = Math.min(left, perRow);
    for (let c = 0; c < k; c++) {
      const jitter = ((c * 7 + row * 3) % 3) - 1;
      const x = base - ((k - 1) * 4) / 2 + c * 4 + (row % 2) * 2 + jitter * 0.5;
      coin(x, groundY - row * 2 - (c % 2));
    }
    left -= k;
    row++;
    perRow = Math.max(1, perRow - 1);
  }
  if (props) {
    const night = dark >= 0.5;
    if (night) {
      // a candle in a brass holder, its flame and glow
      const cx = 44;
      for (let r = 7; r >= 1; r--) for (let a = 0; a < 40; a++) {
        const t = (a / 40) * Math.PI * 2;
        put(cx + Math.cos(t) * r, 12 + Math.sin(t) * r, [255, 200, 90], Math.round(40 - r * 4));
      }
      rect(cx - 1, 14, 3, 22, [236, 228, 206]);
      rect(cx + 1, 14, 1, 22, [196, 186, 160]);
      put(cx, 13, [60, 40, 30]);
      rect(cx, 9, 1, 4, [255, 214, 90]);
      put(cx, 8, [255, 250, 210]);
      put(cx - 1, 11, [255, 140, 40]);
      put(cx + 1, 11, [255, 140, 40]);
      rect(cx - 4, 36, 9, 2, [176, 132, 50]);
      rect(cx - 3, 38, 7, 1, [120, 86, 30]);
      // a mug of beer: pewter body, amber window, foam, handle
      const mx = 54;
      rect(mx, 24, 10, 15, [128, 132, 140]);
      rect(mx + 1, 25, 8, 13, [204, 140, 40]);
      rect(mx + 1, 25, 2, 13, [232, 176, 70]);
      rect(mx - 1, 20, 12, 4, [250, 246, 230]);
      put(mx + 2, 19, [250, 246, 230]);
      put(mx + 6, 19, [250, 246, 230]);
      rect(mx + 10, 27, 3, 1, [100, 104, 112]);
      rect(mx + 12, 27, 1, 8, [100, 104, 112]);
      rect(mx + 10, 34, 3, 1, [100, 104, 112]);
    } else {
      // a glass of red wine
      const gx = 44;
      rect(gx - 3, 14, 7, 1, [210, 230, 240]);
      for (let j = 0; j < 7; j++) {
        const w = j < 5 ? 7 : 5 - (j - 5) * 2;
        rect(gx - Math.floor(w / 2), 15 + j, w, 1, j < 2 ? [210, 230, 240] : [150, 20, 40]);
      }
      put(gx - 2, 17, [230, 120, 140]);
      rect(gx, 22, 1, 9, [200, 220, 232]);
      rect(gx - 3, 31, 7, 1, [200, 220, 232]);
      // a ham: a pink round with a darker rind and a white bone
      const hx = 60;
      const hy = 32;
      for (let j = -6; j <= 6; j++) for (let i = -8; i <= 8; i++) {
        const d = (i * i) / 64 + (j * j) / 36;
        if (d <= 1) put(hx + i, hy + j, d > 0.72 ? [150, 66, 40] : d > 0.4 ? [222, 120, 110] : [244, 164, 150]);
      }
      // the bone comes out of the narrow end, up and to the right, with a knob
      for (let t = 0; t < 6; t++) {
        put(hx + 6 + t, hy - 3 - t, [246, 240, 222]);
        put(hx + 7 + t, hy - 3 - t, [214, 206, 186]);
      }
      rect(hx + 12, hy - 10, 3, 2, [246, 240, 222]);
      rect(hx + 11, hy - 11, 2, 1, [246, 240, 222]);
    }
  }
  return { width, height, rgba };
}
