/**
 * MP-4 (D107): the lobby of a LAN game as a small HTML panel over the canvas. HTML (not Phaser text) because a name has to be typed
 * and only a real input box brings up the keyboard on an iPhone or an iPad. What it says comes from the pure `view/lobbyView.ts`.
 * No game rules and no Phaser in here: only the page.
 */
import { shown, tr } from '../view/lang';
import { KIDS_LABEL } from '../view/kidsGuide';
import { kidsUrl } from '../kids';
import type { SideChoice } from '../net/sideChoice';
import { bigFlag, BIG_FLAG_H, BIG_FLAG_W } from '../view/bigFlags';
import type { LobbyView } from '../view/lobbyView';

export interface LobbyHandlers {
  /** The action button: `name` is what is in the name box. */
  onAction: (action: 'join' | 'start' | 'retry', name: string, code: string) => void;
  /** LAN-3: I press one of the sides. */
  onSide: (choice: SideChoice) => void;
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
  private readonly code: HTMLInputElement; // MOB-5: the invite code
  private readonly action: HTMLButtonElement;
  private readonly newSea: HTMLButtonElement;
  private readonly guide: HTMLAnchorElement; // KID-1
  private readonly side: HTMLDivElement; // LAN-3: a button for every side, and who is with me or against me
  private readonly chosen: HTMLDivElement; // the name of the chosen side over the flags
  private readonly relation: HTMLDivElement;
  private low = false;
  private shown: LobbyView | null = null;
  private signature = '';
  private newSeaTimer: ReturnType<typeof setTimeout> | undefined;
  private current: 'join' | 'start' | 'retry' | null = null;

  private readonly handlers: LobbyHandlers;

  constructor(handlers: LobbyHandlers, initialName: string) {
    this.handlers = handlers;
    const root = document.createElement('div');
    root.style.cssText = `position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:20;box-sizing:border-box;width:min(92vw,420px);max-height:92vh;overflow:auto;padding:16px;background:#10161c;border:3px solid #ffd24a;color:#ffffff;font:10px/1.8 ${FONT};text-align:center;touch-action:auto;user-select:text;-webkit-user-select:text;`;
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
    this.code = this.input.cloneNode() as HTMLInputElement;
    this.code.maxLength = 6;
    this.code.value = '';
    this.code.placeholder = shown('CODE');
    this.code.setAttribute('aria-label', 'INVITE CODE');
    this.code.style.background = '#6b4a12';
    for (const type of ['keydown', 'keyup', 'keypress']) this.code.addEventListener(type, (e) => e.stopPropagation());
    this.code.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') this.press();
    });
    this.action = document.createElement('button');
    this.action.style.cssText = `display:block;box-sizing:border-box;width:100%;min-height:52px;margin:8px 0;font:14px ${FONT};background:#ffd24a;color:#10161c;border:0;border-radius:0;cursor:pointer`;
    this.action.addEventListener('click', () => this.press());
    this.side = document.createElement('div');
    this.side.style.cssText = 'display:none;gap:4px;justify-content:center;margin:8px 0';
    this.chosen = document.createElement('div');
    this.chosen.style.cssText = `display:none;margin:6px 0 0;font:14px/1.4 ${FONT};color:#ffd24a`;
    this.relation = document.createElement('div');
    this.relation.style.cssText = `font:10px/1.7 ${FONT}`;
    this.newSea = document.createElement('button');
    this.newSea.style.cssText = `display:block;margin:14px auto 0;padding:8px 10px;font:8px ${FONT};background:transparent;color:#7fa2bd;border:1px solid #7fa2bd;border-radius:0;cursor:pointer`;
    this.newSea.textContent = shown('NEW SEA (RESTART THE HOST)');
    this.newSea.addEventListener('click', () => this.askNewSea());
    // KID-1: a guest reads the guide while he waits. A real link: a new tab, and the lobby stays.
    this.guide = document.createElement('a');
    this.guide.href = kidsUrl();
    this.guide.target = '_blank';
    this.guide.rel = 'noopener';
    this.guide.textContent = tr(KIDS_LABEL);
    this.guide.style.cssText = `display:flex;align-items:center;justify-content:center;box-sizing:border-box;min-height:44px;width:fit-content;margin:8px auto 0;padding:0 16px;font:10px ${FONT};color:#cfe6f7;border:2px solid #cfe6f7;text-decoration:none`;
    root.append(this.heading, this.lines, this.roster, this.chosen, this.side, this.relation, this.input, this.code, this.action, this.guide, this.newSea);
    document.body.appendChild(root);
    this.root = root;
  }

  /**
   * MP-8: the splash behind the panel shows the name of the game at the top: the panel stands below it (`fraction` = how much of the
   * height the name takes) and takes the rest of the height; on a low screen (a phone on its side) it is made tighter.
   */
  setTopFraction(fraction: number): void {
    const top = Math.round(fraction * window.innerHeight);
    const low = window.innerHeight < 520;
    const s = this.root.style;
    s.top = `${top + 4}px`;
    s.transform = 'translateX(-50%)';
    s.maxHeight = `${Math.max(120, window.innerHeight - top - 12)}px`;
    s.padding = low ? '6px 8px' : '16px';
    s.width = low ? 'min(92vw,440px)' : 'min(92vw,580px)';
    this.heading.style.marginBottom = low ? '0' : '10px';
    this.roster.style.margin = low ? '4px 0' : '10px 0';
    // LAN-3: four captains on a low screen stand in two columns, so that the big button is never cut off
    this.roster.style.columnCount = low ? '2' : 'auto';
    this.roster.style.fontSize = low ? '8px' : '12px';
    this.heading.style.fontSize = low ? '12px' : '14px';
    this.lines.style.lineHeight = low ? '1.5' : '1.8';
    this.input.style.margin = low ? '4px 0' : '8px 0';
    this.input.style.padding = low ? '6px' : '10px';
    this.code.style.margin = this.input.style.margin;
    this.code.style.padding = this.input.style.padding;
    this.action.style.margin = low ? '4px 0' : '8px 0';
    this.action.style.minHeight = low ? '36px' : '52px';
    this.side.style.margin = low ? '4px 0' : '8px 0';
    this.guide.style.minHeight = low ? '32px' : '44px';
    this.guide.style.margin = low ? '4px auto 0' : '8px auto 0';
    this.low = low;
    this.chosen.style.fontSize = low ? '11px' : '14px';
    this.chosen.style.marginTop = low ? '2px' : '6px';
    this.signature = ''; // (the buttons are made again in the right height)
    this.newSea.style.margin = low ? '6px auto 0' : '14px auto 0';
  }

  /** A flag of view/bigFlags.ts on a small canvas (the page makes it big with hard pixels). */
  private flagCanvas(choice: SideChoice): HTMLCanvasElement {
    const canvas = document.createElement('canvas');
    canvas.width = BIG_FLAG_W;
    canvas.height = BIG_FLAG_H;
    const g = canvas.getContext('2d');
    if (!g) return canvas;
    const image = g.createImageData(BIG_FLAG_W, BIG_FLAG_H);
    bigFlag(choice).forEach((c, i) => image.data.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, 255], i * 4));
    g.putImageData(image, 0, 0);
    return canvas;
  }

  private press(): void {
    if (this.current) this.handlers.onAction(this.current, this.input.value, this.shown?.askInvite ? this.code.value : '');
  }

  /** NEW SEA throws everybody out of the running game: the first press only asks. */
  private askNewSea(): void {
    if (this.newSeaTimer !== undefined) {
      clearTimeout(this.newSeaTimer);
      this.newSeaTimer = undefined;
      this.newSea.textContent = shown('NEW SEA (RESTART THE HOST)');
      this.handlers.onNewSea();
      return;
    }
    this.newSea.textContent = shown('SURE? TAP AGAIN');
    this.newSeaTimer = setTimeout(() => {
      this.newSeaTimer = undefined;
      this.newSea.textContent = shown('NEW SEA (RESTART THE HOST)');
    }, 3000);
  }

  /** NET-3: the host refused the new sea: this browser has not shown the key. */
  ownerOnly(): void {
    this.newSea.textContent = shown('OWNER ONLY: TYPE THE KEY AT /ADMIN');
    setTimeout(() => (this.newSea.textContent = shown('NEW SEA (RESTART THE HOST)')), 5000);
  }

  /** Show what the pure view says (the page is touched only when it changes). */
  render(view: LobbyView): void {
    const signature = JSON.stringify(view);
    if (signature === this.signature) return;
    this.signature = signature;
    this.shown = view;
    this.current = view.action;
    this.heading.textContent = shown(view.heading);
    this.lines.replaceChildren(...view.lines.map((l) => {
      const d = document.createElement('div');
      d.textContent = shown(l);
      return d;
    }));
    this.roster.textContent = view.roster.map(shown).join('\n');
    this.roster.style.display = view.roster.length > 0 ? 'block' : 'none';
    this.input.style.display = view.askName ? 'block' : 'none';
    this.code.style.display = view.askInvite ? 'block' : 'none';
    this.newSea.style.display = view.newSea ? 'block' : 'none';
    this.action.style.display = view.action ? 'block' : 'none';
    this.side.style.display = view.sides.length > 0 ? 'flex' : 'none';
    this.chosen.textContent = shown(view.chosen);
    this.chosen.style.display = view.chosen ? 'block' : 'none';
    this.side.replaceChildren(...view.sides.map((o) => {
      // the flag itself is the button: a finger wide, its name under it, the chosen one in gold and bright
      const button = document.createElement('button');
      button.title = shown(o.label);
      button.dataset['side'] = o.choice;
      button.style.cssText = `flex:1 1 0;min-width:0;padding:3px 0 2px;background:${o.on ? '#4a3c12' : 'transparent'};border:3px solid ${o.on ? '#ffd24a' : 'transparent'};border-radius:0;cursor:pointer;opacity:${o.on ? 1 : 0.82}`;
      const flag = this.flagCanvas(o.choice);
      flag.style.cssText = `display:block;margin:0 auto;width:94%;max-height:${this.low ? 36 : 76}px;object-fit:contain;image-rendering:pixelated`;
      const name = document.createElement('div');
      name.textContent = shown(o.label);
      name.style.cssText = `margin-top:${this.low ? 2 : 6}px;font:${this.low ? 6 : 8}px/1.2 ${FONT};color:${o.on ? '#ffd24a' : '#cfe6f7'}`;
      button.append(flag, name);
      button.addEventListener('click', () => this.handlers.onSide(o.choice));
      return button;
    }));
    const line = (text: string, colour: string): HTMLDivElement => {
      const d = document.createElement('div');
      d.textContent = shown(text);
      d.style.color = colour;
      return d;
    };
    const rel = view.relation;
    this.relation.replaceChildren(...(rel ? [...(rel.friends ? [line(`WITH YOU: ${rel.friends}`, '#9fe870')] : []), ...(rel.foes ? [line(`AGAINST YOU: ${rel.foes}`, '#ff8a7a')] : [])] : []));
    this.action.textContent = shown(view.actionLabel);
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
