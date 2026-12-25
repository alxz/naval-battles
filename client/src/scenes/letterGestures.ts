// UI-10 (your wish 25 Dec): the letters of every window on the page can be made bigger and smaller: a button, the mouse wheel over the text, two
// fingers. Shift + wheel rolls a long page (as in the tavern, TAV-4).
import { TEXT_SIZE_LABELS, loadTextSize, nextTextSize, saveTextSize, stepTextSize } from '../view/textSize';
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

/** One of three sizes of letters, kept in the browser under `key`: the button goes round them, the gestures step. */
export class LetterSize {
  private size: TextSize;
  private readonly key: string;
  private readonly button: HTMLElement;
  private readonly show: (size: TextSize) => void;

  constructor(key: string, button: HTMLElement, area: HTMLElement, page: HTMLElement, show: (size: TextSize) => void) {
    this.key = key;
    this.size = loadTextSize(key);
    this.button = button;
    this.show = show;
    button.addEventListener('click', () => this.set(nextTextSize(this.size)));
    onLetterGesture(area, page, (by) => this.set(stepTextSize(this.size, by)));
    this.apply();
  }

  private set(size: TextSize): void {
    if (size === this.size) return;
    this.size = size;
    saveTextSize(this.key, size);
    this.apply();
  }

  private apply(): void {
    this.button.textContent = TEXT_SIZE_LABELS[this.size];
    this.show(this.size);
  }
}
