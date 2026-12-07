import Phaser from 'phaser';
import type { FlagKey } from '../view/flags';
import { textStyle } from './text';

/** What the compass shows. All angles in sim radians/degrees as named. */
export interface CompassInfo {
  headingRad: number;
  windFromRad: number;
  windStrength: number; // 0..1
  noGoDeg: number; // half-width of the no-go zone around the wind
  twaDeg: number;
  turnRad?: number; // M4f-1: the world is turned by this much on the screen: the whole rose turns with it (north is not up any more)
}

/**
 * A small compass rose in my ship panel (north is up, like the sea):
 *  - red wedge: the no-go zone, where the sails give no drive;
 *  - blue arrow: the wind, blowing from one side across the rose (longer = stronger);
 *  - white needle: your heading. It turns red when it points into the no-go zone.
 */
export class Compass {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly north: Phaser.GameObjects.Text;
  private cx = 0;
  private cy = 0;
  private r = 30;
  private readonly flag: Phaser.GameObjects.Image;

  constructor(scene: Phaser.Scene) {
    // Part of the HUD, drawn above the panel backgrounds, text after the graphics:
    // see the note about Text after Graphics in RangeRings.ts.
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(102);
    this.flag = scene.add.image(0, 0, 'flag-pirates').setOrigin(0, 0).setScrollFactor(0).setDepth(103).setVisible(false);
    this.north = scene.add
      .text(0, 0, 'N', textStyle('main'))
      .setOrigin(0.5, 0.5)
      .setScrollFactor(0)
      .setDepth(103);
  }

  /** Put the compass here (centre and radius in logical pixels); the HUD decides where. */
  place(cx: number, cy: number, r: number): void {
    this.cx = cx;
    this.cy = cy;
    this.r = r;
    this.north.setPosition(cx, cy - r + 5);
    this.flag.setPosition(Math.round(cx - r - 1), Math.round(cy - r - 1));
  }

  /**
   * M4c-2 (your note 7 Dec): my own flag, small, in the top left corner of the compass. null = none (or a mini compass).
   * The flag pictures are made by ShipBars; until they exist the flag stays hidden.
   */
  setFlag(key: FlagKey | null): void {
    const ready = key !== null && this.r >= 14 && this.flag.scene.textures.exists(`flag-${key}`);
    if (ready && key !== null) this.flag.setTexture(`flag-${key}`);
    this.flag.setVisible(ready);
  }

  private northAt(turn: number): void {
    // The N letter and the tick sit where north is on the screen.
    const a = -Math.PI / 2 + turn;
    this.north.setPosition(Math.round(this.cx + Math.cos(a) * (this.r - 5)), Math.round(this.cy + Math.sin(a) * (this.r - 5)));
  }

  /** See-through when a ship passes under the panel. */
  setAlpha(alpha: number): void {
    this.g.setAlpha(alpha);
    this.north.setAlpha(alpha);
    this.flag.setAlpha(alpha);
  }

  update(info: CompassInfo): void {
    const { cx, cy, r } = this;
    const g = this.g;
    g.clear();
    const turn = info.turnRad ?? 0;
    this.northAt(turn);

    // Background and ring.
    g.fillStyle(0x000000, 0.35);
    g.fillCircle(cx, cy, r + 2);
    g.lineStyle(1, 0xffffff, 0.6);
    g.strokeCircle(cx, cy, r);
    g.lineBetween(cx + Math.cos(-Math.PI / 2 + turn) * r, cy + Math.sin(-Math.PI / 2 + turn) * r, cx + Math.cos(-Math.PI / 2 + turn) * (r - 3), cy + Math.sin(-Math.PI / 2 + turn) * (r - 3)); // north tick

    // No-go zone around the direction the wind comes from.
    const noGo = (info.noGoDeg * Math.PI) / 180;
    g.fillStyle(0xe04a3a, 0.35);
    g.beginPath();
    g.slice(cx, cy, r, info.windFromRad + turn - noGo, info.windFromRad + turn + noGo, false);
    g.fillPath();

    // Wind arrow: from the windward edge across the rose, head on the downwind side.
    const len = r * (0.5 + 0.4 * info.windStrength);
    const fx = Math.cos(info.windFromRad + turn);
    const fy = Math.sin(info.windFromRad + turn);
    const tailX = cx + fx * len;
    const tailY = cy + fy * len;
    const headX = cx - fx * len;
    const headY = cy - fy * len;
    g.lineStyle(2, 0x8fd3ff, 1);
    g.lineBetween(tailX, tailY, headX, headY);
    g.fillStyle(0x8fd3ff, 1);
    g.fillTriangle(headX - fx * 5, headY - fy * 5, headX + fy * 4, headY - fx * 4, headX - fy * 4, headY + fx * 4);

    // Heading needle with a small bow triangle.
    const inIrons = info.twaDeg < info.noGoDeg;
    const colour = inIrons ? 0xff5040 : 0xffffff;
    const hx = Math.cos(info.headingRad + turn);
    const hy = Math.sin(info.headingRad + turn);
    const tipX = cx + hx * (r - 3);
    const tipY = cy + hy * (r - 3);
    g.lineStyle(2, colour, 1);
    g.lineBetween(cx - hx * 8, cy - hy * 8, tipX, tipY);
    g.fillStyle(colour, 1);
    g.fillTriangle(tipX + hx * 2, tipY + hy * 2, tipX - hx * 6 + hy * 4, tipY - hy * 6 - hx * 4, tipX - hx * 6 - hy * 4, tipY - hy * 6 + hx * 4);
    g.fillCircle(cx, cy, 2);
  }
}
