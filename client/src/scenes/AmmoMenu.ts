import type Phaser from 'phaser';
import { ammoIconPixels, ammoIconSize } from '../view/ammoIcons';
import { ammoMenuLayout, ammoRowAt, ammoRows } from '../view/ammoMenu';
import type { AmmoMenuLayout } from '../view/ammoMenu';
import type { Rect } from '../view/hudLayout';
import type { AmmoType, ShipState } from '../sim/types';
import { paint, textStyle } from './text';

/**
 * M4d-3 (your wish 4 Dec): the shot menu. A long press on a fire button (L, R, B, S) opens it next to that button: three rows,
 * each with the shot's icon, its name, one short line and what is left. Lift the finger over a row, or tap a row, to choose;
 * a tap anywhere else closes it. The rows come from view/ammoMenu.ts.
 */
export class AmmoMenu {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly blocker: Phaser.GameObjects.Zone;
  private readonly names: Phaser.GameObjects.Text[] = [];
  private readonly hints: Phaser.GameObjects.Text[] = [];
  private readonly counts: Phaser.GameObjects.Text[] = [];
  private layout: AmmoMenuLayout | null = null;
  private anchor: Rect | null = null;
  private fresh = false; // opened by a press that is still down: lifting over a row chooses it
  private key = '';
  private readonly onPick: (type: AmmoType) => void;
  private readonly scene: Phaser.Scene;
  private soft = false; // GN-2d: opened from your ship: see-through, no dark veil, closes by itself
  private untilMs = 0;

  constructor(scene: Phaser.Scene, onPick: (type: AmmoType) => void) {
    this.onPick = onPick;
    this.scene = scene;
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(161);
    this.blocker = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(160);
    this.blocker.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.choose(p.x, p.y);
    });
    for (let i = 0; i < 3; i++) {
      this.names.push(scene.add.text(0, 0, '', textStyle('small', '#ffffff')).setScrollFactor(0).setDepth(162).setVisible(false));
      this.hints.push(scene.add.text(0, 0, '', textStyle('small', '#9fb6c6')).setScrollFactor(0).setDepth(162).setVisible(false));
      this.counts.push(scene.add.text(0, 0, '', textStyle('small', '#ffe9a8')).setOrigin(1, 0).setScrollFactor(0).setDepth(162).setVisible(false));
    }
    scene.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (!this.layout || !this.fresh) return;
      this.fresh = false;
      // Lifted over a row: that is the choice; elsewhere the menu stays open for a tap.
      if (ammoRowAt(this.layout, p.x, p.y) >= 0) this.choose(p.x, p.y);
    });
    this.hide();
  }

  isOpen(): boolean {
    return this.layout !== null;
  }

  /** Open next to the pressed button (`anchor`, screen rectangle). */
  open(anchor: Rect, soft = false): void {
    this.anchor = anchor;
    this.fresh = !soft;
    this.key = '';
    this.soft = soft;
    // GN-2d (your wish 20 Dec): opened by a long press / double tap on your ship it closes by itself after 3 s
    this.untilMs = soft ? this.scene.time.now + 3000 : 0;
  }

  hide(): void {
    this.layout = null;
    this.anchor = null;
    this.fresh = false;
    this.g.clear();
    this.blocker.disableInteractive();
    for (const t of [...this.names, ...this.hints, ...this.counts]) t.setVisible(false);
  }

  private choose(x: number, y: number): void {
    const layout = this.layout;
    if (!layout) return;
    const i = ammoRowAt(layout, x, y);
    const type = (['round', 'chain', 'grape'] as const)[i];
    if (type && !this.emptyRows.has(type)) this.onPick(type);
    this.hide();
  }

  private emptyRows = new Set<AmmoType>();

  update(ship: ShipState | undefined, width: number, height: number): void {
    if (!this.anchor || !ship || ship.sunk || (this.untilMs > 0 && this.scene.time.now >= this.untilMs)) {
      if (this.layout || this.anchor) this.hide();
      return;
    }
    const rows = ammoRows(ship);
    this.emptyRows = new Set(rows.filter((r) => r.empty).map((r) => r.type));
    const key = `${width}|${height}|${rows.map((r) => `${r.loaded}${r.count}`).join(',')}`;
    if (key === this.key && this.layout) return;
    this.key = key;
    const layout = ammoMenuLayout(this.anchor, width, height);
    this.layout = layout;
    const g = this.g.clear();
    if (!this.soft) {
      g.fillStyle(0x000000, 0.35);
      g.fillRect(0, 0, width, height);
    }
    g.fillStyle(0x0d2233, this.soft ? 0.72 : 0.95);
    g.fillRoundedRect(layout.panel.x, layout.panel.y, layout.panel.w, layout.panel.h, 4);
    g.lineStyle(1, 0xffe066, 0.8);
    g.strokeRoundedRect(layout.panel.x + 0.5, layout.panel.y + 0.5, layout.panel.w - 1, layout.panel.h - 1, 4);
    rows.forEach((row, i) => {
      const r = layout.rows[i]!;
      if (row.loaded) {
        g.fillStyle(0xffe066, 0.22);
        g.fillRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
        g.lineStyle(1, 0xffe066, 0.9);
        g.strokeRect(r.x + 1.5, r.y + 1.5, r.w - 3, r.h - 3);
      }
      // The icon, twice its size, centred in a 22 px box at the left of the row.
      const size = ammoIconSize(row.type);
      const ox = r.x + 4 + Math.round((18 - size.w * 2) / 2);
      const oy = r.y + Math.round((r.h - size.h * 2) / 2);
      for (const px of ammoIconPixels(row.type)) {
        g.fillStyle(px.colour, row.empty ? 0.35 : 1);
        g.fillRect(ox + px.x * 2, oy + px.y * 2, 2, 2);
      }
      const alpha = row.empty ? 0.4 : 1;
      paint(this.names[i]!.setVisible(true), row.name).setPosition(r.x + 26, r.y + 3).setAlpha(alpha);
      paint(this.hints[i]!.setVisible(true), row.hint).setPosition(r.x + 26, r.y + 14).setAlpha(alpha);
      paint(this.counts[i]!.setVisible(row.count !== ''), row.count).setPosition(r.x + r.w - 5, r.y + 3);
    });
    this.blocker.setPosition(0, 0).setSize(width, height);
    if (!this.blocker.input?.enabled) this.blocker.setInteractive();
    this.blocker.input?.hitArea.setTo(0, 0, width, height);
  }
}
