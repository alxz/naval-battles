import { shown } from '../view/lang';
/**
 * MP-9: a small menu at the bottom edge, in the middle (the corners hold the ship panel and the steering) for a LAN client (a plain HTML overlay, like the lobby panel): LOGS opens the host's /logs page, SEND LOG posts
 * this browser's battle log to the host at once, NEW SEA (tap twice) sends everybody back to the lobby with a new seed (fix list F5).
 * It starts folded to one small button so that it does not stand over the game.
 */
const MENU_SECONDS = 10;
const FONT = '"Press Start 2P", monospace';

export interface LanToolsHandlers {
  onLogs: () => void;
  onSendLog: () => void;
  onNewSea: () => void;
}

export class LanTools {
  private readonly root: HTMLDivElement;
  private readonly menu: HTMLDivElement;
  private readonly toggle: HTMLButtonElement;
  private readonly note: HTMLDivElement;
  private readonly newSea: HTMLButtonElement;
  private sureTimer: ReturnType<typeof setTimeout> | undefined;
  private hideTimer: ReturnType<typeof setTimeout> | undefined;
  private noteTimer: ReturnType<typeof setTimeout> | undefined;

  private readonly handlers: LanToolsHandlers;

  /** `home`: false for a guest from the internet: the logs of all and a new sea are not for him (MOB-5). */
  constructor(home: boolean, handlers: LanToolsHandlers) {
    this.handlers = handlers;
    const root = document.createElement('div');
    root.style.cssText = 'position:fixed;left:50%;bottom:6px;transform:translateX(-50%);z-index:20;display:flex;flex-direction:column-reverse;align-items:center;gap:4px';
    const button = (label: string): HTMLButtonElement => {
      const b = document.createElement('button');
      b.textContent = shown(label);
      b.style.cssText = `padding:7px 8px;font:8px ${FONT};background:rgba(8,20,32,0.82);color:#d8e4ee;border:1px solid #7fa2bd;border-radius:0;cursor:pointer;text-align:center`;
      return b;
    };
    this.toggle = button('LAN');
    this.menu = document.createElement('div');
    this.menu.style.cssText = 'display:none;flex-direction:column;gap:4px';
    const logs = button('LOGS (HOST PAGE)');
    const send = button('SEND MY LOG NOW');
    this.newSea = button('NEW SEA');
    this.note = document.createElement('div');
    this.note.style.cssText = `font:8px ${FONT};color:#ffd36b;text-shadow:1px 1px #000;min-height:10px`;
    this.menu.append(...(home ? [logs, send, this.newSea] : [send]));
    root.append(this.toggle, this.menu, this.note); // column-reverse: the button is at the bottom, the menu opens upward
    document.body.appendChild(root);
    this.root = root;
    this.toggle.addEventListener('click', () => (this.menu.style.display === 'none' ? this.open() : this.close()));
    logs.addEventListener('click', () => {
      this.open(); // a press keeps the menu open for another 10 s
      handlers.onLogs();
    });
    send.addEventListener('click', () => {
      this.open();
      handlers.onSendLog();
    });
    this.newSea.addEventListener('click', () => this.askNewSea());
  }

  /** BS-1d: put away while a full screen is open (a boarding, a village), the button would lie on its controls. */
  setShown(shown: boolean, button = true): void {
    const display = shown ? 'flex' : 'none';
    const toggle = button ? '' : 'none'; // MOB-1: a touch screen has no LAN button on the sea
    if (this.toggle.style.display !== toggle) this.toggle.style.display = toggle;
    if (this.root.style.display === display) return;
    if (!shown) this.close();
    this.root.style.display = display;
  }

  /** MOB-1: LAN in the menu of a touch screen opens it. */
  show(): void {
    this.open();
  }

  /** A short word under the buttons (LOG SENT ...), gone after 4 s. */
  setNote(text: string): void {
    this.note.textContent = shown(text);
    if (this.noteTimer !== undefined) clearTimeout(this.noteTimer);
    this.noteTimer = setTimeout(() => (this.note.textContent = ''), 4000);
  }

  /** MP-10: the menu shows for 10 s after the last press and folds by itself. */
  private open(): void {
    this.menu.style.display = 'flex';
    if (this.hideTimer !== undefined) clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => this.close(), MENU_SECONDS * 1000);
  }

  private close(): void {
    if (this.hideTimer !== undefined) clearTimeout(this.hideTimer);
    this.hideTimer = undefined;
    this.menu.style.display = 'none';
  }

  private askNewSea(): void {
    this.open();
    if (this.sureTimer !== undefined) {
      clearTimeout(this.sureTimer);
      this.sureTimer = undefined;
      this.newSea.textContent = shown('NEW SEA');
      this.handlers.onNewSea();
      return;
    }
    this.newSea.textContent = shown('SURE? TAP AGAIN');
    this.sureTimer = setTimeout(() => {
      this.sureTimer = undefined;
      this.newSea.textContent = shown('NEW SEA');
    }, 3000);
  }

  destroy(): void {
    if (this.sureTimer !== undefined) clearTimeout(this.sureTimer);
    if (this.hideTimer !== undefined) clearTimeout(this.hideTimer);
    if (this.noteTimer !== undefined) clearTimeout(this.noteTimer);
    this.root.remove();
  }
}
