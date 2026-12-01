import type Phaser from 'phaser';
import { hash01 } from '../view/mapDetail';

// 3m: the Christmas island. For the holidays one northern island (view/season.ts SNOW_ISLAND) is drawn
// under snow: white and blue-white ground, firs and pines with snow on them, frozen lakes, ice and
// penguins on the northern shore. Look only: the land for collisions is still the polygon.

export const WINTER = {
  snow: 0xf2f7fb,
  grass: 0xe3eef7, // the layer under the trees: blue-white
  trees: 0xd3e3f0,
  hills: 0xbdd2e4,
  shade: 0xa9c3da,
  iceLake: 0x9fd2f0,
  iceLakeLight: 0xd6eefc,
  floe: 0xe8f4fc,
  floeEdge: 0x8fbfe0,
  fir: 0x1f5a34,
  firLight: 0x2f7a46,
  trunk: 0x5b3d1d,
} as const;

export const WINTER_LAYER_COLOUR: Record<string, number> = { grass: WINTER.grass, trees: WINTER.trees, hills: WINTER.hills };

type G = Phaser.GameObjects.Graphics;
type Spot = 'tree' | 'bush' | 'palm' | 'cactus' | 'baycedar' | 'lignum' | 'peak' | 'grass' | 'rock';

/** A fir or pine from the side: tiers of green with a white cap on each. */
function conifer(g: G, px: number, py: number, size: number, tall: boolean): void {
  const tiers = tall ? 4 : 3;
  const w = (tall ? 3.4 : 4.4) * size;
  const h = (tall ? 3.6 : 3.8) * size;
  g.fillStyle(0x000000, 0.2).fillEllipse(px + 1.5, py + 0.5, w * 2.2, w * 0.7);
  g.fillStyle(WINTER.trunk, 1).fillRect(px - 0.8, py - h * 0.9, 1.6, h * 0.9);
  for (let t = 0; t < tiers; t++) {
    const base = py - h * 0.7 - t * h * 0.78;
    const half = w * (1 - t / (tiers + 0.6));
    g.fillStyle(t % 2 === 0 ? WINTER.fir : WINTER.firLight, 1).fillTriangle(px - half, base, px + half, base, px, base - h * 1.1);
    g.fillStyle(0xffffff, 1).fillTriangle(px - half * 0.62, base - h * 0.42, px + half * 0.62, base - h * 0.42, px, base - h * 1.1);
  }
}

/** One thing growing or lying in the snow: replaces the tropical picture of `what`. */
export function drawWinterSpot(g: G, what: Spot, px: number, py: number, size: number, gx: number, gy: number): void {
  const shade = (w: number): void => {
    g.fillStyle(0x000000, 0.18).fillEllipse(px + 1.5, py + 0.5, w, w * 0.35);
  };
  if (what === 'tree' || what === 'palm' || what === 'baycedar' || what === 'lignum') {
    conifer(g, px, py, size, what === 'palm' || hash01(gx, gy, 9) > 0.6);
  } else if (what === 'bush' || what === 'cactus') {
    shade(7 * size);
    g.fillStyle(WINTER.fir, 1).fillCircle(px, py - 1.6 * size, 2.6 * size);
    g.fillStyle(0xffffff, 1).fillCircle(px - 0.3 * size, py - 2.4 * size, 2 * size);
  } else if (what === 'peak') {
    const h = (9 + 8 * hash01(gx, gy, 6)) * size;
    const w = h * 0.9;
    g.fillStyle(0x7c92a8, 1).fillTriangle(px, py - h, px, py + h * 0.35, px + w, py + h * 0.35);
    g.fillStyle(0xe6f0f8, 1).fillTriangle(px, py - h, px, py + h * 0.35, px - w, py + h * 0.35);
    g.fillStyle(0xffffff, 1).fillTriangle(px - w * 0.3, py - h * 0.62, px + w * 0.3, py - h * 0.62, px, py - h);
  } else if (what === 'grass') {
    g.fillStyle(0xffffff, 1).fillRect(px, py, 2, 2);
  } else {
    g.fillStyle(0x6f7f8c, 1).fillRect(px - 2 * size + 1, py - 1.5 * size + 1, 4 * size, 3 * size);
    g.fillStyle(0x95a5b2, 1).fillRect(px - 2 * size, py - 1.5 * size, 4 * size, 3 * size);
    g.fillStyle(0xffffff, 1).fillRect(px - 2 * size, py - 1.5 * size, 4 * size, 1.2 * size);
  }
}

/** A frozen lake: an ellipse of blue ice with a pale rim of snow-ice and a few shine streaks. */
export function drawFrozenLake(g: G, px: number, py: number, rx: number, ry: number): void {
  g.fillStyle(WINTER.floeEdge, 1).fillEllipse(px, py, rx * 2 + 3, ry * 2 + 3);
  g.fillStyle(WINTER.iceLake, 1).fillEllipse(px, py, rx * 2, ry * 2);
  g.fillStyle(0x7fc0e8, 1).fillEllipse(px + rx * 0.2, py + ry * 0.25, rx * 1.2, ry * 0.9);
  g.fillStyle(WINTER.iceLakeLight, 1).fillEllipse(px - rx * 0.35, py - ry * 0.3, rx * 0.7, ry * 0.3);
  g.fillStyle(0xffffff, 0.9).fillRect(px - rx * 0.1, py + ry * 0.1, rx * 0.4, 1).fillRect(px + rx * 0.2, py - ry * 0.2, rx * 0.25, 1);
}

/** A snow mountain from the side, `h` px high: a lit west face and a shaded east face, a white cap and a rocky foot. */
export function drawPeak(g: G, px: number, py: number, h: number): void {
  const w = h * 0.8;
  g.fillStyle(0x000000, 0.18).fillTriangle(px, py - h * 0.2, px + w * 1.5, py + h * 0.25, px - w * 0.2, py + h * 0.25);
  g.fillStyle(0x6b829a, 1).fillTriangle(px, py - h, px, py + h * 0.3, px + w, py + h * 0.3); // shade (east)
  g.fillStyle(0xdbe8f3, 1).fillTriangle(px, py - h, px, py + h * 0.3, px - w, py + h * 0.3); // light (west)
  g.fillStyle(0xffffff, 1).fillTriangle(px - w * 0.42, py - h * 0.5, px, py - h * 0.62, px, py - h).fillTriangle(px, py - h, px, py - h * 0.62, px + w * 0.12, py - h * 0.8);
  g.fillStyle(0x4f657b, 1).fillTriangle(px + w * 0.05, py - h * 0.55, px + w * 0.5, py - h * 0.1, px + w * 0.1, py - h * 0.1); // a dark rib
  g.fillStyle(0x7d93a8, 1).fillRect(px - w * 0.5, py + h * 0.18, w * 0.9, h * 0.12); // rocky foot
}

/**
 * A penguin seen from the front, 7 x 11 pixels: black head and back, white belly and cheeks, an orange beak and feet,
 * flippers held out. Still pictures, standing about on the snow.
 */
export function drawPenguin(g: G, px: number, py: number, faceRight: boolean): void {
  g.fillStyle(0x000000, 0.2).fillEllipse(px + 1, py + 0.5, 8, 2);
  g.fillStyle(0xf09a1c, 1).fillRect(px - 2.5, py - 1, 2, 1.5).fillRect(px + 0.5, py - 1, 2, 1.5); // feet
  g.fillStyle(0x111820, 1).fillRect(px - 3, py - 8, 6, 7).fillRect(px - 2, py - 10, 4, 2.5); // back, head
  g.fillStyle(0x111820, 1).fillRect(px - 4.5, py - 7, 1.5, 4).fillRect(px + 3, py - 7, 1.5, 4); // flippers
  g.fillStyle(0xffffff, 1).fillRect(px - 2, py - 7, 4, 6); // belly
  g.fillStyle(0xffffff, 1).fillRect(px - 1.5, py - 9, 3, 1.5); // face patch
  g.fillStyle(0x111820, 1).fillRect(faceRight ? px : px - 1, py - 8.5, 1, 1); // eye
  g.fillStyle(0xf09a1c, 1).fillRect(faceRight ? px + 0.5 : px - 2, py - 7.7, 1.5, 1); // beak
}

/** Ice along a stretch of the shore: a pale band on the water side and a few floes. */
export function drawIceEdge(g: G, ax: number, ay: number, bx: number, by: number, salt: number): void {
  g.lineStyle(5, WINTER.floeEdge, 0.9).lineBetween(ax, ay, bx, by);
  g.lineStyle(3, WINTER.floe, 1).lineBetween(ax, ay, bx, by);
  const len = Math.hypot(bx - ax, by - ay);
  const n = Math.max(1, Math.round(len / 14));
  for (let k = 0; k < n; k++) {
    const t = (k + hash01(salt, k, 1)) / n;
    const fx = ax + (bx - ax) * t + (hash01(salt, k, 2) - 0.5) * 10;
    const fy = ay + (by - ay) * t + (hash01(salt, k, 3) - 0.5) * 10;
    const w = 4 + 6 * hash01(salt, k, 4);
    g.fillStyle(WINTER.floeEdge, 1).fillRect(fx - w / 2, fy - 1.5, w + 1, 4);
    g.fillStyle(WINTER.floe, 1).fillRect(fx - w / 2, fy - 2, w, 3.4);
  }
}
