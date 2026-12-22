import type Phaser from 'phaser';
import type { Rect } from '../view/hudLayout';
import { ORDER_NOTES, orderRows, ordersLayout, presetButtons } from '../view/ordersTable';
import type { OrderButton, Orders } from '../view/ordersTable';
import { INK, drawScroll } from './scrollPaper';
import { paint, textStyle } from './text';

const DEPTH = 124; // over the chart (120-123)
const PAD = 14;

/**
 * SO-1 (your idea 22 Dec): the standing orders of the helmsman, on a sheet over the chart: three ready sets, a row for each kind of meeting.
 * A press counts at once; the X, ESC or a press beside the sheet closes it. The words come from view/ordersTable.ts, the rules are sim/orders.ts.
 */
export class OrdersWindow {
  private readonly scene: Phaser.Scene;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly cross: Phaser.GameObjects.Text;
  private readonly notes: Phaser.GameObjects.Text;
  private readonly labels: Phaser.GameObjects.Text[] = [];
  private readonly buttons: { text: Phaser.GameObjects.Text; zone: Phaser.GameObjects.Zone; next: Orders | null }[] = [];
  private readonly back: Phaser.GameObjects.Zone;
  private readonly body: Phaser.GameObjects.Zone;
  private readonly crossZone: Phaser.GameObjects.Zone;
  private readonly onChange: (o: Orders) => void;
  private rect: Rect | null = null;
  private key = '';

  constructor(scene: Phaser.Scene, onChange: (o: Orders) => void) {
    this.scene = scene;
    this.onChange = onChange;
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH).setVisible(false);
    this.title = this.text('main', INK.bad);
    this.cross = this.text('main', '#fff4d0').setOrigin(0.5);
    this.notes = this.text('small', '#7a5a34');
    this.back = this.zone(DEPTH, () => this.close());
    this.body = this.zone(DEPTH + 1.5, () => undefined);
    this.crossZone = this.zone(DEPTH + 2, () => this.close());
  }

  private text(kind: 'main' | 'small', colour: string): Phaser.GameObjects.Text {
    return this.scene.add.text(0, 0, '', textStyle(kind, colour)).setScrollFactor(0).setDepth(DEPTH + 1).setVisible(false);
  }

  private zone(depth: number, press: () => void): Phaser.GameObjects.Zone {
    const z = this.scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(depth);
    z.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      press();
    });
    return z;
  }

  isOpen(): boolean {
    return this.rect !== null;
  }

  bounds(): Rect | null {
    return this.rect;
  }

  close(): void {
    if (!this.rect) return;
    this.rect = null;
    this.key = '';
    this.g.clear().setVisible(false);
    for (const t of [this.title, this.cross, this.notes, ...this.labels, ...this.buttons.map((b) => b.text)]) t.setVisible(false);
    for (const z of [this.back, this.body, this.crossZone, ...this.buttons.map((b) => b.zone)]) z.disableInteractive();
  }

  /** Open it, and call it every frame while it is open. */
  show(width: number, height: number, touch: boolean, o: Orders): void {
    const key = JSON.stringify([width, height, touch, o]);
    if (key === this.key) return;
    this.key = key;
    const l = ordersLayout(width, height, touch);
    this.rect = { x: l.x, y: l.y, w: l.w, h: l.h };
    const g = this.g.clear().setVisible(true);
    g.fillStyle(0x1a1208, 0.35).fillRect(0, 0, width, height);
    drawScroll(g, l.x, l.y, l.w, l.h, -1, 5);
    paint(this.title, 'STANDING ORDERS', INK.bad).setPosition(l.x + PAD, l.y + 11).setVisible(true);
    const cx = l.x + l.w - 20;
    g.fillStyle(0x8a2a1a, 1).fillRect(cx - 7, l.y + 10, 15, 15);
    paint(this.cross, 'X').setPosition(cx + 1, l.y + 18).setVisible(true);
    this.back.setPosition(0, 0).setSize(width, height).setInteractive();
    this.body.setPosition(l.x, l.y).setSize(l.w, l.h).setInteractive();
    this.crossZone.setPosition(cx - 15, l.y + 1).setSize(34, 28).setInteractive({ useHandCursor: true });

    let n = 0;
    const button = (b: OrderButton, x: number, y: number, w: number, h: number): void => {
      const slot = (this.buttons[n] ??= this.newButton(n));
      n++;
      slot.next = b.on ? null : b.next;
      g.fillStyle(b.on ? 0x5a4326 : 0xf3e4bc, 1).fillRect(x, y, w, h).lineStyle(1, 0x5a4326, b.on ? 1 : 0.7).strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
      paint(slot.text, b.label, b.on ? '#fff4d0' : INK.plain).setPosition(Math.round(x + w / 2) + 1, Math.round(y + h / 2)).setVisible(true);
      slot.zone.setPosition(x, y - 2).setSize(w, h + 4).setInteractive({ useHandCursor: true });
    };
    presetButtons(o).forEach((b, i) => button(b, l.x + PAD + i * (l.presetW + 4), l.y + l.presetY, l.presetW, l.buttonH));
    g.fillStyle(0x7a5a2a, 0.8).fillRect(l.x + PAD, l.y + l.rowsY - 5, l.w - 2 * PAD, 1);
    orderRows(o).forEach((row, i) => {
      const y = l.y + l.rowsY + i * l.rowH;
      const label = (this.labels[i] ??= this.text('small', INK.plain).setOrigin(0, 0.5));
      paint(label, row.label).setPosition(l.x + PAD, y + Math.round(l.buttonH / 2)).setVisible(true);
      row.buttons.forEach((b, k) => button(b, l.x + PAD + l.labelW + k * (l.buttonW + 4), y, l.buttonW, l.buttonH));
    });
    for (const spare of this.buttons.slice(n)) {
      spare.text.setVisible(false);
      spare.zone.disableInteractive();
    }
    paint(this.notes, ORDER_NOTES.join('\n')).setPosition(l.x + PAD, l.y + l.rowsY + 6 * l.rowH).setVisible(true);
  }

  private newButton(i: number): { text: Phaser.GameObjects.Text; zone: Phaser.GameObjects.Zone; next: Orders | null } {
    return {
      text: this.text('small', INK.plain).setOrigin(0.5),
      zone: this.zone(DEPTH + 2, () => {
        const next = this.buttons[i]?.next;
        if (next) this.onChange(next);
      }),
      next: null,
    };
  }
}
