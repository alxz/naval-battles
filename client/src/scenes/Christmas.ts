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

/** A Santa hat (9 x 7 pixels): the mark of a decorated ship in the lists and beside the flag. */
const HAT = [
  '......WW.',
  '.....RRW.',
  '...RRRR..',
  '..RRRRR..',
  '.RRRRRR..',
  'WWWWWWWW.',
  'WWWWWWWW.',
];
const HAT_COLOURS: Record<string, number> = { R: 0xd8232a, W: 0xffffff };
export const HAT_KEY = 'xmas-hat';
export const HAT_ROWS = HAT;
export const HAT_PALETTE = HAT_COLOURS;


export function makeWreathTexture(scene: Phaser.Scene): void {
  if (!scene.textures.exists(HAT_KEY)) {
    const h = scene.make.graphics({}, false);
    HAT.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const c = HAT_COLOURS[row[x] ?? '.'];
        if (c !== undefined) h.fillStyle(c, 1).fillRect(x, y, 1, 1);
      }
    });
    h.generateTexture(HAT_KEY, 9, 7);
    h.destroy();
  }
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
  private readonly snow: Phaser.GameObjects.Image[] = []; // the white layers over the chosen ships
  private readonly scene: Phaser.Scene;
  enabled = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    makeWreathTexture(scene);
    // Over the panels (depth 100-103) and under the pause window (140); the garland above the window.
    this.hud = scene.add.graphics().setScrollFactor(0).setDepth(104);
    this.top = scene.add.graphics().setScrollFactor(0).setDepth(143);
    this.world = scene.add.graphics().setDepth(2.4);
    for (let i = 0; i < 8; i++) this.snow.push(scene.add.image(0, 0, HAT_KEY).setDepth(2.02).setVisible(false));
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

  /**
   * Snow along the top edge, a few flakes, and on the snow: round baubles (6 to 12 pixels, a few bigger), now and then
   * a sprig of fir. Everything lies on the top edge, above the plate, so no number or label is covered.
   */
  private snowCap(g: Phaser.GameObjects.Graphics, r: Rect, salt: number, seconds: number): void {
    g.fillStyle(0xffffff, 0.95);
    for (let x = 0; x < r.w; x += 2) {
      const h = 1 + (xmasHash(salt, x >> 1) % 4); // 1..4 pixels
      g.fillRect(Math.round(r.x + x), Math.round(r.y - h + 1), 2, h);
    }
    // A few flakes drifting down through the panel's top strip.
    for (let i = 0; i < 6; i++) {
      const fx = r.x + (xmasHash(salt, 100 + i) % Math.max(1, Math.round(r.w)));
      const fall = (seconds * (6 + (i % 3) * 3) + (xmasHash(salt, 200 + i) % 40)) % 24;
      g.fillStyle(0xffffff, 0.85 * (1 - fall / 24));
      g.fillRect(Math.round(fx), Math.round(r.y + fall), 1, 1);
    }
    // Fir sprigs first (the baubles lie on them).
    const sprigs = Math.max(1, Math.floor(r.w / 70));
    for (let k = 0; k < sprigs; k++) {
      const sx = r.x + 10 + (xmasHash(salt, 300 + k) % Math.max(1, Math.round(r.w - 30)));
      this.sprig(g, sx, r.y - 1, (xmasHash(salt, 310 + k) & 1) === 0);
    }
    // Baubles: sizes 6, 8 or 12 px, spaced along the edge, resting in the snow.
    const count = Math.max(2, Math.floor(r.w / 44));
    for (let j = 0; j < count; j++) {
      const roll = xmasHash(salt, 400 + j) % 10;
      const size = roll < 5 ? 6 : roll < 8 ? 8 : 12;
      const bx = r.x + 8 + Math.round(((j + 0.5) / count) * (r.w - 16)) + ((xmasHash(salt, 410 + j) % 9) - 4);
      const colour = XMAS_COLOURS[(salt + j * 2) % XMAS_COLOURS.length] ?? 0xff4d4d;
      this.bauble(g, bx, r.y + 1, size, colour);
    }
  }

  /** A round bauble sitting on the edge (its bottom 1 px in the snow): a cap, the ball, a shine and a shadow side. */
  private bauble(g: Phaser.GameObjects.Graphics, cx: number, bottom: number, size: number, colour: number): void {
    const r = size / 2;
    const cy = bottom - r;
    g.fillStyle(0xd8c070, 1).fillRect(Math.round(cx - 1), Math.round(cy - r - 2), 2, 2); // gold cap
    g.fillStyle(0x000000, 0.25).fillCircle(cx + 1, cy + 1, r);
    g.fillStyle(colour, 1).fillCircle(cx, cy, r);
    g.fillStyle(0xffffff, 0.85).fillRect(Math.round(cx - r * 0.55), Math.round(cy - r * 0.55), Math.max(1, Math.round(r * 0.35)), Math.max(1, Math.round(r * 0.35)));
  }

  /** A pixel-art fir sprig (about 14 x 5 px) lying along the edge: a spine and needles in pairs. */
  private sprig(g: Phaser.GameObjects.Graphics, x: number, y: number, flip: boolean): void {
    const dir = flip ? -1 : 1;
    g.fillStyle(0x1f5a34, 1).fillRect(Math.min(x, x + dir * 14), y - 1, 14, 1);
    for (let i = 1; i < 7; i++) {
      const nx = x + dir * i * 2;
      const len = 3 - Math.abs(i - 3) * 0.4;
      g.fillStyle(i % 2 === 0 ? 0x2f7a46 : 0x1f5a34, 1).fillRect(nx, y - 1 - Math.round(len), 1, Math.round(len)).fillRect(nx, y, 1, Math.max(1, Math.round(len) - 1));
    }
    g.fillStyle(0xffffff, 0.9).fillRect(x + dir * 4, y - 3, 1, 1).fillRect(x + dir * 9, y - 3, 1, 1);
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

  /**
   * The chosen ships: snow on hull, deck, sails and yards (a white layer cut from the ship's own pictures, same frame),
   * and two small elves in green with red hats at the stern. `hull` / `sails` are the ship's images.
   */
  ships(
    poses: readonly ({ x: number; y: number; headingRad: number } | undefined)[],
    lengths: readonly number[],
    chosen: (i: number) => boolean,
    hulls: readonly (Phaser.GameObjects.Image | undefined)[],
    sails: readonly (Phaser.GameObjects.Image | undefined)[],
    s: number,
  ): void {
    const g = this.world;
    g.clear();
    this.snow.forEach((im) => im.setVisible(false));
    if (!this.enabled) return;
    let used = 0;
    poses.forEach((pose, i) => {
      const hull = hulls[i];
      if (!pose || !hull || !hull.visible || !chosen(i)) return;
      const sail = sails[i]?.visible ? sails[i] : undefined;
      const key = this.snowSheet(hull, sail);
      const overlay = this.snow[used++];
      if (key && overlay) {
        overlay.setTexture(key, hull.frame.name).setOrigin(hull.originX, hull.originY).setRotation(hull.rotation).setScale(hull.scaleX, hull.scaleY).setPosition(hull.x, hull.y).setAlpha(hull.alpha).setVisible(true);
      }
      // Two elves on the stern (the quarterdeck), side by side across the ship.
      const len = lengths[i] ?? 20;
      const cos = Math.cos(pose.headingRad);
      const sin = Math.sin(pose.headingRad);
      const u = Math.max(1, Math.round(s));
      for (const side of [-0.9, 0.9]) {
        const along = -len * 0.36;
        const ex = Math.round((pose.x + along * cos - side * sin) * s);
        const ey = Math.round((pose.y + along * sin + side * cos) * s);
        g.fillStyle(0x2f8f3a, 1).fillRect(ex - u, ey - u, 2 * u, 2 * u); // green coat
        g.fillStyle(0xf2c9a0, 1).fillRect(ex - u, ey - 2 * u, 2 * u, u); // face
        g.fillStyle(0xd8232a, 1).fillRect(ex - u, ey - 3 * u, 2 * u, u).fillRect(ex, ey - 4 * u, u, u); // hat
        g.fillStyle(0xffffff, 1).fillRect(ex + u, ey - 4 * u, u, u); // pompom
      }
    });
  }

  /** The white snow sheet for this hull (and cloth) picture, cut from them once; null for plain boxes. */
  private snowSheet(hull: Phaser.GameObjects.Image, sails: Phaser.GameObjects.Image | undefined): string | null {
    const hk = hull.texture.key;
    if (hk.startsWith('box-') || hull.texture.frameTotal < 3) return null;
    const sk = sails?.texture.key ?? '';
    const key = `snow-${hk}|${sk}`;
    if (this.scene.textures.exists(key)) return key;
    const hImg = hull.texture.getSourceImage() as CanvasImageSource & { width: number; height: number };
    const w = hImg.width;
    const h = hImg.height;
    const tex = this.scene.textures.createCanvas(key, w, h);
    if (!tex) return null;
    const out = tex.getContext();
    const layer = (img: CanvasImageSource & { width: number; height: number }, share: number, salt: number): void => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const cx = c.getContext('2d')!;
      cx.drawImage(img, 0, 0);
      const d = cx.getImageData(0, 0, w, h);
      const o = out.getImageData(0, 0, w, h);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const n = (y * w + x) * 4;
          if ((d.data[n + 3] ?? 0) < 128) continue;
          // Snow lies on part of the pixels: the rest is left bare; lighter cloth catches more.
          if ((xmasHash(x * 7919 + salt, y) % 100) / 100 >= share) continue;
          o.data[n] = 255;
          o.data[n + 1] = 255;
          o.data[n + 2] = 255;
          o.data[n + 3] = 235;
        }
      out.putImageData(o, 0, 0);
    };
    layer(hImg, 0.2, 1);
    if (sails) layer(sails.texture.getSourceImage() as CanvasImageSource & { width: number; height: number }, 0.22, 2);
    for (const name of hull.texture.getFrameNames(false)) {
      const f = hull.texture.get(name);
      tex.add(name, 0, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
    }
    tex.refresh();
    return key;
  }
}
