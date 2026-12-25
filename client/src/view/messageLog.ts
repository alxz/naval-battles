// M4d-1 (your idea 4 Dec): the MESSAGES strip. Important messages that pop up for 10 s also go into a log, so
// nothing is lost. JOB-1: the log is one page with a table (view/paperTable.ts makes its lines, scenes/Messages.ts draws it).
// Pure (no Phaser).
import type { Rect } from './hudLayout';
import { HUD_MARGIN, hudLayout, touchButtonRects } from './hudLayout';

export interface LogMessage {
  atSeconds: number; // game time
  title: string;
  line: string;
  good: boolean;
}

/** The log keeps this many messages (the oldest fall out). */
export const LOG_LIMIT = 100;

/** Messages on one page of the window: a phone's letters are big for its screen, so it gets fewer (your test 22 Dec). */
export const PAGE_SIZE = { computer: 20, phone: 10 } as const;

export function pageCount(kept: number, size: number): number {
  return Math.max(1, Math.ceil(kept / size));
}

/** The messages of a page (page 0 = the newest), oldest first as in the log, and the number of the last one of them counted over `total`. */
export function pageOf(items: readonly LogMessage[], total: number, page: number, size: number): { items: LogMessage[]; last: number } {
  const p = Math.max(0, Math.min(pageCount(items.length, size) - 1, page));
  const end = items.length - p * size;
  return { items: items.slice(Math.max(0, end - size), end), last: total - p * size };
}

/**
 * UI-9 (your note 23 Dec): two questions are asked of a message. Is it urgent? Then it pops up (the scene decides that). Is it important,
 * will you want to read it later? Only then it goes into MESSAGES. Not kept: the hour and the weather, what you see with your own eyes, the
 * helmsman's running word, answers to a key you have just pressed, and steps of something still going on.
 * A new message is kept unless it is named here.
 */
export const PASSING_TITLES: ReadonlySet<string> = new Set([
  // the hour, the lanterns, the weather
  'NIGHT FALLS', 'DAWN', 'LANTERNS', 'SHIP CLOCK', 'SQUALL', 'RAIN', 'SNOW', 'BOSUN',
  // what is in sight
  'ENEMY IN SIGHT', 'LOOKOUT', 'THE SEA TURNS!', 'WHIRLPOOL!', 'CREW',
  // the helmsman
  'LAND AHEAD!', 'BEARING AWAY!', 'ALARM!', 'CLEAR FOR ACTION!', 'BREAK OFF!', 'SHE IS OURS FOR THE TAKING', 'THE GUNS ARE SILENT', 'WE LET HER BE', 'ALL CLEAR', 'SHE IS STILL THERE', 'DANGER ON THE WAY', 'AGROUND AGAIN!', 'NO WAY ROUND!',
  // answers to your call, and the routine of a port
  'WAIT', 'NO ENEMY IN SIGHT', 'NO FRIENDS NEAR', 'HELP CALLED!',
  // still going on
  'GUN HIT', 'GUN SILENCED', 'THE PARTY IS ASHORE', 'THE DIVERS ARE DOWN', 'DIGGING STOPPED', 'DIVING STOPPED',
]);

/** Titles that carry a name: "PORT FEE: 10 GOLD", "<VILLAGE> FIRES ON YOU", "<VILLAGE> FIGHTING". */
export function keptInLog(title: string): boolean {
  return !PASSING_TITLES.has(title) && !title.startsWith('PORT FEE:') && !title.endsWith(' FIRES ON YOU') && !title.endsWith(' FIGHTING');
}

export class MessageLog {
  readonly items: LogMessage[] = [];
  /** Grows with every change, so the scene redraws only when something happened. */
  version = 0;
  /** Every message ever added (not cut by LOG_LIMIT): the scene counts the unread ones against it (M4c-3). */
  total = 0;

  add(m: LogMessage): void {
    if (!keptInLog(m.title)) return;
    this.total++;
    this.items.push(m);
    if (this.items.length > LOG_LIMIT) this.items.shift();
    this.version++;
  }

  clear(): void {
    this.items.length = 0;
    this.total = 0;
    this.version++;
  }
}

/** Game time as MM:SS (minutes may pass 99). */
export function clockText(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${mm < 10 ? '0' : ''}${mm}:${ss < 10 ? '0' : ''}${ss}`;
}

/** A computer: the icons of GOALS and MESSAGES are 12 x 12 pictures drawn twice as big. */
const ICON_H_PC = 24;
/** A computer: the top edge of the icon column (under the icons at 8..24 and the hint line). */
export const PC_TOP = 34;
/** A computer: the closed MESSAGES block is a newspaper icon and the number of unread messages. */
export const PAPER_W_PC = 50;

/** M4g-5 (your note 9 Dec): a computer: GOALS is the flag icon on top of the column, MESSAGES under it (under the opened goals block too). */
export const GOALS_ICON_PC = { w: 24, h: 24 };
export function goalsIconPc(): Rect {
  return { x: HUD_MARGIN, y: PC_TOP, ...GOALS_ICON_PC };
}

/** M4g-5: a phone: GOALS is a square icon right above the MESSAGES icon at the left edge. */
export function goalsButton(width: number, height: number): Rect {
  const p = paperButton(width, height);
  return { x: p.x, y: p.y - 3 - p.h, w: p.w, h: p.h };
}

/**
 * M4c-7 (your iPhone test 7 Dec): on a phone MESSAGES is the newspaper icon, like on a computer, at the left edge above the
 * movement pad (as the binoculars stand at the right edge above the gun strip). Open, a strip with the count and the list above it.
 */
export function paperButton(width: number, height: number): Rect {
  const b = touchButtonRects(width, height);
  const h = hudLayout(width, height, true);
  const topFree = Math.max(b.gear.y + b.gear.h + 2, h.ship.y + h.ship.h + 2); // under my ship panel and the top buttons (the target card stands right of the column: M4g-5)
  // M4g-5: two icons stand in the column (GOALS above MESSAGES); UI-10: the captain's star is the third: each takes a third of the room at most.
  const size = Math.max(16, Math.min(b.zoom.w, Math.floor((b.move.y - 3 - topFree - 6) / 3))); // as big as the binoculars where there is room
  return { x: b.move.x, y: topFree + size + 3, w: size, h: size }; // HC-8: right under my ship panel, away from the thumb on the movement pad
}

/** Where the MESSAGES icon stands: a computer: under the GOALS icon (`pcTop`); a phone: `paperButton`. */
export function messagesIcon(width: number, height: number, touch: boolean, pcTop = PC_TOP): Rect {
  return touch ? paperButton(width, height) : { x: HUD_MARGIN, y: pcTop, w: PAPER_W_PC, h: ICON_H_PC };
}

/** UI-10 (your wish 25 Dec): the captain's star stands in the same column, under MESSAGES. */
export function starIcon(width: number, height: number, touch: boolean, pcTop = PC_TOP): Rect {
  const m = messagesIcon(width, height, touch, pcTop);
  return { x: m.x, y: m.y + m.h + (touch ? 3 : 4), w: touch ? m.w : ICON_H_PC, h: m.h };
}
