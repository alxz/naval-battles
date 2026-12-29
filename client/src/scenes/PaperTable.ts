import type Phaser from 'phaser';
import { charWidth, messageSize, setMessageSize, stepMessageSize } from '../view/messageSize';
import { CANCEL_SURE, CANCEL_SURE_MS, type Ink, type PaperLine } from '../view/paperTable';
import { INK, drawScroll } from './scrollPaper';
import { FONT_SMALL, paint, paintRaw, textStyle } from './text';
import { shown, tr } from '../view/lang';

const INKS: Record<Ink, string> = { title: INK.title, plain: INK.plain, good: INK.good, bad: INK.bad, dim: '#7a5a34' };
const ROWS_MAX = 60;
const HEAD_H = 45; // the roll, the title and the double rule under it
const FOOT_H = 18;
const PAD_X = 20;
const COMPACT_HEAD_H = 30; // a phone: a smaller title, no column heads, so more lines fit
const PAGER_H = 24;

export interface PaperTableOptions {
  title: string;
  /** Shares of the screen the scroll may take. */
  maxW: number;
  maxH: number;
  /** The scroll keeps this height even with few lines (0..1 of maxH). */
  minH?: number;
  /** The lines of the table for a room of so many characters. */
  lines: (chars: number) => PaperLine[];
  /** A phone: the whole screen and a low head (your test 22 Dec). */
  full?: boolean;
  /** Pages of the table: `page` 0 is the first; `go` is called with -1 or +1. */
  pager?: { page: number; pages: number; go: (step: number) => void };
  /** TAV-4: a line with an `action` is a button; pressed twice it calls this. */
  act?: (action: string) => void;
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
  private readonly pageText: Phaser.GameObjects.Text;
  private readonly arrows: { text: Phaser.GameObjects.Text; zone: Phaser.GameObjects.Zone }[];
  private pager: PaperTableOptions['pager'];
  private act: PaperTableOptions['act'];
  private readonly buttons: { zone: Phaser.GameObjects.Zone; action: string }[] = [];
  /** TAV-4: the button that waits for the second press, and until when. */
  private sure: { action: string; until: number } | null = null;
  private readonly scene: Phaser.Scene;
  private readonly onClose: () => void;
  private readonly depth: number;
  private shown = false;
  private compact = false;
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
    this.pageText = text('main', INK.title).setOrigin(0.5);
    this.arrows = [-1, 1].map((step) => {
      const t = text('main', '#fff4d0').setOrigin(0.5).setText(step < 0 ? tr('< NEWER') : tr('OLDER >'));
      const z = zone(depth + 3);
      z.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        this.offset = 0;
        this.pager?.go(step);
      });
      return { text: t, zone: z };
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
      if (!this.shown) return;
      if (this.total > this.fit) this.scroll(Math.sign(dy) * 3);
      else stepMessageSize(-dy); // UI-10: nothing to roll: the letters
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
    this.sure = null;
    for (const b of this.buttons) b.zone.disableInteractive();
    this.g.clear().setVisible(false);
    for (const t of [this.title, this.sizeText, this.cross, this.pageText, ...this.arrows.map((a) => a.text), ...this.heads, ...this.rows.flat()]) t.setVisible(false);
    for (const z of [this.blocker, this.sizeZone, this.closeZone, ...this.arrows.map((a) => a.zone)]) z.disableInteractive();
  }

  private cell(row: number, col: number): Phaser.GameObjects.Text {
    const line = (this.rows[row] ??= []);
    return (line[col] ??= this.scene.add.text(0, 0, '', { ...textStyle('small', INK.plain), fontSize: `${this.px}px` }).setScrollFactor(0).setDepth(this.depth + 2).setVisible(false));
  }

  private button(i: number): { zone: Phaser.GameObjects.Zone; action: string } {
    let b = this.buttons[i];
    if (!b) {
      b = { zone: this.scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(this.depth + 3), action: '' };
      const own = b;
      own.zone.on('pointerdown', (_p: unknown, _x: unknown, _y: unknown, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        const now = performance.now();
        if (this.sure?.action === own.action && now < this.sure.until) {
          this.sure = null;
          this.act?.(own.action);
        } else this.sure = { action: own.action, until: now + CANCEL_SURE_MS };
      });
      this.buttons[i] = own;
    }
    return b;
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
    const w = o.full ? width - 4 : Math.floor(width * o.maxW);
    const head = o.full ? COMPACT_HEAD_H : HEAD_H;
    this.pager = o.pager && o.pager.pages > 1 ? o.pager : undefined;
    const foot = this.pager ? PAGER_H : o.full ? 10 : FOOT_H;
    const chars = Math.floor((w - 2 * PAD_X - 10) / cw);
    const lines = o.lines(chars);
    const heads = o.full ? undefined : o.heads;
    const headH = heads ? this.rowH + 4 : 0;
    const room = (o.full ? height - 4 : Math.floor(height * o.maxH)) - head - foot - headH;
    const most = Math.min(ROWS_MAX, Math.max(3, Math.floor(room / this.rowH)));
    this.total = lines.length;
    this.fit = Math.min(most, Math.max(lines.length, Math.ceil(most * (o.minH ?? 0))));
    this.scroll(0);
    this.act = o.act;
    let used = 0;
    const h = o.full ? height - 4 : head + headH + this.fit * this.rowH + foot;
    const x = Math.round((width - w) / 2);
    const y = Math.max(2, Math.round((height - h) / 2));
    this.rect = { x, y, w, h };

    const g = this.g.clear().setVisible(true);
    g.fillStyle(0x000000, 0.4).fillRect(0, 0, width, height);
    drawScroll(g, x, y, w, h, -1, 7);
    // the title: big letters between two flourishes, a double rule under it (a phone: smaller letters, one rule)
    const mid = x + Math.round(w / 2);
    if (this.compact !== !!o.full) {
      this.compact = !!o.full;
      this.title.setFontSize(o.full ? 8 : 16);
    }
    paint(this.title, o.title, INK.title).setPosition(mid, y + (o.full ? 10 : 17)).setVisible(true);
    if (!o.full) {
      const half = Math.round(this.title.width / 2) + 8;
      g.fillStyle(0xa8321f, 1);
      for (const side of [-1, 1]) {
        const d = mid + side * (half + 2);
        g.fillTriangle(d - 4, y + 24, d, y + 20, d + 4, y + 24).fillTriangle(d - 4, y + 24, d, y + 28, d + 4, y + 24);
      }
    }
    g.fillStyle(0x7a5a2a, 0.9).fillRect(x + PAD_X - 4, y + head - 8, w - 2 * PAD_X + 8, 1);
    if (!o.full) g.fillRect(x + PAD_X - 4, y + head - 6, w - 2 * PAD_X + 8, 1);
    // [a]:A at the left, the X at the right
    const topY = o.full ? y + 10 : y + 20;
    paint(this.sizeText, px === 16 ? 'a:[A]' : '[a]:A', INK.title).setPosition(x + 16, topY).setVisible(true);
    this.sizeZone.setPosition(x + 8, topY - 12).setSize(60, 30).setInteractive({ useHandCursor: true });
    const cx = x + w - 23;
    g.fillStyle(0x8a2a1a, 1).fillRect(cx - 8, topY - 5, 16, 16).lineStyle(1, 0x4a140c, 1).strokeRect(cx - 7.5, topY - 4.5, 15, 15);
    this.cross.setPosition(cx + 1, topY + 4).setVisible(true);
    this.closeZone.setPosition(cx - 18, topY - 12).setSize(36, 30).setInteractive({ useHandCursor: true });

    const left = x + PAD_X;
    const inner = w - 2 * PAD_X;
    const atX = (c: number | undefined): number => left + Math.round((c ?? 0) * cw);
    let ty = y + head;
    if (heads) {
      g.fillStyle(0x6a3a1a, 0.9).fillRect(left - 4, ty - 1 + (px === 16 ? 2 : 0), inner + 8, this.rowH + 1);
      heads.words.forEach((word, i) => {
        const t = (this.heads[i] ??= this.scene.add.text(0, 0, '', { ...textStyle('small', '#f3e4bc'), fontSize: `${px}px` }).setScrollFactor(0).setDepth(this.depth + 2));
        paint(t, word, '#f3e4bc').setPosition(atX(heads.at[i]), ty).setVisible(true);
      });
      ty += headH;
    } else for (const t of this.heads) t.setVisible(false);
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
      if (line.action) {
        // a button: a dark plate behind the words of its last cell
        const b = this.button(used++);
        b.action = line.action;
        const sure = this.sure?.action === line.action && performance.now() < this.sure.until;
        const words = sure ? shown(CANCEL_SURE) : line.cells[1]!.text;
        const bx = atX(line.at[1]) - 4;
        const bw = Math.round(words.length * cw) + 8;
        g.fillStyle(sure ? 0x8a2a1a : 0x6a3a1a, 1).fillRect(bx, ly - 2 + strip, bw, this.rowH + 2);
        paint(this.cell(i, 0), '', INKS.dim).setVisible(false);
        paintRaw(this.cell(i, 1), words, '#fff4d0').setPosition(bx + 4, ly).setVisible(true);
        b.zone.setPosition(bx - 4, ly - 6).setSize(bw + 8, this.rowH + 10).setInteractive({ useHandCursor: true });
      } else line.cells.forEach((c, k) => paintRaw(this.cell(i, k), c.text, INKS[c.ink]).setPosition(atX(line.at[k]), ly).setVisible(c.text !== ''));
      for (let k = line.cells.length; k < row.length; k++) row[k]!.setVisible(false);
    }
    for (const b of this.buttons.slice(used)) b.zone.disableInteractive();
    // the pages: NEWER / PAGE n/m / OLDER at the foot
    const fy = y + h - (this.pager ? PAGER_H / 2 + 5 : 0);
    paint(this.pageText, this.pager ? `${this.pager.page + 1} / ${this.pager.pages}` : '', INK.title).setPosition(mid, fy).setVisible(!!this.pager);
    this.arrows.forEach((a, i) => {
      const on = !!this.pager && (i === 0 ? this.pager.page > 0 : this.pager.page < this.pager.pages - 1);
      const ax = mid + (i === 0 ? -100 : 100);
      a.text.setPosition(ax, fy).setVisible(on);
      if (!on) return void a.zone.disableInteractive();
      g.fillStyle(0x6a3a1a, 1).fillRect(ax - 38, fy - 9, 76, 18);
      a.zone.setPosition(ax - 44, fy - 13).setSize(88, 26).setInteractive({ useHandCursor: true });
    });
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
