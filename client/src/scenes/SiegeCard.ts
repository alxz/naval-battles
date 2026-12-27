// VB-2e: you look at the sea while your men stand round a village: a small card at the top, a press on it brings you back to them.
import type Phaser from 'phaser';
import { inside } from '../view/boardingLayout';
import type { Rect } from '../view/boardingLayout';
import { foodWords, reliefWords } from '../view/siegeView';
import type { ReliefView, SiegeView } from '../view/siegeView';
import { BoardPainter, INK } from './BoardPainter';

const DEPTH = 150; // over the sea and its buttons, under every window

/** A phone: at the top; a PC and an iPad: at the right, clear of the scroll with the news. */
export function siegeCardRect(width: number, height: number): Rect {
  const w = 214;
  return height >= 330 ? { x: Math.floor(width) - w - 6, y: 118, w, h: 44 } : { x: Math.round((width - w) / 2), y: 28, w, h: 44 };
}

export class SiegeCard {
  private readonly ui: BoardPainter;
  private readonly zone: Phaser.GameObjects.Zone;
  private r: Rect = { x: 0, y: 0, w: 1, h: 1 };
  private drawn = '';

  constructor(scene: Phaser.Scene, back: () => void) {
    this.ui = new BoardPainter(scene, DEPTH);
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 1);
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer) => inside(this.r, p.x, p.y) && back());
  }

  /** Every frame; null: not needed. */
  update(v: { name: string; them: number; siege: SiegeView; relief: ReliefView | null } | null, width: number, height: number): void {
    const second = v ? (v.relief ? reliefWords(v.relief, true, true)[0] : `${foodWords(v.siege)}, ~${v.them} MEN`) : '';
    const key = v ? [width, height, v.name, second, v.siege.next].join('|') : '';
    if (key === this.drawn) return;
    this.drawn = key;
    if (!v) {
      this.zone.disableInteractive();
      this.ui.hide();
      return;
    }
    this.r = siegeCardRect(width, height);
    const r = this.r;
    this.zone.setPosition(r.x, r.y).setSize(r.w, r.h).setInteractive();
    this.zone.input?.hitArea.setTo(0, 0, r.w, r.h);
    const u = this.ui;
    u.begin();
    u.plate(r, INK.panel, INK.gold, 0.94, 2);
    u.text('main', `SIEGE OF ${v.name}`, r.x + r.w / 2, r.y + 5, '#ffe066', 0.5, r.w - 8);
    u.text('small', second, r.x + r.w / 2, r.y + 18, '#ffffff', 0.5, r.w - 8);
    u.text('small', 'STAY AT THE PIER. TAP: TO YOUR MEN', r.x + r.w / 2, r.y + 31, '#9be89a', 0.5, r.w - 8);
    u.end();
  }
}
