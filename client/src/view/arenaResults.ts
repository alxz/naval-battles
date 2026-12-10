// The arena's results (M3 step 4c): who did best, for the end screen. Pure: no Phaser.

import { pilotScore } from '../sim/arena';
import type { ConvoyStat, Pilot } from '../sim/types';

export interface ResultRow {
  place: number; // 1, 2, 3, ...
  roman: string; // I, II, III, ...
  shipId: number;
  number: number;
  name: string;
  shipClass: string;
  wins: number;
  escapes: number; // M3 step 7a: got away alive, hurt (half a win each)
  score: number; // wins + 0.5 x escapes
  losses: number;
  captures: number; // M4-4b: ships taken by boarding (also in wins)
  gold: number; // M4-4b: plunder and sold prizes
  prizesSold: number; // M4-4b: prizes that reached a port (half a point each)
  convoys: number; // UI 5: caravans it sailed in
  convoysDone: number; // UI 5: of them brought home (arrived within a minute of the leader)
  hitsPerBall: number; // its share of balls that hit an enemy hull (0 if it never fired)
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

/** A whole number as a Roman numeral (1..10; beyond that the plain number). */
export function roman(n: number): string {
  return ROMAN[n - 1] ?? String(n);
}

/**
 * The table, best first: the best score (wins + half the escapes, M3 step 7a); then fewer losses; then better shooting; then the lower number
 * (so the order never depends on the order of the list). Equal scores share no place: it is a ranking.
 */
export function arenaResults(pilots: readonly Pilot[], classOf: (shipId: number) => string, convoyStats: Record<number, ConvoyStat> = {}): ResultRow[] {
  const rate = (p: Pilot): number => (p.balls > 0 ? p.hullHits / p.balls : 0);
  return [...pilots]
    .sort((a, b) => pilotScore(b) - pilotScore(a) || a.losses - b.losses || rate(b) - rate(a) || a.number - b.number)
    .map((p, i) => ({
      place: i + 1,
      roman: roman(i + 1),
      shipId: p.shipId,
      number: p.number,
      name: p.name,
      shipClass: classOf(p.shipId),
      wins: p.wins,
      escapes: p.escapes ?? 0,
      score: pilotScore(p),
      losses: p.losses,
      captures: p.captures ?? 0,
      gold: p.gold ?? 0,
      prizesSold: p.prizesSold ?? 0,
      convoys: convoyStats[p.shipId]?.joined ?? 0,
      convoysDone: convoyStats[p.shipId]?.done ?? 0,
      hitsPerBall: rate(p),
    }));
}

/**
 * M4-3 (your test 3 Dec: on iPad / iPhone the open table showed only three ships of up to 20): as many rows as fit the
 * screen, best first; when they do not all fit, the last row is the ship you follow (if it is not among the best).
 */
export function fitRows<T extends { shipId: number }>(sorted: readonly T[], focusId: number, maxRows: number): T[] {
  const n = Math.max(1, Math.floor(maxRows));
  if (sorted.length <= n) return [...sorted];
  const best = sorted.slice(0, n);
  if (best.some((r) => r.shipId === focusId)) return best;
  const mine = sorted.find((r) => r.shipId === focusId);
  return mine ? [...sorted.slice(0, n - 1), mine] : best;
}

/** M4-10: the columns of the results table (header, alignment) and a short legend for the header letters. */
export const RESULT_COLUMNS: readonly { key: string; head: string; right: boolean }[] = [
  { key: 'place', head: 'PL', right: false },
  { key: 'ship', head: 'SHIP', right: false },
  { key: 'class', head: 'CLASS', right: false },
  { key: 'wins', head: 'W', right: true },
  { key: 'escapes', head: 'E', right: true },
  { key: 'losses', head: 'L', right: true },
  { key: 'captures', head: 'C', right: true },
  { key: 'prizes', head: 'P', right: true },
  { key: 'gold', head: 'GOLD', right: true },
  { key: 'convoys', head: 'CV', right: true },
  { key: 'hits', head: 'HIT', right: true },
];
export const RESULT_LEGEND = 'W won  E escaped  L lost  C taken  P prizes sold  CV caravans brought home / sailed  HIT balls on hull';

/** One cell of a row. */
export function resultCell(r: ResultRow, key: string): string {
  switch (key) {
    case 'place':
      return r.roman;
    case 'ship':
      return `#${r.number} ${r.name}`;
    case 'class':
      return r.shipClass;
    case 'wins':
      return String(r.wins);
    case 'escapes':
      return String(r.escapes);
    case 'losses':
      return String(r.losses);
    case 'captures':
      return String(r.captures);
    case 'prizes':
      return String(r.prizesSold);
    case 'gold':
      return String(Math.round(r.gold));
    case 'convoys':
      return r.convoys > 0 ? `${r.convoysDone}/${r.convoys}` : '-';
    case 'hits':
      return `${Math.round(r.hitsPerBall * 100)}%`;
    default:
      return '';
  }
}

/** The first row shown, kept inside the list (a scroll never runs past the last row). */
export function clampScroll(offset: number, total: number, visible: number): number {
  return Math.max(0, Math.min(Math.round(offset), Math.max(0, total - visible)));
}

/** The scroll bar thumb: its top and height inside a track of `trackH` pixels. */
export function scrollThumb(offset: number, total: number, visible: number, trackH: number): { top: number; h: number } {
  if (total <= visible || total === 0) return { top: 0, h: trackH };
  const h = Math.max(8, Math.round((trackH * visible) / total));
  const top = Math.round(((trackH - h) * offset) / (total - visible));
  return { top, h };
}
