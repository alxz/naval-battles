// M4d-1 (your idea 4 Dec): the MESSAGES strip. Important messages that pop up for 10 s also go into a log, so
// nothing is lost: a strip with the newest one, a list of 3-10 lines under (or over) it, scrolled with a finger or the wheel.
// Pure (no Phaser): the scene in scenes/Messages.ts draws what this file works out.
import { wrapWords } from './boardingUi';
import type { Rect } from './hudLayout';
import { HUD_MARGIN, hudLayout, touchButtonRects } from './hudLayout';

export interface LogMessage {
  atSeconds: number; // game time
  title: string;
  line: string;
  good: boolean;
}

/** The log keeps this many messages (the oldest fall out). */
export const LOG_LIMIT = 200;

export class MessageLog {
  readonly items: LogMessage[] = [];
  /** Grows with every change, so the scene redraws only when something happened. */
  version = 0;
  /** Every message ever added (not cut by LOG_LIMIT): the scene counts the unread ones against it (M4c-3). */
  total = 0;

  add(m: LogMessage): void {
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

/** One line for the strip: "12:03 BOARDING WON!", cut with ".." when it does not fit `max` characters. */
export function stripText(m: LogMessage, max: number): string {
  const full = `${clockText(m.atSeconds)} ${m.title}`;
  return full.length <= max ? full : `${full.slice(0, Math.max(0, max - 2))}..`;
}

export interface DisplayLine {
  text: string;
  good: boolean;
  /** The first line of a message (it starts with the time). */
  first: boolean;
}

/** All messages as lines of at most `max` characters: "12:03 BOARDING WON!" and under it the text, wrapped and indented. */
export function displayLines(items: readonly LogMessage[], max: number): DisplayLine[] {
  const out: DisplayLine[] = [];
  const indent = '      ';
  const bodyMax = Math.max(8, max - indent.length);
  for (const m of items) {
    out.push({ text: stripText(m, max), good: m.good, first: true });
    for (const l of wrapWords(m.line, bodyMax)) out.push({ text: `${indent}${l}`, good: m.good, first: false });
  }
  return out;
}

/** Height of a text row in the list (px, the small pixel font). */
export const ROW_H = 10;
/** Height of the strip itself. */
export const HEAD_H = 14;
/** Width of a character in the small font, for cutting lines. */
export const CHAR_W = 5.5;
/** Most rows the open list shows. */
export const MAX_ROWS = 10;
const MIN_ROWS = 3;
/** A computer: the strip's top edge (under the icons at 8..24 and the hint line). */
export const PC_TOP = 34;
/** A computer (M4c-3, your note 7 Dec): the messages list and the goals list are equally wide, as narrow as they can be. */
export const LIST_W_PC = 160;
/** M4g-4 (your note 9 Dec): on a computer the opened MESSAGES list and GOALS block fold by themselves after this many seconds (not while the pointer is on them). */
export const FADE_SECONDS = 12;
/** A computer: the closed MESSAGES block is a newspaper icon and the number of unread messages. */
export const PAPER_W_PC = 50;

/** How many rows the open list gets: about a third of the screen height, from 3 to 10. */
export function listRows(height: number): number {
  return Math.max(MIN_ROWS, Math.min(MAX_ROWS, Math.floor((height * 0.35) / ROW_H)));
}

/** The list scrolls from the newest line up: `offset` lines up (0 = the newest at the bottom). */
export function clampOffset(offset: number, total: number, rows: number): number {
  return Math.max(0, Math.min(Math.round(offset), Math.max(0, total - rows)));
}

/** Which lines the list shows (from inclusive, to exclusive); the newest at the bottom. */
export function visibleSlice(total: number, rows: number, offset: number): { from: number; to: number } {
  const o = clampOffset(offset, total, rows);
  const to = total - o;
  return { from: Math.max(0, to - rows), to };
}

export interface MessagesLayout {
  /** The strip with the newest message and the + / - sign. */
  head: Rect;
  /** The open list (height 0 when closed). */
  list: Rect;
  /** Strip and list together. */
  plate: Rect;
  /** How many characters fit in a line. */
  chars: number;
  /** How many rows the list has when open. */
  rows: number;
}

/**
 * Where the strip goes. A computer: top left under the icons and the hint line, the list opens downward.
 * A phone or an iPad: at the bottom, between the fire buttons L and R, the list opens upward.
 */
/** Touch: the free band at the bottom between the corner buttons (x range). */
export function bottomBand(width: number, height: number): { left: number; right: number } {
  const b = touchButtonRects(width, height);
  return { left: b.firePort.x + b.firePort.w + 4, right: b.fireStern.x - 4 };
}

/** Touch: where the goals line sits: the right half of the bottom band; `y` is the top of its header line. */
/** A computer (M4c-3, your note 7 Dec): the goals block hangs from the bottom right corner, directly under the minimap. */
export function goalsAnchorPc(width: number, height: number): { x: number; y: number; w: number } {
  const l = hudLayout(width, height, false);
  const x = width - HUD_MARGIN - LIST_W_PC;
  // A narrow window keeps the minimap in the corner (the gun panel is near): the strip stands above it, the list opens upwards.
  return { x, y: l.narrow ? l.minimap.y - 4 - HEAD_H : height - HUD_MARGIN - HEAD_H, w: LIST_W_PC };
}

/** M4g-5 (your note 9 Dec): a computer: GOALS is the flag icon on top of the column, MESSAGES under it (under the opened goals block too). */
export const GOALS_ICON_PC = { w: 24, h: 18 };
export function goalsIconPc(): { x: number; y: number; w: number } {
  return { x: HUD_MARGIN, y: PC_TOP, w: LIST_W_PC };
}

/** M4g-5: a phone: GOALS is a square icon right above the MESSAGES icon at the left edge. */
export function goalsButton(width: number, height: number): Rect {
  const p = paperButton(width, height);
  return { x: p.x, y: p.y - 3 - p.h, w: p.w, h: p.h };
}

export function goalsAnchor(width: number, height: number): { x: number; y: number; w: number } {
  const band = bottomBand(width, height);
  // M4c-7: MESSAGES moved to the icon at the left edge: GOALS keep the middle of the bottom band, centred.
  const w = Math.min(LIST_W_PC + 40, band.right - band.left);
  return { x: band.left + Math.floor((band.right - band.left - w) / 2), y: height - HUD_MARGIN - HEAD_H, w };
}

/**
 * M4c-7 (your iPhone test 7 Dec): on a phone MESSAGES is the newspaper icon, like on a computer, at the left edge above the
 * sail strip (as the binoculars stand at the right edge above the gun strip). Open, a strip with the count and the list above it.
 */
export function paperButton(width: number, height: number): Rect {
  const b = touchButtonRects(width, height);
  const h = hudLayout(width, height, true);
  const topFree = Math.max(b.gear.y + b.gear.h + 2, h.ship.y + h.ship.h + 2); // under my ship panel and the top buttons (the target card stands right of the column: M4g-5)
  // M4g-5: two icons stand in the column (GOALS above MESSAGES): each takes half of the room at most.
  const size = Math.max(16, Math.min(b.zoom.w, Math.floor((b.sailsMore.y - 3 - topFree - 3) / 2))); // as big as the binoculars where there is room
  return { x: b.sailsMore.x, y: b.sailsMore.y - 3 - size, w: size, h: size };
}

/** M4g-5: a phone's open GOALS / MESSAGES list stands right of the sail strip (the icons are above the strip, at the left edge). */
export function sideListX(width: number, height: number): number {
  const b = touchButtonRects(width, height);
  return Math.max(paperButton(width, height).x + paperButton(width, height).w + 2, b.sailsMore.x + b.sailsMore.w + 3);
}

export function messagesLayout(width: number, height: number, touch: boolean, open: boolean, pcTop = PC_TOP): MessagesLayout {
  const m = HUD_MARGIN;
  let rows = listRows(height);
  let x: number;
  let w: number;
  let chars0 = 0;
  if (touch) {
    const icon = paperButton(width, height);
    x = open ? sideListX(width, height) : icon.x; // M4g-5: open, the strip stands right of the icon column
    const openW = Math.max(60, Math.min(LIST_W_PC, width - 2 * m - x));
    w = open ? openW : icon.w;
    chars0 = Math.floor((openW - 12) / CHAR_W);
  } else {
    // A computer (M4d-2, your screenshot 4 Dec): top left under the sound icons and the key hint line; the right side has the target card and the foes list.
    const right = width < 520 ? width - 184 : width - 8;
    x = m;
    w = Math.max(120, Math.min(LIST_W_PC, right - x));
  }
  const chars = touch ? chars0 : Math.floor((w - 12) / CHAR_W);
  if (!touch && !open) w = Math.min(w, PAPER_W_PC); // closed on a computer: just the icon and the count
  let head: Rect;
  let list: Rect;
  if (touch) {
    const icon = paperButton(width, height);
    // M4g-5: closed, the square icon. Open, the strip and its list stand right of the icon column, from the icon's top edge down.
    const b = touchButtonRects(width, height);
    const room = Math.floor((Math.min(b.firePort.y, b.ammo.y) - 4 - (icon.y + HEAD_H) - 6) / ROW_H);
    rows = Math.max(1, Math.min(rows, room));
    const listH = open ? rows * ROW_H + 6 : 0;
    head = open ? { x: x, y: icon.y, w, h: HEAD_H } : icon;
    list = { x, y: icon.y + HEAD_H, w, h: listH };
    const plate: Rect = open ? { x, y: icon.y, w, h: HEAD_H + listH } : icon;
    return { head, list, plate, chars, rows };
  }
  const listH = open ? rows * ROW_H + 6 : 0;
  head = { x, y: pcTop, w, h: HEAD_H };
  list = { x, y: pcTop + HEAD_H, w, h: listH };
  const plate: Rect = { x, y: head.y, w, h: HEAD_H + listH };
  return { head, list, plate, chars, rows };
}

export interface MessagesWindowLayout {
  panel: Rect;
  list: Rect;
  /** The cross that closes the window. */
  close: Rect;
  rows: number;
  chars: number;
}

/** The big window (M4d-2): nearly the whole screen, a title bar with a cross, the lines under it. */
export function windowLayout(width: number, height: number): MessagesWindowLayout {
  const m = 8;
  const panel: Rect = { x: m, y: m, w: width - 2 * m, h: height - 2 * m };
  const head = 22;
  const list: Rect = { x: panel.x + 6, y: panel.y + head + 4, w: panel.w - 12 - 12, h: panel.h - head - 10 }; // 12 px on the right for the scroll bar
  const rows = Math.max(3, Math.floor(list.h / ROW_H));
  const size = Math.min(head, 20);
  const close: Rect = { x: panel.x + panel.w - size - 3, y: panel.y + 2, w: size, h: size };
  return { panel, list, close, rows, chars: Math.max(20, Math.floor((list.w - 4) / CHAR_W)) };
}
