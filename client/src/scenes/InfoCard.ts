import Phaser from 'phaser';
import { infoCardBox, scrolled } from '../view/infoCardLayout';
import type { InfoCardBox } from '../view/infoCardLayout';
import { messageSize, setMessageSize, stepMessageSize, type MessageSize } from '../view/messageSize';
import { drawScroll } from './scrollPaper';
import { FONT_MAIN, FONT_SMALL, paint, paintRaw, textStyle } from './text';
import { shown } from '../view/lang';

/**
 * LS-7 (your note 18 Dec): the card of the legends. A dark card at the top of the screen: an optional picture on the left, a title
 * (it may be a LINK: a tap on it calls `onTitle`), the words, a footer hint. [a: A] flips the size of the letters (the same switch as
 * every message), the wheel or a finger drag scrolls a long text. It closes by itself after `seconds` of being left alone (the timer
 * starts again at every touch, scroll or mouse over it) or by a tap on it. Two cards can stand one over the other (`depth`).
 */
export interface InfoCardOptions {
  title: string;
  body: string;
  /** Frame (0 = east, clockwise, 32 directions) of the Dutchman sheet, or undefined for no picture. */
  frame?: number;
  /** LS-8: the picture of the legend (a 128 px square texture) instead of a Dutchman frame; it shimmers. */
  art?: string;
  /** LS-8: called when the card is closed by its X. */
  onClose?: () => void;
  /** A tap on the title does this (the title then wears a marker and the footer says so). */
  onTitle?: () => void;
  footer?: string;
  seconds?: number;
  /** A long text card (the legend) may take 85% of the height. */
  tall?: boolean;
}

const INK_TITLE = '#ffe066';
const INK_BODY = '#d8ffe8';
const INK_DIM = '#59ffc4';

const MELT_S = 0.3; // HC-5

export class InfoCard {
  private melt = 0; // HC-5: seconds of melting left (0 = not melting)
  private readonly scene: Phaser.Scene;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly pic: Phaser.GameObjects.Image;
  private readonly title: Phaser.GameObjects.Text;
  private readonly body: Phaser.GameObjects.Text;
  private readonly foot: Phaser.GameObjects.Text;
  private readonly sw: Phaser.GameObjects.Text;
  private readonly zone: Phaser.GameObjects.Zone;
  readonly titleZone: Phaser.GameObjects.Zone;
  readonly footZone: Phaser.GameObjects.Zone; // GN-2b: the footer line is a link too (you tapped it, not the name)
  private readonly bar: Phaser.GameObjects.Graphics; // GN-2b: the time left, a thin strip at the foot of the card
  private readonly switchZone: Phaser.GameObjects.Zone;
  private readonly closeText: Phaser.GameObjects.Text; // LS-8: the X in the corner
  private readonly closeZone: Phaser.GameObjects.Zone;
  private opts: InfoCardOptions | null = null;
  private box: InfoCardBox | null = null;
  private rect = { x: 0, y: 0, w: 0, h: 0 };
  private screen = { w: 0, h: 0 };
  private offset = 0;
  private left = 0;
  private seconds = 10;
  private dragY: number | null = null;
  private downHere = false;
  private moved = false;
  private px = 0;
  private readonly glow: Phaser.GameObjects.Graphics; // LS-7b: a pulsing neon halo behind the picture (the black ship was too dark)
  private glowAt: { x: number; y: number; r: number } | null = null;
  private glowT = 0;
  private edgeT = 0;
  private readonly edge: Phaser.GameObjects.Graphics; // LS-8: a soft neon glow round the card
  private titlePx = 0;

  constructor(scene: Phaser.Scene, depth = 150) {
    this.scene = scene;
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(depth).setVisible(false);
    this.glow = scene.add.graphics().setScrollFactor(0).setDepth(depth + 0.05).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.edge = scene.add.graphics().setScrollFactor(0).setDepth(depth - 0.05).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.pic = scene.add.image(0, 0, 'dutchman_32_1x', 4).setScrollFactor(0).setDepth(depth + 0.1).setVisible(false);
    const text = (kind: 'main' | 'small', colour: string): Phaser.GameObjects.Text => scene.add.text(0, 0, '', textStyle(kind, colour)).setScrollFactor(0).setDepth(depth + 0.1).setVisible(false);
    this.title = text('main', INK_TITLE);
    this.body = text('small', INK_BODY);
    this.foot = text('small', INK_DIM);
    this.sw = text('main', INK_DIM);
    this.closeText = text('main', '#ffffff');
    this.closeZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(depth + 0.4);
    this.closeZone.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.dismiss();
      this.opts?.onClose?.();
    });
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(depth + 0.2);
    this.titleZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(depth + 0.3);
    this.footZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(depth + 0.3);
    this.bar = scene.add.graphics().setScrollFactor(0).setDepth(depth + 0.1).setVisible(false);
    this.switchZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(depth + 0.3);
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.dragY = p.y;
      this.moved = false;
      this.downHere = true;
      this.left = this.seconds;
    });
    this.zone.on('pointerup', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      const own = this.downHere;
      this.downHere = false;
      if (own && !this.moved) this.dismiss();
    });
    this.titleZone.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.left = this.seconds;
      this.opts?.onTitle?.();
    });
    this.footZone.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.left = this.seconds;
      this.opts?.onTitle?.();
    });
    this.switchZone.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      setMessageSize(messageSize() === 'large' ? 'normal' : 'large');
      this.offset = 0;
      this.left = this.seconds;
      this.render();
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.dragY === null || this.left <= 0 || !p.isDown || !this.box) return;
      const steps = -Math.trunc((p.y - this.dragY) / this.box.rowH);
      if (steps !== 0) {
        this.dragY -= steps * this.box.rowH;
        this.moved = true;
        this.scrollBy(steps);
      }
    });
    scene.input.on('pointerup', () => {
      this.dragY = null;
    });
    scene.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      if (this.left <= 0 || !this.over(p.x, p.y)) return;
      if (this.box && this.box.lines.length > this.box.fit) this.scrollBy(Math.sign(dy) * 2);
      else stepMessageSize(-dy); // UI-10: nothing to roll: the letters
    });
  }

  isOpen(): boolean {
    return this.left > 0;
  }

  /** HC-4: the card's rectangle while it shows (the sea ignores clicks on it), else null. */
  bounds(): { x: number; y: number; w: number; h: number } | null {
    return this.left > 0 ? this.rect : null;
  }

  private over(x: number, y: number): boolean {
    const r = this.rect;
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  private letters: MessageSize = 'large'; // the size it was drawn with

  private scrollBy(steps: number): void {
    if (!this.box) return;
    this.offset = scrolled(this.offset, steps, this.box.lines.length, this.box.fit);
    this.left = this.seconds;
    this.render();
  }

  /** HC-5 (your wish 21 Dec): ESC or the X: the card melts away in 0.3 s (click-through at once) instead of vanishing. */
  dismiss(): void {
    if (this.left <= 0 || this.melt > 0) return;
    this.melt = MELT_S;
    for (const z of [this.zone, this.titleZone, this.footZone, this.switchZone, this.closeZone]) z.disableInteractive();
  }

  hide(): void {
    this.melt = 0;
    for (const o of [this.g, this.glow, this.edge, this.pic, this.title, this.body, this.foot, this.sw, this.closeText, this.bar]) o.setAlpha(1);
    this.left = 0;
    this.g.clear().setVisible(false);
    this.glow.clear().setVisible(false);
    this.glowAt = null;
    for (const o of [this.pic, this.title, this.body, this.foot, this.sw, this.closeText]) o.setVisible(false);
    for (const z of [this.zone, this.titleZone, this.footZone, this.switchZone, this.closeZone]) z.disableInteractive();
    this.bar.clear().setVisible(false);
    this.edge.clear().setVisible(false);
    this.rect = { x: 0, y: 0, w: 0, h: 0 };
  }

  show(width: number, height: number, opts: InfoCardOptions): void {
    this.opts = opts;
    this.screen = { w: width, h: height };
    this.seconds = opts.seconds ?? 10;
    this.left = this.seconds;
    this.offset = 0;
    this.render();
  }

  /** Redraw (after a show, a scroll or a switch of the letters). */
  private render(): void {
    const o = this.opts;
    if (!o) return;
    const small = this.screen.h < 420;
    const k = small ? 0.5 : 1; // half the picture (68 px) on a phone and a small window: clean pixels
    const hasPic = o.frame !== undefined || o.art !== undefined;
    const pic = hasPic ? Math.round((o.art ? 176 : 136) * k) : 0;
    const footer = o.onTitle ? (o.footer ?? '[ TAP HERE: READ THE LEGEND ]') : (o.footer ?? '');
    this.letters = messageSize();
    const title = shown(o.title);
    const box = infoCardBox(messageSize(), this.screen.w, this.screen.h, title, shown(o.body), pic, footer !== '', o.tall ? 0.85 : 0.6);
    this.box = box;
    this.offset = scrolled(this.offset, 0, box.lines.length, box.fit);
    const x = Math.round((this.screen.w - box.w) / 2);
    const y = 8;
    this.rect = { x, y, w: box.w, h: box.h };
    const g = this.g.clear().setVisible(true);
    drawScroll(g, x, y, box.w, box.h, -1, 6, false, 'ghost'); // LS-7: a scroll like the other messages, black paper with a neon green edge (your choice 18 Dec)
    if (hasPic) {
      if (o.art) this.pic.setTexture(o.art);
      else this.pic.setTexture('dutchman_32_1x', o.frame);
      this.pic.setScale(o.art ? pic / 128 : k).setPosition(x + 20 + pic / 2, y + box.h / 2).setVisible(true);
      this.glowAt = { x: x + 20 + pic / 2, y: y + box.h / 2, r: pic / 2 };
    } else {
      this.pic.setVisible(false);
      this.glowAt = null;
      this.glow.clear().setVisible(false);
    }
    const tx = x + 24 + pic + (pic > 0 ? 6 : 0);
    if (this.titlePx !== box.titlePx) {
      this.titlePx = box.titlePx;
      this.title.setFontFamily(FONT_MAIN).setFontSize(box.titlePx);
    }
    if (this.px !== box.px) {
      this.px = box.px;
      this.body.setFontFamily(FONT_SMALL).setFontSize(box.px);
    }
    paintRaw(this.title, o.onTitle ? `${title} [?]` : title, o.onTitle ? '#ffffff' : INK_TITLE).setPosition(tx, y + 16).setVisible(true);
    const slice = box.lines.slice(this.offset, this.offset + box.fit);
    paintRaw(this.body.setLineSpacing(box.px === 16 ? 4 : 2), slice.join('\n'), INK_BODY).setPosition(tx, y + box.headH).setVisible(true);
    if (box.lines.length > box.fit) {
      const bx = x + box.w - 20;
      const top = y + box.headH;
      const trackH = box.fit * box.rowH;
      const th = Math.max(8, Math.round((box.fit / box.lines.length) * trackH));
      const span = trackH - th;
      g.fillStyle(0x1fb070, 0.3).fillRect(bx, top, 4, trackH);
      g.fillStyle(0x59ffc4, 0.95).fillRect(bx, top + Math.round(span * (this.offset / (box.lines.length - box.fit))), 4, th);
    }
    if (footer !== '') paint(this.foot, footer, INK_DIM).setPosition(tx, y + box.h - box.footH - 16).setVisible(true);
    else this.foot.setVisible(false);
    const large = messageSize() === 'large';
    const swW = 5 * 8 + 8;
    paint(this.sw, large ? 'a:[A]' : '[a]:A', INK_DIM).setPosition(x + box.w - 52 - 5 * 8, y + 16).setVisible(true);
    // LS-8: the X in the top right corner closes the card
    const cs = 20;
    g.fillStyle(0x0b3a2a, 0.95).fillRoundedRect(x + box.w - cs - 12, y + 9, cs, cs, 3);
    g.lineStyle(1, 0x59ffc4, 0.95).strokeRoundedRect(x + box.w - cs - 12 + 0.5, y + 9.5, cs - 1, cs - 1, 3);
    paint(this.closeText, 'X', '#d8ffe8').setPosition(x + box.w - cs - 12 + cs / 2, y + 13).setVisible(true);
    this.closeZone.setPosition(x + box.w - cs - 18, y + 5).setSize(cs + 12, cs + 8).setInteractive({ useHandCursor: true });
    this.closeZone.input?.hitArea.setTo(0, 0, cs + 12, cs + 8);
    this.zone.setPosition(x, y).setSize(box.w, box.h).setInteractive();
    this.zone.input?.hitArea.setTo(0, 0, box.w, box.h);
    this.switchZone.setPosition(x + box.w - 56 - 5 * 8, y + 10).setSize(swW, 24).setInteractive({ useHandCursor: true });
    this.switchZone.input?.hitArea.setTo(0, 0, swW, 24);
    if (o.onTitle) {
      const tw = Math.round((title.length + 4) * (box.titlePx === 16 ? 16 : 8));
      this.titleZone.setPosition(tx - 2, y + 10).setSize(tw, box.titlePx + 12).setInteractive({ useHandCursor: true });
      this.titleZone.input?.hitArea.setTo(0, 0, tw, box.titlePx + 12);
      const fh = 28;
      this.footZone.setPosition(x + 10, y + box.h - fh - 6).setSize(box.w - 20, fh).setInteractive({ useHandCursor: true });
      this.footZone.input?.hitArea.setTo(0, 0, box.w - 20, fh);
    } else {
      this.titleZone.disableInteractive();
      this.footZone.disableInteractive();
    }
  }

  /** Count down; call once a frame with the seconds passed. A mouse resting on the card keeps it open. */
  update(dt: number): void {
    if (this.left <= 0) return;
    if (this.letters !== messageSize()) this.render(); // UI-10: the wheel or two fingers changed the letters
    if (this.melt > 0) this.left = Math.max(this.left, 1); // the card stays while it melts
    const p = this.scene.input.activePointer;
    if (!p.wasTouch && this.over(p.x, p.y)) this.left = this.seconds;
    this.left -= dt;
    if (this.rect) {
      // GN-2b: the time left, a thin neon strip at the foot of the card
      const r = this.rect;
      const share = Math.max(0, Math.min(1, this.left / Math.max(1, this.seconds)));
      this.bar.clear().setVisible(true);
      this.bar.fillStyle(0x0b3a2a, 1);
      this.bar.fillRect(r.x + 12, r.y + r.h - 9, r.w - 24, 3);
      this.bar.fillStyle(0x59ffc4, 1);
      this.bar.fillRect(r.x + 12, r.y + r.h - 9, Math.round((r.w - 24) * share), 3);
    }
    if (this.rect.w > 0) {
      // LS-8: the neon edge breathes (all the neon cards, mystic ones included)
      this.edgeT += dt;
      const r = this.rect;
      const pulse = 0.5 + 0.5 * Math.sin(this.edgeT * 2.4);
      this.edge.clear().setVisible(true);
      for (let i = 0; i < 3; i++) {
        this.edge.lineStyle(2, 0x2cff9a, (0.16 + 0.16 * pulse) / (i + 1));
        this.edge.strokeRoundedRect(r.x - 2 - i * 2, r.y - 2 - i * 2, r.w + 4 + i * 4, r.h + 4 + i * 4, 8);
      }
    }
    if (this.glowAt) {
      // LS-7b: concentric green rings that breathe (additive, so they light the black hull and the paper round it)
      this.glowT += dt;
      const pulse = 0.5 + 0.5 * Math.sin(this.glowT * 3.2);
      const { x, y, r } = this.glowAt;
      const gl = this.glow.clear().setVisible(true);
      for (let i = 6; i >= 1; i--) {
        gl.fillStyle(0x2cff9a, (0.035 + 0.04 * pulse) * (7 - i) / 6);
        gl.fillCircle(x, y, r * (0.55 + i * 0.13));
      }
      gl.lineStyle(2, 0x59ffc4, 0.5 + 0.4 * pulse);
      if (!this.opts?.art) gl.strokeCircle(x, y, r * 1.05);
      else gl.strokeRect(x - r - 2, y - r - 2, r * 2 + 4, r * 2 + 4);
      if (this.opts?.art) {
        // the picture of the legend: it flickers, and now and then the lightning flashes
        const flick = 0.82 + 0.18 * Math.sin(this.glowT * 9) * Math.sin(this.glowT * 2.3);
        this.pic.setAlpha(flick);
        const bolt = Math.max(0, Math.sin(this.glowT * 1.7) * Math.sin(this.glowT * 5.9) - 0.55) * 2;
        gl.fillStyle(0xcffff0, Math.min(0.55, bolt * 0.5));
        gl.fillRect(x - r, y - r, r * 2, r * 2);
      } else this.pic.setAlpha(1);
    }
    if (this.melt > 0) {
      this.melt -= dt;
      const a = Math.max(0, this.melt / MELT_S);
      for (const o of [this.g, this.glow, this.edge, this.pic, this.title, this.body, this.foot, this.sw, this.closeText, this.bar]) o.setAlpha(a);
      if (this.melt <= 0) this.hide();
      return;
    }
    if (this.left <= 0) this.hide();
  }
}
