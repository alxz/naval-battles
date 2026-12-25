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

/** A painted picture; `above` and `below`: the colours that go on over and under it (CSS). */
export interface LevelsPicture {
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
  above: string;
  below: string;
}

export interface LevelsView {
  title: string;
  line: string;
  /** Another key: paint the picture again. */
  pictureKey: string;
  picture: () => LevelsPicture;
  rows: LevelRow[];
}
