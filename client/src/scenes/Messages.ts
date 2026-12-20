import type Phaser from 'phaser';
import { FADE_SECONDS, PC_TOP, clampOffset, displayLines, HEAD_H, MAX_ROWS, messagesLayout, ROW_H, visibleSlice, windowLayout } from '../view/messageLog';
import type { DisplayLine, MessageLog } from '../view/messageLog';
import { iconSize } from '../view/boardingIcons';
import { makeIconTextures } from './iconTextures';
import { paint, textStyle } from './text';
import { INK, drawScroll } from './scrollPaper';
import { messageSize, setMessageSize } from '../view/messageSize';
import { FONT_SMALL } from './text';

const GOOD = INK.good;
const BAD = INK.bad;
const GOOD_DIM = INK.goodDim;
const BAD_DIM = INK.badDim;

/**
 * M4d-1 (your idea 4 Dec): the MESSAGES strip. A strip with the newest message; a tap opens a list (3-10 lines),
 * which scrolls with a finger drag or the wheel; a tap on the strip closes it. The messages come from view/messageLog.ts.
 */
export class Messages {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly head: Phaser.GameObjects.Text;
  private readonly sign: Phaser.GameObjects.Text;
  private readonly rows: Phaser.GameObjects.Text[] = [];
  private readonly headZone: Phaser.GameObjects.Zone;
  private readonly listZone: Phaser.GameObjects.Zone;
  private open = false;
  private offset = 0;
  private dragY: number | null = null;
  private key = '';
  private lines: DisplayLine[] = [];
  private linesKey = '';
  private shown = false;
  private plate = { x: 0, y: 0, w: 0, h: 0 };
  private rowsShown = 3;
  private seenVersion = -1;
  private activeAt = 0; // ms: the last touch of the open list (a computer folds it after FADE_SECONDS)
  private readonly scene: Phaser.Scene;

  private readonly window: MessagesWindow;
  private readonly paper: Phaser.GameObjects.Image; // M4c-3: a computer: the newspaper icon of the closed block
  private readonly unread: Phaser.GameObjects.Text;
  private readTotal = 0; // the messages seen when the list was last open
  private readonly plus: Phaser.GameObjects.Text;
  private readonly plusZone: Phaser.GameObjects.Zone;

  constructor(scene: Phaser.Scene, onWindow: (open: boolean) => void) {
    this.scene = scene;
    makeIconTextures(scene);
    this.window = new MessagesWindow(scene, () => onWindow(false));
    this.paper = scene.add.image(0, 0, 'bi-paper').setOrigin(0, 0).setScrollFactor(0).setDepth(104).setVisible(false);
    this.unread = scene.add.text(0, 0, '', textStyle('small', '#ffe066')).setScrollFactor(0).setDepth(104).setVisible(false);
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(100);
    this.head = scene.add.text(0, 0, '', textStyle('small', '#e8f2fa')).setScrollFactor(0).setDepth(104).setVisible(false);
    this.sign = scene.add.text(0, 0, '+', textStyle('main', '#ffe066')).setScrollFactor(0).setDepth(104).setVisible(false);
    for (let i = 0; i < MAX_ROWS; i++) this.rows.push(scene.add.text(0, 0, '', textStyle('small')).setScrollFactor(0).setDepth(104).setVisible(false));
    this.plus = scene.add.text(0, 0, '[+]', textStyle('small', '#ffe066')).setScrollFactor(0).setDepth(106).setVisible(false);
    this.plusZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(107);
    this.plusZone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.window.open();
      onWindow(true);
    });
    this.headZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(105);
    this.headZone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.open = !this.open;
      this.activeAt = scene.time.now;
      this.offset = 0;
      this.key = '';
    });
    this.listZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(105);
    this.listZone.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.dragY = p.y;
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.dragY === null || !this.open || !p.isDown) return;
      const steps = Math.trunc((p.y - this.dragY) / ROW_H); // a finger down shows older lines
      if (steps !== 0) {
        this.dragY += steps * ROW_H;
        this.scroll(steps);
      }
    });
    scene.input.on('pointerup', () => {
      this.dragY = null;
    });
    scene.input.on('wheel', (p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      if (this.open && this.over(p.x, p.y)) this.scroll(-Math.sign(dy) * 2); // wheel down: newer lines
    });
    this.hide();
  }

  /** The strip's list is open. */
  isListOpen(): boolean {
    return this.open;
  }

  /** M4g-5: a phone shows one list at a time: GOALS opened, MESSAGES folds. */
  closeList(): void {
    if (!this.open) return;
    this.open = false;
    this.offset = 0;
    this.key = '';
  }

  /** The big window is open (Solo waits). */
  windowOpen(): boolean {
    return this.window.isOpen();
  }

  closeWindow(): void {
    this.window.close();
  }

  /** Is this screen point on the strip or the open list? (The sea's mouse wheel zoom must leave it alone.) */
  over(x: number, y: number): boolean {
    const p = this.plate;
    return this.shown && x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h;
  }

  /** The strip and list rectangle (for the Christmas frame); null while hidden. */
  bounds(): { x: number; y: number; w: number; h: number } | null {
    return this.shown ? this.plate : null;
  }

  hide(): void {
    this.shown = false;
    this.key = '';
    this.g.clear();
    this.head.setVisible(false);
    this.sign.setVisible(false);
    this.paper.setVisible(false);
    this.unread.setVisible(false);
    for (const r of this.rows) r.setVisible(false);
    this.plus.setVisible(false);
    this.plusZone.disableInteractive();
    this.headZone.disableInteractive();
    this.listZone.disableInteractive();
  }

  private scroll(steps: number): void {
    const next = clampOffset(this.offset + steps, this.lines.length, this.rowsShown);
    if (next !== this.offset) {
      this.offset = next;
      this.activeAt = this.scene.time.now;
      this.key = '';
    }
  }

  /** `suppressed`: a message, window or banner of the boarding needs the place (a phone): the strip steps aside and the list closes. */
  update(log: MessageLog, width: number, height: number, touch: boolean, suppressed = false, pcTop = PC_TOP): void {
    this.window.update(log, width, height);
    if (suppressed && !this.window.isOpen()) {
      this.open = false;
      if (this.shown) this.hide();
      return;
    }
    if (log.items.length === 0) {
      if (this.shown) this.hide();
      this.open = false;
      return;
    }
    if (log.version !== this.seenVersion) {
      this.seenVersion = log.version;
      this.offset = 0; // a new message: back to the newest
      this.activeAt = this.scene.time.now;
    }
    if (this.open && !touch) {
      const p = this.scene.input.activePointer;
      if (this.over(p.x, p.y)) this.activeAt = this.scene.time.now;
      else if (this.scene.time.now - this.activeAt > FADE_SECONDS * 1000) {
        this.open = false;
        this.offset = 0;
        this.key = '';
      }
    }
    const l = messagesLayout(width, height, touch, this.open, pcTop);
    const linesKey = `${log.version}|${l.chars}`;
    if (linesKey !== this.linesKey) {
      this.linesKey = linesKey;
      this.lines = displayLines(log.items, l.chars);
    }
    this.rowsShown = l.rows;
    this.offset = clampOffset(this.offset, this.lines.length, l.rows);
    if (log.total < this.readTotal) this.readTotal = log.total; // a new battle started a new log
    if (this.open) this.readTotal = log.total; // an open list is read
    const unread = Math.max(0, log.total - this.readTotal);
    const key = `${width}|${height}|${touch}|${pcTop}|${this.open}|${log.version}|${this.offset}|${unread}`;
    if (key === this.key && this.shown) return;
    this.key = key;
    this.shown = true;
    this.plate = l.plate;

    const g = this.g;
    g.clear();
    g.fillStyle(0x000000, 0.55);
    g.fillRect(l.plate.x, l.plate.y, l.plate.w, l.plate.h);
    g.lineStyle(1, 0x6fa8c8, 0.8);
    g.strokeRect(l.plate.x + 0.5, l.plate.y + 0.5, l.plate.w - 1, l.plate.h - 1);
    if (this.open) {
      g.lineStyle(1, 0x6fa8c8, 0.5);
      const sepY = touch ? l.head.y : l.list.y;
      g.lineBetween(l.plate.x + 1, sepY, l.plate.x + l.plate.w - 1, sepY);
    }

    {
      // M4c-7: the newspaper icon (a computer; a phone: the same, bigger, at the left edge) and the number of unread messages.
      const size = iconSize('paper');
      const k = touch && !this.open && l.head.h >= size.h * 2 + 2 ? 2 : 1;
      const iw = size.w * k;
      const ih = size.h * k;
      const ix = touch && !this.open ? l.head.x + Math.round((l.head.w - iw) / 2) : l.head.x + 4;
      const iy = touch && !this.open ? l.head.y + Math.round((l.head.h - ih) / 2) : l.head.y + Math.round((HEAD_H - size.h) / 2);
      this.paper.setPosition(ix, iy).setScale(k).setTint(unread > 0 ? 0xffffff : 0x9fb4c4).setVisible(true);
      const countText = this.open ? `${log.items.length}` : unread > 0 ? `${unread}` : '';
      this.unread.setText(countText).setColor(unread > 0 && !this.open ? '#ffe066' : '#e8f2fa');
      if (touch && !this.open) this.unread.setPosition(l.head.x + l.head.w - this.unread.width - 1, l.head.y + l.head.h - 9).setVisible(true);
      else this.unread.setPosition(l.head.x + 4 + iw + 4, l.head.y + 3).setVisible(true);
      this.head.setVisible(false);
      this.sign.setText(this.open ? '-' : '').setPosition(l.head.x + l.head.w - 14, l.head.y + 3).setVisible(this.open);
    }
    this.headZone.setPosition(l.head.x, l.head.y).setSize(l.head.w, l.head.h).setInteractive();
    // The [+] (open the big window) sits left of the - sign, only while the list is open.
    this.plus.setPosition(l.head.x + l.head.w - 44, l.head.y + 4).setVisible(this.open);
    if (this.open) this.plusZone.setPosition(l.head.x + l.head.w - 50, l.head.y).setSize(28, HEAD_H).setInteractive();
    else this.plusZone.disableInteractive();

    if (this.open) {
      const { from, to } = visibleSlice(this.lines.length, l.rows, this.offset);
      const shown = this.lines.slice(from, to);
      // The newest line sits at the bottom of the list; with fewer lines than rows the list starts at the top.
      for (let i = 0; i < MAX_ROWS; i++) {
        const row = this.rows[i]!;
        const line = shown[i];
        if (!line) {
          row.setVisible(false);
          continue;
        }
        row.setText(line.text).setColor(line.first ? (line.good ? GOOD : BAD) : line.good ? GOOD_DIM : BAD_DIM).setPosition(l.list.x + 5, l.list.y + 3 + i * ROW_H).setVisible(true);
      }
      this.listZone.setPosition(l.list.x, l.list.y).setSize(l.list.w, l.list.h).setInteractive();
    } else {
      for (const r of this.rows) r.setVisible(false);
      this.listZone.disableInteractive();
    }
  }
}

const WINDOW_ROWS_MAX = 60;

/**
 * M4d-2 (your idea 4 Dec): the big window with every message of the battle. Opens from the [+] in the open list; in Solo the
 * game waits while it is open (the scene asks `isOpen()`); a cross in the corner (or ESC) closes it. Scrolls like the list.
 */
export class MessagesWindow {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly title: Phaser.GameObjects.Text;
  private readonly cross: Phaser.GameObjects.Text;
  private readonly rows: Phaser.GameObjects.Text[] = [];
  private readonly blocker: Phaser.GameObjects.Zone;
  private readonly listZone: Phaser.GameObjects.Zone;
  private readonly closeZone: Phaser.GameObjects.Zone;
  private readonly sizeSwitch: Phaser.GameObjects.Text; // LS-5c: [a: A]
  private readonly sizeZone: Phaser.GameObjects.Zone;
  private px: 8 | 16 = 8;
  private shown = false;
  private offset = 0;
  private dragY: number | null = null;
  private lines: DisplayLine[] = [];
  private rowsShown = 10;
  private width = 520;
  private height = 240;

  private readonly onClose: () => void;

  constructor(scene: Phaser.Scene, onClose: () => void) {
    this.onClose = onClose;
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(150);
    this.blocker = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(150);
    this.blocker.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => e.stopPropagation());
    this.title = scene.add.text(0, 0, 'MESSAGES', textStyle('main', '#ffe066')).setScrollFactor(0).setDepth(152);
    this.cross = scene.add.text(0, 0, 'X', textStyle('main', '#1b1b1b')).setOrigin(0.5).setScrollFactor(0).setDepth(153);
    for (let i = 0; i < WINDOW_ROWS_MAX; i++) this.rows.push(scene.add.text(0, 0, '', textStyle('small')).setScrollFactor(0).setDepth(152).setVisible(false));
    this.sizeSwitch = scene.add.text(0, 0, '', textStyle('main', INK.title)).setScrollFactor(0).setDepth(153).setVisible(false);
    this.sizeZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(154);
    this.sizeZone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      setMessageSize(messageSize() === 'large' ? 'normal' : 'large');
      this.offset = 0;
    });
    this.listZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(151);
    this.listZone.on('pointerdown', (p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.dragY = p.y;
    });
    this.closeZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(154);
    this.closeZone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.close();
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.dragY === null || !this.shown || !p.isDown) return;
      const rowH = this.px === 16 ? ROW_H * 2 : ROW_H;
      const steps = Math.trunc((p.y - this.dragY) / rowH);
      if (steps !== 0) {
        this.dragY += steps * rowH;
        this.scroll(steps);
      }
    });
    scene.input.on('pointerup', () => {
      this.dragY = null;
    });
    scene.input.on('wheel', (_p: Phaser.Input.Pointer, _o: unknown, _dx: number, dy: number) => {
      if (this.shown) this.scroll(-Math.sign(dy) * 3);
    });
    this.hide();
  }

  isOpen(): boolean {
    return this.shown;
  }

  open(): void {
    this.shown = true;
    this.offset = 0;
  }

  close(): void {
    if (!this.shown) return;
    this.hide();
    this.onClose();
  }

  private hide(): void {
    this.shown = false;
    this.g.clear().setVisible(false);
    for (const o of [this.title, this.cross, this.sizeSwitch, ...this.rows]) o.setVisible(false);
    for (const z of [this.blocker, this.listZone, this.closeZone, this.sizeZone]) z.disableInteractive();
  }

  private scroll(steps: number): void {
    this.offset = clampOffset(this.offset + steps, this.lines.length, this.rowsShown);
  }

  /** Draw (every frame while open: cheap, a few dozen texts that change only when scrolled). */
  update(log: MessageLog, width: number, height: number): void {
    if (!this.shown) return;
    const px: 8 | 16 = messageSize() === 'large' ? 16 : 8;
    const l = windowLayout(width, height, px);
    if (px !== this.px) {
      this.px = px;
      for (const row of this.rows) row.setFontFamily(FONT_SMALL).setFontSize(px);
    }
    const rowH = l.rowH;
    if (width !== this.width || height !== this.height || this.lines.length === 0) {
      this.width = width;
      this.height = height;
    }
    this.lines = displayLines(log.items, l.chars);
    this.rowsShown = Math.min(l.rows, WINDOW_ROWS_MAX);
    this.offset = clampOffset(this.offset, this.lines.length, this.rowsShown);
    const g = this.g.clear().setVisible(true);
    g.fillStyle(0x000000, 0.55);
    g.fillRect(0, 0, width, height);
    drawScroll(g, l.panel.x, l.panel.y, l.panel.w, l.panel.h, 0xa8321f, 7, true); // LS-5b
    g.fillStyle(0xff9d8a, 1);
    g.fillRoundedRect(l.close.x, l.close.y, l.close.w, l.close.h, 4);
    // The scroll bar on the right: the thumb shows where in the log you are (the newest at the bottom).
    const total = this.lines.length;
    const barX = l.list.x + l.list.w + 6;
    g.fillStyle(0x5a3818, 0.25);
    g.fillRect(barX, l.list.y, 4, this.rowsShown * rowH);
    if (total > this.rowsShown) {
      const th = Math.max(8, Math.round((this.rowsShown / total) * this.rowsShown * rowH));
      const span = this.rowsShown * rowH - th;
      const top = l.list.y + Math.round(span * (1 - this.offset / (total - this.rowsShown)));
      g.fillStyle(0x6a3a1a, 0.95);
      g.fillRect(barX, top, 4, th);
    }
    this.title.setPosition(l.panel.x + 12, l.panel.y + 12).setText(`MESSAGES ${log.items.length}`).setColor(INK.title).setVisible(true);
    this.cross.setPosition(l.close.x + l.close.w / 2, l.close.y + l.close.h / 2 + 1).setVisible(true);
    const swX = l.close.x - 76;
    paint(this.sizeSwitch, px === 16 ? 'a:[A]' : '[a]:A', INK.title).setPosition(swX, l.panel.y + 12).setVisible(true);
    this.sizeZone.setPosition(swX - 4, l.panel.y + 6).setSize(64, 24);
    if (!this.sizeZone.input?.enabled) this.sizeZone.setInteractive({ useHandCursor: true });
    const { from, to } = visibleSlice(total, this.rowsShown, this.offset);
    const shown = this.lines.slice(from, to);
    this.rows.forEach((row, i) => {
      const line = shown[i];
      if (!line || i >= this.rowsShown) return void row.setVisible(false);
      paint(row.setVisible(true), line.text, line.first ? (line.good ? GOOD : BAD) : line.good ? GOOD_DIM : BAD_DIM).setPosition(l.list.x, l.list.y + i * rowH);
    });
    this.blocker.setPosition(0, 0).setSize(width, height);
    if (!this.blocker.input?.enabled) this.blocker.setInteractive();
    this.blocker.input?.hitArea.setTo(0, 0, width, height);
    this.listZone.setPosition(l.list.x, l.list.y).setSize(l.list.w, l.list.h);
    if (!this.listZone.input?.enabled) this.listZone.setInteractive();
    this.closeZone.setPosition(l.close.x - 4, l.close.y - 4).setSize(l.close.w + 8, l.close.h + 8);
    if (!this.closeZone.input?.enabled) this.closeZone.setInteractive({ useHandCursor: true });
  }
}
