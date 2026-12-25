// CR-0: the button LOAD FILE of the career panel. A page may open the file window only from a real press on a page element, and on a phone a tap
// on the canvas is none: so an invisible <input type=file> lies over the drawn button.
export class FilePick {
  private readonly input: HTMLInputElement;

  constructor(onText: (text: string) => void) {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.setAttribute('aria-label', 'load a career file');
    input.style.cssText = 'position:fixed;display:none;z-index:20;opacity:0;cursor:pointer';
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      input.value = '';
      if (file) void file.text().then(onText, () => onText(''));
    });
    document.body.appendChild(input);
    this.input = input;
  }

  /** Over this screen rectangle (CSS pixels). */
  show(left: number, top: number, width: number, height: number): void {
    Object.assign(this.input.style, { left: `${Math.round(left)}px`, top: `${Math.round(top)}px`, width: `${Math.round(width)}px`, height: `${Math.round(height)}px`, display: 'block' });
  }

  hide(): void {
    this.input.style.display = 'none';
  }

  destroy(): void {
    this.input.remove();
  }
}
