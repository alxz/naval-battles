import type Phaser from 'phaser';
import { PAGE_SIZE, PC_TOP, messagesIcon, pageCount, pageOf } from '../view/messageLog';
import type { MessageLog } from '../view/messageLog';
import { MESSAGE_COLUMNS, columnStarts, messageTable } from '../view/paperTable';
import type { PaperLine } from '../view/paperTable';
import { CornerIcon } from './CornerIcon';
import { PaperTable } from './PaperTable';
import { PhoneLog } from './PhoneLog';
import { paint, textStyle } from './text';

/**
 * M4d-1 (your idea 4 Dec): MESSAGES: a newspaper icon with the number of unread messages. JOB-1 (your test 22 Dec): a tap opens one parchment
 * page: the title MESSAGES and a table (number, time, what happened), the newest on top. Solo waits while it is open. The messages come from
 * view/messageLog.ts, the lines of the table from view/paperTable.ts.
 */
export class Messages {
  private readonly icon: CornerIcon;
  private readonly unread: Phaser.GameObjects.Text;
  private readonly zone: Phaser.GameObjects.Zone;
  private readonly table: PaperTable;
  private readonly phoneLog: PhoneLog; // MOB-1: a touch screen has its own page: pictures and few big words
  private open = false;
  private page = 0; // 0 = the newest
  private shown = false;
  private key = '';
  private readTotal = 0; // the messages seen when the page was last open
  private plate = { x: 0, y: 0, w: 0, h: 0 };
  private readonly onWindow: (open: boolean) => void;
  private lines: PaperLine[] = [];
  private linesKey = '';

  constructor(scene: Phaser.Scene, onWindow: (open: boolean) => void) {
    this.onWindow = onWindow;
    this.table = new PaperTable(scene, 150, () => {
      this.open = false;
      onWindow(false);
    });
    this.phoneLog = new PhoneLog(scene, () => {
      this.open = false;
      onWindow(false);
    });
    this.icon = new CornerIcon(scene, 'news');
    this.unread = scene.add.text(0, 0, '', textStyle('small', '#ffe066')).setScrollFactor(0).setDepth(104).setVisible(false).setShadow(1, 1, '#000000', 0, false, true);
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(105);
    this.zone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      this.openWindow();
    });
    this.hide();
  }

  /** The page is open (Solo waits). */
  windowOpen(): boolean {
    return this.open;
  }

  /** The icon or TAB: the newest page. */
  openWindow(): void {
    this.open = true;
    this.page = 0;
    this.onWindow(true);
  }

  closeWindow(): void {
    this.table.close();
    this.phoneLog.hide();
    this.open = false;
  }

  /** Is this screen point on the icon or the open page? (The sea's mouse wheel zoom must leave it alone.) */
  over(x: number, y: number): boolean {
    const p = this.plate;
    return this.table.over(x, y) || (this.shown && x >= p.x && x <= p.x + p.w && y >= p.y && y <= p.y + p.h);
  }

  /** MOB-1: messages not read yet (the number on the menu button of a touch screen). */
  unreadCount(log: MessageLog): number {
    return Math.max(0, log.total - Math.min(this.readTotal, log.total));
  }

  /** MOB-2: two fingers over the log of a touch screen. */
  stepLetters(by: number): void {
    this.phoneLog.stepLetters(by);
  }

  /** The icon's rectangle; null while hidden. */
  bounds(): { x: number; y: number; w: number; h: number } | null {
    return this.shown ? this.plate : null;
  }

  /** Hide the icon (the open page stays with `closeWindow`). */
  hide(): void {
    this.shown = false;
    this.key = '';
    this.icon.hide();
    this.unread.setVisible(false);
    this.zone.disableInteractive();
  }

  /** `suppressed`: a message, window or banner of the boarding needs the place (a phone): the icon steps aside. */
  update(log: MessageLog, width: number, height: number, touch: boolean, suppressed = false, pcTop = PC_TOP): void {
    if (this.open) this.showPage(log, width, height, touch);
    if (log.items.length === 0 || suppressed) {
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
    const drawn = this.icon.place(r, touch ? 'centre' : 'left', unread > 0 ? 0xffe066 : 0xffffff);
    paint(this.unread, unread > 0 ? `${unread}` : '', '#ffe066');
    if (touch) this.unread.setPosition(drawn.x + drawn.w - 4, drawn.y + drawn.h - 7);
    else this.unread.setPosition(drawn.x + drawn.w + 4, r.y + 8);
    this.unread.setVisible(unread > 0);
    this.zone.setPosition(r.x, r.y).setSize(r.w, r.h).setInteractive({ useHandCursor: true });
  }

  private showPage(log: MessageLog, width: number, height: number, touch: boolean): void {
    this.readTotal = log.total;
    if (touch) return this.phoneLog.show(log.items, log.version, width, height);
    const size = PAGE_SIZE.computer;
    const pages = pageCount(log.items.length, size);
    this.page = Math.min(this.page, pages - 1);
    const shown = pageOf(log.items, log.total, this.page, size);
    this.table.show(width, height, {
      title: 'MESSAGES',
      maxW: width < 600 ? 0.94 : 0.76,
      maxH: 0.92,
      minH: 1,
      pager: { page: this.page, pages, go: (step) => void (this.page = Math.max(0, Math.min(pages - 1, this.page + step))) },
      heads: { words: ['NO.', 'TIME', 'WHAT HAPPENED'], at: columnStarts(MESSAGE_COLUMNS) },
      lines: (chars) => {
        const key = `${log.version}|${chars}|${this.page}|${size}`;
        if (key !== this.linesKey) {
          this.linesKey = key;
          this.lines = shown.items.length > 0 ? messageTable(shown.items, shown.last, chars) : [{ kind: 'band', at: [0], cells: [{ text: 'NO MESSAGES YET', ink: 'plain' }] }];
        }
        return this.lines;
      },
    });
  }
}
