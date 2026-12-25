// SH-1: the shipyard of a port, a window over the whole screen like the tavern. Left: your ship on the slip (view/shipyardPicture.ts), she
// changes with every level. Right: three places, what the next level gives (green) and takes (red), and its price. YES / NO before you pay.
import { roman } from '../view/shipyard';
import type { RefitEffect, ShipyardRow, ShipyardView } from '../view/shipyard';
import { YARD_H, YARD_W, yardPicture } from '../view/shipyardPicture';
import type { RefitPlace } from '../sim/types';

/** In a LAN battle the window closes by itself after this long without a touch. */
const LAN_SECONDS = 30;
const REFRESH_MS = 250;

export interface ShipyardHooks {
  /** The yard now; null: you are no longer in this port (the window closes). */
  view: (port: number) => ShipyardView | null;
  buy: (place: RefitPlace) => void;
  /** You went out yourself: back to the card of the port. */
  left: (port: number) => void;
}

export class ShipyardWindow {
  private readonly root: HTMLDivElement;
  private readonly picture: HTMLCanvasElement;
  private readonly head: HTMLDivElement;
  private readonly rows: HTMLDivElement;
  private readonly clock: HTMLDivElement;
  private readonly ask: HTMLDivElement;
  private readonly hooks: ShipyardHooks;
  private port = -1;
  private key = '';
  private pictureKey = '';
  private lastMade = 0;
  private left = LAN_SECONDS;

  constructor(hooks: ShipyardHooks) {
    this.hooks = hooks;
    const css = document.createElement('style');
    css.textContent = CSS;
    document.head.appendChild(css);
    const root = document.createElement('div');
    root.className = 'sy-root';
    root.innerHTML = `
      <div class="sy-left"><canvas class="sy-pic" width="${YARD_W}" height="${YARD_H}" role="img" aria-label="your ship in the shipyard"></canvas></div>
      <div class="sy-right"><div class="sy-head"></div><div class="sy-rows"></div></div>
      <div class="sy-clock"></div>
      <button class="sy-x" aria-label="close">X</button>
      <div class="sy-ask"></div>`;
    this.root = root;
    this.picture = root.querySelector('.sy-pic') as HTMLCanvasElement;
    this.head = root.querySelector('.sy-head') as HTMLDivElement;
    this.rows = root.querySelector('.sy-rows') as HTMLDivElement;
    this.clock = root.querySelector('.sy-clock') as HTMLDivElement;
    this.ask = root.querySelector('.sy-ask') as HTMLDivElement;
    (root.querySelector('.sy-x') as HTMLButtonElement).addEventListener('click', () => this.leave());
    for (const type of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click']) {
      root.addEventListener(type, (e) => {
        e.stopPropagation();
        this.left = LAN_SECONDS;
      }, { passive: true });
    }
    document.body.appendChild(root);
  }

  isOpen(): boolean {
    return this.port >= 0;
  }

  open(port: number): void {
    this.port = port;
    this.key = '';
    this.lastMade = 0;
    this.left = LAN_SECONDS;
    this.ask.style.display = 'none';
    this.root.style.display = 'flex';
    this.update(0, false);
    this.rows.scrollTop = 0;
  }

  close(): void {
    if (this.port < 0) return;
    this.port = -1;
    this.root.style.display = 'none';
  }

  /** ESC: the question first, then the yard. */
  back(): void {
    if (this.ask.style.display !== 'none') this.ask.style.display = 'none';
    else this.leave();
  }

  /** Every frame. A LAN battle goes on behind the window: it counts down and closes. */
  update(seconds: number, lan: boolean): void {
    if (this.port < 0) return;
    if (lan) {
      this.left -= seconds;
      if (this.left <= 0) return this.leave();
    }
    this.clock.textContent = lan ? `${Math.ceil(this.left)} S` : 'PAUSED';
    const now = performance.now();
    if (now - this.lastMade < REFRESH_MS) return;
    this.lastMade = now;
    const view = this.hooks.view(this.port);
    if (!view) return this.close();
    this.paint(view);
  }

  destroy(): void {
    this.root.remove();
  }

  private leave(): void {
    const port = this.port;
    if (port < 0) return;
    this.close();
    this.hooks.left(port);
  }

  private paint(view: ShipyardView): void {
    const key = JSON.stringify(view);
    if (key === this.key) return;
    this.key = key;
    this.showLevels(view.levels);
    this.head.replaceChildren(el('h1', 'sy-name', `SHIPYARD, ${view.port}`), el('div', 'sy-purse', `YOUR ${view.ship}   PURSE: ${view.gold} GOLD`));
    const at = this.rows.scrollTop;
    this.rows.replaceChildren(...view.rows.map((r) => this.rowEl(r, view)));
    this.rows.scrollTop = at;
  }

  private showLevels(levels: ShipyardView['levels']): void {
    const key = JSON.stringify(levels);
    if (key === this.pictureKey) return;
    this.pictureKey = key;
    const pic = yardPicture(levels);
    this.picture.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(pic.rgba), pic.width, pic.height), 0, 0);
  }

  private rowEl(r: ShipyardRow, view: ShipyardView): HTMLDivElement {
    const row = el('div', 'sy-row');
    const text = el('div', 'sy-text');
    const title = el('div', 'sy-title');
    const pips = el('span', 'sy-pips');
    for (let i = 1; i <= r.max; i++) pips.append(el('i', i <= r.level ? 'on' : ''));
    title.append(el('b', '', r.name), pips);
    text.append(title);
    const both = el('div', 'sy-both'); // now and next side by side: easy to compare, and a phone shows all three places at once
    if (r.now.length > 0) both.append(effectsEl(r.next.length > 0 ? 'NOW' : 'BEST', r.now));
    if (r.next.length > 0) both.append(effectsEl(`LEVEL ${roman(r.level + 1)}`, r.next));
    text.append(both);
    row.append(text);
    const side = el('div', 'sy-side');
    if (r.next.length > 0) {
      const b = el('button', 'sy-act', `${r.price} GOLD`);
      b.disabled = !r.canBuy;
      b.addEventListener('click', () => this.confirm(r, view));
      side.append(b);
    }
    if (r.note !== '') side.append(el('small', '', r.note));
    row.append(side);
    return row;
  }

  private confirm(r: ShipyardRow, view: ShipyardView): void {
    const box = el('div', 'sy-box');
    const buttons = el('div', 'sy-buttons');
    const yes = el('button', 'sy-act', 'YES, PAY');
    yes.addEventListener('click', () => {
      this.ask.style.display = 'none';
      this.hooks.buy(r.place);
      this.lastMade = 0;
    });
    const no = el('button', 'sy-act', 'NO');
    no.addEventListener('click', () => (this.ask.style.display = 'none'));
    buttons.append(yes, no);
    box.append(el('div', 'sy-q', `${r.name} ${roman(r.level + 1)} FOR ${r.price} GOLD?`), effectsEl('', r.next), el('p', '', `THE WORK STAYS WITH THIS ${view.ship}: IF YOU LOSE HER OR TAKE ANOTHER SHIP, IT IS GONE.`), buttons);
    this.ask.replaceChildren(box);
    this.ask.style.display = 'flex';
  }
}

function effectsEl(head: string, list: readonly RefitEffect[]): HTMLDivElement {
  const out = el('div', 'sy-fx');
  if (head !== '') out.append(el('span', 'sy-when', head));
  for (const e of list) out.append(el('span', e.good ? 'good' : 'bad', e.text));
  return out;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

const CSS = `
.sy-root{position:fixed;inset:0;display:none;z-index:1100;--fr:20px;--fs:21px;box-sizing:border-box;gap:14px;color:#2b1d10;font-family:Silkscreen,monospace;font-size:var(--fs);line-height:1.3;
  padding:calc(var(--fr) + env(safe-area-inset-top,0px)) calc(var(--fr) + env(safe-area-inset-right,0px)) calc(var(--fr) + env(safe-area-inset-bottom,0px)) calc(var(--fr) + env(safe-area-inset-left,0px));
  background:repeating-linear-gradient(0deg,rgba(0,0,0,0) 0 9px,rgba(30,14,4,.35) 9px 11px,rgba(0,0,0,0) 11px 24px),linear-gradient(135deg,#8a5a2e,#6b4222 45%,#7d5029 70%,#55331a);box-shadow:inset 0 0 0 3px #160b04,inset 0 0 0 6px #a9743f,inset 0 0 0 8px #160b04;}
.sy-left{flex:0 0 38%;min-width:0;display:flex;align-items:center;justify-content:center;background:linear-gradient(#8ebed6 50%,#ceb27a 50%);border:3px solid #c9a24a;box-shadow:0 0 0 3px #160b04;overflow:hidden;}
.sy-pic{width:100%;height:100%;object-fit:contain;image-rendering:pixelated;display:block;}
.sy-right{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;padding:12px 16px;background:linear-gradient(#f0e2b6,#e2cd92);border:3px solid #c9a24a;box-shadow:0 0 0 3px #160b04;}
.sy-name{margin:0 60px 4px 0;font:bold 1.05em/1.35 "Press Start 2P",monospace;color:#8a2a1a;}
.sy-purse{white-space:pre-wrap;margin:0 60px 8px 0;color:#5a3a10;}
.sy-rows{flex:1 1 auto;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:10px;touch-action:pan-y;-webkit-overflow-scrolling:touch;}
.sy-row{flex:1 0 auto;display:flex;align-items:center;gap:12px;padding:8px 12px;border:2px solid #8a6a34;background:#f8ecc8;}
.sy-text{flex:1 1 auto;min-width:0;}
.sy-title{display:flex;align-items:center;gap:12px;font-size:1.1em;}
.sy-pips{display:flex;gap:5px;}.sy-pips i{width:14px;height:14px;border:2px solid #2a190c;background:#cdb98a;box-sizing:border-box;}.sy-pips i.on{background:#e0a020;}
.sy-fx{display:flex;flex-direction:column;font-size:.86em;margin-top:3px;}
.sy-both{display:flex;gap:14px;}.sy-both .sy-fx{flex:1 1 0;min-width:0;}
.sy-when{color:#7a5a34;}.sy-fx .good{color:#2f6b2a;}.sy-fx .bad{color:#a3261c;}
.sy-side{flex:0 0 8.2em;display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;}.sy-side small{font-size:.72em;color:#6a3a10;}
.sy-act{font:bold 1em Silkscreen,monospace;min-height:44px;min-width:104px;padding:6px 12px;color:#2a190c;background:linear-gradient(#e6c35c,#b8902f);border:2px solid #160b04;border-radius:3px;cursor:pointer;}
.sy-act:disabled{background:#b8a884;color:#6a5a40;cursor:default;}
.sy-x{position:absolute;top:calc(var(--fr) + 10px);right:calc(var(--fr) + env(safe-area-inset-right,0px) + 10px);width:44px;height:44px;border:2px solid #160b04;border-radius:50%;font:bold 14px "Press Start 2P",monospace;color:#2a190c;background:linear-gradient(#e6c35c,#b8902f);cursor:pointer;padding:0;}
.sy-clock{position:absolute;left:calc(var(--fr) + env(safe-area-inset-left,0px) + 10px);top:calc(var(--fr) + 8px);padding:2px 6px;font-size:12px;color:#ffe9b0;background:rgba(22,11,4,.6);}
.sy-ask{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(10,5,2,.65);}
.sy-box{max-width:min(27em,92vw);box-sizing:border-box;padding:16px;background:#f0e2b6;border:3px solid #c9a24a;box-shadow:0 0 0 3px #160b04;text-align:center;}
.sy-q{color:#8a2a1a;font-weight:bold;margin-bottom:6px;}.sy-box p{margin:10px 0;font-size:.8em;color:#5a3a10;}
.sy-buttons{display:flex;gap:16px;justify-content:center;}
@media (max-height:520px){.sy-root{--fr:12px;--fs:14px;gap:10px;}.sy-left{flex-basis:32%;}.sy-right{padding:6px 10px;}.sy-rows{gap:5px;}.sy-row{padding:4px 10px;}.sy-purse{margin-bottom:4px;}.sy-title{font-size:1em;}.sy-fx{margin-top:0;line-height:1.2;}.sy-pips i{width:11px;height:11px;}}
`;
