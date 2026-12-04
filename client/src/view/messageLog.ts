// M4d-1 (your idea 4 Dec): the MESSAGES strip. Important messages that pop up for 10 s also go into a log, so
// nothing is lost: a strip with the newest one, a list of 3-10 lines under (or over) it, scrolled with a finger or the wheel.
// Pure (no Phaser): the scene in scenes/Messages.ts draws what this file works out.
import { wrapWords } from './boardingUi';
import type { Rect } from './hudLayout';
import { BUTTON_MARGIN, HUD_MARGIN, touchButtonSize } from './hudLayout';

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

  add(m: LogMessage): void {
    this.items.push(m);
    if (this.items.length > LOG_LIMIT) this.items.shift();
    this.version++;
  }

  clear(): void {
    this.items.length = 0;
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
const WIDTH_MAX = 300;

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
 * Where the strip goes. A computer: at the top, in the middle (between the sound icons and the target card), the list opens downward.
 * A phone or an iPad: at the bottom, between the fire buttons L and R, the list opens upward.
 */
export function messagesLayout(width: number, height: number, touch: boolean, open: boolean): MessagesLayout {
  const m = HUD_MARGIN;
  const rows = listRows(height);
  let x: number;
  let w: number;
  if (touch) {
    const s = touchButtonSize(height);
    const left = 2 * (s + BUTTON_MARGIN) + 4; // two buttons on the left (rudder, broadside; sails, shot kind)
    const right = width - 3 * (s + BUTTON_MARGIN) - 4; // three on the right (the stern chasers sit in the third column)
    w = Math.max(120, Math.min(WIDTH_MAX, right - left));
    x = Math.round(left + (right - left - w) / 2);
  } else {
    const left = 100; // the sound, chart, spyglass icons
    const right = width - 184; // the target card
    w = Math.max(120, Math.min(WIDTH_MAX, right - left));
    x = Math.round(left + (right - left - w) / 2);
  }
  const listH = open ? rows * ROW_H + 6 : 0;
  const headY = touch ? height - m - HEAD_H : m;
  const head: Rect = { x, y: headY, w, h: HEAD_H };
  const list: Rect = { x, y: touch ? headY - listH : headY + HEAD_H, w, h: listH };
  const plate: Rect = { x, y: touch ? list.y : head.y, w, h: HEAD_H + listH };
  return { head, list, plate, chars: Math.floor((w - 12) / CHAR_W), rows };
}
