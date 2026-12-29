// FUN-1: small helpers of the two windows of the crew (IncidentCard, DiceWindow): a painted face on a canvas, a die, an element.
import { shown } from '../view/lang';
import { FACE_SIZE, facePicture } from '../view/crewPicture';
import type { FaceKey } from '../view/crewPicture';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = shown(text); // L10N-4: the windows of the crew are translated here
  return e;
}

export function button(className: string, text: string, press: () => void, on = true): HTMLButtonElement {
  const b = el('button', className, text);
  b.disabled = !on;
  b.addEventListener('click', press);
  return b;
}

export function faceEl(key: FaceKey, className: string): HTMLCanvasElement {
  const c = el('canvas', className);
  c.width = FACE_SIZE;
  c.height = FACE_SIZE;
  c.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(facePicture(key).rgba), FACE_SIZE, FACE_SIZE), 0, 0);
  return c;
}

/** The pips of a die on a grid of 3 x 3. */
const PIPS: readonly (readonly number[])[] = [[], [4], [2, 6], [2, 4, 6], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];

export function dieEl(face: number, tone: '' | 'counts' | 'dull' = ''): HTMLSpanElement {
  const d = el('span', `cr-die${tone ? ` ${tone}` : ''}`);
  d.setAttribute('aria-label', String(face));
  for (let i = 0; i < 9; i++) d.append(el('i', PIPS[face]?.includes(i) ? (face === 1 ? 'on red' : 'on') : ''));
  return d;
}

/** The keyboard belongs to the window while it is open: the ship under it gets no key (but every key that is let go). */
export class WindowKeys {
  private readonly listen: (e: KeyboardEvent) => void;

  constructor(press: (key: string) => void) {
    this.listen = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      e.stopPropagation();
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'Enter', 'Tab'].includes(e.key)) e.preventDefault();
      if (!e.repeat) press(e.key);
    };
  }

  hold(on: boolean): void {
    window.removeEventListener('keydown', this.listen, true);
    if (on) window.addEventListener('keydown', this.listen, true);
  }
}

/** Presses, wheels and fingers stay in the window. */
export function keepTouches(root: HTMLElement, touched: () => void): void {
  for (const type of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click'])
    root.addEventListener(type, (e) => {
      e.stopPropagation();
      touched();
    }, { passive: true });
}
