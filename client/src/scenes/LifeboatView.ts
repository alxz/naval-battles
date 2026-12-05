import Phaser from 'phaser';
import type { World } from '../sim/types';
import { LIFEBOAT } from '../sim/data';

const MAX_BOATS = 16;
const PICKUP_SECONDS = 1.5;

/**
 * M4-11b (your test 4 Dec: "I have not seen a rescue"): the survivors' boats drawn from the world (`world.lifeboats`), so a boat
 * that is taken aboard disappears at that moment (before, a picture faded on its own for 2 minutes whatever happened).
 * The boat points down the wind, rocks, pulses a pale ring so it can be found, and blinks in its last 15 s; a green ring flashes at the
 * rescuer when the men come aboard. Needs the 'boat' texture made in Cannonballs.
 */
export class LifeboatView {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly boats: Phaser.GameObjects.Image[] = [];
  private readonly pickups: { x: number; y: number; age: number }[] = [];
  private clock = 0;
  private readonly slotOf = new Map<number, number>(); // boat (its sunk ship's id) -> picture

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setDepth(1.3);
    for (let i = 0; i < MAX_BOATS; i++) this.boats.push(scene.add.image(0, 0, 'boat').setDepth(1.6).setVisible(false));
  }

  /** The men of a boat came aboard the ship at (x, y) metres. */
  pickup(x: number, y: number): void {
    this.pickups.push({ x, y, age: 0 });
  }

  update(world: World, s: number, dt: number): void {
    this.clock += dt;
    const g = this.g.clear();
    const down = world.wind.fromRad + Math.PI;
    const list = world.lifeboats ?? [];
    // M4d-8 (B4): a picture belongs to the boat (its ship's id), not to the place in the list, so the others do not jump when one is taken.
    for (const id of [...this.slotOf.keys()]) if (!list.some((b) => b.fromId === id)) this.slotOf.delete(id);
    for (const boat of list) {
      if (this.slotOf.has(boat.fromId)) continue;
      const used = new Set(this.slotOf.values());
      const free = this.boats.findIndex((_, k) => !used.has(k));
      if (free >= 0) this.slotOf.set(boat.fromId, free);
    }
    this.boats.forEach((image, i) => {
      const boat = list.find((b) => this.slotOf.get(b.fromId) === i);
      if (!boat) return void image.setVisible(false);
      const left = LIFEBOAT.seconds - boat.seconds;
      const blink = left < 15 && Math.floor(this.clock * 4) % 2 === 0;
      const x = boat.x * s;
      const y = boat.y * s;
      image.setVisible(!blink).setPosition(Math.round(x), Math.round(y)).setRotation(down + 0.12 * Math.sin(this.clock * 2.2 + i)).setScale(Math.max(1, s));
      const pulse = (this.clock * 0.8 + i * 0.37) % 1; // a ring grows and fades, over and over
      g.lineStyle(1, 0xdff3ff, 0.7 * (1 - pulse));
      g.strokeCircle(x, y, (6 + 18 * pulse) * Math.max(1, s));
    });
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const p = this.pickups[i]!;
      p.age += dt;
      if (p.age >= PICKUP_SECONDS) {
        this.pickups.splice(i, 1);
        continue;
      }
      const k = p.age / PICKUP_SECONDS;
      g.lineStyle(2, 0x7be07b, 1 - k);
      g.strokeCircle(p.x * s, p.y * s, (10 + 30 * k) * Math.max(1, s));
    }
  }
}
