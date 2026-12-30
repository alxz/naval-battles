// UI-12 (your wish 30 Dec): a long time in hours and days, not in 172 minutes. Pure.
import { tr } from './lang';

const two = (n: number): string => String(n).padStart(2, '0');

/** Game time for a narrow column: 42:11, then 2:52:11, then 1D 3:05 (a day of the clock: 24 hours). No letter for the hours: in the pixel letters a Russian Ч looks like a 4. */
export function clockText(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const min = Math.floor(s / 60);
  const h = Math.floor(min / 60);
  if (h < 1) return `${two(min)}:${two(s % 60)}`;
  return h < 24 ? `${h}:${two(min % 60)}:${two(s % 60)}` : tr('{0}D {1}|clock', Math.floor(h / 24), `${h % 24}:${two(min % 60)}`);
}

/** The same in words: 42 MIN, 2 H 42 MIN, 1 D 3 H. */
export function spanWords(minutes: number): string {
  const min = Math.max(0, Math.floor(minutes));
  const h = Math.floor(min / 60);
  if (h < 1) return tr('{0} MIN|span', min);
  if (h < 24) return min % 60 === 0 ? tr('{0} H|span', h) : tr('{0} H {1} MIN|span', h, min % 60);
  return h % 24 === 0 ? tr('{0} D|span', Math.floor(h / 24)) : tr('{0} D {1} H|span', Math.floor(h / 24), h % 24);
}
