// M4g-4 (your note 9 Dec): the text size on a phone. BIG = the picture as before (240 logical pixels high: what you tested
// with, large letters); STANDARD = one whole pixel scale lower (x5 -> x4, x3 -> x2: smaller letters, more room, never below x2). Chosen in the pause window, kept in the browser
// (localStorage can throw in private windows: then it just stays in memory). A computer does not use it.

export type UiSize = 'big' | 'standard';

const KEY = 'naval.uiSize';

let current: UiSize | null = null;

export function uiSize(): UiSize {
  if (current !== null) return current;
  let saved: string | null = null;
  try {
    saved = localStorage.getItem(KEY);
  } catch {
    saved = null;
  }
  current = saved === 'standard' ? 'standard' : 'big';
  return current;
}

export function setUiSize(size: UiSize): void {
  current = size;
  try {
    localStorage.setItem(KEY, size);
  } catch {
    // Not saved; the choice lasts until the page closes.
  }
}

/** For tests: forget what was read. */
export function forgetUiSize(): void {
  current = null;
}

/** How many whole pixel scales a size takes off the phone's scale. */
export function scaleLowerBy(size: UiSize): number {
  return size === 'standard' ? 1 : 0;
}

export function otherSize(size: UiSize): UiSize {
  return size === 'big' ? 'standard' : 'big';
}
