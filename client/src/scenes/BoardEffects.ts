import type Phaser from 'phaser';
import { SHARK_SECONDS, WAVE_T, arcAt, flames, sharkAt } from '../view/boardFx';

/**
 * BS-1c: the small things of a wave: a grenade in the air, the fire it leaves, chips of a cut rope and the sharks. Each is a few
 * numbers here; the stage draws them into its two Graphics (under the men and over them) every frame while something moves.
 */
export class BoardEffects {
  private sharks: { x: number; y: number; age: number; phase: number }[] = [];
  private chips: { x: number; y: number; vx: number; vy: number; age: number }[] = [];
  private fire: { x: number; y: number; age: number; left: number } | null = null;

  reset(): void {
    this.sharks = [];
    this.chips = [];
    this.fire = null;
  }

  /** Moves everything on. True while there is something to redraw. */
  update(dt: number): boolean {
    for (const s of this.sharks) s.age += dt;
    this.sharks = this.sharks.filter((s) => s.age < SHARK_SECONDS);
    for (const c of this.chips) {
      c.age += dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 160 * dt;
    }
    this.chips = this.chips.filter((c) => c.age < 0.5);
    if (this.fire) {
      this.fire.age += dt;
      this.fire.left -= dt;
      if (this.fire.left <= 0) this.fire = null;
    }
    return this.sharks.length > 0 || this.chips.length > 0 || this.fire !== null;
  }

  /** A fire at (x, y) that burns `seconds`. */
  burn(x: number, y: number, seconds: number): void {
    this.fire = { x, y, age: 0, left: seconds };
  }

  get burning(): { x: number; y: number } | null {
    return this.fire;
  }

  shark(x: number, y: number, phase: number): void {
    this.sharks.push({ x, y, age: 0, phase });
  }

  splinters(x: number, y: number): void {
    for (let i = 0; i < 6; i++) this.chips.push({ x, y, vx: (i - 2.5) * 16, vy: -40 - 14 * (i % 3), age: 0 });
  }

  /** Under the men: the sharks in the water. */
  drawWater(g: Phaser.GameObjects.Graphics, k: number): void {
    for (const s of this.sharks) {
      const p = sharkAt(s.age, s.phase, 5 * k, 15 * k);
      const x = Math.round(s.x + p.x);
      const y = Math.round(s.y + p.y);
      const h = Math.round(9 * k * p.show);
      g.fillStyle(0x10283c, 0.55 * p.show).fillEllipse(x, y + 1, Math.round(9 * k), Math.round(17 * k));
      if (h < 2) continue;
      const w = Math.round(5 * k);
      g.fillStyle(0x0b1822, 1).fillTriangle(x - p.dir * w - p.dir, y + 1, x + p.dir * w + p.dir, y + 1, x - p.dir * 2, y - h - 1);
      g.fillStyle(0x6f7f8c, 1).fillTriangle(x - p.dir * w, y, x + p.dir * w, y, x - p.dir * 2, y - h);
      g.fillStyle(0xdfeefa, 0.9 * p.show).fillRect(x - w - 2, y + 1, 2 * w + 5, 1);
      for (let i = 1; i <= 3; i++) g.fillRect(x - p.dir * (w + 3 * i), y - i, 3, 1).fillRect(x - p.dir * (w + 3 * i), y + 2 + i, 3, 1);
    }
  }

  /** Over the men: flames and chips. */
  drawOver(g: Phaser.GameObjects.Graphics, k: number): void {
    const f = this.fire;
    if (f) {
      const list = flames(f.age, f.left, k);
      if (list.length > 0) g.fillStyle(0xff8a1e, 0.28).fillEllipse(f.x, f.y, Math.round(34 * k), Math.round(16 * k));
      for (const t of list) {
        const x = f.x + t.dx;
        const y = f.y + t.dy;
        const w = Math.max(2, Math.round(3 * k));
        g.fillStyle(0xc4301c, 1).fillTriangle(x - w, y, x + w, y, x, y - t.h);
        g.fillStyle(0xff9a2e, 1).fillTriangle(x - w + 1, y, x + w - 1, y, x, y - Math.round(t.h * 0.75));
        g.fillStyle(0xffe27a, 1).fillRect(x - 1, y - Math.round(t.h * 0.35), 2, Math.max(1, Math.round(t.h * 0.3)));
      }
    }
    for (const c of this.chips) g.fillStyle(c.age < 0.25 ? 0xe0a35c : 0x8a5a2e, 1).fillRect(Math.round(c.x), Math.round(c.y), 2, 2);
  }

  /** The grenade on its way, `t` seconds into the wave. */
  drawGrenade(g: Phaser.GameObjects.Graphics, t: number, from: { x: number; y: number }, to: { x: number; y: number }, k: number): void {
    if (t < WAVE_T.grenadeThrow || t >= WAVE_T.grenade) return;
    const p = arcAt(from, to, (t - WAVE_T.grenadeThrow) / (WAVE_T.grenade - WAVE_T.grenadeThrow), 34 * k);
    const r = Math.round(2.5 * k);
    g.fillStyle(0x0b0f14, 1).fillCircle(Math.round(p.x), Math.round(p.y), r);
    g.fillStyle(t % 0.12 < 0.06 ? 0xffe27a : 0xff7a2e, 1).fillRect(Math.round(p.x) - 1, Math.round(p.y) - r - 3, 3, 3);
  }
}
