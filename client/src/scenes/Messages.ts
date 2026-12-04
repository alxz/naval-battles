import type Phaser from 'phaser';
import { clampOffset, displayLines, HEAD_H, MAX_ROWS, messagesLayout, ROW_H, stripText, visibleSlice } from '../view/messageLog';
import type { DisplayLine, MessageLog } from '../view/messageLog';
import { textStyle } from './text';

const GOOD = '#9af09a';
const BAD = '#ff9a8a';
const GOOD_DIM = '#bcd9bc';
const BAD_DIM = '#d9b4ac';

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

  constructor(scene: Phaser.Scene) {
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(100);
    this.head = scene.add.text(0, 0, '', textStyle('small', '#e8f2fa')).setScrollFactor(0).setDepth(104).setVisible(false);
    this.sign = scene.add.text(0, 0, '+', textStyle('main', '#ffe066')).setScrollFactor(0).setDepth(104).setVisible(false);
    for (let i = 0; i < MAX_ROWS; i++) this.rows.push(scene.add.text(0, 0, '', textStyle('small')).setScrollFactor(0).setDepth(104).setVisible(false));
    this.headZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(105);
    this.headZone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.open = !this.open;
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
    for (const r of this.rows) r.setVisible(false);
    this.headZone.disableInteractive();
    this.listZone.disableInteractive();
  }

  private scroll(steps: number): void {
    const next = clampOffset(this.offset + steps, this.lines.length, this.rowsShown);
    if (next !== this.offset) {
      this.offset = next;
      this.key = '';
    }
  }

  update(log: MessageLog, width: number, height: number, touch: boolean): void {
    if (log.items.length === 0) {
      if (this.shown) this.hide();
      this.open = false;
      return;
    }
    if (log.version !== this.seenVersion) {
      this.seenVersion = log.version;
      this.offset = 0; // a new message: back to the newest
    }
    const l = messagesLayout(width, height, touch, this.open);
    const linesKey = `${log.version}|${l.chars}`;
    if (linesKey !== this.linesKey) {
      this.linesKey = linesKey;
      this.lines = displayLines(log.items, l.chars);
    }
    this.rowsShown = l.rows;
    this.offset = clampOffset(this.offset, this.lines.length, l.rows);
    const key = `${width}|${height}|${touch}|${this.open}|${log.version}|${this.offset}`;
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

    const newest = log.items[log.items.length - 1]!;
    const count = `MESSAGES ${log.items.length}`;
    const room = l.chars - count.length - 3;
    const headText = this.open || room < 8 ? count : `${count} | ${stripText(newest, room)}`;
    this.head.setText(headText).setColor(this.open ? '#e8f2fa' : newest.good ? GOOD : BAD).setPosition(l.head.x + 5, l.head.y + 3).setVisible(true);
    this.sign.setText(this.open ? '-' : '+').setPosition(l.head.x + l.head.w - 14, l.head.y + 3).setVisible(true);
    this.headZone.setPosition(l.head.x, l.head.y).setSize(l.head.w, HEAD_H).setInteractive();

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
