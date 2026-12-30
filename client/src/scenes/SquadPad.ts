// CR-4a, CR-4b: the plate of the companion (view/squadView.ts) and the captain's three orders (view/squadPad.ts). A press on the plate opens her card.
import type Phaser from 'phaser';
import type { SquadOrder } from '../sim/types';
import type { Rect } from '../view/hudLayout';
import { SQUAD_KEYS, SQUAD_ORDERS, SQUAD_WORDS } from '../view/squadPad';
import type { SquadPadLayout } from '../view/squadPad';
import { MATE_GREEN } from '../view/squadView';
import type { MatePlate } from '../view/squadView';
import { BoardPainter, INK } from './BoardPainter';
import { drawSquadSign, pressZone, setZone } from './squadSign';

const DEPTH = 106; // with the HUD, under every card and window
const OPEN_MS = 6000; // the squares of a touch screen close by themselves

export interface SquadPadHooks {
  onPlate(shipId: number): void;
  onOrder(order: SquadOrder): void;
  /** A long press on CLOSE: the list of distances over it. */
  onHold(over: Rect): void;
}

export class SquadPad {
  private readonly ui: BoardPainter;
  private readonly scene: Phaser.Scene;
  private readonly plateZones: Phaser.GameObjects.Zone[];
  private readonly orderZones: Phaser.GameObjects.Zone[];
  private readonly buttonZone: Phaser.GameObjects.Zone;
  private plates: readonly MatePlate[] = [];
  private pad: SquadPadLayout | null = null;
  private openUntil = 0;
  private drawn = '';

  constructor(scene: Phaser.Scene, hooks: SquadPadHooks) {
    this.scene = scene;
    this.ui = new BoardPainter(scene, DEPTH);
    this.plateZones = [0, 1].map((i) => pressZone(scene, DEPTH + 1, () => this.plates[i] && hooks.onPlate(this.plates[i].id)));
    this.orderZones = SQUAD_ORDERS.map((o) =>
      pressZone(scene, DEPTH + 4, () => {
        this.openUntil = 0;
        hooks.onOrder(o);
      }, o === 'close' ? () => {
        this.openUntil = scene.time.now + OPEN_MS;
        hooks.onHold(this.closeRect()!);
      } : undefined),
    );
    this.buttonZone = pressZone(scene, DEPTH + 4, () => {
      this.openUntil = this.isOpen() ? 0 : scene.time.now + OPEN_MS;
    });
  }

  private isOpen(): boolean {
    return this.scene.time.now < this.openUntil;
  }

  /** Where CLOSE stands now (null: it is not shown). */
  closeRect(): Rect | null {
    return this.pad && (this.pad.button === null || this.isOpen()) ? this.pad.cells[0]! : null;
  }

  close(): void {
    this.openUntil = 0;
  }

  /** What it covers now (a press there is no shot). */
  bounds(): Rect[] {
    const p = this.pad;
    return [...this.plates.map((x) => x.r), ...(p ? [...(p.button ? [p.button] : []), ...(p.button && !this.isOpen() ? [] : p.cells)] : [])];
  }

  /** Every frame; an empty list: nothing to show. `now`: the order at work. Drawn again only when something changed. */
  update(plates: readonly MatePlate[], pad: SquadPadLayout | null, now: SquadOrder | null): void {
    this.plates = plates;
    this.pad = plates.length > 0 ? pad : null;
    if (!this.pad) this.openUntil = 0;
    const open = !!this.pad && (this.pad.button === null || this.isOpen());
    const key = JSON.stringify([plates.map((p) => ({ ...p, hull: Math.round(p.hull * 100) })), this.pad, now, open]);
    if (key === this.drawn) return;
    this.drawn = key;
    this.plateZones.forEach((z, i) => setZone(z, plates[i]?.r ?? null));
    this.orderZones.forEach((z, i) => setZone(z, open ? this.pad!.cells[i]! : null));
    setZone(this.buttonZone, this.pad?.button ?? null);
    const u = this.ui;
    u.begin();
    for (const p of plates) this.plate(p);
    if (this.pad) this.orders(this.pad, now, open);
    u.end();
  }

  private plate(p: MatePlate): void {
    const u = this.ui;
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

  private orders(pad: SquadPadLayout, now: SquadOrder | null, open: boolean): void {
    const u = this.ui;
    const touch = pad.button !== null;
    if (pad.button) {
      const b = pad.button;
      u.plate(b, 0x0c243e, now ? 0x9fe870 : 0x96b4c8, 0.85, now ? 2 : 1);
      drawSquadSign(u.g, now ?? 'close', { ...b, h: b.h - 10 }, 2);
      u.text('small', now ? SQUAD_WORDS[now] : 'SQUAD', b.x + b.w / 2, b.y + b.h - 11, now ? '#9fe870' : '#ffffff', 0.5, b.w - 8);
    }
    if (!open) return;
    SQUAD_ORDERS.forEach((o, i) => {
      const r = pad.cells[i]!;
      const on = o === now;
      u.plate(r, on ? 0x2f7d3a : 0x183454, on ? 0xffffff : 0x7896af, 0.92);
      if (touch) {
        drawSquadSign(u.g, o, { ...r, h: r.h - 12 }, 2);
        u.text('small', SQUAD_WORDS[o], r.x + r.w / 2, r.y + r.h - 12, '#ffffff', 0.5, r.w - 4);
        return;
      }
      drawSquadSign(u.g, o, { ...r, x: r.x - 4, h: 15 }, 1);
      u.text('small', SQUAD_KEYS[o], r.x + r.w - 3, r.y + 3, '#8fa8bc', 1);
      u.text('small', SQUAD_WORDS[o], r.x + r.w / 2, r.y + 14, '#ffffff', 0.5);
    });
  }
}
