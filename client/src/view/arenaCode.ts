// M4e-1 (D105): the arena is a developer mode behind a code of the day, WORD-DD. The word list and the salt are in
// data/arenaCode.json; tools/arena_code.py prints the same code. The dev build and the headless arena need none.
// The code is a door latch, not a secret vault: it keeps friends and testers out of the tools, nothing more.
import codes from '../data/arenaCode.json';

export interface CodeData {
  salt: string;
  words: string[];
}

/** FNV-1a, 32 bit, of the UTF-8 text (the same as tools/arena_code.py). */
export function fnv1a(text: string): number {
  let h = 2166136261;
  for (const byte of new TextEncoder().encode(text)) {
    h ^= byte;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

/** The local date as YYYY-MM-DD. */
export function dayKey(date: Date): string {
  const p = (n: number): string => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** The code of a day: WORD-DD. */
export function codeOfDay(day: string, data: CodeData = codes): string {
  const h = fnv1a(`${data.salt}|${day}`);
  return `${data.words[h % data.words.length]}-${String((h >>> 8) % 100).padStart(2, '0')}`;
}

/** What was typed, reduced to capital letters and digits (spaces, hyphens and the case do not matter). */
export function normaliseCode(text: string): string {
  return text.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

/** Is this the code of `day`? */
export function codeMatches(typed: string, day: string, data: CodeData = codes): boolean {
  const want = normaliseCode(codeOfDay(day, data));
  const got = normaliseCode(typed);
  return got.length > 0 && got === want;
}
