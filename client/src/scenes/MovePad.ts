import type Phaser from 'phaser';
import type { Rect } from '../view/hudLayout';
import { padDirection } from '../view/movePad';
import type { PadDirection } from '../view/movePad';

const GOLD = 0xffe066;

/**
 * HC-8 (your wish 22 Dec): the movement pad of a touch screen, see-through, in the left bottom corner: left / right hold the rudder, up / down set
 * the sails (a step at once, then on and on while held). The thumb may slide from one position to another and off the pad: it steers until it lifts.
 */
export class MovePad {
  /** What the thumb holds now. */
  held: PadDirection | null = null;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly zone: Phaser.GameObjects.Zone;
  private readonly onSailStep: (direction: 1 | -1) => void;
  private pointerId: number | null = null;
  private rect: Rect = { x: 0, y: 0, w: 10, h: 10 };
  private visible = true;
  private rest = 1; // MOB-1: how strong the pad is while no thumb lies on it (pale on a quiet sea)

  constructor(scene: Phaser.Scene, onSailStep: (direction: 1 | -1) => void) {
    this.onSailStep = onSailStep;
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(110);
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(112).setInteractive();
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      if (this.pointerId !== null && this.pointerId !== p.id) return; // a second finger does not take the helm
      this.pointerId = p.id;
      this.point(p);
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.id === this.pointerId && p.isDown) this.point(p);
    });
    const lift = (p: Phaser.Input.Pointer): void => {
      if (p.id === this.pointerId) this.release();
    };
    scene.input.on('pointerup', lift);
    scene.input.on('pointerupoutside', lift);
    scene.input.on('gameout', () => this.release()); // the finger left the page: let the rudder go
  }

  private point(p: Phaser.Input.Pointer): void {
    const next = padDirection(this.rect, p.x, p.y, this.held);
    if (next === this.held) return;
    this.held = next;
    if (next === 'up') this.onSailStep(1);
    if (next === 'down') this.onSailStep(-1);
    this.draw();
  }

  private release(): void {
    this.pointerId = null;
    this.g.setAlpha(this.rest);
    if (this.held === null) return;
    this.held = null;
    this.draw();
  }

  layout(rect: Rect): void {
    this.rect = rect;
    this.zone.setPosition(rect.x, rect.y).setSize(rect.w, rect.h);
    this.zone.input?.hitArea.setTo(0, 0, rect.w, rect.h);
    this.draw();
  }

  /** MOB-1: pale on a quiet sea, full in a fight; under the thumb always full. */
  setRest(alpha: number): void {
    if (alpha === this.rest) return;
    this.rest = alpha;
    this.draw();
  }

  setVisible(on: boolean): void {
    this.visible = on;
    if (on) this.zone.setInteractive();
    else {
      this.zone.disableInteractive();
      this.release();
    }
    this.draw();
  }

  private draw(): void {
    const g = this.g.clear().setAlpha(this.pointerId !== null ? 1 : this.rest);
    if (!this.visible) return;
    const r = this.rect.w / 2;
    const cx = this.rect.x + r;
    const cy = this.rect.y + r;
    g.fillStyle(0x0c243e, 0.28).fillCircle(cx, cy, r); // MOB-1: a dark ground, so the pad is seen on snow and sand
    g.fillStyle(0xffffff, 0.12).fillCircle(cx, cy, r).lineStyle(1, 0xffffff, 0.45).strokeCircle(cx, cy, r - 0.5);
    const arm = Math.round(r * 0.6); // the width of an arm of the cross
    const len = Math.round(r * 0.9);
    g.fillStyle(0xffffff, 0.16).fillRect(cx - len, cy - arm / 2, 2 * len, arm).fillRect(cx - arm / 2, cy - len, arm, len - arm / 2).fillRect(cx - arm / 2, cy + arm / 2, arm, len - arm / 2);
    const a = Math.round(arm * 0.32); // half an arrow
    for (const [dir, dx, dy] of [['left', -1, 0], ['right', 1, 0], ['up', 0, -1], ['down', 0, 1]] as const) {
      const on = this.held === dir;
      const x = cx + dx * r * 0.62;
      const y = cy + dy * r * 0.62;
      if (on) g.fillStyle(GOLD, 0.35).fillCircle(x, y, arm * 0.62);
      g.fillStyle(on ? GOLD : 0xffffff, on ? 1 : 0.7).fillTriangle(x + dx * a, y + dy * a, x - dx * a + dy * a * 1.3, y - dy * a + dx * a * 1.3, x - dx * a - dy * a * 1.3, y - dy * a - dx * a * 1.3);
    }
    g.fillStyle(0xffffff, 0.35).fillCircle(cx, cy, Math.max(2, r * 0.08));
  }
}
