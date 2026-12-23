// TAV-2 (your wish 22 Dec): three sizes of letters for the windows that are read at leisure (the tavern, the port card),
// from small to the largest, and a switch that goes round them. Kept in the browser, one choice per window.

export type TextSize = 0 | 1 | 2;

/** The switch shows where you are: the big A in brackets for the largest, both letters between. */
export const TEXT_SIZE_LABELS: readonly [string, string, string] = ['[a]:A', 'a:A', 'a:[A]'];

export function nextTextSize(size: TextSize): TextSize {
  return ((size + 1) % 3) as TextSize;
}

/** TAV-4: the wheel and two fingers go from the smallest to the largest and stop there. */
export function stepTextSize(size: TextSize, step: number): TextSize {
  return Math.max(0, Math.min(2, size + Math.sign(step))) as TextSize;
}

/** What was saved, or `fallback` (also when the store holds something else or cannot be read). */
export function loadTextSize(key: string, fallback: TextSize = 1): TextSize {
  try {
    const saved = localStorage.getItem(key);
    return saved === '0' ? 0 : saved === '1' ? 1 : saved === '2' ? 2 : fallback;
  } catch {
    return fallback;
  }
}

export function saveTextSize(key: string, size: TextSize): void {
  try {
    localStorage.setItem(key, String(size));
  } catch {
    // kept in memory only
  }
}
