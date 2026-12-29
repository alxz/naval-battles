import Phaser from 'phaser';
import { letters } from '../view/letters';
import { iconSize } from '../view/boardingIcons';
import type { IconKey } from '../view/boardingIcons';
import type { Rect } from '../view/boardingLayout';
import { labelMode } from '../view/labelMode';
import { paint, paintRaw, textStyle } from './text';
import type { TextKind } from './text';

/** The colours of the boarding screen's panels. */
export const INK = {
  panel: 0x0d1a2b,
  plate: 0x14283f,
  post: 0x1c3a5c,
  edge: 0x6c88a4,
  light: 0xffffff,
  gold: 0xffe066,
  green: 0x2f8a45,
  deep: 0x2f6b3a,
  red: 0xb8281f,
  blue: 0x2d4f9e,
  mine: 0xe2574a,
  theirs: 0x5a82e8,
  dim: 0x3a4654,
  dark: '#14202e',
} as const;

const PX: Record<TextKind, number> = { small: 8, main: 8, wide: 16, big: 16, huge: 24 };
const LADDER: readonly TextKind[] = ['huge', 'big', 'wide', 'main', 'small'];

/**
 * BS-1b: draws a panel anew each time something changed: plates in one Graphics, texts and pictograms from pools (an object is
 * made once and used again, so a redraw makes no garbage). begin() starts a picture, end() hides what this one did not use.
 */
export class BoardPainter {
  readonly g: Phaser.GameObjects.Graphics;
  private readonly scene: Phaser.Scene;
  private readonly depth: number;
  private readonly texts: Phaser.GameObjects.Text[] = [];
  private readonly icons: Phaser.GameObjects.Image[] = [];
  private textAt = 0;
  private iconAt = 0;

  constructor(scene: Phaser.Scene, depth: number) {
    this.scene = scene;
    this.depth = depth;
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(depth);
  }

  begin(): void {
    this.g.clear();
    this.textAt = 0;
    this.iconAt = 0;
  }

  end(): void {
    for (let i = this.textAt; i < this.texts.length; i++) this.texts[i]!.setVisible(false);
    for (let i = this.iconAt; i < this.icons.length; i++) this.icons[i]!.setVisible(false);
  }

  hide(): void {
    this.begin();
    this.end();
  }

  plate(r: Rect, fill: number, edge: number, alpha = 1, thick = 1): void {
    this.g.fillStyle(fill, alpha).fillRect(r.x, r.y, r.w, r.h);
    this.g.fillStyle(edge, 1).fillRect(r.x, r.y, r.w, thick).fillRect(r.x, r.y + r.h - thick, r.w, thick).fillRect(r.x, r.y, thick, r.h).fillRect(r.x + r.w - thick, r.y, thick, r.h);
  }

  /**
   * One line of text; (x, y) is its top, `originX` 0 left, 0.5 middle, 1 right. With `maxW` it never leaves its box: the wordings
   * are tried from long to short, then smaller letters, and at last it is cut. Always on whole pixels (else it shimmers).
   */
  text(kind: TextKind, words: string | readonly string[], x: number, y: number, colour = '#ffffff', originX = 0.5, maxW = 0): Phaser.GameObjects.Text {
    let t = this.texts[this.textAt];
    if (!t) {
      t = this.scene.add.text(0, 0, '', textStyle(kind, colour)).setScrollFactor(0).setDepth(this.depth + 0.5).setOrigin(0, 0);
      this.texts.push(t);
    }
    this.textAt++;
    const list = typeof words === 'string' ? [words] : words;
    let used = kind;
    const fits = (): boolean => maxW <= 0 || t.width <= maxW;
    // UI-11: NORMAL and LARGE letters: a small line in the wide clear font where it fits (the same height), else as before
    if (kind === 'small' && maxW > 0 && letters() > 0) {
      this.setKind(t, 'main', colour);
      paint(t, list[0]!, colour);
      if (fits()) return t.setPosition(Math.round(x - t.width * originX), Math.round(y)).setVisible(true);
    }
    outer: for (let k = LADDER.indexOf(kind); k < LADDER.length; k++) {
      used = LADDER[k]!;
      this.setKind(t, used, colour);
      for (const s of list) {
        paint(t, s, colour);
        if (fits()) break outer;
      }
    }
    for (let s = t.text; !fits() && s.length > 1; ) {
      s = s.slice(0, -1);
      paintRaw(t, s, colour); // (already in the language of the player)
    }
    return t.setPosition(Math.round(x - t.width * originX), Math.round(y + (PX[kind] - PX[used]) / 2)).setVisible(true);
  }

  private setKind(t: Phaser.GameObjects.Text, kind: TextKind, colour: string): void {
    const style = textStyle(kind, colour);
    if (t.style.fontFamily !== style.fontFamily || t.style.fontSize !== style.fontSize) t.setStyle(style);
  }

  /** A pictogram with its middle at (cx, cy); whole-number scales only. */
  icon(key: IconKey, cx: number, cy: number, scale = 1, tint = 0xffffff): void {
    let im = this.icons[this.iconAt];
    if (!im) {
      im = this.scene.add.image(0, 0, `bi-${key}`).setScrollFactor(0).setDepth(this.depth + 0.5).setOrigin(0, 0);
      this.icons.push(im);
    }
    this.iconAt++;
    const s = iconSize(key);
    im.setTexture(`bi-${key}`).setScale(scale).setTint(tint).setVisible(true);
    im.setPosition(Math.round(cx - (s.w * scale) / 2), Math.round(cy - (s.h * scale) / 2));
  }

  /** A pictogram and a word side by side in the middle of `r`, by the player's choice (both, pictograms only, words only). */
  label(r: Rect, key: IconKey, words: readonly string[], colour: string, kind: TextKind = 'main', scale = 1, dim = false): void {
    const mode = labelMode();
    const tint = dim ? 0x7a8a9a : 0xffffff;
    const midY = r.y + r.h / 2;
    if (mode === 'icons') return this.icon(key, r.x + r.w / 2, midY, scale, tint);
    const iw = mode === 'both' ? iconSize(key).w * scale + 2 + 2 * scale : 0;
    const t = this.text(kind, words, 0, midY - PX[kind] / 2, colour, 0, r.w - iw - 4);
    const x = r.x + (r.w - iw - t.width) / 2;
    if (iw > 0) this.icon(key, x + (iconSize(key).w * scale) / 2, midY, scale, tint);
    t.setX(Math.round(x + iw));
  }

  /** A pictogram above a word (the buttons at the edges of a phone's scene). */
  labelUnder(r: Rect, key: IconKey, words: readonly string[], colour: string, scale = 2, dim = false): void {
    const mode = labelMode();
    const tint = dim ? 0x7a8a9a : 0xffffff;
    if (mode === 'icons') return this.icon(key, r.x + r.w / 2, r.y + r.h / 2, scale, tint);
    if (mode === 'text') return void this.text('main', words, r.x + r.w / 2, r.y + r.h / 2 - 4, colour, 0.5, r.w - 4);
    const room = r.h - 11;
    const k = iconSize(key).h * scale <= room + 1 ? scale : 1;
    this.icon(key, r.x + r.w / 2, r.y + 1 + room / 2, k, tint);
    this.text('small', words, r.x + r.w / 2, r.y + r.h - 11, colour, 0.5, r.w - 4);
  }
}
