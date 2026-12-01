import Phaser from 'phaser';
import type { Rect } from '../view/hudLayout';
import { XMAS_COLOURS, lightOn, perimeterPoints, xmasHash } from '../view/season';

/** The picture of the wreath (9 x 9 pixels, one letter = one pixel); ShipBars puts it beside the flag. */
const WREATH = [
  '..GGGGG..',
  '.GGGGGGG.',
  'GGGR.GGGG',
  'GGG...GGG',
  'GGR...GGG',
  'GGG...RGG',
  'GGGG.GGGG',
  '.GGGGGGR.',
  '..RRRR...',
];
const WREATH_COLOURS: Record<string, number> = { G: 0x2f8f3a, R: 0xd8232a };
export const WREATH_KEY = 'xmas-wreath';

export function makeWreathTexture(scene: Phaser.Scene): void {
  if (scene.textures.exists(WREATH_KEY)) return;
  const g = scene.make.graphics({}, false);
  WREATH.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = WREATH_COLOURS[row[x] ?? '.'];
      if (c !== undefined) g.fillStyle(c, 1).fillRect(x, y, 1, 1);
    }
  });
  g.generateTexture(WREATH_KEY, 9, 9);
  g.destroy();
}

/**
 * The Christmas skin (3l): snow and baubles on the panels and the chart frame, a garland of twinkling
 * lights round the PAUSED and ARENA RESULTS windows, snow on a few ships. Look only. The scene calls
 * `frame` every frame with whatever is open; `enabled` follows the date and the Tuning switch.
 */
export class Christmas {
  private readonly hud: Phaser.GameObjects.Graphics;
  private readonly top: Phaser.GameObjects.Graphics;
  private readonly world: Phaser.GameObjects.Graphics;
  enabled = false;

  constructor(scene: Phaser.Scene) {
    makeWreathTexture(scene);
    // Over the panels (depth 100-103) and under the pause window (140); the garland above the window.
    this.hud = scene.add.graphics().setScrollFactor(0).setDepth(104);
    this.top = scene.add.graphics().setScrollFactor(0).setDepth(143);
    this.world = scene.add.graphics().setDepth(2.4);
  }

  /** `panels`: the plates of the HUD (cover alpha already applied by the caller); `chart`: the open chart's paper. */
  frame(seconds: number, panels: readonly Rect[], chart: Rect | null, garland: Rect | null): void {
    this.hud.clear();
    this.top.clear();
    if (!this.enabled) return;
    let k = 0;
    for (const r of panels) this.snowCap(this.hud, r, (k += 1), seconds);
    if (chart) this.snowCap(this.hud, chart, 9, seconds);
    if (garland) this.lights(this.top, garland, seconds);
  }

  /** Snow along the top edge (drifts of different height), a few flakes, and baubles hanging at the corners. */
  private snowCap(g: Phaser.GameObjects.Graphics, r: Rect, salt: number, seconds: number): void {
    g.fillStyle(0xffffff, 0.95);
    for (let x = 0; x < r.w; x += 2) {
      const h = 1 + (xmasHash(salt, x >> 1) % 4); // 1..4 pixels
      g.fillRect(Math.round(r.x + x), Math.round(r.y - h + 1), 2, h);
    }
    // A few flakes drifting down through the panel's top strip.
    for (let i = 0; i < 6; i++) {
      const fx = r.x + (xmasHash(salt, 100 + i) % Math.max(1, Math.round(r.w)));
      const fall = (seconds * (6 + (i % 3) * 3) + xmasHash(salt, 200 + i) % 40) % 24;
      g.fillStyle(0xffffff, 0.85 * (1 - fall / 24));
      g.fillRect(Math.round(fx), Math.round(r.y + fall), 1, 1);
    }
    // Baubles: a string of the colours on a thread, hanging from the top corners.
    const spots = [r.x + 6, r.x + r.w - 7, r.x + Math.round(r.w / 2)];
    spots.forEach((bx, j) => {
      const drop = 5 + ((salt + j) % 3) * 2;
      const colour = XMAS_COLOURS[(salt * 2 + j) % XMAS_COLOURS.length] ?? 0xff4d4d;
      g.lineStyle(1, 0xdddddd, 0.8).lineBetween(bx, r.y - 1, bx, r.y + drop);
      g.fillStyle(colour, 1).fillRect(bx - 2, r.y + drop, 4, 4);
      g.fillStyle(0xffffff, 0.8).fillRect(bx - 2, r.y + drop, 1, 1);
    });
  }

  /** A garland of lights round a window: a wire with bulbs that twinkle. */
  private lights(g: Phaser.GameObjects.Graphics, r: Rect, seconds: number): void {
    g.lineStyle(1, 0x2f6f3a, 0.9).strokeRect(r.x - 2.5, r.y - 2.5, r.w + 5, r.h + 5);
    const count = Math.max(8, Math.round((2 * (r.w + r.h)) / 14));
    perimeterPoints(r.w + 5, r.h + 5, count).forEach((p, i) => {
      const on = lightOn(i, seconds);
      const colour = XMAS_COLOURS[i % XMAS_COLOURS.length] ?? 0xffffff;
      const x = Math.round(r.x - 2 + p.x);
      const y = Math.round(r.y - 2 + p.y);
      if (on) g.fillStyle(colour, 0.3).fillRect(x - 2, y - 2, 5, 5);
      g.fillStyle(colour, on ? 1 : 0.35).fillRect(x - 1, y - 1, 3, 3);
    });
  }

  /** Snow on the chosen ships: a few white pixels on the deck and hull, turning with the ship. */
  ships(poses: readonly ({ x: number; y: number; headingRad: number } | undefined)[], lengths: readonly number[], chosen: (i: number) => boolean, s: number): void {
    const g = this.world;
    g.clear();
    if (!this.enabled) return;
    poses.forEach((pose, i) => {
      if (!pose || !chosen(i)) return;
      const len = lengths[i] ?? 20;
      const cos = Math.cos(pose.headingRad);
      const sin = Math.sin(pose.headingRad);
      g.fillStyle(0xffffff, 0.9);
      for (let k = 0; k < 9; k++) {
        const along = ((k / 8) - 0.5) * len * 0.8;
        const side = ((xmasHash(i, k) % 5) - 2) * 0.6; // metres
        const px = pose.x + along * cos - side * sin;
        const py = pose.y + along * sin + side * cos;
        g.fillRect(Math.round(px * s), Math.round(py * s), Math.max(1, Math.round(s * 0.8)), 1);
      }
    });
  }
}
