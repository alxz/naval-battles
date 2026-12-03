import Phaser from 'phaser';
import type { BoardHint, BoardingBar, PlunderWindow } from '../view/boardingUi';
import type { PrizeChoice } from '../sim/types';
import { paint, textStyle } from './text';
import type { TextKind } from './text';

/**
 * M4-4: everything the player sees of boarding.
 *   - the hint under your ship: "G: BOARD SLOOP" (a button on touch screens), or what to do first (CLOSE IN, SLOW DOWN);
 *   - the fight bar at the top: "BOARDING 34 vs 12  2/6" with a split bar;
 *   - the plunder window: TAKE THE SHIP / SEND AS PRIZE / SINK IT / LET IT GO (keys 1..4, or tap).
 * The scene decides what to show (view/boardingUi.ts) and what the buttons do. Plates are drawn only when something changes.
 */
export class BoardingUi {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly hintText: Phaser.GameObjects.Text;
  private readonly hintHit: Phaser.GameObjects.Zone;
  private readonly barText: Phaser.GameObjects.Text;
  private readonly title: Phaser.GameObjects.Text;
  private readonly info: Phaser.GameObjects.Text;
  private readonly labels: Phaser.GameObjects.Text[] = [];
  private readonly notes: Phaser.GameObjects.Text[] = [];
  private readonly hits: Phaser.GameObjects.Zone[] = [];
  private readonly rope: Phaser.GameObjects.Graphics; // the grapple lines between two locked ships (above the hulls, under the HUD)
  private ropesDrawn = false;
  private width = 640;
  private height = 360;
  private drawn = '';
  private hint: BoardHint | null = null;
  private windowShown = false;

  constructor(scene: Phaser.Scene, onBoard: () => void, onChoice: (choice: PrizeChoice) => void) {
    // Above the HUD, under the banner (depth 130); texts after the plates (see the note in RangeRings.ts).
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(125);
    this.rope = scene.add.graphics().setDepth(2.5); // in the sea (scrolls with the view)
    const text = (kind: TextKind, colour: string, origin = 0.5): Phaser.GameObjects.Text => scene.add.text(0, 0, '', textStyle(kind, colour)).setOrigin(origin, 0).setScrollFactor(0).setDepth(126).setVisible(false);
    this.hintText = text('main', '#1b1b1b');
    this.barText = text('main', '#ffffff');
    this.title = text('main', '#ffe066');
    this.info = text('small', '#cfe6f7');
    this.hintHit = scene.add.zone(0, 0, 10, 10).setScrollFactor(0).setDepth(127);
    this.hintHit.on('pointerdown', () => {
      if (this.hint?.reason === 'ok') onBoard();
    });
    const choices: PrizeChoice[] = ['take', 'prize', 'sink', 'release'];
    choices.forEach((choice, i) => {
      this.labels.push(text('main', '#ffffff', 0));
      this.notes.push(text('small', '#cfe6f7', 0));
      const zone = scene.add.zone(0, 0, 10, 10).setScrollFactor(0).setDepth(127);
      zone.on('pointerdown', () => {
        if (this.windowShown && this.okRows[i]) onChoice(choice);
      });
      this.hits.push(zone);
    });
    this.hide();
  }

  private okRows: boolean[] = [false, false, false, false];

  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.drawn = ''; // draw again
  }

  /** Grapple lines: for each locked pair two ropes between the hulls (sea pixels = metres x zoom; `hx, hy` = half the span along the hull). */
  ropes(pairs: readonly { ax: number; ay: number; bx: number; by: number; hx: number; hy: number }[]): void {
    if (pairs.length === 0) {
      if (this.ropesDrawn) this.rope.clear();
      this.ropesDrawn = false;
      return;
    }
    this.ropesDrawn = true;
    const g = this.rope;
    g.clear();
    g.lineStyle(1, 0xe8d8a8, 0.95);
    for (const p of pairs) {
      for (const k of [-1, 1]) {
        g.lineBetween(p.ax + k * p.hx, p.ay + k * p.hy, p.bx + k * p.hx, p.by + k * p.hy);
      }
    }
  }

  isWindowShown(): boolean {
    return this.windowShown;
  }

  private hide(): void {
    this.g.clear();
    for (const t of [this.hintText, this.barText, this.title, this.info, ...this.labels, ...this.notes]) t.setVisible(false);
    this.hintHit.disableInteractive();
    for (const z of this.hits) z.disableInteractive();
    this.drawn = '';
  }

  /** Every frame: what to show now (any of them may be null). */
  update(hint: BoardHint | null, bar: BoardingBar | null, win: PlunderWindow | null, touch: boolean): void {
    this.hint = win ? null : hint;
    this.windowShown = win !== null;
    const key = JSON.stringify([this.width, this.height, touch, this.hint?.label, this.hint?.reason, bar?.text, bar ? Math.round((bar.mine / Math.max(1, bar.mine + bar.theirs)) * 40) : 0, win?.title, win?.info, win?.choices.map((c) => `${c.label}${c.ok}${c.note}`)]);
    if (key === this.drawn) return;
    this.drawn = key;
    this.hide();
    this.drawn = key;
    const g = this.g;
    const cx = Math.round(this.width / 2);
    if (this.hint && this.hint.label !== '') {
      const ok = this.hint.reason === 'ok';
      const w = Math.min(this.width - 16, this.hint.label.length * 8 + (touch ? 28 : 16));
      const h = touch ? 28 : 18;
      const x = cx - Math.round(w / 2);
      const y = Math.round(this.height / 2) + 44;
      g.fillStyle(ok ? 0xffe066 : 0x000000, ok ? 1 : 0.55);
      g.fillRoundedRect(x, y, w, h, 6);
      if (!ok) {
        g.lineStyle(1, 0xffffff, 0.4);
        g.strokeRoundedRect(x + 0.5, y + 0.5, w - 1, h - 1, 6);
      }
      paint(this.hintText, this.hint.label, ok ? '#1b1b1b' : '#ffffff').setPosition(cx, y + Math.round((h - 8) / 2)).setVisible(true);
      if (ok) {
        this.hintHit.setPosition(cx, y + h / 2).setSize(w, h).setInteractive();
        this.hintHit.input?.hitArea.setTo(0, 0, w, h);
      }
    }
    if (bar) {
      const w = Math.min(this.width - 16, 232);
      const x = cx - Math.round(w / 2);
      const y = 30;
      g.fillStyle(0x000000, 0.7);
      g.fillRoundedRect(x, y, w, 30, 6);
      const share = bar.mine / Math.max(1, bar.mine + bar.theirs);
      g.fillStyle(0xd05a4a, 1);
      g.fillRect(x + 6, y + 19, w - 12, 5);
      g.fillStyle(0x6fd06a, 1);
      g.fillRect(x + 6, y + 19, Math.round((w - 12) * share), 5);
      paint(this.barText, bar.text, bar.attacking ? '#ffffff' : '#ff9a8a').setPosition(cx, y + 6).setVisible(true);
    }
    if (win) {
      const w = Math.min(this.width - 16, 360);
      const rowH = touch ? 30 : 26;
      const h = 44 + rowH * 4 + 8;
      const x = cx - Math.round(w / 2);
      const y = Math.max(4, Math.round(this.height / 2 - h / 2 - 10));
      g.fillStyle(0x000000, 0.8);
      g.fillRoundedRect(x, y, w, h, 10);
      g.lineStyle(1, 0xffe066, 0.8);
      g.strokeRoundedRect(x + 0.5, y + 0.5, w - 1, h - 1, 10);
      paint(this.title, win.title, '#ffe066').setPosition(cx, y + 8).setVisible(true);
      paint(this.info, win.info, '#cfe6f7').setPosition(cx, y + 24).setVisible(true);
      win.choices.forEach((c, i) => {
        const ry = y + 40 + i * rowH;
        this.okRows[i] = c.ok;
        g.fillStyle(c.ok ? 0xffe066 : 0x444444, c.ok ? 0.95 : 0.6);
        g.fillRoundedRect(x + 8, ry, w - 16, rowH - 3, 5);
        const colour = c.ok ? '#1b1b1b' : '#9aa4ac';
        paint(this.labels[i]!, `${touch ? '' : c.key + ' '}${c.label}`, colour).setPosition(x + 14, ry + 3).setVisible(true);
        paint(this.notes[i]!, c.note, c.ok ? '#3a3a1a' : '#808a92').setPosition(x + 14, ry + 15).setVisible(true);
        const zone = this.hits[i]!;
        zone.setPosition(x + w / 2, ry + (rowH - 3) / 2).setSize(w - 16, rowH - 3).setInteractive();
        zone.input?.hitArea.setTo(0, 0, w - 16, rowH - 3);
      });
    }
  }
}
