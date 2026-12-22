import type Phaser from 'phaser';
import { stripRect, stripTrack, stripThumb, stripValue, stripY } from '../view/strips';
import { paint, textStyle } from './text';

const GOLD = 0xffe066;

/**
 * M4d-3 (your wish 4 Dec): the gun elevation as a narrow vertical strip with notches at 100 / 200 / 300 / 400 m on a phone: put a finger on it
 * and drag; the guns take the value at once. (HC-8: the sail strip at the left edge went: the movement pad sets the sails.) Places: view/strips.ts.
 */
export class Strips {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly zone: Phaser.GameObjects.Zone;
  private readonly labels: Phaser.GameObjects.Text[] = [];
  private pointerId: number | null = null;
  private dragValue = 0;
  private key = '';
  private width = 520;
  private height = 240;
  private visible = true;
  private readonly onGuns: (value: number) => void;

  constructor(scene: Phaser.Scene, onGuns: (value: number) => void) {
    this.onGuns = onGuns;
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(110);
    for (let i = 0; i < 4; i++) this.labels.push(scene.add.text(0, 0, '', textStyle('small', '#cfe6f7')).setOrigin(1, 0).setScrollFactor(0).setDepth(112).setAlpha(0.9).setVisible(false));
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(112).setInteractive();
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.pointerId = p.id;
      this.apply(p.y);
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.id === this.pointerId && p.isDown) this.apply(p.y);
    });
    scene.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (p.id === this.pointerId) this.pointerId = null;
    });
  }

  private apply(y: number): void {
    this.dragValue = stripValue(stripRect(this.width, this.height), y);
    this.onGuns(this.dragValue);
    this.key = '';
  }

  /** Show or hide the strip (the arena has no ship of yours). */
  setVisible(on: boolean): void {
    if (on === this.visible) return;
    this.visible = on;
    this.key = '';
    if (on) this.zone.setInteractive();
    else {
      this.zone.disableInteractive();
      this.pointerId = null;
      this.g.clear();
      for (const l of this.labels) l.setVisible(false);
    }
  }

  /** `guns`: the elevation now as a share of the maximum; `notches`: the range notches. */
  update(width: number, height: number, guns: number, notches: readonly { range: number; value: number }[]): void {
    if (!this.visible) return;
    this.width = width;
    this.height = height;
    const value = this.pointerId !== null ? this.dragValue : guns;
    const key = `${width}|${height}|${value.toFixed(3)}|${notches.map((n) => n.range).join(',')}`;
    if (key === this.key) return;
    this.key = key;
    const g = this.g.clear();
    const r = stripRect(width, height);
    this.zone.setPosition(r.x, r.y).setSize(r.w, r.h);
    this.zone.input?.hitArea.setTo(0, 0, r.w, r.h);
    const t = stripTrack(r);
    g.fillStyle(0xffffff, 0.22).fillRect(t.x, t.y, t.w, t.h).lineStyle(1, 0xffffff, 0.6).strokeRect(t.x + 0.5, t.y + 0.5, t.w - 1, t.h - 1);
    // The part below the thumb is filled: the level at a glance.
    const th = stripThumb(r, value);
    g.fillStyle(GOLD, 0.35).fillRect(t.x + 1, th.y + 2, t.w - 2, t.y + t.h - 1 - (th.y + 2));
    // Notches: short ticks left of the track, the range beside them.
    g.lineStyle(1, 0xffffff, 0.8);
    this.labels.forEach((label, i) => {
      const n = notches[i];
      if (!n) return void label.setVisible(false);
      const y = Math.round(stripY(r, n.value));
      g.lineBetween(t.x - 5, y, t.x - 1, y);
      paint(label.setVisible(true), String(n.range)).setPosition(t.x - 6, y - 5);
    });
    // The thumb: a bright bar a little wider and thicker than the track.
    g.fillStyle(GOLD, 1).fillRect(th.x, th.y, th.w, th.h);
  }
}
