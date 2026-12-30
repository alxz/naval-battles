import type Phaser from 'phaser';
import { iconSize } from '../view/boardingIcons';
import type { IconKey } from '../view/boardingIcons';
import type { Rect } from '../view/hudLayout';
import { FLAGS, FLAG_COLOURS } from '../view/flags';
import type { FlagKey } from '../view/flags';
import { makeIconTextures } from './iconTextures';

const DEPTH = 104;

/** MESSAGES and GOALS (your wish 22 Dec): a picture of one size with no plate or frame; a dark shadow keeps it readable on the sea. */
export class CornerIcon {
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly image: Phaser.GameObjects.Image;
  private readonly key: IconKey;
  private flag: FlagKey | null = null;

  constructor(scene: Phaser.Scene, key: IconKey) {
    makeIconTextures(scene);
    this.key = key;
    const make = (depth: number): Phaser.GameObjects.Image => scene.add.image(0, 0, `bi-${key}`).setOrigin(0, 0).setScrollFactor(0).setDepth(depth).setVisible(false);
    this.shadow = make(DEPTH - 0.1).setTint(0x000000).setAlpha(0.7);
    this.image = make(DEPTH);
  }

  /** NAV-2 (your idea 30 Dec): the flag of GOALS is your own: the same place and size as the picture, a pole and the colours of your side. */
  wear(flag: FlagKey | null): void {
    if (flag === this.flag) return;
    this.flag = flag;
    const key = flag === null ? `bi-${this.key}` : `goal-flag-${flag}`;
    if (flag !== null && !this.image.scene.textures.exists(key)) {
      const { w, h } = iconSize(this.key);
      const g = this.image.scene.make.graphics({}, false);
      g.fillStyle(0xc8862b, 1).fillRect(0, 0, 1, h).fillRect(0, h - 1, 3, 1);
      FLAGS[flag].forEach((row, y) => [...row].slice(0, w - 1).forEach((c, x) => g.fillStyle(FLAG_COLOURS[c] ?? 0xffffff, 1).fillRect(x + 1, y, 1, 1)));
      g.generateTexture(key, w, h);
      g.destroy();
    }
    this.image.setTexture(key);
    this.shadow.setTexture(key);
  }

  /** Draw it in `r` (twice as big where there is room); returns where the picture itself stands. */
  place(r: Rect, align: 'left' | 'centre', tint: number): Rect {
    const size = iconSize(this.key);
    const k = r.h >= size.h * 2 ? 2 : 1;
    const x = align === 'left' ? r.x : r.x + Math.round((r.w - size.w * k) / 2);
    const y = r.y + Math.round((r.h - size.h * k) / 2);
    this.image.setPosition(x, y).setScale(k).setTint(tint).setVisible(true);
    this.shadow.setPosition(x + 1, y + 1).setScale(k).setVisible(true);
    return { x, y, w: size.w * k, h: size.h * k };
  }

  hide(): void {
    this.image.setVisible(false);
    this.shadow.setVisible(false);
  }
}
