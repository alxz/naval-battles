// TAV-2 (your wish 22 Dec): three sizes of letters, from small to the largest, and a switch that goes round them. UI-11: one choice for the
// whole game (view/letters.ts keeps it).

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
