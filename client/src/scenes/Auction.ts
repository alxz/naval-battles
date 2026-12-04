import Phaser from 'phaser';
import type { World } from '../sim/types';
import { paint, textStyle } from './text';

const RING_M = 56; // radius of the glowing ring round the ship on the block (metres)
const BURST_SECONDS = 5; // the victory ring after the sale
const MAX_TEXTS = 4;

/**
 * M4-12 (D100, your idea 4 Dec): the sale of a prize at a port. While the ship is on the block (it turns round three times and back)
 * a yellow-white ring glows round it and "AUCTION" hangs above it. When it is sold the ring flashes once more and fades (5 s).
 * The rules are in sim/prize.ts (`prize.auction`); this is only the picture.
 */
export class Auction {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly texts: Phaser.GameObjects.Text[] = [];
  private readonly bursts: { x: number; y: number; age: number }[] = [];
  private clock = 0;

  constructor(scene: Phaser.Scene) {
    // After the range rings and landing marks (depth 1.2), before the ships; the texts are far above.
    this.g = scene.add.graphics().setDepth(1.25);
    for (let i = 0; i < MAX_TEXTS; i++) this.texts.push(scene.add.text(0, 0, '', textStyle('small', '#ffe066')).setDepth(70).setOrigin(0.5, 1).setVisible(false));
  }

  /** The sale is done at (x, y) metres: the ring flashes. */
  burst(x: number, y: number): void {
    this.bursts.push({ x, y, age: 0 });
  }

  update(world: World, s: number, dt: number): void {
    this.clock += dt;
    const g = this.g.clear();
    let n = 0;
    for (const ship of world.ships) {
      const auction = ship.prizeOf?.auction;
      if (auction === undefined || ship.sunk) continue;
      const x = ship.x * s;
      const y = ship.y * s;
      const pulse = 1 + 0.07 * Math.sin(this.clock * 7);
      const r = RING_M * s * pulse;
      g.fillStyle(0xfff2a0, 0.16);
      g.fillCircle(x, y, r);
      g.lineStyle(2, 0xffe066, 0.9);
      g.strokeCircle(x, y, r);
      g.lineStyle(1, 0xffffff, 0.8);
      g.strokeCircle(x, y, r * 0.86);
      const text = this.texts[n++];
      if (text) paint(text.setVisible(true), 'AUCTION').setPosition(Math.round(x), Math.round(y - r - 2));
    }
    for (let i = n; i < MAX_TEXTS; i++) this.texts[i]?.setVisible(false);
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i]!;
      b.age += dt;
      if (b.age >= BURST_SECONDS) {
        this.bursts.splice(i, 1);
        continue;
      }
      const k = b.age / BURST_SECONDS;
      const r = RING_M * s * (1 + 0.6 * Math.min(1, b.age / 0.6));
      const alpha = 1 - k;
      g.fillStyle(0xffffff, 0.3 * alpha);
      g.fillCircle(b.x * s, b.y * s, r);
      g.lineStyle(3, 0xffe066, alpha);
      g.strokeCircle(b.x * s, b.y * s, r);
    }
  }
}
