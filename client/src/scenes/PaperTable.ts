import type Phaser from 'phaser';
import { charWidth, messageSize, setMessageSize } from '../view/messageSize';
import type { Ink, PaperLine } from '../view/paperTable';
import { INK, drawScroll } from './scrollPaper';
import { FONT_SMALL, paint, textStyle } from './text';

const INKS: Record<Ink, string> = { title: INK.title, plain: INK.plain, good: INK.good, bad: INK.bad, dim: '#7a5a34' };
const ROWS_MAX = 60;
const HEAD_H = 45; // the roll, the title and the double rule under it
const FOOT_H = 18;
const PAD_X = 20;

export interface PaperTableOptions {
  title: string;
  /** Shares of the screen the scroll may take. */
  maxW: number;
  maxH: number;
  /** The scroll keeps this height even with few lines (0..1 of maxH). */
  minH?: number;
  /** The lines of the table for a room of so many characters. */
  lines: (chars: number) => PaperLine[];
  /** Column heads (MESSAGES: NO. / TIME / WHAT HAPPENED) and where they start (characters), or none. */
  heads?: { words: readonly string[]; at: readonly number[] };
}

/**
 * JOB-1 (your test 22 Dec): a parchment scroll with a big title in the middle and a table under it, for MESSAGES and GOALS. The wheel or a finger
 * scrolls, [a]:A changes the letters, the X or a tap beside the scroll closes it. The lines come from view/paperTable.ts.
 */
export class PaperTable {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly sizeText: Phaser.GameObjects.Text;
  private readonly cross: Phaser.GameObjects.Text;
  private readonly heads: Phaser.GameObjects.Text[] = [];
  private readonly rows: Phaser.GameObjects.Text[][] = [];
  private readonly blocker: Phaser.GameObjects.Zone;
  private readonly sizeZone: Phaser.GameObjects.Zone;
  private readonly closeZone: Phaser.GameObjects.Zone;
  private readonly scene: Phaser.Scene;
  private readonly onClose: () => void;
  private readonly depth: number;
  private shown = false;
  private offset = 0; // lines scrolled down from the top
  private total = 0;
  private fit = 1;
  private rowH = 11;
  private px = 0;
  private dragY: number | null = null;
  private moved = false;
  private downHere = false; // the press began on this scroll (the tap that opened it must not close it)
  private openedAt = 0;
  private rect = { x: 0, y: 0, w: 0, h: 0 };

  constructor(scene: Phaser.Scene, depth: number, onClose: () => void) {
    this.scene = scene;
    this.depth = depth;
    this.onClose = onClose;
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(depth).setVisible(false);
    const text = (kind: 'main' | 'big' | 'small', colour: string): Phaser.GameObjects.Text => scene.add.text(0, 0, '', textStyle(kind, colour)).setScrollFactor(0).setDepth(depth + 2).setVisible(false);
    this.title = text('big', INK.title).setOrigin(0.5, 0);
    this.sizeText = text('main', INK.title);
    this.cross = text('main', '#fff4d0').setOrigin(0.5).setText('X');
    const zone = (d: number): Phaser.GameObjects.Zone => scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(d);
    this.blocker = zone(depth + 1);
    this.blocker.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.dragY = p.y;
      this.moved = false;
      this.downHere = true;
    });
    this.blocker.on('pointerup', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      const own = this.downHere;
      this.downHere = false;
      if (own && !this.moved && !this.over(p.x, p.y) && performance.now() - this.openedAt > 250) this.close();
    });
    this.sizeZone = zone(depth + 3);
    this.sizeZone.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      setMessageSize(messageSize() === 'large' ? 'normal' : 'large');
      this.offset = 0;
    });
    this.closeZone = zone(depth + 3);
    this.closeZone.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.close();
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.dragY === null || !this.shown || !p.isDown) return;
      const steps = Math.trunc((p.y - this.dragY) / this.rowH);
      if (steps === 0) return;
      this.dragY += steps * this.rowH;
      this.moved = true;
      this.scroll(-steps);
    });
    scene.input.on('pointerup', () => void (this.dragY = null));
    scene.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      if (this.shown) this.scroll(Math.sign(dy) * 3);
    });
  }

  private scroll(lines: number): void {
    this.offset = Math.max(0, Math.min(Math.max(0, this.total - this.fit), this.offset + lines));
  }

  isOpen(): boolean {
    return this.shown;
  }

  over(x: number, y: number): boolean {
    const r = this.rect;
    return this.shown && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  bounds(): { x: number; y: number; w: number; h: number } | null {
    return this.shown ? this.rect : null;
  }

  close(): void {
    if (!this.shown) return;
    this.hide();
    this.onClose();
  }

  hide(): void {
    if (!this.shown && !this.g.visible) return;
    this.shown = false;
    this.offset = 0;
    this.g.clear().setVisible(false);
    for (const t of [this.title, this.sizeText, this.cross, ...this.heads, ...this.rows.flat()]) t.setVisible(false);
    for (const z of [this.blocker, this.sizeZone, this.closeZone]) z.disableInteractive();
  }

  private cell(row: number, col: number): Phaser.GameObjects.Text {
    const line = (this.rows[row] ??= []);
    return (line[col] ??= this.scene.add.text(0, 0, '', { ...textStyle('small', INK.plain), fontSize: `${this.px}px` }).setScrollFactor(0).setDepth(this.depth + 2).setVisible(false));
  }

  /** Call every frame while it is open. */
  show(width: number, height: number, o: PaperTableOptions): void {
    if (!this.shown) {
      this.shown = true;
      this.offset = 0;
      this.openedAt = performance.now();
    }
    const px = messageSize() === 'large' ? 16 : 8;
    if (px !== this.px) {
      this.px = px;
      for (const t of [...this.rows.flat(), ...this.heads]) t.setFontFamily(FONT_SMALL).setFontSize(px);
    }
    const cw = charWidth(px);
    this.rowH = px === 16 ? 19 : 11;
    const w = Math.floor(width * o.maxW);
    const chars = Math.floor((w - 2 * PAD_X - 10) / cw);
    const lines = o.lines(chars);
    const headH = o.heads ? this.rowH + 4 : 0;
    const room = Math.floor(height * o.maxH) - HEAD_H - FOOT_H - headH;
    const most = Math.min(ROWS_MAX, Math.max(3, Math.floor(room / this.rowH)));
    this.total = lines.length;
    this.fit = Math.min(most, Math.max(lines.length, Math.ceil(most * (o.minH ?? 0))));
    this.scroll(0);
    const h = HEAD_H + headH + this.fit * this.rowH + FOOT_H;
    const x = Math.round((width - w) / 2);
    const y = Math.max(2, Math.round((height - h) / 2));
    this.rect = { x, y, w, h };

    const g = this.g.clear().setVisible(true);
    g.fillStyle(0x000000, 0.4).fillRect(0, 0, width, height);
    drawScroll(g, x, y, w, h, -1, 7);
    // the title: big letters between two flourishes, a double rule under it
    paint(this.title, o.title, INK.title).setPosition(Math.round(x + w / 2), y + 17).setVisible(true);
    const half = Math.round(this.title.width / 2) + 8;
    const mid = x + Math.round(w / 2);
    g.fillStyle(0xa8321f, 1);
    for (const side of [-1, 1]) {
      const d = mid + side * (half + 2);
      g.fillTriangle(d - 4, y + 24, d, y + 20, d + 4, y + 24).fillTriangle(d - 4, y + 24, d, y + 28, d + 4, y + 24);
    }
    g.fillStyle(0x7a5a2a, 0.9).fillRect(x + PAD_X - 4, y + 37, w - 2 * PAD_X + 8, 1).fillRect(x + PAD_X - 4, y + 39, w - 2 * PAD_X + 8, 1);
    // [a]:A at the left, the X at the right
    paint(this.sizeText, px === 16 ? 'a:[A]' : '[a]:A', INK.title).setPosition(x + 16, y + 20).setVisible(true);
    this.sizeZone.setPosition(x + 8, y + 8).setSize(52, 24).setInteractive({ useHandCursor: true });
    const cx = x + w - 23;
    g.fillStyle(0x8a2a1a, 1).fillRect(cx - 8, y + 15, 16, 16).lineStyle(1, 0x4a140c, 1).strokeRect(cx - 7.5, y + 15.5, 15, 15);
    this.cross.setPosition(cx + 1, y + 24).setVisible(true);
    this.closeZone.setPosition(cx - 14, y + 9).setSize(28, 28).setInteractive({ useHandCursor: true });

    const left = x + PAD_X;
    const inner = w - 2 * PAD_X;
    const atX = (c: number | undefined): number => left + Math.round((c ?? 0) * cw);
    let ty = y + HEAD_H;
    if (o.heads) {
      g.fillStyle(0x6a3a1a, 0.9).fillRect(left - 4, ty - 1 + (px === 16 ? 2 : 0), inner + 8, this.rowH + 1);
      const heads = o.heads;
      heads.words.forEach((word, i) => {
        const t = (this.heads[i] ??= this.scene.add.text(0, 0, '', { ...textStyle('small', '#f3e4bc'), fontSize: `${px}px` }).setScrollFactor(0).setDepth(this.depth + 2));
        paint(t, word, '#f3e4bc').setPosition(atX(heads.at[i]), ty).setVisible(true);
      });
      ty += headH;
    }
    const strip = px === 16 ? 2 : 0; // the letters of the large font stand lower in their row
    for (let i = 0; i < Math.max(this.rows.length, this.fit); i++) {
      const line = i < this.fit ? lines[this.offset + i] : undefined;
      const ly = ty + i * this.rowH;
      const row = this.rows[i] ?? [];
      if (!line) {
        for (const t of row) t.setVisible(false);
        continue;
      }
      if (line.kind === 'band') g.fillStyle(0xc9ac72, 0.75).fillRect(left - 4, ly - 1 + strip, inner, this.rowH);
      else if (line.shade) g.fillStyle(0xc9ac72, 0.28).fillRect(left - 4, ly - 1 + strip, inner, this.rowH);
      if (line.rule && i > 0) g.fillStyle(0x7a5a2a, 0.35).fillRect(left - 4, ly - 1 + strip, inner, 1);
      line.cells.forEach((c, k) => paint(this.cell(i, k), c.text, INKS[c.ink]).setPosition(atX(line.at[k]), ly).setVisible(c.text !== ''));
      for (let k = line.cells.length; k < row.length; k++) row[k]!.setVisible(false);
    }
    if (this.total > this.fit) {
      const bh = this.fit * this.rowH;
      const th = Math.max(10, Math.round((this.fit / this.total) * bh));
      const bx = x + w - 17;
      g.fillStyle(0x5a3818, 0.25).fillRect(bx, ty, 4, bh);
      g.fillStyle(0x6a3a1a, 0.95).fillRect(bx, ty + Math.round((bh - th) * (this.offset / (this.total - this.fit))), 4, th);
    }
    this.blocker.setPosition(0, 0).setSize(width, height).setInteractive();
    this.blocker.input?.hitArea.setTo(0, 0, width, height);
  }
}
