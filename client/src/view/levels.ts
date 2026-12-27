// CR-2: the shape of a window with levels (scenes/LevelsWindow.ts): the shipyard and the captain's skills fill it. Pure.

/** One effect in words, and whether the captain likes it. */
export interface LevelEffect {
  text: string;
  good: boolean;
}

export interface LevelRow {
  key: string;
  name: string;
  level: number;
  max: number;
  /** What it does now (nothing at level 0) and with the next level (empty: there is none). */
  now: LevelEffect[];
  next: LevelEffect[];
  nextName: string;
  button: string;
  canBuy: boolean;
  /** Why not. */
  note: string;
  /** Before it is done. */
  question: string;
  warning: string;
}

/** REP-1: a place on a scale from bad to good (the captain's name with one side). */
export interface ScaleRow {
  key: string;
  flag: string;
  name: string;
  value: number;
  word: string;
  text: string;
  good: boolean | null;
}

/** A painted picture. When its frame has another shape, the side `keep` is never cut off. */
export interface LevelsPicture {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
  keep: 'top' | 'bottom';
}

export interface LevelsView {
  title: string;
  line: string;
  /** CR-3a: what the man on the picture says. */
  speech?: string;
  /** CR-3a: other men to talk to here; `alert`: he can help you now. */
  tabs?: { key: string; label: string; on: boolean; alert: boolean }[];
  /** Another key: paint the picture again. */
  pictureKey: string;
  /** UI-10: how high it is painted for a frame of this shape; the width is always `pictureW`. */
  pictureW: number;
  pictureH: number; // the least height
  picture?: (h: number) => LevelsPicture; // REP-1: none: the rows take the whole window
  /** REP-1: scales in place of the rows, and lines under them. */
  scales?: ScaleRow[];
  foot?: { text: string; good: boolean | null }[];
  rows: LevelRow[];
}

/** UI-10: how high to paint a picture `w` wide so that it fills a frame: never lower than `least`, never higher than 1.6 of it. */
export function pictureHeight(w: number, least: number, frameW: number, frameH: number): number {
  if (frameW <= 0 || frameH <= 0) return least;
  return Math.round(Math.max(least, Math.min(least * 1.6, (w * frameH) / frameW)));
}
