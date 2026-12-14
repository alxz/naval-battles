import Phaser from 'phaser';
import { VILLAGES } from '../sim/villages';
import type { ChartVillage } from '../view/villageUi';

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
  private readonly guns: { g: Phaser.GameObjects.Graphics; drawn: string }[] = []; // VIL-6

  private readonly scene: Phaser.Scene;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  update(pxPerMetre: number, seconds: number, villages: readonly ChartVillage[], piers: readonly { x: number; y: number; rootX: number; rootY: number }[]): void {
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
    this.updateGuns(s, villages);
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

  /** VIL-6: the little guns on the shore and, when they fire at you, their reach as a dashed red arc. */
  private updateGuns(s: number, villages: readonly ChartVillage[]): void {
    while (this.guns.length < this.marks.length) this.guns.push({ g: this.scene.add.graphics().setDepth(1), drawn: '' });
    const shown = new Set<number>();
    for (const v of villages) {
      const slot = this.guns[v.id - 1];
      if (!slot || !v.guns) continue;
      shown.add(v.id - 1);
      const key = `${s}:${v.guns.map((g) => (g.down ? 'x' : 'o')).join('')}:${v.danger ? 1 : 0}`;
      if (slot.drawn !== key) {
        slot.drawn = key;
        this.drawGuns(slot.g, s, v.guns, v.seawardRad ?? 0, !!v.danger);
      }
    }
    this.guns.forEach((slot, i) => slot.g.setVisible(shown.has(i)));
  }

  private drawGuns(g: Phaser.GameObjects.Graphics, s: number, spots: readonly { x: number; y: number; down: boolean }[], seaward: number, danger: boolean): void {
    g.clear();
    const ux = Math.cos(seaward);
    const uy = Math.sin(seaward);
    for (const spot of spots) {
      const x = spot.x * s;
      const y = spot.y * s;
      if (spot.down) {
        // VIL-7: a wreck: the barrel lies askew, one wheel is off, a little smoke stands over it.
        g.fillStyle(0x3b2a18, 1).fillCircle(x + uy * 4 * s, y - ux * 4 * s, 2 * s);
        g.lineStyle(Math.max(2, 3 * s), 0x1c1c22, 1).lineBetween(x - uy * 5 * s, y + ux * 5 * s, x + ux * 4 * s, y + uy * 4 * s);
        g.fillStyle(0x55555c, 0.7).fillCircle(x, y - 4 * s, 4 * s).fillStyle(0x8a8a92, 0.55).fillCircle(x + 3 * s, y - 10 * s, 5 * s);
        continue;
      }
      // An earth bank in front, the wheels and a dark barrel pointing out to sea.
      g.fillStyle(0x6b5a3a, 1).fillCircle(x + ux * 3 * s, y + uy * 3 * s, 5 * s);
      g.fillStyle(0x3b2a18, 1).fillCircle(x - uy * 3 * s, y + ux * 3 * s, 2 * s).fillCircle(x + uy * 3 * s, y - ux * 3 * s, 2 * s);
      g.lineStyle(Math.max(2, 3 * s), 0x1c1c22, 1).lineBetween(x - ux * 3 * s, y - uy * 3 * s, x + ux * 8 * s, y + uy * 8 * s);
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
