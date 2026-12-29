// JOB-1 (your test 22 Dec): MESSAGES and GOALS are written as tables on parchment. This file makes the lines of such a table: the words cut to
// the columns, a header, a section band, a thin rule between two records. Pure: no Phaser (scenes/PaperTable.ts draws the lines).
import { wrapWords } from './boardingUi';
import type { LogMessage } from './messageLog';
import { clockText } from './messageLog';
import type { GoalsPage } from './goalsPage';
import { shown } from './lang';

export type Ink = 'title' | 'plain' | 'good' | 'bad' | 'dim';

export interface PaperLine {
  /** One text per column ('' = nothing). A band has one text over the whole width. */
  cells: { text: string; ink: Ink }[];
  /** Where each cell starts, in characters from the left edge. */
  at: readonly number[];
  kind: 'row' | 'band' | 'space';
  /** A thin line above it (a new record begins). */
  rule?: boolean;
  /** Every second record stands on a slightly darker strip. */
  shade?: boolean;
  /** TAV-4: the line is a button with this id. */
  action?: string;
}

/** The widths of the columns in characters; the last one takes what is left of `chars`. A space of one character stands between two columns. */
export function columnChars(fixed: readonly number[], chars: number): number[] {
  const used = fixed.reduce((a, b) => a + b + 1, 0);
  return [...fixed, Math.max(8, chars - used)];
}

/** Where the columns start, in characters. */
export function columnStarts(fixed: readonly number[]): number[] {
  const out = [0];
  for (const w of fixed) out.push(out[out.length - 1]! + w + 1);
  return out;
}

export const MESSAGE_COLUMNS = [4, 6] as const; // NO., TIME

/** MESSAGES: one record a message, the newest on top, numbered as they came (`total` = every message so far, also those that fell out of the log). */
export function messageTable(items: readonly LogMessage[], total: number, chars: number): PaperLine[] {
  const last = columnChars(MESSAGE_COLUMNS, chars)[2]!;
  const at = columnStarts(MESSAGE_COLUMNS);
  const out: PaperLine[] = [];
  for (let k = items.length - 1; k >= 0; k--) {
    const m = items[k]!;
    const no = total - (items.length - 1 - k);
    const shade = no % 2 === 0;
    const ink: Ink = m.good ? 'good' : 'bad';
    wrapWords(shown(m.title), last).forEach((text, i) => {
      out.push({ kind: 'row', at, shade, rule: i === 0 && out.length > 0, cells: [{ text: i === 0 ? String(no) : '', ink: 'title' }, { text: i === 0 ? clockText(m.atSeconds) : '', ink: 'dim' }, { text, ink }] });
    });
    for (const text of wrapWords(shown(m.line), last)) out.push({ kind: 'row', at, shade, cells: [{ text: '', ink: 'plain' }, { text: '', ink: 'plain' }, { text, ink: 'plain' }] });
  }
  return out;
}

export const TASK_COLUMNS = [2] as const; // the number
export const DETAIL_COLUMNS = [12] as const; // PAY, WHERE ...
export const CANCEL_WORDS = 'GIVE IT UP';
/** TAV-4: the button asks once more before it gives a task up. */
export const CANCEL_SURE = 'SURE? PRESS AGAIN';
/** How long the question stands (milliseconds). */
export const CANCEL_SURE_MS = 3000;

/** GOALS: the current tasks on top, then the details of each. */
export function goalsTable(page: GoalsPage, chars: number): PaperLine[] {
  const taskAt = columnStarts(TASK_COLUMNS);
  const detailAt = columnStarts(DETAIL_COLUMNS);
  const taskW = columnChars(TASK_COLUMNS, chars)[1]!;
  const [labelW, valueW] = columnChars(DETAIL_COLUMNS, chars) as [number, number];
  const out: PaperLine[] = [];
  if (page.tasks.length === 0) return [{ kind: 'band', at: [0], cells: [{ text: shown('NO TASK NOW: SEE THE BOARD OF A PORT'), ink: 'plain' }] }];
  page.tasks.forEach((t, k) => {
    wrapWords(shown(t.text), taskW - 1).forEach((text, i) => out.push({ kind: 'row', at: taskAt, rule: i === 0 && k > 0, cells: [{ text: i === 0 ? `${t.no}.` : '', ink: 'bad' }, { text, ink: 'bad' }] }));
  });
  for (const d of page.details) {
    out.push({ kind: 'space', at: [], cells: [] });
    out.push({ kind: 'band', at: [0], cells: [{ text: `${d.no}. ${shown(d.head)}`, ink: 'title' }] });
    d.rows.forEach(([label, value], k) => {
      wrapWords(shown(value), valueW).forEach((text, i) => out.push({ kind: 'row', at: detailAt, shade: k % 2 === 1, cells: [{ text: i === 0 ? shown(label).slice(0, labelW) : '', ink: 'dim' }, { text, ink: 'plain' }] }));
    });
    if (d.cancel) out.push({ kind: 'row', at: detailAt, action: d.cancel, cells: [{ text: '', ink: 'dim' }, { text: shown(CANCEL_WORDS), ink: 'title' }] });
  }
  return out;
}
