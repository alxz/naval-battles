import type Phaser from 'phaser';
import { PC_TOP, messagesIcon } from '../view/messageLog';
import type { MessageLog } from '../view/messageLog';
import { MESSAGE_COLUMNS, columnStarts, messageTable } from '../view/paperTable';
import type { PaperLine } from '../view/paperTable';
import { iconSize } from '../view/boardingIcons';
import { makeIconTextures } from './iconTextures';
import { PaperTable } from './PaperTable';
import { paint, textStyle } from './text';

/**
 * M4d-1 (your idea 4 Dec): MESSAGES: a newspaper icon with the number of unread messages. JOB-1 (your test 22 Dec): a tap opens one parchment
 * page: the title MESSAGES and a table (number, time, what happened), the newest on top. Solo waits while it is open. The messages come from
 * view/messageLog.ts, the lines of the table from view/paperTable.ts.
 */
export class Messages {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly paper: Phaser.GameObjects.Image;
  private readonly unread: Phaser.GameObjects.Text;
  private readonly zone: Phaser.GameObjects.Zone;
  private readonly table: PaperTable;
  private open = false;
  private shown = false;
  private key = '';
  private readTotal = 0; // the messages seen when the page was last open
  private plate = { x: 0, y: 0, w: 0, h: 0 };
  private lines: PaperLine[] = [];
  private linesKey = '';

  constructor(scene: Phaser.Scene, onWindow: (open: boolean) => void) {
    makeIconTextures(scene);
    this.table = new PaperTable(scene, 150, () => {
      this.open = false;
      onWindow(false);
    });
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(100);
    this.paper = scene.add.image(0, 0, 'bi-paper').setOrigin(0, 0).setScrollFactor(0).setDepth(104).setVisible(false);
    this.unread = scene.add.text(0, 0, '', textStyle('small', '#ffe066')).setScrollFactor(0).setDepth(104).setVisible(false);
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(105);
    this.zone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.open = true;
      onWindow(true);
    });
    this.hide();
  }

  /** The page is open (Solo waits). */
  windowOpen(): boolean {
    return this.open;
  }

  closeWindow(): void {
    this.table.close();
    this.open = false;
  }

  /** Is this screen point on the icon or the open page? (The sea's mouse wheel zoom must leave it alone.) */
  over(x: number, y: number): boolean {
    const p = this.plate;
    return this.table.over(x, y) || (this.shown && x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h);
  }

  /** The icon's rectangle; null while hidden. */
  bounds(): { x: number; y: number; w: number; h: number } | null {
    return this.shown ? this.plate : null;
  }

  /** Hide the icon (the open page stays with `closeWindow`). */
  hide(): void {
    this.shown = false;
    this.key = '';
    this.g.clear();
    this.paper.setVisible(false);
    this.unread.setVisible(false);
    this.zone.disableInteractive();
  }

  /** `suppressed`: a message, window or banner of the boarding needs the place (a phone): the icon steps aside. */
  update(log: MessageLog, width: number, height: number, touch: boolean, suppressed = false, pcTop = PC_TOP): void {
    if (log.items.length === 0) {
      if (this.open) this.closeWindow();
      if (this.shown) this.hide();
      return;
    }
    if (this.open) {
      this.readTotal = log.total;
      const heads = columnStarts(MESSAGE_COLUMNS);
      this.table.show(width, height, {
        title: 'MESSAGES',
        maxW: width < 600 ? 0.94 : 0.76,
        maxH: 0.92,
        minH: 1,
        heads: { words: ['NO.', 'TIME', 'WHAT HAPPENED'], at: heads },
        lines: (chars) => {
          const key = `${log.version}|${chars}`;
          if (key !== this.linesKey) {
            this.linesKey = key;
            this.lines = messageTable(log.items, log.total, chars);
          }
          return this.lines;
        },
      });
    }
    if (suppressed) {
      if (this.shown) this.hide();
      return;
    }
    if (log.total < this.readTotal) this.readTotal = log.total; // a new battle started a new log
    const unread = Math.max(0, log.total - this.readTotal);
    const key = `${width}|${height}|${touch}|${pcTop}|${unread}`;
    if (key === this.key && this.shown) return;
    this.key = key;
    this.shown = true;
    const r = messagesIcon(width, height, touch, pcTop);
    this.plate = r;
    this.g.clear().fillStyle(0x000000, 0.55).fillRect(r.x, r.y, r.w, r.h).lineStyle(1, 0x6fa8c8, 0.8).strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
    const size = iconSize('paper');
    const k = touch && r.h >= size.h * 2 + 2 ? 2 : 1;
    const ix = touch ? r.x + Math.round((r.w - size.w * k) / 2) : r.x + 4;
    this.paper.setPosition(ix, r.y + Math.round((r.h - size.h * k) / 2)).setScale(k).setTint(unread > 0 ? 0xffffff : 0x9fb4c4).setVisible(true);
    paint(this.unread, unread > 0 ? `${unread}` : '', '#ffe066');
    if (touch) this.unread.setPosition(r.x + r.w - this.unread.width - 1, r.y + r.h - 9);
    else this.unread.setPosition(ix + size.w + 4, r.y + 3);
    this.unread.setVisible(unread > 0);
    this.zone.setPosition(r.x, r.y).setSize(r.w, r.h).setInteractive({ useHandCursor: true });
  }
}
