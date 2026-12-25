// ST-2: the row of wounds beside your ship panel (view/woundView.ts says what is in it). A press on a sign puts that wound first.
import type Phaser from 'phaser';
import { inside } from '../view/boardingLayout';
import type { Rect } from '../view/boardingLayout';
import { WOUND_INK, WOUND_SIGNS } from '../view/woundView';
import type { WoundRow } from '../view/woundView';
import type { WoundKind } from '../sim/types';
import { BoardPainter, INK } from './BoardPainter';

const DEPTH = 106; // with the HUD, under every card and window

export class WoundBar {
  private readonly ui: BoardPainter;
  private readonly zone: Phaser.GameObjects.Zone;
  private row: WoundRow | null = null;

  constructor(scene: Phaser.Scene, onPick: (kind: WoundKind) => void) {
    this.ui = new BoardPainter(scene, DEPTH);
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 1);
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer) => {
      const cell = this.row?.cells.find((c) => inside(c.r, p.x, p.y));
      if (cell) onPick(cell.kind);
    });
  }

  /** What it covers (a press there is no shot), or null. */
  bounds(): Rect | null {
    const c = this.row?.cells;
    return c && c.length > 0 ? { x: c[0]!.r.x, y: c[0]!.r.y, w: c[c.length - 1]!.r.x + c[0]!.r.w - c[0]!.r.x, h: c[0]!.r.h } : null;
  }

  /** Every frame; null: nothing to show. `blink` (seconds): a fire flickers. */
  update(row: WoundRow | null, blink: number): void {
    this.row = row;
    const b = this.bounds();
    if (!row || !b) {
      this.zone.disableInteractive();
      this.ui.hide();
      return;
    }
    this.zone.setPosition(b.x, b.y).setSize(b.w, b.h).setInteractive();
    this.zone.input?.hitArea.setTo(0, 0, b.w, b.h);
    const u = this.ui;
    u.begin();
    for (const c of row.cells) {
      const { r } = c;
      const alarm = c.kind === 'fire' && Math.floor(blink * 4) % 2 === 0;
      u.plate(r, alarm ? 0x5a1c14 : 0x1b2a3a, c.now ? 0x9fe870 : INK.gold, 0.92, c.now ? 2 : 1);
      const k = r.w >= 28 ? 2 : 1;
      const size = 11 * k;
      const x0 = r.x + Math.round((r.w - size) / 2);
      const y0 = r.y + Math.max(2, Math.round((r.h - 4 - size) / 2));
      WOUND_SIGNS[c.kind].forEach((line, j) => {
        for (let i = 0; i < line.length; i++) {
          const ink = WOUND_INK[line[i]!];
          if (ink !== undefined) u.g.fillStyle(ink, 1).fillRect(x0 + i * k, y0 + j * k, k, k);
        }
      });
      const w = r.w - 6;
      u.g.fillStyle(0x0b1016, 1).fillRect(r.x + 3, r.y + r.h - 5, w, 2);
      u.g.fillStyle(0xff6a4a, 1).fillRect(r.x + 3, r.y + r.h - 5, Math.max(1, Math.round(w * c.left)), 2);
    }
    u.text('small', row.words, row.textX, row.textY, '#9fe870', 0);
    if (row.help) u.text('small', row.help, row.textX, row.textY + 10, '#ffe066', 0);
    u.end();
  }
}
