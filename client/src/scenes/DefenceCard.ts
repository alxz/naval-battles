// VB-1d: the card over the sea when somebody attacks your village: post the guard, follow the fight, answer the terms.
// The game goes on under it. The pure part is view/defenceView.ts.
import type Phaser from 'phaser';
import type { WatchKind } from '../sim/types';
import { inside } from '../view/boardingLayout';
import { WATCH_ORDER, WATCH_WORDS, defenceLayout } from '../view/defenceView';
import type { DefenceView } from '../view/defenceView';
import { BoardPainter, INK } from './BoardPainter';

export interface DefenceCardHost {
  onWatch(villageId: number, watch: WatchKind): void;
  onAnswer(villageId: number, accept: boolean): void;
}

const DEPTH = 150; // over the sea and its buttons, under every window

export class DefenceCard {
  private readonly ui: BoardPainter;
  private readonly zone: Phaser.GameObjects.Zone;
  private readonly host: DefenceCardHost;
  private acts: { r: { x: number; y: number; w: number; h: number }; act: () => void }[] = [];
  private drawn = '';
  private answered = ''; // the terms you have answered: no second press while the host thinks

  constructor(scene: Phaser.Scene, host: DefenceCardHost) {
    this.host = host;
    this.ui = new BoardPainter(scene, DEPTH);
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 1);
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer) => this.acts.find((b) => inside(b.r, p.x, p.y))?.act());
  }

  /** Every frame; null: nothing to show (no attack, or a window is open). */
  update(v: DefenceView | null, width: number, height: number): void {
    const key = v ? [width, height, ...Object.values(v), this.answered].join('|') : '';
    if (key === this.drawn) return;
    this.drawn = key;
    this.acts = [];
    if (!v) {
      this.zone.disableInteractive();
      this.ui.hide();
      return;
    }
    const l = defenceLayout(width, height, v.stage);
    const u = this.ui;
    const c = l.card;
    this.zone.setPosition(c.x, c.y).setSize(c.w, c.h).setInteractive();
    this.zone.input?.hitArea.setTo(0, 0, c.w, c.h);
    u.begin();
    u.plate(c, INK.panel, v.stage === 'terms' ? INK.gold : INK.mine, 0.94, 2);
    const title = v.stage === 'alarm' ? [`ALARM AT ${v.name}!`] : v.stage === 'terms' ? [`${v.name}: THEY OFFER TERMS  ${v.secondsLeft} S`, `THEY OFFER TERMS  ${v.secondsLeft} S`] : [`${v.name} FIGHTS`];
    u.text('main', title, c.x + c.w / 2, c.y + 6, v.stage === 'terms' ? '#ffe066' : '#ff9a8a', 0.5, c.w - 10);
    u.text('main', v.line, c.x + c.w / 2, c.y + 18, '#ffffff', 0.5, c.w - 10);
    if (v.stage === 'alarm') {
      WATCH_ORDER.forEach((w, i) => {
        const r = l.buttons[i]!;
        const on = v.watch === w;
        u.plate(r, on ? 0xffffff : INK.gold, on ? INK.green : INK.light, 1, on ? 3 : 1);
        u.text('main', WATCH_WORDS[w], r.x + r.w / 2, r.y + r.h / 2 - 4, INK.dark, 0.5, r.w - 4);
        this.acts.push({ r, act: () => this.host.onWatch(v.villageId, w) });
      });
    } else if (v.stage === 'terms') {
      const id = `${v.villageId}-${v.attackerId}`;
      const button = (i: number, fill: number, colour: string, words: string, sub: string, accept: boolean): void => {
        const r = l.buttons[i]!;
        const wait = this.answered === id;
        u.plate(r, wait ? INK.dim : fill, INK.light);
        u.text('main', words, r.x + r.w / 2, r.y + 4, colour, 0.5, r.w - 4);
        u.text('small', sub, r.x + r.w / 2, r.y + 14, colour, 0.5, r.w - 4);
        if (!wait)
          this.acts.push({
            r,
            act: () => {
              this.answered = id;
              this.host.onAnswer(v.villageId, accept);
            },
          });
      };
      button(0, INK.green, '#ffffff', 'ACCEPT', `MEN WALK FREE, KEEP ${v.keepGold} GOLD`, true);
      button(1, INK.gold, INK.dark, 'FIGHT ON', 'THEY STORM THE HOUSE', false);
    }
    if (v.stage !== 'terms') this.answered = '';
    u.end();
  }
}
