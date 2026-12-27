// UI-10 (your wish 25 Dec): the letters of every window on the page can be made bigger and smaller: a button, the mouse wheel over the text, two
// fingers. Shift + wheel rolls a long page (as in the tavern, TAV-4).
import { letters, onLetters, setLetters } from '../view/letters';
import { TEXT_SIZE_LABELS, nextTextSize, stepTextSize } from '../view/textSize';
import type { TextSize } from '../view/textSize';

const WHEEL_MS = 180; // one turn of the wheel sends many events: one step at a time
const PINCH = 1.18; // the fingers this much further apart: one step

/** The wheel and two fingers over `area` ask for a step: 1 bigger, -1 smaller. `page`: what Shift + wheel rolls. */
export function onLetterGesture(area: HTMLElement, page: HTMLElement, step: (by: 1 | -1) => void): void {
  let last = -Infinity;
  area.addEventListener('wheel', (e) => {
    e.preventDefault();
    const by = e.deltaY || e.deltaX;
    if (e.shiftKey) return void (page.scrollTop += by);
    const now = performance.now();
    if (by === 0 || now - last < WHEEL_MS) return;
    last = now;
    step(by < 0 ? 1 : -1);
  }, { passive: false });
  let apart = 0;
  const gap = (e: TouchEvent): number => Math.hypot(e.touches[0]!.clientX - e.touches[1]!.clientX, e.touches[0]!.clientY - e.touches[1]!.clientY);
  area.addEventListener('touchstart', (e) => void (apart = e.touches.length === 2 ? gap(e) : 0), { passive: true });
  area.addEventListener('touchmove', (e) => {
    if (e.touches.length !== 2 || apart <= 0) return;
    e.preventDefault();
    const now = gap(e);
    const ratio = now / apart;
    if (ratio < PINCH && ratio > 1 / PINCH) return;
    apart = now;
    step(ratio > 1 ? 1 : -1);
  }, { passive: false });
}

/** The letters of a window of the page: the button goes round the three sizes, the gestures step; UI-11: one size for the whole game. */
export class LetterSize {
  /** Call it when the window is thrown away. */
  readonly stop: () => void;

  constructor(button: HTMLElement, area: HTMLElement, page: HTMLElement, show: (size: TextSize) => void) {
    const apply = (size: TextSize): void => {
      button.textContent = TEXT_SIZE_LABELS[size];
      show(size);
    };
    button.addEventListener('click', () => setLetters(nextTextSize(letters())));
    onLetterGesture(area, page, (by) => setLetters(stepTextSize(letters(), by)));
    this.stop = onLetters(apply);
    apply(letters());
  }
}
