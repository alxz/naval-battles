// ST-3: draws the pad of orders to the helmsman (view/helmPad.ts) and takes the presses.
import type Phaser from 'phaser';
import { inside } from '../view/boardingLayout';
import type { Rect } from '../view/boardingLayout';
import { HELM_INK, HELM_KEYS, HELM_ORDERS, HELM_SIGNS, helmShort, helmWord } from '../view/helmPad';
import type { HelmOrder, HelmPadLayout } from '../view/helmPad';
import { BoardPainter } from './BoardPainter';

const DEPTH = 109;
const OPEN_MS = 6000; // the squares of a touch screen close by themselves

export class HelmPad {
  private readonly ui: BoardPainter;
  private readonly zones: Phaser.GameObjects.Zone[] = [];
  private readonly scene: Phaser.Scene;
  private layout: HelmPadLayout | null = null;
  private openUntil = 0;

  constructor(scene: Phaser.Scene, onPick: (order: HelmOrder) => void, onOpen: () => void = () => undefined) {
    this.scene = scene;
    this.ui = new BoardPainter(scene, DEPTH);
    const zone = (act: () => void): void => {
      const z = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 1);
      z.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        act();
      });
      this.zones.push(z);
    };
    HELM_ORDERS.forEach((o) =>
      zone(() => {
        this.openUntil = 0;
        onPick(o);
      }),
    );
    zone(() => {
      this.openUntil = this.isOpen() ? 0 : scene.time.now + OPEN_MS;
      if (this.isOpen()) onOpen(); // CR-4b: the squares of the companion go down
    });
  }

  close(): void {
    this.openUntil = 0;
  }

  /** The six squares of a touch screen are up. */
  isOpen(): boolean {
    return this.scene.time.now < this.openUntil;
  }

  /** What it covers now (a press there is no shot). */
  bounds(): Rect[] {
    const l = this.layout;
    if (!l) return [];
    return [...(l.button ? [l.button] : []), ...(l.button && !this.isOpen() ? [] : l.cells)];
  }

  /** Every frame; null: not now. `now`: the order at work. */
  update(l: HelmPadLayout | null, now: HelmOrder | null): void {
    this.layout = l;
    if (!l) {
      this.openUntil = 0;
      for (const z of this.zones) z.disableInteractive();
      this.ui.hide();
      return;
    }
    const press = (i: number, r: Rect | null): void => {
      const z = this.zones[i]!;
      if (!r) return void z.disableInteractive();
      z.setPosition(r.x, r.y).setSize(r.w, r.h).setInteractive();
      z.input?.hitArea.setTo(0, 0, r.w, r.h);
    };
    const u = this.ui;
    u.begin();
    const touch = l.button !== null;
    if (l.button) {
      const b = l.button;
      u.plate(b, 0x0c243e, now ? 0x9fe870 : 0x96b4c8, 0.85, now ? 2 : 1);
      this.sign(now && now !== 'off' ? now : 'off', { ...b, h: b.h - 10 }, 2);
      u.text('small', now ? helmWord(now) : 'HELM', b.x + b.w / 2, b.y + b.h - 11, now ? '#9fe870' : '#ffffff');
    }
    press(HELM_ORDERS.length, l.button);
    const open = !touch || this.isOpen();
    if (!touch) u.text('small', now ? `HELM: ${helmWord(now)}` : 'HELM', l.title.x, l.title.y, now ? '#9fe870' : '#c5d2de', 0);
    HELM_ORDERS.forEach((o, i) => {
      const r = l.cells[i]!;
      const dim = o === 'off' && now === null;
      press(i, open && !dim ? r : null);
      if (!open) return;
      const on = o === now;
      u.plate(r, on ? 0x2f7d3a : 0x183454, on ? 0xffffff : 0x7896af, dim ? 0.45 : 0.92);
      if (touch) {
        const word = helmWord(o);
        if (helmShort(o) !== '') {
          u.text('wide', helmShort(o), r.x + r.w / 2, r.y + r.h / 2 - 14, '#ffffff', 0.5, r.w - 4);
          u.text('small', 'M OFF', r.x + r.w / 2, r.y + r.h - 12, '#c5d2de');
        } else {
          this.sign(o, { ...r, h: r.h - 12 }, 2);
          u.text('small', word, r.x + r.w / 2, r.y + r.h - 12, dim ? '#7a8a9a' : '#ffffff');
        }
        return;
      }
      u.text('small', HELM_KEYS[i]!, r.x + r.w - 2, r.y + r.h - 10, '#8fa8bc', 1);
      if (helmShort(o) !== '') u.text('small', helmShort(o), r.x + r.w / 2, r.y + 3, dim ? '#7a8a9a' : '#ffffff');
      else this.sign(o, { ...r, x: r.x - 3 }, 1);
    });
    u.end();
  }

  /** The sign of an order in the middle of `r`: a picture, or for a distance two hulls side by side. */
  private sign(o: HelmOrder, r: Rect, k: number): void {
    const g = this.ui.g;
    const art = o === 'stern' || o === 'away' || o === 'off' ? HELM_SIGNS[o] : null;
    const x0 = Math.round(r.x + (r.w - 11 * k) / 2);
    const y0 = Math.round(r.y + (r.h - 11 * k) / 2);
    if (!art) {
      const gap = o === 'near' ? 1 : o === 'mid' ? 3 : 5;
      g.fillStyle(0xffffff, 1).fillRect(x0 + (4 - Math.floor(gap / 2)) * k - k, y0 + k, 2 * k, 9 * k).fillStyle(0xff7864, 1).fillRect(x0 + (6 + Math.ceil(gap / 2)) * k, y0 + k, 2 * k, 9 * k);
      return;
    }
    art.forEach((line, j) => {
      for (let i = 0; i < line.length; i++) {
        const ink = HELM_INK[line[i]!];
        if (ink !== undefined) g.fillStyle(ink, 1).fillRect(x0 + i * k, y0 + j * k, k, k);
      }
    });
  }

  /** Is this screen point on it? */
  covers(x: number, y: number): boolean {
    return this.bounds().some((r) => inside(r, x, y));
  }
}

