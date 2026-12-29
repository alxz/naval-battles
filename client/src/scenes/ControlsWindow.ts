import type Phaser from 'phaser';
import { changeSetup, touchSetup } from '../view/touchSetup';
import type { TouchSetup } from '../view/touchSetup';
import { tr } from '../view/lang';
import { onTap } from './tapZone';
import { FONT_SMALL, paintRaw, textStyle } from './text';

const DEPTH = 146;
const HELP: Record<TouchSetup['help'], string> = { full: 'THE BOSUN AIMS AND FIRES', aim: 'THE GAME AIMS, YOU FIRE', manual: 'YOU AIM, YOU FIRE' };

interface Choice {
  row: number;
  word: string;
  on: (s: TouchSetup) => boolean;
  part: Partial<TouchSetup>;
}
const CHOICES: readonly Choice[] = [
  { row: 0, word: 'FULL|help', on: (s) => s.help === 'full', part: { help: 'full' } },
  { row: 0, word: 'AIM|help', on: (s) => s.help === 'aim', part: { help: 'aim' } },
  { row: 0, word: 'MANUAL|help', on: (s) => s.help === 'manual', part: { help: 'manual' } },
  { row: 1, word: 'RIGHT|hand', on: (s) => s.hand === 'right', part: { hand: 'right' } },
  { row: 1, word: 'LEFT|hand', on: (s) => s.hand === 'left', part: { hand: 'left' } },
  { row: 2, word: 'NORMAL|size', on: (s) => s.size === 'normal', part: { size: 'normal' } },
  { row: 2, word: 'BIG|size', on: (s) => s.size === 'big', part: { size: 'big' } },
];
const ROWS = ['HELP|gunners', 'GUNS|side', 'BUTTONS|size'] as const;

/** MOB-3: the CONTROLS window of a touch screen (from the pause window): the help of the gunners, the hand of the guns, the size of the buttons. */
export class ControlsWindow {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly blocker: Phaser.GameObjects.Zone;
  private readonly title: Phaser.GameObjects.Text;
  private readonly heads: Phaser.GameObjects.Text[];
  private readonly hint: Phaser.GameObjects.Text;
  private readonly words: Phaser.GameObjects.Text[] = [];
  private readonly zones: Phaser.GameObjects.Zone[] = [];
  private readonly scene: Phaser.Scene;
  private shown = false;

  constructor(scene: Phaser.Scene, onChange: () => void) {
    this.scene = scene;
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH);
    const text = (px: 8 | 16): Phaser.GameObjects.Text => scene.add.text(0, 0, '', { ...textStyle('small'), fontFamily: FONT_SMALL, fontSize: `${px}px` }).setScrollFactor(0).setDepth(DEPTH + 0.5).setVisible(false);
    this.blocker = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH);
    this.blocker.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => e.stopPropagation());
    this.title = text(16);
    this.heads = ROWS.map(() => text(16));
    this.hint = text(16);
    for (let i = 0; i <= CHOICES.length; i++) {
      this.words.push(text(16).setOrigin(0.5));
      const z = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 1);
      z.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => e.stopPropagation());
      onTap(scene, z, () => {
        const c = CHOICES[i];
        if (!c) return this.hide();
        changeSetup(c.part);
        onChange();
        this.draw();
      });
      this.zones.push(z);
    }
  }

  isOpen(): boolean {
    return this.shown;
  }

  show(): void {
    this.shown = true;
    this.draw();
  }

  hide(): void {
    this.shown = false;
    this.g.clear();
    this.blocker.disableInteractive();
    for (const t of [this.title, this.hint, ...this.heads, ...this.words]) t.setVisible(false);
    for (const z of this.zones) z.disableInteractive();
  }

  layout(): void {
    if (this.shown) this.draw();
  }

  private draw(): void {
    const { width, height } = this.scene.scale;
    const w = Math.min(width - 16, 460);
    const h = Math.min(height - 12, 220);
    const x = Math.round((width - w) / 2);
    const y = Math.round((height - h) / 2);
    const g = this.g.clear();
    g.fillStyle(0x000000, 0.55).fillRect(0, 0, width, height).fillStyle(0x0d2233, 1).fillRect(x, y, w, h).lineStyle(1, 0xffe066, 0.9).strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    this.blocker.setSize(width, height);
    if (!this.blocker.input?.enabled) this.blocker.setInteractive();
    this.blocker.input?.hitArea.setTo(0, 0, width, height);
    const s = touchSetup();
    paintRaw(this.title, tr('CONTROLS'), '#ffe066').setPosition(x + 12, y + 9).setVisible(true);
    const headW = 104;
    const bh = 34;
    const put = (i: number, r: { x: number; y: number; w: number; h: number }, word: string, on: boolean): void => {
      g.fillStyle(on ? 0xffe066 : 0x24435f, 1).fillRect(r.x, r.y, r.w, r.h).lineStyle(1, 0xffffff, on ? 0.9 : 0.35).strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      paintRaw(this.words[i]!, tr(word), on ? '#191923' : '#ffffff').setPosition(Math.round(r.x + r.w / 2) + 1, Math.round(r.y + r.h / 2)).setVisible(true);
      const z = this.zones[i]!;
      z.setPosition(r.x, r.y).setSize(r.w, r.h);
      if (!z.input?.enabled) z.setInteractive();
      z.input?.hitArea.setTo(0, 0, r.w, r.h);
    };
    const rowY = [y + 42, y + 106, y + 148];
    ROWS.forEach((head, row) => {
      paintRaw(this.heads[row]!, tr(head), '#cfe6f7').setPosition(x + 12, rowY[row]! + 8).setVisible(true);
      const list = CHOICES.map((c, i) => ({ c, i })).filter(({ c }) => c.row === row);
      const bw = Math.floor((w - headW - 12 - (list.length - 1) * 6) / list.length);
      list.forEach(({ c, i }, k) => put(i, { x: x + headW + k * (bw + 6), y: rowY[row]!, w: bw, h: bh }, c.word, c.on(s)));
    });
    paintRaw(this.hint, tr(HELP[s.help]), '#9fe870').setPosition(x + headW, rowY[0]! + bh + 4).setVisible(true);
    put(CHOICES.length, { x: x + w - 12 - 92, y: y + 6, w: 92, h: 30 }, 'DONE|button', false);
  }
}
