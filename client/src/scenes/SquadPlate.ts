// CR-4a: the plate of the companion (view/squadView.ts says what stands on it). It only tells: her orders come with CR-4b.
import type Phaser from 'phaser';
import { MATE_GREEN } from '../view/squadView';
import type { MatePlate } from '../view/squadView';
import { BoardPainter, INK } from './BoardPainter';

const DEPTH = 106; // with the HUD, under every card and window

export class SquadPlate {
  private readonly ui: BoardPainter;
  private drawn = '';

  constructor(scene: Phaser.Scene) {
    this.ui = new BoardPainter(scene, DEPTH);
  }

  /** Every frame; an empty list: nothing to show. Drawn again only when something changed. */
  update(plates: readonly MatePlate[]): void {
    const key = JSON.stringify(plates.map((p) => ({ ...p, hull: Math.round(p.hull * 100) })));
    if (key === this.drawn) return;
    this.drawn = key;
    const u = this.ui;
    u.begin();
    for (const p of plates) {
      const { r } = p;
      u.plate(r, INK.panel, 0x54a86a, 0.8);
      const right = r.x + r.w - 5;
      u.text('small', [p.name, p.name.split(' ')[0]!], r.x + 5, r.y + 4, MATE_GREEN, 0, r.w - 48);
      u.text('small', p.metres, right, r.y + 4, '#cfe6f7', 1);
      u.g.fillStyle(0x334a5c, 1).fillRect(r.x + 5, r.y + 15, r.w - 10, 3);
      u.g.fillStyle(p.hull > 0.5 ? 0x5ad05a : p.hull > 0.3 ? 0xffc040 : 0xff6a4a, 1).fillRect(r.x + 5, r.y + 15, Math.max(1, Math.round((r.w - 10) * p.hull)), 3);
      u.text('small', p.men, r.x + 5, r.y + 22, '#cfe6f7', 0);
      u.text('small', p.does.word, right, r.y + 22, p.does.good ? '#ffe066' : '#ff9a8a', 1);
    }
    u.end();
  }
}
