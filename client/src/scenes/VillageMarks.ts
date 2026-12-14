import Phaser from 'phaser';
import { VILLAGES } from '../sim/villages';
import type { ChartVillage } from '../view/villageUi';
import { showCannon } from './CannonArt';

const RING = 0xffd27a;
const DANGER = 0xe0503c;

/** No villages (the arena): the rings hide too. */
export const NO_VILLAGES: readonly ChartVillage[] = [];

/**
 * VIL-2: what you see of a village at sea: a dotted sand-gold ring round its pier's landing place (land your boats inside it,
 * going slowly), the pier as planks, and the flag your side last saw over the village (none: never seen, or no flag).
 * A picture only; the rules are in sim/villages.ts.
 */
export class VillageMarks {
  private readonly marks: { ring: Phaser.GameObjects.Graphics; flag: Phaser.GameObjects.Image }[] = [];
  private drawnScale = Number.NaN;
  // VIL-6: per village the ground under its guns, the smoke over wrecks, and the gun pictures (MP 18).
  private readonly guns: { g: Phaser.GameObjects.Graphics; smoke: Phaser.GameObjects.Graphics; cannons: Phaser.GameObjects.Image[]; drawn: string }[] = [];

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  update(pxPerMetre: number, seconds: number, villages: readonly ChartVillage[], piers: readonly { x: number; y: number; rootX: number; rootY: number }[], turnRad = 0): void {
    const s = pxPerMetre;
    while (this.marks.length < piers.length) {
      this.marks.push({ ring: this.scene.add.graphics().setDepth(0.9), flag: this.scene.add.image(0, 0, 'flag-pirates').setOrigin(0, 1).setDepth(3.9).setVisible(false) });
      this.drawnScale = Number.NaN;
    }
    if (s !== this.drawnScale) {
      this.drawnScale = s;
      this.marks.forEach((m, i) => this.draw(m.ring, s, piers[i]));
    }
    const turn = seconds * 0.03;
    // Every pier has its ring (you see the pier when you sail there); a flag only over villages your side knows (ids from 1).
    this.marks.forEach((m, i) => {
      const p = piers[i];
      if (p) m.ring.setPosition(p.x * s, p.y * s).setRotation(turn).setVisible(villages !== NO_VILLAGES);
      m.flag.setVisible(false);
    });
    this.updateGuns(s, villages, turnRad);
    villages.forEach((v) => {
      const m = this.marks[v.id - 1];
      if (!m) return;
      const key = v.shown && v.shown !== 'none' ? `flag-${v.shown}` : null;
      if (key && this.scene.textures.exists(key)) {
        if (m.flag.texture.key !== key) m.flag.setTexture(key);
        m.flag.setPosition(Math.round(v.x * s), Math.round(v.y * s) - 10).setVisible(true);
      } else m.flag.setVisible(false);
    });
  }

  /** VIL-6: the guns on the shore and, when they fire at you, their reach as a dashed red arc. */
  private updateGuns(s: number, villages: readonly ChartVillage[], turnRad: number): void {
    while (this.guns.length < this.marks.length) this.guns.push({ g: this.scene.add.graphics().setDepth(1), smoke: this.scene.add.graphics().setDepth(1.02), cannons: [], drawn: '' });
    const shown = new Set<number>();
    for (const v of villages) {
      const slot = this.guns[v.id - 1];
      if (!slot || !v.guns) continue;
      shown.add(v.id - 1);
      const seaward = v.seawardRad ?? 0;
      const key = `${s}:${v.guns.map((g) => (g.down ? 'x' : 'o')).join('')}:${v.danger ? 1 : 0}`;
      if (slot.drawn !== key) {
        slot.drawn = key;
        this.drawGuns(slot.g, slot.smoke, s, v.guns, seaward, !!v.danger);
      }
      v.guns.forEach((spot, k) => {
        const image = slot.cannons[k] ?? (slot.cannons[k] = this.scene.add.image(0, 0, 'cannon_field_1x', 0).setDepth(1.01));
        showCannon(image, spot.down ? 'wreck' : 'field', spot.x, spot.y, seaward, s, turnRad);
        image.setVisible(true);
      });
      // MP 18b: a smaller garrison mounts fewer guns: hide the pictures left over.
      for (let k = v.guns.length; k < slot.cannons.length; k++) slot.cannons[k]!.setVisible(false);
    }
    this.guns.forEach((slot, i) => {
      const on = shown.has(i);
      slot.g.setVisible(on);
      slot.smoke.setVisible(on);
      if (!on) for (const c of slot.cannons) c.setVisible(false);
    });
  }

  private drawGuns(g: Phaser.GameObjects.Graphics, smoke: Phaser.GameObjects.Graphics, s: number, spots: readonly { x: number; y: number; down: boolean }[], seaward: number, danger: boolean): void {
    g.clear();
    smoke.clear();
    const ux = Math.cos(seaward);
    const uy = Math.sin(seaward);
    for (const spot of spots) {
      const x = spot.x * s;
      const y = spot.y * s;
      // Trodden earth under the gun, with a few fascines in front of the wheels.
      g.fillStyle(0x6b5a3a, 0.85).fillCircle(x, y, 7 * s);
      g.fillStyle(0x8c7850, 1).fillCircle(x - s, y - s, 5 * s);
      for (let k = -2; k <= 2; k++) {
        const a = seaward + k * 0.38;
        g.fillStyle(k % 2 === 0 ? 0x4f361e : 0x5f7d3a, 1).fillCircle(x + Math.cos(a) * 8.5 * s, y + Math.sin(a) * 8.5 * s, 1.6 * s);
      }
      // VIL-7: a little smoke stands over a wreck.
      if (spot.down) smoke.fillStyle(0x55555c, 0.6).fillCircle(x - ux * 2 * s, y - uy * 2 * s - 6 * s, 3.5 * s).fillStyle(0x8a8a92, 0.5).fillCircle(x + 3 * s, y - 12 * s, 4.5 * s);
    }
    const mid = spots[0];
    if (!danger || !mid) return;
    const half = (VILLAGES.guns.arcDeg / 2) * (Math.PI / 180);
    const r = VILLAGES.guns.rangeM * s;
    const dashes = 18;
    g.lineStyle(1, DANGER, 0.7);
    for (let i = 0; i < dashes; i++) {
      const a = seaward - half + (i / dashes) * half * 2;
      const b = a + half / dashes;
      g.lineBetween(mid.x * s + Math.cos(a) * r, mid.y * s + Math.sin(a) * r, mid.x * s + Math.cos(b) * r, mid.y * s + Math.sin(b) * r);
    }
  }

  private draw(g: Phaser.GameObjects.Graphics, s: number, p: { x: number; y: number; rootX: number; rootY: number } | undefined): void {
    g.clear();
    if (!p) return;
    const r = VILLAGES.landRadiusM * s;
    const dashes = 48;
    g.lineStyle(1, RING, 0.55);
    for (let i = 0; i < dashes; i++) {
      const a = (i / dashes) * Math.PI * 2;
      const b = a + (Math.PI * 2) / dashes / 2;
      g.lineBetween(Math.cos(a) * r, Math.sin(a) * r, Math.cos(b) * r, Math.sin(b) * r);
    }
    // The pier as planks, from its root on the shore to the landing end (relative to the ring's centre, the landing end).
    const dx = (p.rootX - p.x) * s;
    const dy = (p.rootY - p.y) * s;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const ux = dx / len;
    const uy = dy / len;
    const w = Math.max(2, 4 * s);
    g.lineStyle(w, 0x7a5532, 1).lineBetween(0, 0, dx, dy);
    g.lineStyle(1, 0x4f361e, 1);
    for (let k = 0; k <= len; k += Math.max(2, 3 * s)) g.lineBetween(ux * k - uy * w * 0.5, uy * k + ux * w * 0.5, ux * k + uy * w * 0.5, uy * k - ux * w * 0.5);
    // A mooring post at the end.
    g.fillStyle(0x3b2a18, 1).fillRect(-1, -1, 3, 3);
  }
}
