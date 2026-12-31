// CR-4a, CR-4b: the plate of the companion (view/squadView.ts) and the captain's three orders (view/squadPad.ts). A press on the plate opens her card.
import type Phaser from 'phaser';
import type { SquadOrder } from '../sim/types';
import type { Rect } from '../view/hudLayout';
import { SQUAD_KEYS, SQUAD_ORDERS, SQUAD_WORDS } from '../view/squadPad';
import type { SquadPadLayout } from '../view/squadPad';
import { MATE_GREEN, shortNames } from '../view/squadView';
import type { MatePlate } from '../view/squadView';
import { BoardPainter, INK } from './BoardPainter';
import { drawSquadSign, drawTemperSign, pressZone, setZone } from './squadSign';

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
  private readonly touch: () => boolean;
  private readonly plateZones: Phaser.GameObjects.Zone[];
  private readonly orderZones: Phaser.GameObjects.Zone[];
  private readonly buttonZone: Phaser.GameObjects.Zone;
  private plates: readonly MatePlate[] = [];
  private pad: SquadPadLayout | null = null;
  private openUntil = 0;
  private drawn = '';

  constructor(scene: Phaser.Scene, hooks: SquadPadHooks, touch: () => boolean) {
    this.scene = scene;
    this.touch = touch;
    this.ui = new BoardPainter(scene, DEPTH);
    this.plateZones = [0, 1].map((i) => pressZone(scene, DEPTH + 1, () => this.plates[i] && hooks.onPlate(this.plates[i].id)));
    this.orderZones = SQUAD_ORDERS.map((o) =>
      pressZone(scene, DEPTH + 4, () => {
        this.openUntil = o === 'close' ? scene.time.now + OPEN_MS : 0; // (the list of distances stands over CLOSE)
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

  /** Her plate (the first one). */
  plateRect(): Rect | null {
    return this.plates[0]?.r ?? null;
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
    const name = shortNames(p.name);
    const ink = p.does.good ? '#ffe066' : '#ff9a8a';
    if (this.touch()) {
      // UI-12: big letters on a phone: her name, what she does; the numbers when they matter
      drawTemperSign(u.g, p.temper, { x: right - 11, y: r.y + 3, w: 11, h: 11 }, 1);
      u.text('wide', name, r.x + 5, r.y, MATE_GREEN, 0, r.w - 24);
      u.text('wide', p.does.word, r.x + 5, r.y + (p.full ? 13 : 15), ink, 0, r.w - 10);
      if (p.full) this.hull(p, r.y + 30 + (r.h < 40 ? 0 : 1));
      if (r.h < 40) return;
      u.text('main', p.men.split(' ')[0]!, r.x + 5, r.y + 36, '#cfe6f7', 0);
      return void u.text('main', p.metres, right, r.y + 36, '#cfe6f7', 1);
    }
    if (!p.full) {
      drawTemperSign(u.g, p.temper, { x: right - 11, y: r.y + 6, w: 11, h: 11 }, 1);
      u.text('small', name, r.x + 5, r.y + 3, MATE_GREEN, 0, r.w - 24);
      return void u.text('small', p.does.word, r.x + 5, r.y + 13, ink, 0, r.w - 24);
    }
    drawTemperSign(u.g, p.temper, { x: r.x + 4, y: r.y + 2, w: 11, h: 11 }, 1);
    u.text('small', name, r.x + 18, r.y + 4, MATE_GREEN, 0, r.w - 61);
    u.text('small', p.metres, right, r.y + 4, '#cfe6f7', 1);
    this.hull(p, r.y + 15);
    u.text('small', p.men, r.x + 5, r.y + 22, '#cfe6f7', 0);
    u.text('small', p.does.word, right, r.y + 22, ink, 1);
  }

  private hull(p: MatePlate, y: number): void {
    const w = p.r.w - 10;
    this.ui.g.fillStyle(0x334a5c, 1).fillRect(p.r.x + 5, y, w, 3);
    this.ui.g.fillStyle(p.hull > 0.5 ? 0x5ad05a : p.hull > 0.3 ? 0xffc040 : 0xff6a4a, 1).fillRect(p.r.x + 5, y, Math.max(1, Math.round(w * p.hull)), 3);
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
