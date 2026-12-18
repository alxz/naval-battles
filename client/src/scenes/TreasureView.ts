import Phaser from 'phaser';
import { placesOf, spotsOf } from '../sim/treasure';
import type { World } from '../sim/types';

/**
 * LS-4 (D110): what a captain sees of his treasure in the world, drawn by code each frame:
 *   the X       a red X on the beach once his lookout has seen it (a map's mark), with a faint pulse so it can be found
 *   the dig     a pile of sand, two figures with spades, and a ring around the ship that fills as the work goes on
 *   the wreck   (known) a dark hull under the water, bubbles rising, a pale ring
 *   the cove    (known) a lantern on a post at the water's edge, a dinghy
 *   ice cove    (known) penguins on the ice that waddle away from a ship coming close
 * Pure picture: the rules are in sim/treasure.ts.
 */
export class TreasureView {
  private readonly g: Phaser.GameObjects.Graphics;
  private clock = 0;

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(1.36);
  }

  update(world: World, watcherId: number, seeAll: boolean, s: number, dt: number): void {
    this.clock += dt;
    const g = this.g.clear();
    const t = world.treasure;
    if (!t) return;
    const k = Math.max(1.5, s * 1.5);
    const spots = spotsOf();
    const places = placesOf();
    // the X of a map the watcher holds
    for (const m of t.maps) {
      if ((!seeAll && m.shipId !== watcherId) || !m.revealed || t.dug.includes(m.spot)) continue;
      const sp = spots[m.spot];
      if (!sp) continue;
      const x = sp.x * s;
      const y = sp.y * s;
      const pulse = (this.clock * 0.7) % 1;
      g.lineStyle(1, 0xc0392b, 0.7 * (1 - pulse));
      g.strokeCircle(x, y, (4 + 14 * pulse) * k);
      g.lineStyle(2 * Math.max(1, k * 0.6), 0xc0392b, 1);
      g.lineBetween(x - 3 * k, y - 3 * k, x + 3 * k, y + 3 * k);
      g.lineBetween(x - 3 * k, y + 3 * k, x + 3 * k, y - 3 * k);
    }
    // work going on (anyone's: the dust is seen by all)
    for (const d of t.digs) {
      const ship = world.ships.find((q) => q.id === d.shipId);
      if (!ship) continue;
      const total = d.what === 'dig' ? 40 : 60;
      const done = 1 - Math.max(0, d.leftS) / total;
      const ring = 22 * k;
      g.lineStyle(2, 0xffe08a, 0.9);
      g.beginPath().arc(ship.x * s, ship.y * s, ring, -Math.PI / 2, -Math.PI / 2 + done * Math.PI * 2).strokePath();
      if (d.what === 'dig') {
        const sp = spots[d.target];
        if (!sp) continue;
        const x = sp.x * s;
        const y = sp.y * s;
        g.fillStyle(0x8a6a3c, 1);
        g.fillTriangle(x - 4 * k, y + 2 * k, x, y - 3 * k, x + 4 * k, y + 2 * k);
        for (let i = 0; i < 2; i++) {
          const fx = x + (i === 0 ? -6 : 6) * k;
          const swing = Math.sin(this.clock * 6 + i * 2) * 1.5 * k;
          g.fillStyle(i === 0 ? 0xb3483a : 0x3a5fa0, 1);
          g.fillRect(fx - 1 * k, y - 3 * k, 2 * k, 3.5 * k);
          g.fillStyle(0xe0b48a, 1);
          g.fillCircle(fx, y - 4 * k, 1 * k);
          g.lineStyle(1, 0x5a3d1f, 1);
          g.lineBetween(fx, y - 2 * k, fx + (i === 0 ? 3 : -3) * k, y + 1 * k + swing);
        }
      } else {
        for (let i = 0; i < 5; i++) {
          const u = (this.clock * 0.8 + i / 5) % 1;
          g.fillStyle(0xffffff, 0.7 * (1 - u));
          g.fillCircle(ship.x * s + Math.sin(i * 3 + this.clock) * 5 * k, ship.y * s - u * 14 * k, 1.2 * k);
        }
      }
    }
    // places this watcher has found
    t.known.forEach(([sid, pl]) => {
      if (!seeAll && sid !== watcherId) return;
      const q = places[pl];
      if (!q) return;
      const x = q.x * s;
      const y = q.y * s;
      if (q.kind === 'wreck') {
        g.fillStyle(0x1b2a3a, 0.55);
        g.fillEllipse(x, y, 26 * k, 9 * k);
        g.lineStyle(1, 0x5a3d1f, 0.8);
        g.lineBetween(x - 8 * k, y - 4 * k, x - 6 * k, y + 4 * k);
        g.lineBetween(x + 2 * k, y - 4 * k, x + 4 * k, y + 4 * k);
        for (let i = 0; i < 3; i++) {
          const u = (this.clock * 0.5 + i / 3) % 1;
          g.fillStyle(0xffffff, 0.6 * (1 - u));
          g.fillCircle(x + (i - 1) * 5 * k, y - u * 12 * k, 1 * k);
        }
      } else if (q.kind === 'cove') {
        g.lineStyle(1, 0x5a3d1f, 1);
        g.lineBetween(x, y, x, y - 8 * k);
        const flick = 0.8 + 0.2 * Math.sin(this.clock * 9);
        g.fillStyle(0xffd27a, 0.9);
        g.fillCircle(x, y - 9 * k, 1.6 * k * flick);
        g.fillStyle(0x6b4526, 1);
        g.fillEllipse(x + 7 * k, y + 2 * k, 7 * k, 2.4 * k);
      } else {
        for (let i = 0; i < 5; i++) {
          const near = world.ships.some((q2) => !q2.sunk && Math.hypot(q2.x - q.x, q2.y - q.y) < 160);
          const fx = x + (i - 2) * 6 * k + (near ? (i % 2 === 0 ? -1 : 1) * 10 * k : 0);
          const fy = y - 4 * k + Math.sin(this.clock * (near ? 8 : 2) + i) * 0.8 * k;
          g.fillStyle(0x1c1c24, 1);
          g.fillEllipse(fx, fy, 2.6 * k, 4 * k);
          g.fillStyle(0xffffff, 1);
          g.fillEllipse(fx, fy + 0.6 * k, 1.6 * k, 2.8 * k);
          g.fillStyle(0xff9a1a, 1);
          g.fillRect(fx - 0.3 * k, fy - 1.6 * k, 0.8 * k, 0.5 * k);
        }
      }
    });
  }
}
