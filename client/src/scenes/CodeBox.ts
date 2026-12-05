// M4e-1 (D105): the field where the arena code is typed. A real page <input> over the canvas, so a phone's keyboard comes up
// and pasting works; the canvas draws the panel and the words around it. Pure text rules are in view/arenaCode.ts.
export class CodeBox {
  private readonly input: HTMLInputElement;
  private onEnter: (text: string) => void = () => {};
  private onEscape: () => void = () => {};

  constructor() {
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 24;
    input.autocomplete = 'off';
    input.autocapitalize = 'characters';
    input.spellcheck = false;
    input.setAttribute('aria-label', 'arena code');
    input.style.cssText =
      'position:fixed;display:none;z-index:20;box-sizing:border-box;text-align:center;text-transform:uppercase;' +
      'font:16px "Press Start 2P",monospace;color:#ffe066;background:#10243c;border:2px solid #cfe6f7;outline:none;padding:6px';
    input.addEventListener('keydown', (e) => {
      e.stopPropagation(); // the game's own keys must not see what is typed here
      if (e.key === 'Enter') this.onEnter(input.value);
      else if (e.key === 'Escape') this.onEscape();
    });
    document.body.appendChild(input);
    this.input = input;
  }

  /** Show it over this screen rectangle (CSS pixels). */
  show(left: number, top: number, width: number, height: number, onEnter: (text: string) => void, onEscape: () => void): void {
    this.onEnter = onEnter;
    this.onEscape = onEscape;
    const s = this.input.style;
    s.left = `${Math.round(left)}px`;
    s.top = `${Math.round(top)}px`;
    s.width = `${Math.round(width)}px`;
    s.height = `${Math.round(height)}px`;
    s.display = 'block';
    this.input.value = '';
    this.input.focus();
  }

  value(): string {
    return this.input.value;
  }

  hide(): void {
    this.input.style.display = 'none';
    this.input.blur();
  }

  destroy(): void {
    this.input.remove();
  }
}
