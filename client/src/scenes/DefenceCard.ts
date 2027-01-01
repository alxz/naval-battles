// VB-1d: the card over the sea when somebody attacks your village: post the guard, follow the fight, answer the terms.
// The game goes on under it. The pure part is view/defenceView.ts.
import type Phaser from 'phaser';
import { inside } from '../view/boardingLayout';
import type { Rect } from '../view/boardingLayout';
import { ARMS_HELP, ARMS_ORDER, ARMS_WORDS, PLAN, WATCH_ORDER, WATCH_WORDS, CLOSE_PAD, defenceLayout } from '../view/defenceView';
import type { ArmsChoice, DefenceView, WatchChoice } from '../view/defenceView';
import { BoardPainter, INK } from './BoardPainter';

export interface DefenceCardHost {
  onWatch(villageId: number, watch: WatchChoice): void;
  onArms(villageId: number, arms: ArmsChoice): void;
  onAnswer(villageId: number, accept: boolean): void;
  /** FIX-2: the card is shut: the orders given stay; terms are answered as silence answers them. */
  onClose(v: DefenceView): void;
  onCommand(villageId: number): void; // LAN-4: to the walls yourself
}

const DEPTH = 150; // over the sea and its buttons, under every window

export class DefenceCard {
  private readonly ui: BoardPainter;
  private readonly zone: Phaser.GameObjects.Zone;
  private readonly host: DefenceCardHost;
  private acts: { r: { x: number; y: number; w: number; h: number }; act: () => void }[] = [];
  private drawn = '';
  private shown: DefenceView | null = null;
  private box: Rect | null = null;
  private answered = ''; // the terms you have answered: no second press while the host thinks

  constructor(scene: Phaser.Scene, host: DefenceCardHost) {
    this.host = host;
    this.ui = new BoardPainter(scene, DEPTH);
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 1);
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer) => this.acts.find((b) => inside(b.r, p.x, p.y))?.act());
  }

  isOpen(): boolean {
    return this.shown !== null;
  }

  /** What it covers: a press there is no shot. */
  bounds(): Rect | null {
    return this.box;
  }

  /** The X, or ESC. */
  close(): void {
    if (this.shown) this.host.onClose(this.shown);
  }

  /** Every frame; null: nothing to show (no attack, or a window is open). */
  update(v: DefenceView | null, width: number, height: number): void {
    const key = v ? [width, height, ...Object.values(v), this.answered].join('|') : '';
    if (key === this.drawn) return;
    this.drawn = key;
    this.acts = [];
    this.shown = v;
    if (!v) {
      this.box = null;
      this.zone.disableInteractive();
      this.ui.hide();
      return;
    }
    const l = defenceLayout(width, height, v.stage);
    const u = this.ui;
    const c = l.card;
    const x = { x: l.close.x - CLOSE_PAD, y: l.close.y - CLOSE_PAD, w: l.close.w + 2 * CLOSE_PAD, h: l.close.h + 2 * CLOSE_PAD };
    const z = { x: c.x, y: x.y, w: x.x + x.w - c.x, h: (v.canCommand ? l.command.y + l.command.h : c.y + c.h) - x.y };
    this.box = z;
    this.zone.setPosition(z.x, z.y).setSize(z.w, z.h).setInteractive();
    this.zone.input?.hitArea.setTo(0, 0, z.w, z.h);
    this.acts.push({ r: x, act: () => this.close() });
    u.begin();
    u.plate(c, INK.panel, v.stage === 'terms' ? INK.gold : INK.mine, 0.94, 2);
    this.plan(l.map, v);
    const t = l.text;
    const mid = t.x + t.w / 2;
    const title = v.stage === 'alarm' ? [`ALARM AT ${v.name}!`, `ALARM: ${v.name}`] : v.stage === 'terms' ? [`THEY OFFER TERMS  ${v.secondsLeft} S`] : [`${v.name} FIGHTS`];
    u.text('main', title, mid, t.y, v.stage === 'terms' ? '#ffe066' : '#ff9a8a', 0.5, t.w);
    u.text('small', v.line, mid, t.y + 13, '#ffffff', 0.5, t.w);
    if (v.stage === 'fight') u.text('small', `ARMS: ${ARMS_WORDS[v.arms]}, ${ARMS_HELP[v.arms]}`, mid, t.y + 30, '#c5d2de', 0.5, t.w);
    if (v.stage === 'terms') u.text('small', [`${v.name}. NO ANSWER: ACCEPTED`, v.name], mid, t.y + 28, '#c5d2de', 0.5, t.w);
    if (v.stage === 'alarm') {
      WATCH_ORDER.forEach((w, i) => this.choice(l.watch[i]!, WATCH_WORDS[w], v.watch === w, () => this.host.onWatch(v.villageId, w)));
      u.text('small', `ARMS: ${ARMS_HELP[v.arms]}`, mid, l.arms[0]!.y - 10, '#c5d2de', 0.5, t.w);
      ARMS_ORDER.forEach((a, i) => this.choice(l.arms[i]!, ARMS_WORDS[a], v.arms === a, () => this.host.onArms(v.villageId, a)));
    } else if (v.stage === 'terms') {
      const id = `${v.villageId}-${v.attackerId}`;
      const button = (i: number, fill: number, colour: string, words: string, sub: readonly string[], accept: boolean): void => {
        const r = l.answers[i]!;
        const wait = this.answered === id;
        u.plate(r, wait ? INK.dim : fill, INK.light);
        u.text('main', words, r.x + r.w / 2, r.y + 8, colour, 0.5, r.w - 4);
        u.text('small', sub, r.x + r.w / 2, r.y + 22, colour, 0.5, r.w - 4);
        if (!wait)
          this.acts.push({
            r,
            act: () => {
              this.answered = id;
              this.host.onAnswer(v.villageId, accept);
            },
          });
      };
      button(0, INK.green, '#ffffff', 'ACCEPT', [`MEN WALK FREE, KEEP ${v.keepGold} GOLD`, `MEN FREE, ${v.keepGold} GOLD`], true);
      button(1, INK.gold, INK.dark, 'FIGHT ON', ['THEY STORM THE HOUSE', 'THEY STORM'], false);
    }
    if (v.stage !== 'terms') this.answered = '';
    if (v.canCommand) {
      const r = l.command;
      u.plate(r, INK.green, INK.gold, 1, 2);
      u.text('main', 'TO THE WALLS: I COMMAND', r.x + r.w / 2, r.y + r.h / 2 - 4, '#ffffff', 0.5, r.w - 8);
      this.acts.push({ r, act: () => this.host.onCommand(v.villageId) });
    }
    u.plate(l.close, INK.gold, 0x160b04, 1, 2);
    u.text('main', 'X', l.close.x + l.close.w / 2 + 0.5, l.close.y + l.close.h / 2 - 4, INK.dark);
    u.end();
  }

  private choice(r: Rect, words: string, on: boolean, act: () => void): void {
    this.ui.plate(r, on ? 0xffffff : INK.gold, on ? INK.green : INK.light, 1, on ? 3 : 1);
    this.ui.text('main', words, r.x + r.w / 2, r.y + r.h / 2 - 4, INK.dark, 0.5, r.w - 4);
    this.acts.push({ r, act });
  }

  /** The plan of the village: roads, palisade and gate, the square, the strong house; your men red, theirs blue. */
  private plan(r: Rect, v: DefenceView): void {
    const g = this.ui.g;
    const X = (k: number): number => Math.round(r.x + r.w * k);
    const Y = (k: number): number => Math.round(r.y + r.h * k);
    g.fillStyle(0x4f8a40, 1).fillRect(r.x, r.y, r.w, r.h);
    g.fillStyle(0xe3cf94, 1).fillRect(r.x, Y(0.94), r.w, r.y + r.h - Y(0.94));
    g.lineStyle(7, 0xcbab70, 1);
    g.lineBetween(X(0.5), Y(0.95), X(0.5), Y(0.25));
    for (const s of [-1, 1]) {
      g.lineBetween(X(0.5 + s * 0.22), Y(0.95), X(0.5 + s * 0.33), Y(0.62));
      g.lineBetween(X(0.5 + s * 0.33), Y(0.62), X(0.5 + s * 0.33), Y(0.42));
      g.lineBetween(X(0.5 + s * 0.33), Y(0.42), X(0.5), Y(0.24));
    }
    g.fillStyle(0xcbab70, 1).fillEllipse(X(0.5), Y(0.26), r.w * 0.44, r.h * 0.28);
    g.fillStyle(0x7a3a2a, 1).fillTriangle(X(0.38), Y(0.12), X(0.62), Y(0.12), X(0.5), r.y + 1);
    g.fillStyle(v.citadel ? 0xffe066 : 0xb9bcc0, 1).fillRect(X(0.41), Y(0.12), X(0.59) - X(0.41), Y(0.2) - Y(0.12));
    const fence = Y(0.62);
    g.fillStyle(0x6b4a2a, 1);
    if (v.gate) for (let x = r.x + 3; x < r.x + r.w - 3; x += 4) g.fillRect(x, fence - 3, 2, 6);
    for (const k of [0.17, 0.5, 0.83]) g.fillStyle(0x4f361e, 1).fillRect(X(k) - 9, fence - 3, 18, 6);
    const tag = (p: { x: number; y: number }, n: number, fill: number): void => {
      if (n <= 0) return;
      const w = n > 9 ? 20 : 13;
      const b = { x: Math.round(X(p.x) - w / 2), y: Y(p.y) - 6, w, h: 12 };
      this.ui.plate(b, fill, INK.light);
      this.ui.text('main', String(n), b.x + w / 2 + 0.5, b.y + 2, '#ffffff');
    };
    v.posts.forEach((n, i) => tag(PLAN.yours[i]!, n, INK.red));
    v.foes?.forEach((n, i) => tag(PLAN.theirs[i]!, n, INK.blue));
  }
}
