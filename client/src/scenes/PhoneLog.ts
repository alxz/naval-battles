import { clockText as timeText } from '../view/timeSpan';
import type Phaser from 'phaser';
import type { LogMessage } from '../view/messageLog';
import { shortMessage } from '../view/shortMessage';
import { letters, setLetters } from '../view/letters';
import { nextTextSize, stepTextSize, TEXT_SIZE_LABELS } from '../view/textSize';
import type { TextSize } from '../view/textSize';
import { wrapWords } from '../view/boardingUi';
import { makeIconTextures } from './iconTextures';
import { shown } from '../view/lang';
import { FONT_SMALL, paint, paintRaw, textStyle } from './text';

const DEPTH = 150;
const HEAD_H = 32;
/** MOB-2 (your test 26 Dec): three sizes of letters: the rows, the words, the picture's scale. */
const LETTERS = [
  { rowH: 28, px: 8, icon: 1, chars: 5.8 },
  { rowH: 44, px: 16, icon: 2, chars: 11.5 },
  { rowH: 58, px: 24, icon: 3, chars: 17.2 },
] as const;
const INK = { plain: '#3c2210', good: '#1e6e28', bad: '#a02819', dim: '#785a32' };

/**
 * MOB-1 (your wish 26 Dec): the log of a touch screen: a message is one row with a picture, a few big words and a number (view/shortMessage.ts).
 * A finger rolls it, a tap on a row opens its full words, the X closes the page.
 */
export class PhoneLog {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly cross: Phaser.GameObjects.Text;
  private readonly rows: { icon: Phaser.GameObjects.Image; words: Phaser.GameObjects.Text; value: Phaser.GameObjects.Text; valueIcon: Phaser.GameObjects.Image; time: Phaser.GameObjects.Text }[] = [];
  private readonly blocker: Phaser.GameObjects.Zone;
  private readonly closeZone: Phaser.GameObjects.Zone;
  private readonly sizeText: Phaser.GameObjects.Text;
  private readonly sizeZone: Phaser.GameObjects.Zone;
  private get letters(): TextSize {
    return letters();
  }
  private readonly scene: Phaser.Scene;
  private shown = false;
  private key = '';
  private first = 0; // rows rolled down from the newest
  private openRow: LogMessage | null = null; // the message whose full words show
  private downY: number | null = null;
  private rolled = false;
  private count = 0;
  private fit = 1;

  constructor(scene: Phaser.Scene, onClose: () => void) {
    makeIconTextures(scene);
    this.scene = scene;
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH);
    this.title = this.text(16);
    this.cross = this.text(16);
    this.blocker = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH);
    this.closeZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 1);
    this.sizeText = this.text(16);
    this.sizeZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 1);
    this.sizeZone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.setLetters(nextTextSize(this.letters));
    });
    this.closeZone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.hide();
      onClose();
    });
    this.blocker.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.downY = p.y;
      this.rolled = false;
    });
    this.blocker.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.downY !== null && !this.rolled && scene.time.now > this.pinchedAt + 400) this.tapped = p.y;
      this.downY = null;
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.shown || this.downY === null || !p.isDown) return;
      const steps = Math.trunc((this.downY - p.y) / (this.rowH() * 0.6));
      if (steps === 0) return;
      this.downY -= steps * this.rowH() * 0.6;
      this.rolled = true;
      this.first = Math.max(0, Math.min(this.count - this.fit, this.first + steps));
    });
  }

  private tapped: number | null = null;
  private pinchedAt = -Infinity;

  private rowH(): number {
    return LETTERS[this.letters].rowH;
  }

  private setLetters(size: TextSize): void {
    setLetters(size);
  }

  /** Two fingers: 1 bigger, -1 smaller. */
  stepLetters(by: number): void {
    this.pinchedAt = this.scene.time.now; // the fingers that go up now are no tap on a row
    this.rolled = true;
    if (by !== 0) this.setLetters(stepTextSize(this.letters, by));
  }

  private text(px: 8 | 16): Phaser.GameObjects.Text {
    return this.scene.add.text(0, 0, '', { ...textStyle('small'), fontFamily: FONT_SMALL, fontSize: `${px}px` }).setScrollFactor(0).setDepth(DEPTH + 0.5).setVisible(false);
  }

  private row(i: number): (typeof this.rows)[number] {
    while (this.rows.length <= i) {
      const image = (): Phaser.GameObjects.Image => this.scene.add.image(0, 0, 'bi-check').setScrollFactor(0).setDepth(DEPTH + 0.5).setVisible(false);
      this.rows.push({ icon: image(), words: this.text(16).setOrigin(0, 0.5), value: this.text(16).setOrigin(1, 0.5), valueIcon: image(), time: this.text(8).setOrigin(1, 0.5) });
    }
    return this.rows[i]!;
  }

  hide(): void {
    if (!this.shown) return;
    this.shown = false;
    this.key = '';
    this.first = 0;
    this.openRow = null;
    this.clear();
    this.blocker.disableInteractive();
    this.closeZone.disableInteractive();
    this.sizeZone.disableInteractive();
  }

  private clear(): void {
    this.g.clear();
    this.title.setVisible(false);
    this.cross.setVisible(false);
    this.sizeText.setVisible(false);
    for (const r of this.rows) for (const o of Object.values(r)) o.setVisible(false);
  }

  show(items: readonly LogMessage[], version: number, width: number, height: number): void {
    this.shown = true;
    const look = LETTERS[this.letters];
    const ROW_H = look.rowH;
    const x = 6;
    const y = 4;
    const w = width - 12;
    const h = height - 8;
    const newest = [...items].reverse();
    this.count = newest.length;
    this.fit = Math.max(1, Math.floor((h - HEAD_H - 8) / ROW_H));
    this.first = Math.max(0, Math.min(this.first, this.count - this.fit));
    if (this.tapped !== null) {
      const i = Math.floor((this.tapped - y - HEAD_H) / ROW_H);
      const m = this.openRow ? null : i >= 0 && i < this.fit ? newest[this.first + i] : undefined;
      this.openRow = m ?? null;
      this.tapped = null;
    }
    const key = `${version}|${width}|${height}|${this.first}|${this.letters}|${this.openRow ? newest.indexOf(this.openRow) : -1}`;
    if (key === this.key) return;
    this.key = key;
    this.clear();
    const g = this.g;
    g.fillStyle(0x6a3f1c, 1).fillRect(x, y, w, h).fillStyle(0xe8d3a0, 1).fillRect(x + 4, y + 4, w - 8, h - 8).lineStyle(1, 0x3c2210, 1).strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    paintRaw(this.title, this.openRow ? shortMessage(this.openRow).words : shown('LOG'), INK.plain).setPosition(x + 14, y + 9).setVisible(true);
    const cs = 26;
    const cx = x + w - 8 - cs;
    g.fillStyle(0x962318, 1).fillRect(cx, y + 5, cs, cs - 2).lineStyle(1, 0x3c2210, 1).strokeRect(cx + 0.5, y + 5.5, cs - 1, cs - 3);
    paint(this.cross, 'X', '#ffffff').setPosition(cx + 8, y + 7).setVisible(true);
    this.closeZone.setPosition(cx - 8, y).setSize(cs + 16, HEAD_H + 2);
    if (!this.closeZone.input?.enabled) this.closeZone.setInteractive();
    this.closeZone.input?.hitArea.setTo(0, 0, cs + 16, HEAD_H + 2);
    paint(this.sizeText, TEXT_SIZE_LABELS[this.letters], INK.plain).setPosition(cx - 74, y + 9).setVisible(true);
    this.sizeZone.setPosition(cx - 84, y).setSize(74, HEAD_H + 2);
    if (!this.sizeZone.input?.enabled) this.sizeZone.setInteractive();
    this.sizeZone.input?.hitArea.setTo(0, 0, 74, HEAD_H + 2);
    this.blocker.setSize(width, height);
    if (!this.blocker.input?.enabled) this.blocker.setInteractive();
    this.blocker.input?.hitArea.setTo(0, 0, width, height);
    if (this.openRow) return this.drawWhole(this.openRow, x, y, w);
    if (newest.length === 0) return void paint(this.row(0).words, 'NOTHING YET', INK.dim).setPosition(x + 14, y + HEAD_H + 20).setVisible(true);
    newest.slice(this.first, this.first + this.fit).forEach((m, i) => {
      const r = this.row(i);
      const ry = y + HEAD_H + i * ROW_H;
      const cy = ry + (ROW_H - 3) / 2;
      const s = shortMessage(m);
      g.fillStyle((this.first + i) % 2 ? 0xdec690 : 0xf0deb0, 1).fillRect(x + 8, ry, w - 22, ROW_H - 3);
      const side = ROW_H - 9;
      g.fillStyle(0x2d4868, 1).fillRect(x + 11, ry + 3, side, side);
      r.icon.setTexture(`bi-${s.icon}`).setScale(look.icon).setPosition(x + 11 + Math.floor(side / 2), ry + 3 + Math.floor(side / 2)).setVisible(true);
      const right = x + w - 20;
      paint(r.time, timeText(m.atSeconds), INK.dim).setPosition(right, cy + 1).setVisible(true);
      let vx = right - 48;
      if (s.value) {
        if (s.value.icon) {
          r.valueIcon.setTexture(`bi-${s.value.icon}`).setPosition(vx - 6, cy).setVisible(true);
          vx -= 16;
        }
        paintRaw(r.value.setFontSize(look.px), s.value.text, s.value.good ? INK.good : INK.bad).setPosition(vx, cy).setVisible(true);
      }
      paintRaw(r.words.setFontSize(look.px).setOrigin(0, 0.5), s.words, m.good ? INK.plain : INK.bad).setPosition(x + side + 19, cy).setVisible(true);
    });
    if (this.count > this.fit) {
      const th = this.fit * ROW_H - 3;
      const bar = Math.max(12, (th * this.fit) / this.count);
      g.fillStyle(0xb99a64, 1).fillRect(x + w - 11, y + HEAD_H, 4, th).fillStyle(0x6a3f1c, 1).fillRect(x + w - 11, y + HEAD_H + ((th - bar) * this.first) / (this.count - this.fit), 4, bar);
    }
  }

  /** One message with all its words. */
  private drawWhole(m: LogMessage, x: number, y: number, w: number): void {
    const r = this.row(0);
    r.icon.setTexture(`bi-${shortMessage(m).icon}`).setScale(3).setPosition(x + 34, y + HEAD_H + 26).setVisible(true);
    const lines = wrapWords(`${shown(m.title)}. ${shown(m.line)}`.toUpperCase(), Math.floor((w - 90) / LETTERS[this.letters].chars));
    paintRaw(r.words.setFontSize(LETTERS[this.letters].px).setLineSpacing(3), lines.join('\n'), INK.plain).setOrigin(0, 0).setPosition(x + 66, y + HEAD_H + 6).setVisible(true);
    this.rows[0]!.time.setVisible(false);
  }
}
