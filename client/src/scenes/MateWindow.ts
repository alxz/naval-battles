// CR-4b: draws the card of the companion (view/mateCard.ts) and takes its presses. The game goes on behind it.
import type Phaser from 'phaser';
import type { SquadOrder, SquadTemper } from '../sim/types';
import type { Rect } from '../view/hudLayout';
import { MEN_STEP } from '../view/mateCard';
import type { MateCard, MateCardLayout } from '../view/mateCard';
import { TEMPERS } from '../sim/squad';
import { SQUAD_ORDERS, SQUAD_WORDS, TEMPER_WORDS } from '../view/squadPad';
import { MATE_GREEN } from '../view/squadView';
import { BoardPainter, INK } from './BoardPainter';
import { drawSquadSign, drawTemperSign, pressZone, setZone } from './squadSign';

const DEPTH = 128;
const WHY_MS = 4000;
const SURE_MS = 4000; // the second press on CHANGE SHIPS, SELL or LET GO must come within this time

export interface MateWindowHooks {
  onOrder(order: SquadOrder): void;
  /** A long press on CLOSE: the list of distances over it. */
  onHold(over: Rect): void;
  onTemper(shipId: number, temper: SquadTemper): void;
  onMen(shipId: number, men: number): void;
  onLeave(shipId: number, how: 'sell' | 'free'): void;
  /** CR-4c: he changes ships with her. */
  onSwap(shipId: number): void;
}

type Button = 'body' | 'cross' | SquadOrder | SquadTemper | 'less' | 'more' | 'swap' | 'sell' | 'free';
const BUTTONS: readonly Button[] = ['body', 'cross', ...SQUAD_ORDERS, ...TEMPERS, 'less', 'more', 'swap', 'sell', 'free'];

export class MateWindow {
  private readonly ui: BoardPainter;
  private readonly zones: Phaser.GameObjects.Zone[];
  private readonly scene: Phaser.Scene;
  private readonly hooks: MateWindowHooks;
  private box: Rect | null = null;
  /** Where CLOSE stands while the card is open. */
  orderRect: Rect | null = null;
  private drawn = '';
  private refused: string | null = null; // CR-4c: why no change of ships now; told on the card when he asks
  private whyUntil = 0;
  private sure: { how: 'swap' | 'sell' | 'free'; until: number } | null = null;
  /** Whose card is open. */
  shipId: number | null = null;

  constructor(scene: Phaser.Scene, hooks: MateWindowHooks) {
    this.scene = scene;
    this.hooks = hooks;
    this.ui = new BoardPainter(scene, DEPTH);
    this.zones = BUTTONS.map((b) => pressZone(scene, DEPTH + (b === 'body' ? 1 : 2), () => this.press(b), b === 'close' ? () => this.hooks.onHold(this.orderRect!) : undefined));
  }

  isOpen(): boolean {
    return this.shipId !== null;
  }

  bounds(): Rect | null {
    return this.box;
  }

  toggle(shipId: number): void {
    if (this.shipId === shipId) this.close();
    else this.shipId = shipId;
  }

  close(): void {
    this.shipId = null;
    this.sure = null;
    this.whyUntil = 0;
    this.box = null;
    this.orderRect = null;
    if (this.drawn === '') return;
    this.drawn = '';
    for (const z of this.zones) z.disableInteractive();
    this.ui.hide();
  }

  private press(b: Button): void {
    const id = this.shipId;
    if (id === null || b === 'body') return;
    if (b === 'cross') return this.close();
    if (b === 'less' || b === 'more') return this.hooks.onMen(id, b === 'more' ? MEN_STEP : -MEN_STEP);
    if (b === 'swap' && this.refused) {
      this.whyUntil = this.scene.time.now + WHY_MS;
      return;
    }
    if (b === 'swap' || b === 'sell' || b === 'free') {
      if (this.sure?.how === b && this.scene.time.now < this.sure.until) {
        this.close();
        return b === 'swap' ? this.hooks.onSwap(id) : this.hooks.onLeave(id, b);
      }
      this.sure = { how: b, until: this.scene.time.now + SURE_MS };
      return;
    }
    if (b === 'peaceful' || b === 'guard' || b === 'hunter') return this.hooks.onTemper(id, b);
    this.hooks.onOrder(b);
  }

  /** Every frame while it is open. */
  show(l: MateCardLayout, c: MateCard, now: SquadOrder | null): void {
    if (this.sure && this.scene.time.now >= this.sure.until) this.sure = null;
    this.refused = c.swap;
    const sure = this.sure?.how ?? null;
    const why = c.swap && this.scene.time.now < this.whyUntil ? c.swap : null;
    const key = JSON.stringify([l, c, now, sure, why]);
    if (key === this.drawn) return;
    this.drawn = key;
    this.box = l.box;
    this.orderRect = l.orders[0]!;
    const rects: Record<Button, Rect | null> = { body: l.box, cross: l.cross, close: l.orders[0]!, attack: l.orders[1]!, away: l.orders[2]!, mend: l.orders[3]!, peaceful: l.tempers[0]!, guard: l.tempers[1]!, hunter: l.tempers[2]!, less: c.men.back > 0 ? l.men.less : null, more: c.men.over > 0 ? l.men.more : null, swap: l.swap, sell: l.sell, free: l.free };
    BUTTONS.forEach((b, i) => setZone(this.zones[i]!, rects[b]));
    const u = this.ui;
    u.begin();
    u.plate(l.box, INK.panel, 0x54a86a, 0.96, 2);
    const right = l.cross.x - 6;
    u.text('main', c.name, l.title.x, l.title.y, MATE_GREEN, 0, right - l.title.x - 70);
    u.text('small', c.about, right, l.title.y, '#cfe6f7', 1, 68);
    u.plate({ x: l.cross.x + 5, y: l.cross.y + 5, w: 14, h: 14 }, 0x8a2a1a, 0xe0a090);
    u.text('main', 'X', l.cross.x + 12, l.cross.y + 8, '#fff4d0');
    c.rows.forEach(([label, value], i) => {
      const r = l.rows[i]!;
      u.text('small', label, r.x, r.y, '#8fa8bc', 0, 60);
      if (i === 4) u.text('small', value, r.x, r.y + 12, '#ffffff', 0, r.w); // (the word for her master is long: under its label)
      else u.text('small', value, r.x + r.w, r.y, '#ffffff', 1, r.w - 62);
    });
    SQUAD_ORDERS.forEach((o, i) => {
      const r = l.orders[i]!;
      const on = o === now;
      u.plate(r, on ? 0x2f7d3a : 0x183454, on ? 0xffffff : 0x7896af);
      drawSquadSign(u.g, o, { ...r, y: r.y + 3, h: 16 }, 1);
      u.text('small', SQUAD_WORDS[o], r.x + r.w / 2, r.y + r.h - 12, '#ffffff', 0.5, r.w - 4);
    });
    u.text('small', 'ORDER NOW', l.heads[0].x, l.heads[0].y, '#8fa8bc', 0, 4 * l.orders[0]!.w);
    u.text('small', 'HER TEMPER: ALWAYS', l.heads[1].x, l.heads[1].y, '#8fa8bc', 0, l.box.x + l.box.w - l.heads[1].x - 6);
    TEMPERS.forEach((t, i) => {
      const r = l.tempers[i]!;
      const on = t === c.temper;
      u.plate(r, on ? 0x6a4a1c : 0x183454, on ? 0xffe066 : 0x7896af);
      drawTemperSign(u.g, t, { ...r, y: r.y + 3, h: 16 }, 1);
      u.text('small', TEMPER_WORDS[t], r.x + r.w / 2, r.y + r.h - 12, '#ffffff', 0.5, r.w - 4);
    });
    const step = (r: Rect, words: string, on: boolean): void => {
      u.plate(r, on ? INK.blue : INK.dim, on ? 0xcfe6f7 : INK.edge);
      u.text('main', words, r.x + r.w / 2, r.y + 10, on ? '#ffffff' : '#8a97a5', 0.5, r.w - 4);
    };
    step(l.men.less, `-${MEN_STEP}`, c.men.back > 0);
    step(l.men.more, `+${MEN_STEP}`, c.men.over > 0);
    const room = l.men.more.x - l.men.less.x - l.men.less.w - 8;
    u.text('main', [`MEN: YOU ${c.men.you}, SHE ${c.men.her}`, `YOU ${c.men.you}, SHE ${c.men.her}`], l.men.words.x, l.men.words.y, '#ffe066', 0.5, room);
    u.text('small', c.men.note, l.men.note.x, l.men.note.y, '#cfe6f7', 0.5, room);
    u.text('small', why ?? c.port.words, l.port.x, l.port.y, !why && c.port.good ? '#9fe870' : '#ff9a8a', 0.5, l.box.w - 12);
    const leave = (r: Rect, words: string, asked: boolean, ink = 0x3a2c1c, edge = 0xc0a070): void => {
      u.plate(r, asked ? INK.red : ink, asked ? 0xffffff : edge);
      u.text('small', asked ? ['SURE? PRESS AGAIN', 'SURE? AGAIN'] : words, r.x + r.w / 2, r.y + 10, '#fff4d0', 0.5, r.w - 6);
    };
    leave(l.swap, 'CHANGE SHIPS', sure === 'swap' && !c.swap, c.swap ? INK.dim : INK.blue, c.swap ? INK.edge : 0xcfe6f7);
    leave(l.sell, c.sell, sure === 'sell');
    leave(l.free, 'LET HER GO', sure === 'free');
    u.end();
  }
}
