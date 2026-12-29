// L10N-1: the button with the two letters of the language and the window with the three languages. Pure: no Phaser (scenes/LanguageWindow.ts draws it).
import type { Rect } from './titleLayout';
import { LANGS } from './lang';

/** The button: the same on the title screen and in the pause window. */
export const LANG_BUTTON = { w: 32, h: 24 } as const;

export interface LanguageLayout {
  panel: Rect;
  headY: number;
  rows: Rect[]; // one per language, in the order of LANGS
  noteY: number;
}

export function languageLayout(width: number, height: number, note: boolean): LanguageLayout {
  const w = Math.min(width - 12, 240);
  const rowH = 32;
  const gap = 6;
  const top = 34;
  const h = top + LANGS.length * (rowH + gap) + (note ? 18 : 6);
  const panel = { x: Math.round((width - w) / 2), y: Math.max(2, Math.round((height - h) / 2)), w, h };
  return {
    panel,
    headY: panel.y + 14,
    rows: LANGS.map((_, i) => ({ x: panel.x + 16, y: panel.y + top + i * (rowH + gap), w: w - 32, h: rowH })),
    noteY: panel.y + h - 18,
  };
}
