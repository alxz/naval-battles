import type Phaser from 'phaser';
import { stripRect, stripTrack, stripThumb, stripValue, stripY, snapToNotch, SAIL_NOTCHES } from '../view/strips';
import type { StripName } from '../view/strips';
import { paint, textStyle } from './text';

const GOLD = 0xffe066;

/**
 * M4d-3 (your wish 4 Dec): the sails (left) and the gun elevation (right) as narrow vertical strips with notches on a phone:
 * put a finger on the strip and drag; the ship takes the value at once. Sails snap to 0 / 25 / 50 / 75 / 100 %; the gun strip has
 * notches at 100 / 200 / 300 / 400 m. The places come from view/strips.ts.
 */
export class Strips {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly zones: Record<StripName, Phaser.GameObjects.Zone>;
  private readonly labels: Phaser.GameObjects.Text[] = [];
  private active: { name: StripName; pointerId: number } | null = null;
  private dragValue = 0;
  private key = '';
  private width = 520;
  private height = 240;
  private visible = true;
  private readonly onSails: (value: number) => void;
  private readonly onGuns: (value: number) => void;

  constructor(scene: Phaser.Scene, onSails: (value: number) => void, onGuns: (value: number) => void) {
    this.onSails = onSails;
    this.onGuns = onGuns;
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(110);
    for (let i = 0; i < 4; i++) this.labels.push(scene.add.text(0, 0, '', textStyle('small', '#cfe6f7')).setScrollFactor(0).setDepth(111).setAlpha(0.8).setVisible(false));
    const zone = (name: StripName): Phaser.GameObjects.Zone => {
      const z = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(112).setInteractive();
      z.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        this.active = { name, pointerId: p.id };
        this.apply(p.y);
      });
      return z;
    };
    this.zones = { sails: zone('sails'), guns: zone('guns') };
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.active && p.id === this.active.pointerId && p.isDown) this.apply(p.y);
    });
    scene.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.active && p.id === this.active.pointerId) this.active = null;
    });
  }

  private apply(y: number): void {
    const a = this.active;
    if (!a) return;
    const r = stripRect(this.width, this.height, a.name);
    const raw = stripValue(r, y);
    if (a.name === 'sails') {
      this.dragValue = snapToNotch(raw, SAIL_NOTCHES);
      this.onSails(this.dragValue);
    } else {
      this.dragValue = raw;
      this.onGuns(raw);
    }
    this.key = '';
  }

  /** Show or hide both strips (the arena has no ship of yours). */
  setVisible(on: boolean): void {
    if (on === this.visible) return;
    this.visible = on;
    this.key = '';
    for (const z of Object.values(this.zones)) {
      if (on) z.setInteractive();
      else z.disableInteractive();
    }
    if (!on) {
      this.active = null;
      this.g.clear();
      for (const l of this.labels) l.setVisible(false);
    }
  }

  /** `sails`: the sails now (0..1); `guns`: the elevation now as a share of the maximum; `notches`: the gun strip's range notches. */
  update(width: number, height: number, sails: number, guns: number, notches: readonly { range: number; value: number }[]): void {
    if (!this.visible) return;
    this.width = width;
    this.height = height;
    const dragging = this.active;
    const sv = dragging?.name === 'sails' ? this.dragValue : sails;
    const gv = dragging?.name === 'guns' ? this.dragValue : guns;
    const key = `${width}|${height}|${sv.toFixed(3)}|${gv.toFixed(3)}|${notches.map((n) => n.range).join(',')}`;
    if (key === this.key) return;
    this.key = key;
    const g = this.g.clear();
    for (const name of ['sails', 'guns'] as const) {
      const r = stripRect(width, height, name);
      this.zones[name].setPosition(r.x, r.y).setSize(r.w, r.h);
      this.zones[name].input?.hitArea.setTo(0, 0, r.w, r.h);
      const value = name === 'sails' ? sv : gv;
      const t = stripTrack(r, name);
      g.fillStyle(0xffffff, 0.22);
      g.fillRect(t.x, t.y, t.w, t.h);
      g.lineStyle(1, 0xffffff, 0.6);
      g.strokeRect(t.x + 0.5, t.y + 0.5, t.w - 1, t.h - 1);
      // The part below the thumb is filled: the level at a glance.
      const th = stripThumb(r, value, name);
      g.fillStyle(GOLD, 0.35);
      g.fillRect(t.x + 1, th.y + 2, t.w - 2, t.y + t.h - 1 - (th.y + 2));
      // Notches: short ticks left of the track.
      g.lineStyle(1, 0xffffff, 0.8);
      const marks = name === 'sails' ? SAIL_NOTCHES.map((n) => n) : notches.map((n) => n.value);
      marks.forEach((m, i) => {
        const y = Math.round(stripY(r, m));
        const long = name === 'sails' ? i % 2 === 0 : true;
        g.lineBetween(t.x - (long ? 6 : 4), y, t.x - 1, y);
      });
      // The thumb: a bright bar a little wider and thicker than the track.
      g.fillStyle(GOLD, 1);
      g.fillRect(th.x, th.y, th.w, th.h);
    }
    // The range numbers of the gun strip, right of the ticks.
    const gr = stripRect(width, height, 'guns');
    this.labels.forEach((label, i) => {
      const n = notches[i];
      if (!n) return void label.setVisible(false);
      paint(label.setVisible(true), String(n.range)).setPosition(stripTrack(gr, 'guns').x - 30, Math.round(stripY(gr, n.value)) - 5);
    });
  }
}
