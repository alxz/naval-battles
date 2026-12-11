/**
 * MP-4 (D107): the lobby of a LAN game as a small HTML panel over the canvas. HTML (not Phaser text) because a name has to be typed
 * and only a real input box brings up the keyboard on an iPhone or an iPad. What it says comes from the pure `view/lobbyView.ts`.
 * No game rules and no Phaser in here: only the page.
 */
import type { LobbyView } from '../view/lobbyView';

export interface LobbyHandlers {
  /** The action button: `name` is what is in the name box. */
  onAction: (action: 'join' | 'start' | 'retry', name: string) => void;
  /** MP-6: the leader pressed the side button (the host decides which side comes next). */
  onSide: () => void;
  /** NEW SEA (asked twice by the panel). */
  onNewSea: () => void;
}

const FONT = '"Press Start 2P", monospace';

export class LobbyPanel {
  private readonly root: HTMLDivElement;
  private readonly heading: HTMLDivElement;
  private readonly lines: HTMLDivElement;
  private readonly roster: HTMLPreElement;
  private readonly input: HTMLInputElement;
  private readonly action: HTMLButtonElement;
  private readonly newSea: HTMLButtonElement;
  private readonly side: HTMLButtonElement;
  private shown: LobbyView | null = null;
  private signature = '';
  private newSeaTimer: ReturnType<typeof setTimeout> | undefined;
  private current: 'join' | 'start' | 'retry' | null = null;

  private readonly handlers: LobbyHandlers;

  constructor(handlers: LobbyHandlers, initialName: string) {
    this.handlers = handlers;
    const root = document.createElement('div');
    root.style.cssText = `position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:20;box-sizing:border-box;width:min(92vw,420px);max-height:92vh;overflow:auto;padding:16px;background:#10161c;border:3px solid #ffd24a;color:#ffffff;font:10px/1.8 ${FONT};text-align:center;touch-action:auto;user-select:text;-webkit-user-select:text;`;
    const game = document.createElement('div'); // MP-7: the name of the game over the lobby's heading
    game.textContent = 'CANE, SALT & GUNPOWDER';
    game.style.cssText = 'font-size:10px;color:#cfe6f7;margin-bottom:6px;letter-spacing:1px';
    this.heading = document.createElement('div');
    this.heading.style.cssText = 'font-size:14px;color:#ffd24a;margin-bottom:10px';
    this.lines = document.createElement('div');
    this.roster = document.createElement('pre');
    this.roster.style.cssText = `margin:10px 0;text-align:left;font:12px/1.8 ${FONT};color:#cfe6f7;white-space:pre-wrap`;
    this.input = document.createElement('input');
    this.input.type = 'text';
    this.input.maxLength = 16;
    this.input.value = initialName;
    this.input.autocomplete = 'off';
    this.input.autocapitalize = 'characters';
    this.input.spellcheck = false;
    this.input.style.cssText = `display:block;box-sizing:border-box;width:100%;margin:8px 0;padding:10px;font:16px ${FONT};text-transform:uppercase;text-align:center;background:#1d5b8f;color:#fff;border:2px solid #ffffff;border-radius:0;outline:none`;
    // The game listens to the keys on the whole window: what is typed here stays here.
    for (const type of ['keydown', 'keyup', 'keypress']) this.input.addEventListener(type, (e) => e.stopPropagation());
    this.input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.press();
    });
    this.action = document.createElement('button');
    this.action.style.cssText = `display:block;box-sizing:border-box;width:100%;min-height:52px;margin:8px 0;font:14px ${FONT};background:#ffd24a;color:#10161c;border:0;border-radius:0;cursor:pointer`;
    this.action.addEventListener('click', () => this.press());
    this.side = document.createElement('button');
    this.side.style.cssText = `display:block;box-sizing:border-box;width:100%;min-height:40px;margin:8px 0;font:10px ${FONT};background:#1d5b8f;color:#fff;border:2px solid #ffffff;border-radius:0;cursor:pointer`;
    this.side.addEventListener('click', () => {
      if (this.shown?.sideButton?.canChange) this.handlers.onSide();
    });
    this.newSea = document.createElement('button');
    this.newSea.style.cssText = `display:block;margin:14px auto 0;padding:8px 10px;font:8px ${FONT};background:transparent;color:#7fa2bd;border:1px solid #7fa2bd;border-radius:0;cursor:pointer`;
    this.newSea.textContent = 'NEW SEA (RESTART THE HOST)';
    this.newSea.addEventListener('click', () => this.askNewSea());
    root.append(game, this.heading, this.lines, this.roster, this.side, this.input, this.action, this.newSea);
    document.body.appendChild(root);
    this.root = root;
  }

  private press(): void {
    if (this.current) this.handlers.onAction(this.current, this.input.value);
  }

  /** NEW SEA throws everybody out of the running game: the first press only asks. */
  private askNewSea(): void {
    if (this.newSeaTimer !== undefined) {
      clearTimeout(this.newSeaTimer);
      this.newSeaTimer = undefined;
      this.newSea.textContent = 'NEW SEA (RESTART THE HOST)';
      this.handlers.onNewSea();
      return;
    }
    this.newSea.textContent = 'SURE? TAP AGAIN';
    this.newSeaTimer = setTimeout(() => {
      this.newSeaTimer = undefined;
      this.newSea.textContent = 'NEW SEA (RESTART THE HOST)';
    }, 3000);
  }

  /** Show what the pure view says (the page is touched only when it changes). */
  render(view: LobbyView): void {
    const signature = JSON.stringify(view);
    if (signature === this.signature) return;
    this.signature = signature;
    this.shown = view;
    this.current = view.action;
    this.heading.textContent = view.heading;
    this.lines.replaceChildren(...view.lines.map((l) => {
      const d = document.createElement('div');
      d.textContent = l;
      return d;
    }));
    this.roster.textContent = view.roster.join('\n');
    this.roster.style.display = view.roster.length > 0 ? 'block' : 'none';
    this.input.style.display = view.askName ? 'block' : 'none';
    this.action.style.display = view.action ? 'block' : 'none';
    this.side.style.display = view.sideButton ? 'block' : 'none';
    if (view.sideButton) {
      this.side.textContent = view.sideButton.label;
      this.side.style.opacity = view.sideButton.canChange ? '1' : '0.7';
      this.side.style.cursor = view.sideButton.canChange ? 'pointer' : 'default';
    }
    this.action.textContent = view.actionLabel;
    if (view.askName && document.activeElement !== this.input && this.input.value === '') this.input.focus();
  }

  get view(): LobbyView | null {
    return this.shown;
  }

  destroy(): void {
    if (this.newSeaTimer !== undefined) clearTimeout(this.newSeaTimer);
    this.root.remove();
  }
}
