import type Phaser from 'phaser';
import type { Rect } from '../view/hudLayout';
import { STICK_COLOUR } from '../view/fireStick';
import type { StickState, Vec } from '../view/fireStick';
import { makeIconTextures } from './iconTextures';
import { FONT_SMALL, paint, textStyle } from './text';

export interface StickView {
  rect: Rect;
  next: Rect;
  /** More than one enemy to choose from. */
  nextOn: boolean;
  state: StickState;
  word: string;
  /** The knob from the middle, pixels. */
  knob: Vec;
  /** How far the ring is filled, 0..1: the guns settle, or load. */
  ring: number;
}

export interface StickCalls {
  onStart: () => void;
  /** The finger moved by (dx, dy) pixels from where it came down. */
  onDrag: (dx: number, dy: number) => void;
  onTap: () => void;
  onNext: () => void;
}

/**
 * MOB-3 (your idea 26 Dec): the fire joystick: a finger that slides shifts the aim, a short tap fires. The ring shows how the guns settle (yellow, then
 * green) or load (grey); the knob carries one word and stands where the aim is shifted to. Beside it: NEXT, another target. The rules: view/fireStick.ts.
 */
export class FireStick {
  /** A finger lies on it. */
  held = false;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly word: Phaser.GameObjects.Text;
  private readonly nextIcon: Phaser.GameObjects.Image;
  private readonly zone: Phaser.GameObjects.Zone;
  private readonly nextZone: Phaser.GameObjects.Zone;
  private pointerId: number | null = null;
  private from: Vec = { x: 0, y: 0 };
  private downAt = 0;
  private moved = false;
  private key = '';

  constructor(scene: Phaser.Scene, tap: { px: number; seconds: number }, calls: StickCalls) {
    makeIconTextures(scene);
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(110);
    this.word = scene.add.text(0, 0, '', { ...textStyle('small'), fontFamily: FONT_SMALL, fontSize: '16px' }).setOrigin(0.5).setScrollFactor(0).setDepth(111).setVisible(false);
    this.nextIcon = scene.add.image(0, 0, 'bi-sight').setScrollFactor(0).setDepth(111).setVisible(false);
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(112);
    this.nextZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(112);
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      if (this.pointerId !== null) return; // a second finger does not take the aim
      this.pointerId = p.id;
      this.from = { x: p.x, y: p.y };
      this.downAt = scene.time.now;
      this.moved = false;
      this.held = true;
      calls.onStart();
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.id !== this.pointerId || !p.isDown) return;
      const dx = p.x - this.from.x;
      const dy = p.y - this.from.y;
      if (!this.moved && Math.hypot(dx, dy) < tap.px) return;
      if (!this.moved) {
        // the aim starts from rest: the first pixels only told that this is no tap
        this.moved = true;
        this.from = { x: p.x, y: p.y };
        return;
      }
      calls.onDrag(dx, dy);
    });
    const lift = (p: Phaser.Input.Pointer): void => {
      if (p.id !== this.pointerId) return;
      const short = !this.moved && scene.time.now - this.downAt <= tap.seconds * 1000;
      this.release();
      if (short) calls.onTap();
    };
    scene.input.on('pointerup', lift);
    scene.input.on('pointerupoutside', lift);
    scene.input.on('gameout', () => this.release());
    this.nextZone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      calls.onNext();
    });
  }

  /** The finger is gone (lifted, or the phone went to sleep). */
  release(): void {
    this.pointerId = null;
    this.held = false;
  }

  /** Every frame; null: not on the screen. */
  update(v: StickView | null): void {
    if (!v) {
      if (this.key === '') return;
      this.key = '';
      this.release();
      this.g.clear();
      this.word.setVisible(false);
      this.nextIcon.setVisible(false);
      this.zone.disableInteractive();
      this.nextZone.disableInteractive();
      return;
    }
    const key = `${v.rect.x}|${v.rect.w}|${v.next.x}|${v.nextOn}|${v.state}|${v.word}|${Math.round(v.knob.x)}|${Math.round(v.knob.y)}|${Math.round(v.ring * 60)}|${this.held}`;
    if (key === this.key) return;
    this.key = key;
    const { rect } = v;
    const r = rect.w / 2;
    const cx = rect.x + r;
    const cy = rect.y + r;
    const colour = STICK_COLOUR[v.state];
    const g = this.g.clear();
    g.fillStyle(0x0c243e, this.held ? 0.5 : 0.36).fillCircle(cx, cy, r);
    g.lineStyle(1, 0xffffff, 0.35).strokeCircle(cx, cy, r - 0.5);
    g.lineStyle(1, 0xffffff, 0.3).lineBetween(cx - r + 6, cy, cx + r - 6, cy).lineBetween(cx, cy - r + 6, cx, cy + r - 6);
    if (v.ring > 0.01) {
      const start = -Math.PI / 2;
      g.lineStyle(4, colour, 0.95).beginPath().arc(cx, cy, r - 3, start, start + Math.PI * 2 * Math.min(0.9999, v.ring), false).strokePath();
    }
    const kr = Math.round(r * 0.62);
    const kx = Math.round(cx + v.knob.x);
    const ky = Math.round(cy + v.knob.y);
    const ready = v.state === 'hasty' || v.state === 'settled';
    g.fillStyle(ready ? colour : 0x24435f, ready ? 0.92 : 0.95).fillCircle(kx, ky, kr).lineStyle(this.held ? 2 : 1, ready ? 0x3c2210 : colour, 1).strokeCircle(kx, ky, kr - 0.5);
    paint(this.word, v.word, ready ? '#1b1b1b' : '#ffffff').setPosition(kx + 1, ky).setVisible(true);
    this.place(this.zone, rect);
    if (v.nextOn) {
      const n = v.next;
      const nr = n.w / 2;
      g.fillStyle(0x0c243e, 0.6).fillCircle(n.x + nr, n.y + nr, nr).lineStyle(1, 0xc8d7e6, 0.7).strokeCircle(n.x + nr, n.y + nr, nr - 0.5);
      this.nextIcon.setPosition(Math.round(n.x + nr) - 3, Math.round(n.y + nr)).setVisible(true);
      const ax = Math.round(n.x + nr) + 7;
      const ay = Math.round(n.y + nr);
      g.fillStyle(0xffe066, 1).fillTriangle(ax, ay - 4, ax + 5, ay, ax, ay + 4);
      this.place(this.nextZone, n);
    } else {
      this.nextIcon.setVisible(false);
      this.nextZone.disableInteractive();
    }
  }

  private place(z: Phaser.GameObjects.Zone, r: Rect): void {
    z.setPosition(r.x, r.y).setSize(r.w, r.h);
    if (!z.input?.enabled) z.setInteractive();
    z.input?.hitArea.setTo(0, 0, r.w, r.h);
  }
}
