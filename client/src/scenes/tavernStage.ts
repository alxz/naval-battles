// TAV-1: paints the living picture of the tavern (view/tavernStage.ts says what is where) into a canvas of 312 x 440: the layers of
// tools/make_tavern.py from the back to the front, then the map of the light over the whole frame, so those who move are lit too.
import { assetUrl } from '../assets';
import { CANDLES, ROOM_X, ROOM_Y, VIEW_H, VIEW_W, WAITRESS_CELL, cardsAt, catAt, CAT_SLEEP_CELL, diceAt, flameAt, stageAt, TABLE_SPOTS, type Cards, type Cat, type Dice, type Flame } from '../view/tavernStage';

const PER_TIME = ['back', 'far0', 'far1', 'far2', 'right0', 'right1', 'right2', 'near0', 'near1', 'near2', 'front0', 'front1', 'front2', 'cat', 'light'] as const;
const ALWAYS = ['counter', 'lady', 'mug', 'keeper-idle', 'keeper-nod', 'cat-asleep', 'keeper-tap', 'keeper-hold', 'waitress'] as const;
const CAT_CELL = { w: 30, h: 22 };
/** Where the pips sit on a die 7 pixels wide. */
const PIPS: readonly (readonly [number, number])[][] = [
  [[3, 3]],
  [[1, 1], [5, 5]],
  [[1, 1], [3, 3], [5, 5]],
  [[1, 1], [5, 1], [1, 5], [5, 5]],
  [[1, 1], [5, 1], [3, 3], [1, 5], [5, 5]],
  [[1, 1], [5, 1], [1, 3], [5, 3], [1, 5], [5, 5]],
];
/** Frames a second. */
const RATE = 10;

/** The table layers in the order of the tables' numbers. */
const TABLE_LAYERS: readonly string[] = ['far', 'right', 'near'];

export class TavernStage {
  private readonly pictures = new Map<string, HTMLImageElement>();
  private readonly lights = new Map<string, Uint8ClampedArray>();
  private readonly ctx: CanvasRenderingContext2D | null;
  private frame = -1;
  private night = false;
  private shownExtra = '';
  /** TAV-3: the table under the pointer (-1: none) and the signs over the tables: a tick for talk you bought, a red cross for none. */
  hover = -1;
  marks: readonly ('tick' | 'cross' | null)[] = [];

  constructor(canvas: HTMLCanvasElement) {
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;
    this.ctx = canvas.getContext('2d', { willReadFrequently: true });
  }

  /** Fetch the pictures (the first time the room is opened). */
  load(): void {
    if (this.pictures.size > 0) return;
    const names = [...ALWAYS, ...['day', 'night'].flatMap((time) => PER_TIME.map((p) => `${p}-${time}`))];
    for (const name of names) {
      const img = new Image();
      img.onload = () => void (this.frame = -1);
      img.src = assetUrl(`assets/tavern/${name}.png`);
      this.pictures.set(name, img);
    }
  }

  /** `t`: seconds since the room was opened. */
  draw(t: number, night: boolean): void {
    const frame = Math.floor(t * RATE);
    const extra = `${this.hover}:${this.marks.join()}`;
    if (!this.ctx || (frame === this.frame && night === this.night && extra === this.shownExtra)) return;
    const time = night ? 'night' : 'day';
    if ([...this.pictures.values()].some((i) => !i.complete || i.naturalWidth === 0)) return; // still coming
    this.frame = frame;
    this.night = night;
    this.shownExtra = extra;
    const stage = stageAt(frame / RATE, night);
    const g = this.ctx;
    const whole = (name: string): void => g.drawImage(this.pictures.get(name)!, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, VIEW_W, VIEW_H);
    g.translate(ROOM_X, ROOM_Y);
    const full = (name: string): void => g.drawImage(this.pictures.get(name)!, -ROOM_X, -ROOM_Y);
    for (const p of stage.pieces) {
      if (p.layer === 'waitress') {
        const { w, h, footX, footY } = WAITRESS_CELL;
        g.drawImage(this.pictures.get('waitress')!, p.at.frame * w, p.at.back ? h : 0, w, h, p.at.x - footX, p.at.y - footY, w, h);
      } else if (p.layer === 'keeper') whole(`keeper-${stage.keeper}`);
      else if (p.layer === 'counter') {
        full(p.layer);
        if (night) this.cat(catAt(frame / RATE, true), 'cat-asleep', CAT_SLEEP_CELL); // on the counter, lit by the room's light like all else
      } else if (p.layer === 'lady') full(p.layer);
      else if (p.layer === 'mug') whole(p.layer);
      else if (p.layer === 'front') whole(`front${p.stroke}-${time}`);
      else if (p.layer === 'far' || p.layer === 'right' || p.layer === 'near') {
        whole(`${p.layer}${p.sip}-${time}`);
        // the table under the pointer brightens at once, so whoever walks in front of it stays in front
        if (TABLE_LAYERS[this.hover] === p.layer) this.brighten(`${p.layer}${p.sip}-${time}`);
      }
      else full(`${p.layer}-${time}`);
      if (p.layer === 'right') this.dice(diceAt(frame / RATE));
      if (p.layer === 'near' && night) this.cards(cardsAt(frame / RATE));
      CANDLES.forEach((c, i) => {
        if (c.layer === p.layer) this.flame(c.x, c.y, flameAt(i, frame / RATE));
      });
    }
    const light = this.lightOf(time);
    const img = g.getImageData(0, 0, VIEW_W, VIEW_H);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      d[i] = (d[i]! * light[i]!) >> 7; // (the array clamps at 255)
      d[i + 1] = (d[i + 1]! * light[i + 1]!) >> 7;
      d[i + 2] = (d[i + 2]! * light[i + 2]!) >> 7;
    }
    g.putImageData(img, 0, 0);
    this.glow(frame / RATE, night);
    if (!night) this.cat(catAt(frame / RATE), `cat-${time}`, CAT_CELL);
    this.tables();
  }

  /** The signs stand over their tables. */
  private brighten(name: string): void {
    const g = this.ctx!;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.42;
    g.drawImage(this.pictures.get(name)!, 0, 0);
    g.restore();
  }

  private tables(): void {
    const g = this.ctx!;
    const t = this.shownExtra ? Math.max(this.frame, 0) / RATE : 0;
    this.marks.forEach((mark, i) => {
      if (!mark) return;
      const { x, y } = TABLE_SPOTS[i]!.mark;
      const at = y - (Math.floor(t * 2) % 2);
      g.fillStyle = '#1a100c';
      g.fillRect(x - 7, at - 8, 15, 17);
      g.fillRect(x - 8, at - 7, 17, 15);
      g.fillStyle = mark === 'tick' ? '#2f8a3a' : '#b3271e';
      g.fillRect(x - 6, at - 6, 13, 13);
      g.fillStyle = '#fff4d0';
      const dots = mark === 'tick' ? [[-4, 0], [-3, 1], [-2, 2], [-1, 3], [0, 2], [1, 1], [2, 0], [3, -1], [4, -2]] : [[-4, -4], [-3, -3], [-2, -2], [-1, -1], [0, 0], [1, 1], [2, 2], [3, 3], [-4, 3], [-3, 2], [-2, 1], [-1, 0], [0, -1], [1, -2], [2, -3], [3, -4]];
      for (const [dx, dy] of dots) g.fillRect(x + dx!, at + dy!, 2, 2);
    });
  }

  private flame(x: number, y: number, f: Flame): void {
    const g = this.ctx!;
    g.fillStyle = '#e8701c';
    g.fillRect(x - 2, y - 4, 4, 3);
    g.fillStyle = '#ffbe3c';
    g.fillRect(x - 2, y - f.h + 1, 3, f.h - 2);
    g.fillRect(x - 1 + f.lean, y - f.h - 1, 1, 3); // the tip
    g.fillStyle = '#fffac8';
    g.fillRect(x - 1, y - 4, 2, 3);
  }

  /** The cards laid face up in this round of the night's game. */
  private cards(cards: Cards): void {
    const g = this.ctx!;
    for (let i = 0; i < cards.played; i++) {
      const x = i === 0 ? 44 : 74;
      const y = 299;
      g.fillStyle = '#1a100c';
      g.fillRect(x - 1, y - 1, 8, 10);
      g.fillStyle = '#f4ecd8';
      g.fillRect(x, y, 6, 8);
      g.fillStyle = (cards.round * 3 + i) % 2 === 0 ? '#ba2828' : '#1e1a1e';
      g.fillRect(x + 2, y + 2, 2, 2);
      g.fillRect(x + 2, y + 5, 2, 1);
    }
  }

  /** The dice cup in the player's hand, or standing by him with the two dice thrown. */
  private dice(dice: Dice): void {
    const g = this.ctx!;
    const x = (dice.who === 0 ? 159 : 196) + dice.shake;
    const y = (dice.faces ? 262 : 259 - Math.abs(dice.shake) / 2) - (dice.who === 0 ? 0 : 6);
    g.fillStyle = '#1a100c';
    g.fillRect(x - 4, y - 5, 9, 11);
    g.fillStyle = '#8a5630';
    g.fillRect(x - 3, y - 4, 7, 9);
    g.fillStyle = '#c08a50';
    g.fillRect(x - 3, y - 4, 7, 2);
    dice.faces?.forEach((face, i) => {
      const dx = 148 + i * 9;
      const dy = 268 + i * 3;
      g.fillStyle = '#1a100c';
      g.fillRect(dx - 1, dy - 1, 9, 9);
      g.fillStyle = '#f4ecd8';
      g.fillRect(dx, dy, 7, 7);
      g.fillStyle = '#2a1a12';
      for (const [px, py] of PIPS[face - 1]!) g.fillRect(dx + px, dy + py, 1, 1);
    });
  }

  private cat(cat: Cat, sheet: string, cell: { w: number; h: number }): void {
    const g = this.ctx!;
    g.save();
    g.translate(cat.x, cat.y - cell.h);
    if (cat.mirrored) g.scale(-1, 1);
    g.drawImage(this.pictures.get(sheet)!, cat.frame * cell.w, 0, cell.w, cell.h, -cell.w / 2, 0, cell.w, cell.h);
    g.restore();
  }

  /** The warm light of the candles breathing with their flames. */
  private glow(t: number, night: boolean): void {
    const g = this.ctx!;
    g.save();
    g.globalCompositeOperation = 'lighter';
    CANDLES.forEach((c, i) => {
      const a = (night ? 0.2 : 0.05) * flameAt(i, t).glow;
      const r = night ? 46 : 32;
      const fill = g.createRadialGradient(c.x, c.y - 3, 1, c.x, c.y - 3, r);
      fill.addColorStop(0, `rgba(255, 150, 50, ${a.toFixed(3)})`);
      fill.addColorStop(0.45, `rgba(255, 120, 30, ${(a * 0.4).toFixed(3)})`);
      fill.addColorStop(1, 'rgba(255, 110, 20, 0)');
      g.fillStyle = fill;
      g.fillRect(c.x - r, c.y - 3 - r, r * 2, r * 2);
    });
    g.restore();
  }

  private lightOf(time: string): Uint8ClampedArray {
    let light = this.lights.get(time);
    if (!light) {
      const c = document.createElement('canvas');
      c.width = VIEW_W;
      c.height = VIEW_H;
      const g = c.getContext('2d', { willReadFrequently: true })!;
      g.drawImage(this.pictures.get(`light-${time}`)!, 0, 0);
      light = g.getImageData(0, 0, VIEW_W, VIEW_H).data;
      this.lights.set(time, light);
    }
    return light;
  }
}
