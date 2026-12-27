// UI-11 (your wish 26 Dec): ONE size of letters for the whole game, on every device: SMALL, NORMAL, LARGE. Before, each window kept its own
// (tavern, port card, messages, log, target, the phone's TEXT: BIG) and the fight screens had none. Any switch a:A anywhere changes this one.
//
//   windows of the page (port, tavern, shipyard, captain)  three sizes of the font
//   parchments of the game (messages, goals, cards)        SMALL: 8 px letters, else 16 px
//   the fight screens (boarding, village)                  SMALL: thin small lines (a phone: the whole screen one pixel scale smaller),
//                                                          NORMAL: clear ones, LARGE: the whole screen one pixel scale larger
//   the sea on a phone                                     SMALL: one pixel scale smaller (more sea), else as it was
// Kept in the browser (localStorage can throw in private windows: then it lasts until the page closes). Pure: no Phaser.
import type { TextSize } from './textSize';

const KEY = 'csg.letters';
const OLD_PHONE_KEY = 'naval.uiSize'; // the TEXT: STD of a phone before UI-11

let current: TextSize | null = null;
let large: TextSize = 1; // what a switch with two places goes back to
const listeners = new Set<(size: TextSize) => void>();

export function letters(): TextSize {
  if (current !== null) return current;
  let saved: string | null = null;
  let old: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
    old = localStorage.getItem(OLD_PHONE_KEY);
  } catch {
    // the usual size
  }
  current = saved === '0' ? 0 : saved === '2' ? 2 : saved === '1' || old !== 'standard' ? 1 : 0;
  if (current !== 0) large = current;
  return current;
}

export function setLetters(size: TextSize): void {
  if (size === letters()) return;
  current = size;
  if (size !== 0) large = size;
  try {
    localStorage.setItem(KEY, String(size));
  } catch {
    // kept in memory only
  }
  for (const f of [...listeners]) f(size);
}

/** For a parchment, which has two sizes: small, or the size you had before. */
export function setSmallLetters(small: boolean): void {
  setLetters(small ? 0 : letters() === 0 ? large : letters());
}

/** Tell me when it changes; returns the way to stop. */
export function onLetters(f: (size: TextSize) => void): () => void {
  listeners.add(f);
  return () => void listeners.delete(f);
}

/** For tests. */
export function forgetLetters(): void {
  current = null;
  large = 1;
}

export const LETTER_WORDS: readonly [string, string, string] = ['LETTERS: SMALL', 'LETTERS: NORMAL', 'LETTERS: LARGE'];

/** How many whole pixel scales the picture is drawn smaller (1) or larger (-1) than usual. `fight`: a boarding or a village fills the screen. */
export function scaleStep(size: TextSize, fight: boolean, phone: boolean): -1 | 0 | 1 {
  if (size === 0) return phone ? 1 : 0; // (a tablet or a computer: the picture of the village would not fill the screen)
  return size === 2 && fight ? -1 : 0;
}
