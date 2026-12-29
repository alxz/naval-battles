// Audit of 5 Dec (D105): a small page dialog that asks for the code of the day over the game (the gear in Solo).
// It is a real <input>, so a phone's keyboard comes up and pasting works. Three wrong answers close it.
// The rule for the words is in view/arenaCode.ts; what an unlock opens is in view/devUnlock.ts.
import { shown } from '../view/lang';
import { codeMatches, dayKey } from '../view/arenaCode';
import { unlockDev } from '../view/devUnlock';

const TRIES = 3;

export class CodeDialog {
  private readonly root: HTMLDivElement;
  private readonly input: HTMLInputElement;
  private readonly note: HTMLDivElement;
  private tries = 0;
  private onOk: () => void = () => {};

  constructor() {
    const root = document.createElement('div');
    root.style.cssText =
      'position:fixed;inset:0;display:none;z-index:30;align-items:center;justify-content:center;background:rgba(4,10,20,0.55);' +
      'font:12px "Press Start 2P",monospace;color:#cfe6f7';
    const box = document.createElement('div');
    box.style.cssText = 'background:#10243c;border:2px solid #cfe6f7;padding:14px;display:flex;flex-direction:column;gap:10px;align-items:center;max-width:90vw';
    const title = document.createElement('div');
    title.textContent = shown('CODE OF THE DAY');
    title.style.color = '#ffe066';
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 24;
    input.autocomplete = 'off';
    input.autocapitalize = 'characters';
    input.spellcheck = false;
    input.setAttribute('aria-label', 'code of the day');
    input.style.cssText =
      'box-sizing:border-box;width:220px;max-width:70vw;text-align:center;text-transform:uppercase;font:16px "Press Start 2P",monospace;' +
      'color:#ffe066;background:#0a1828;border:2px solid #cfe6f7;outline:none;padding:6px';
    const note = document.createElement('div');
    note.style.cssText = 'min-height:12px;color:#ff8a7a';
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;gap:10px';
    const ok = this.button('OK', () => this.check());
    const cancel = this.button('CANCEL', () => this.hide());
    row.append(ok, cancel);
    box.append(title, input, note, row);
    root.appendChild(box);
    // Keys typed here must not steer the ship or open windows; Enter checks, Escape closes.
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') this.check();
      else if (e.key === 'Escape') this.hide();
    });
    root.addEventListener('keydown', (e) => e.stopPropagation());
    root.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (e.target === root) this.hide(); // a tap beside the box closes it
    });
    document.body.appendChild(root);
    this.root = root;
    this.input = input;
    this.note = note;
  }

  private button(text: string, act: () => void): HTMLButtonElement {
    const b = document.createElement('button');
    b.textContent = shown(text);
    b.style.cssText = 'font:12px "Press Start 2P",monospace;color:#cfe6f7;background:#1c3a5c;border:2px solid #cfe6f7;padding:8px 12px;cursor:pointer';
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      act();
    });
    return b;
  }

  /** Ask; `onOk` runs after the right code (the unlock is already done then). */
  show(onOk: () => void): void {
    this.onOk = onOk;
    this.tries = 0;
    this.note.textContent = '';
    this.input.value = '';
    this.root.style.display = 'flex';
    this.input.focus();
  }

  isOpen(): boolean {
    return this.root.style.display !== 'none';
  }

  hide(): void {
    this.root.style.display = 'none';
    this.input.blur();
  }

  private check(): void {
    if (codeMatches(this.input.value, dayKey(new Date()))) {
      unlockDev();
      this.hide();
      this.onOk();
      return;
    }
    this.tries++;
    if (this.tries >= TRIES) {
      this.hide();
      return;
    }
    this.note.textContent = shown(`WRONG CODE (${TRIES - this.tries} LEFT)`);
    this.input.value = '';
    this.input.focus();
  }

  destroy(): void {
    this.root.remove();
  }
}
