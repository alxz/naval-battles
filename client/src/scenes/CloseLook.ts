import type Phaser from 'phaser';
import { WHOLE, keepIn, lookCloser } from '../view/closeLook';
import type { Look } from '../view/closeLook';
import { inside } from '../view/boardingLayout';
import type { Rect } from '../view/boardingLayout';

const SLOP_PX = 10;
const DOUBLE_MS = 350;

/**
 * MOB-3b: two fingers over a part of the screen look closer, one finger moves the picture, a double tap goes there and back. It only keeps the
 * numbers (`look`); whoever draws the picture uses them. The mouse wheel does the same on a computer.
 */
export class CloseLook {
  look: Look = WHOLE;
  /** The fingers that are down now looked at the picture: when they go up, that is no press of a button. */
  used = false;
  private readonly scene: Phaser.Scene;
  private readonly max: number;
  private frame: Rect | null = null;
  private pinch: { dist: number; zoom: number } | null = null;
  private drag: { x: number; y: number; from: Look } | null = null;
  private lastTap = { x: 0, y: 0, at: -Infinity };

  constructor(scene: Phaser.Scene, max: number) {
    this.scene = scene;
    this.max = max;
    scene.input.on('wheel', (p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      if (this.frame && inside(this.frame, p.x, p.y)) this.to(this.look.zoom + (dy < 0 ? 1 : -1), p.x, p.y);
    });
  }

  /** Every frame: where the picture is; null: it is not to be looked at closer (the look goes back to the whole). */
  update(frame: Rect | null): void {
    this.frame = frame;
    if (!frame) {
      this.look = WHOLE;
      this.pinch = null;
      this.drag = null;
      return;
    }
    this.look = keepIn(this.look, frame.w, frame.h, this.max);
    // (a computer has no second finger: Phaser gives undefined there, whatever its types say)
    const a = this.scene.input.pointer1 as Phaser.Input.Pointer | undefined;
    const b = this.scene.input.pointer2 as Phaser.Input.Pointer | undefined;
    if (a?.isDown && b?.isDown) {
      const dist = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
      const x = (a.x + b.x) / 2;
      const y = (a.y + b.y) / 2;
      if (!this.pinch) {
        if (!inside(frame, x, y)) return;
        this.pinch = { dist, zoom: this.look.zoom };
        this.used = true;
      }
      this.drag = null;
      this.to((this.pinch.zoom * dist) / this.pinch.dist, x, y);
      return;
    }
    if (this.pinch) {
      this.pinch = null;
      this.to(Math.round(this.look.zoom), frame.x + frame.w / 2, frame.y + frame.h / 2); // whole sizes only: the pixels stay even
    }
    const p = this.scene.input.activePointer;
    if (!p.isDown || this.used && !this.drag) {
      this.drag = null;
      return;
    }
    if (this.drag) this.look = keepIn({ zoom: this.look.zoom, x: this.drag.from.x + p.x - this.drag.x, y: this.drag.from.y + p.y - this.drag.y }, frame.w, frame.h, this.max);
    else if (this.look.zoom > 1 && inside(frame, p.downX, p.downY) && Math.hypot(p.x - p.downX, p.y - p.downY) > SLOP_PX) {
      this.drag = { x: p.downX, y: p.downY, from: this.look };
      this.used = true;
    }
  }

  /** A first finger comes down: a new press begins. */
  begin(): void {
    const second = this.scene.input.pointer2 as Phaser.Input.Pointer | undefined;
    if (!second?.isDown || !this.scene.input.pointer1.isDown) this.used = false;
  }

  /** A tap that hit no button: the second one in the same place looks closer, or back at the whole. */
  tap(x: number, y: number): void {
    if (!this.frame || !inside(this.frame, x, y)) return;
    const now = performance.now();
    const twice = now - this.lastTap.at < DOUBLE_MS && Math.hypot(x - this.lastTap.x, y - this.lastTap.y) < 24;
    this.lastTap = { x, y, at: twice ? -Infinity : now };
    if (twice) this.to(this.look.zoom > 1 ? 1 : 2, x, y);
  }

  private to(zoom: number, x: number, y: number): void {
    const f = this.frame;
    if (f) this.look = lookCloser(this.look, zoom, x - f.x, y - f.y, f.w, f.h, this.max);
  }
}
