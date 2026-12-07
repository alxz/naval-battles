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

export function goalsAnchor(width: number, height: number): { x: number; y: number; w: number } {
  const band = bottomBand(width, height);
  const half = Math.floor((band.right - band.left) / 2);
  return { x: band.left + half + 2, y: height - HUD_MARGIN - HEAD_H, w: half - 2 };
}

export function messagesLayout(width: number, height: number, touch: boolean, open: boolean): MessagesLayout {
  const m = HUD_MARGIN;
  const rows = listRows(height);
  let x: number;
  let w: number;
  if (touch) {
    // M4d-4: the bottom band between the corner buttons is shared: MESSAGES on the left half, GOALS on the right half.
    const band = bottomBand(width, height);
    w = Math.max(60, Math.floor((band.right - band.left) / 2) - 2);
    x = band.left;
  } else {
    // A computer (M4d-2, your screenshot 4 Dec): top left under the sound icons and the key hint line; the right side has the target card and the foes list.
    const right = width < 520 ? width - 184 : width - 8;
    x = m;
    w = Math.max(120, Math.min(LIST_W_PC, right - x));
  }
  const listH = open ? rows * ROW_H + 6 : 0;
  const headY = touch ? height - m - HEAD_H : PC_TOP;
  const chars = Math.floor((w - 12) / CHAR_W);
  if (!touch && !open) w = Math.min(w, PAPER_W_PC); // closed on a computer: just the icon and the count
  const head: Rect = { x, y: headY, w, h: HEAD_H };
  const list: Rect = { x, y: touch ? headY - listH : headY + HEAD_H, w, h: listH };
  const plate: Rect = { x, y: touch ? list.y : head.y, w, h: HEAD_H + listH };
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
