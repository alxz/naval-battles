import type Phaser from 'phaser';
import { iconSize } from '../view/boardingIcons';
import type { IconKey } from '../view/boardingIcons';
import type { Rect } from '../view/hudLayout';
import { makeIconTextures } from './iconTextures';

const DEPTH = 104;

/** MESSAGES and GOALS (your wish 22 Dec): a picture of one size with no plate or frame; a dark shadow keeps it readable on the sea. */
export class CornerIcon {
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly image: Phaser.GameObjects.Image;
  private readonly key: IconKey;

  constructor(scene: Phaser.Scene, key: IconKey) {
    makeIconTextures(scene);
    this.key = key;
    const make = (depth: number): Phaser.GameObjects.Image => scene.add.image(0, 0, `bi-${key}`).setOrigin(0, 0).setScrollFactor(0).setDepth(depth).setVisible(false);
    this.shadow = make(DEPTH - 0.1).setTint(0x000000).setAlpha(0.7);
    this.image = make(DEPTH);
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
