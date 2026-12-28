import { STEPS_PER_SECOND } from '../sim/time';
import Phaser from 'phaser';
import type { Happening, World } from '../sim/types';

/**
 * LS-1 (D110): the finds at sea that the watcher knows of (view/finds.ts knownFinds), drawn by code each frame (only a few):
 *   wreckage  - three planks and a barrel that bob, a pale ring so it can be found
 *   bottle    - a green bottle with a cork, rocking, a glint now and then
 *   castaways - a raft with three figures (one waves), a fire and a column of smoke drifting down the wind
 * A find blinks in its last 20 s. Pure picture: the rules are in sim/happenings.ts.
 */
export class FindsView {
  private readonly g: Phaser.GameObjects.Graphics;
  private clock = 0;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(1.35);
  }

  update(world: World, finds: readonly Happening[], s: number, dt: number): void {
    this.clock += dt;
    const g = this.g.clear();
    const k = Math.max(1.5, s * 1.5); // a little bigger than life, so a find is not lost at zoom 1
    const down = world.wind.fromRad + Math.PI;
    for (const h of finds) {
      const left = (h.untilTick - world.tick) / STEPS_PER_SECOND;
      if (left < 20 && Math.floor(this.clock * 4) % 2 === 0) continue;
      const x = h.x * s;
      const y = h.y * s;
      const bob = Math.sin(this.clock * 2 + h.id) * 0.8 * k;
      const pulse = (this.clock * 0.6 + h.id * 0.29) % 1;
      g.lineStyle(1, h.kind === 'castaways' ? 0xffd27a : 0xdff3ff, 0.6 * (1 - pulse));
      g.strokeCircle(x, y, (8 + 22 * pulse) * k);
      if (h.kind === 'flotsam') this.flotsam(g, x, y + bob, k, h.id);
      else if (h.kind === 'bottle') this.bottle(g, x, y + bob, k);
      else this.castaways(g, x, y + bob, k, down);
    }
  }

  private flotsam(g: Phaser.GameObjects.Graphics, x: number, y: number, k: number, id: number): void {
    const planks = [
      [-6, -2, 0.3],
      [-2, 3, -0.4],
      [3, -3, 0.9],
    ] as const;
    g.fillStyle(0x7a5230, 1);
    planks.forEach(([dx, dy, a], i) => {
      const ang = a + Math.sin(this.clock * 0.7 + id + i) * 0.15;
      const c = Math.cos(ang) * 5 * k;
      const sn = Math.sin(ang) * 5 * k;
      g.lineStyle(2 * k, i === 1 ? 0x5e3d22 : 0x7a5230, 1);
      g.lineBetween(x + dx * k - c, y + dy * k - sn, x + dx * k + c, y + dy * k + sn);
    });
    g.fillStyle(0x8a5a2b, 1);
    g.fillCircle(x + 1 * k, y + 1 * k, 2.6 * k);
    g.lineStyle(1, 0x3d2614, 1);
    g.strokeCircle(x + 1 * k, y + 1 * k, 2.6 * k);
  }

  private bottle(g: Phaser.GameObjects.Graphics, x: number, y: number, k: number): void {
    const a = 0.6 + Math.sin(this.clock * 1.7) * 0.35;
    const c = Math.cos(a);
    const sn = Math.sin(a);
    g.lineStyle(3 * k, 0x2f8f4e, 1);
    g.lineBetween(x - c * 3 * k, y - sn * 3 * k, x + c * 2 * k, y + sn * 2 * k);
    g.lineStyle(1.5 * k, 0x2f8f4e, 1);
    g.lineBetween(x + c * 2 * k, y + sn * 2 * k, x + c * 4 * k, y + sn * 4 * k);
    g.fillStyle(0xc49a5a, 1);
    g.fillCircle(x + c * 4.5 * k, y + sn * 4.5 * k, 0.9 * k);
    if ((this.clock * 0.5) % 1 < 0.12) {
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(x - c * 1 * k, y - sn * 1 * k - 1 * k, 0.8 * k);
    }
  }

  private castaways(g: Phaser.GameObjects.Graphics, x: number, y: number, k: number, down: number): void {
    // the raft
    g.fillStyle(0x8a6238, 1);
    g.fillRect(x - 7 * k, y - 3 * k, 14 * k, 6 * k);
    g.lineStyle(1, 0x5a3d1f, 1);
    for (let i = -5; i <= 5; i += 3.3) g.lineBetween(x + i * k, y - 3 * k, x + i * k, y + 3 * k);
    // three figures (shirts), one waves
    const shirts = [0xd9d9d9, 0xb3483a, 0x3a5fa0];
    shirts.forEach((c, i) => {
      const fx = x + (i - 1) * 3.5 * k;
      g.fillStyle(c, 1);
      g.fillRect(fx - 1 * k, y - 2 * k, 2 * k, 3 * k);
      g.fillStyle(0xe0b48a, 1);
      g.fillCircle(fx, y - 3 * k, 0.9 * k);
      if (i === 2) {
        const up = Math.sin(this.clock * 6) > 0 ? -4 : -3;
        g.lineStyle(1 * k, 0xe0b48a, 1);
        g.lineBetween(fx + 1 * k, y - 1.5 * k, fx + 2.5 * k, y + up * k);
      }
    });
    // the fire
    const flick = 0.7 + 0.3 * Math.sin(this.clock * 13);
    g.fillStyle(0xff8c1a, 1);
    g.fillTriangle(x + 5 * k, y + 1 * k, x + 6 * k, y - 3 * flick * k, x + 7 * k, y + 1 * k);
    g.fillStyle(0xffe066, 1);
    g.fillTriangle(x + 5.5 * k, y + 1 * k, x + 6 * k, y - 1.5 * flick * k, x + 6.5 * k, y + 1 * k);
    // the smoke: puffs that rise and drift down the wind
    for (let i = 0; i < 7; i++) {
      const t = (this.clock * 0.35 + i / 7) % 1;
      const r = (1.5 + 4 * t) * k;
      const sx = x + 6 * k + Math.cos(down) * 26 * t * k;
      const sy = y - 3 * k + Math.sin(down) * 26 * t * k - 14 * t * k;
      g.fillStyle(0x9a9a9a, 0.55 * (1 - t));
      g.fillCircle(sx, sy, r);
    }
  }
}
