import type Phaser from 'phaser';
import type { Rect } from '../view/hudLayout';
import { messageSize, setMessageSize } from '../view/messageSize';
import { targetBox } from '../view/targetBox';
import type { TargetAsk } from '../view/targetInfo';
import { INK, drawScroll } from './scrollPaper';
import { paint, paintRaw, textStyle } from './text';
import { shown } from '../view/lang';

const PAD = 14;

export interface TargetWindowData {
  title: string;
  rows: readonly [label: string, value: string][];
  ask: TargetAsk;
}

/**
 * JOB-1 (your wish 22 Dec): the window behind the target card: what your lookout knows of the ship, and CHASE HER? [Y] [N]. It is small and the
 * game goes on behind it; a tap on the card, the X, N or ESC closes it. The words come from view/targetInfo.ts. TAV-2: [a:A] switches the letters.
 */
export class TargetWindow {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly labels: Phaser.GameObjects.Text;
  private readonly values: Phaser.GameObjects.Text;
  private readonly question: Phaser.GameObjects.Text;
  private readonly yes: Phaser.GameObjects.Text;
  private readonly no: Phaser.GameObjects.Text;
  private readonly cross: Phaser.GameObjects.Text;
  private readonly body: Phaser.GameObjects.Zone;
  private readonly yesZone: Phaser.GameObjects.Zone;
  private readonly noZone: Phaser.GameObjects.Zone;
  private readonly crossZone: Phaser.GameObjects.Zone;
  private readonly onAnswer: (yes: boolean) => void;
  private readonly size: Phaser.GameObjects.Text;
  private readonly sizeZone: Phaser.GameObjects.Zone;
  private get large(): boolean {
    return messageSize() === 'large';
  }
  private rect: Rect | null = null;
  private key = '';

  constructor(scene: Phaser.Scene, onAnswer: (yes: boolean) => void) {
    this.onAnswer = onAnswer;
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(128).setVisible(false);
    const text = (kind: 'main' | 'small', colour: string): Phaser.GameObjects.Text => scene.add.text(0, 0, '', textStyle(kind, colour)).setScrollFactor(0).setDepth(128.5).setVisible(false);
    this.title = text('main', INK.bad);
    this.labels = text('small', '#7a5a34');
    this.values = text('small', INK.plain);
    this.question = text('main', INK.title);
    this.yes = text('main', '#fff4d0').setOrigin(0.5);
    this.no = text('main', '#fff4d0').setOrigin(0.5);
    this.cross = text('main', '#fff4d0').setOrigin(0.5);
    const zone = (depth: number, press: () => void): Phaser.GameObjects.Zone => {
      const z = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(depth);
      z.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        press();
      });
      return z;
    };
    this.body = zone(128.7, () => undefined);
    this.yesZone = zone(129, () => this.onAnswer(true));
    this.noZone = zone(129, () => this.onAnswer(false));
    this.crossZone = zone(129, () => this.onAnswer(false));
    this.size = text('small', '#fff4d0').setOrigin(0.5);
    this.sizeZone = zone(129, () => this.setLarge(!this.large));
  }

  /** UI-10: the button, the wheel, two fingers. */
  setLarge(large: boolean): void {
    setMessageSize(large ? 'large' : 'normal');
    this.key = ''; // drawn again in the next frame
  }

  isOpen(): boolean {
    return this.rect !== null;
  }

  bounds(): Rect | null {
    return this.rect;
  }

  hide(): void {
    if (!this.rect) return;
    this.rect = null;
    this.key = '';
    this.g.clear().setVisible(false);
    for (const t of [this.title, this.labels, this.values, this.question, this.yes, this.no, this.cross, this.size]) t.setVisible(false);
    for (const z of [this.body, this.yesZone, this.noZone, this.crossZone, this.sizeZone]) z.disableInteractive();
  }

  /** `card`: the target card; the window stands under it on a computer, over it on a phone. Call every frame while it is open. */
  show(width: number, height: number, card: Rect, above: boolean, data: TargetWindowData): void {
    const key = JSON.stringify([width, height, card, data, this.large]);
    if (key === this.key) return;
    this.key = key;
    const d = { ...data, title: shown(data.title), rows: data.rows.map(([label, value]): [string, string] => [shown(label), shown(value)]) };
    const box = targetBox(width, height, d.rows, d.ask !== null, this.large, d.title);
    const { w, h } = box;
    const x = Math.round(Math.max(4, Math.min(width - w - 4, above ? card.x + card.w / 2 - w / 2 : card.x + card.w - w)));
    const y = Math.round(Math.max(2, Math.min(height - h - 2, above ? card.y - 3 - h : card.y + card.h + 3)));
    this.rect = { x, y, w, h };
    const g = this.g.clear().setVisible(true);
    drawScroll(g, x, y, w, h, -1, 5);
    paintRaw(this.title.setFontSize(box.titlePx), d.title, INK.bad).setPosition(x + PAD, y + 12).setVisible(true);
    g.fillStyle(0x7a5a2a, 0.8).fillRect(x + PAD, y + box.ruleY, w - 2 * PAD, 1);
    const cx = x + w - 19;
    g.fillStyle(0x8a2a1a, 1).fillRect(cx - 6, y + 9, 13, 13);
    paint(this.cross, 'X').setPosition(cx + 1, y + 16).setVisible(true);
    this.crossZone.setPosition(cx - 9, y + 3).setSize(24, 24).setInteractive({ useHandCursor: true });
    g.fillStyle(0x6a4a20, 1).fillRect(cx - 40, y + 9, 27, 13);
    paint(this.size, this.large ? 'a:[A]' : '[a]:A').setPosition(cx - 26, y + 15).setVisible(true);
    this.sizeZone.setPosition(cx - 42, y + 3).setSize(32, 24).setInteractive({ useHandCursor: true });
    const column = (t: Phaser.GameObjects.Text, words: string, tx: number): void => {
      t.setFontSize(box.textPx).setLineSpacing(box.rowH - box.textPx - 1);
      paintRaw(t, words).setPosition(tx, y + box.ruleY + 4).setVisible(true);
    };
    column(this.labels, d.rows.map((r) => r[0]).join('\n'), x + PAD);
    column(this.values, d.rows.map((r) => r[1]).join('\n'), x + PAD + box.valueX);
    const by = y + h - 30;
    const button = (t: Phaser.GameObjects.Text, z: Phaser.GameObjects.Zone, label: string, bx: number, fill: number): void => {
      g.fillStyle(fill, 1).fillRect(bx, by, 30, 18).lineStyle(1, 0x3a2208, 1).strokeRect(bx + 0.5, by + 0.5, 29, 17);
      paint(t, label).setPosition(bx + 16, by + 10).setVisible(true);
      z.setPosition(bx - 3, by - 4).setSize(36, 26).setInteractive({ useHandCursor: true });
    };
    if (d.ask) {
      paint(this.question, d.ask === 'chase' ? 'CHASE HER?' : 'STOP CHASE?').setPosition(x + PAD, by + 6).setVisible(true);
      button(this.yes, this.yesZone, 'Y', x + w - PAD - 68, 0x2f6a2a);
      button(this.no, this.noZone, 'N', x + w - PAD - 32, 0x8a2a1a);
    } else {
      for (const t of [this.question, this.yes, this.no]) t.setVisible(false);
      for (const z of [this.yesZone, this.noZone]) z.disableInteractive();
    }
    this.body.setPosition(x, y).setSize(w, h).setInteractive();
  }
}
