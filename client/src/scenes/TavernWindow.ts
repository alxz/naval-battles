// TAV-1 (your idea 22 Dec): the tavern, a window over the whole screen. The left 40% is the room (pixel art, day or night, painted by
// tools/make_tavern.py); the rest is the house, what goes on in it, the free talk and the two people who sell better news.
// TAV-3: each table of the picture is also a thing to press: what is to be had there stands in a little window over it.
// A name asks YES / NO, and what you paid for unrolls as a scroll. The words are view/tavern.ts, the rules sim/tavern.ts.
import { TEXT_SIZE_LABELS, loadTextSize, nextTextSize, saveTextSize, stepTextSize, type TextSize } from '../view/textSize';
import type { RumourText, TavernSeller, TavernTable, TavernView } from '../view/tavern';
import { ROOM_X, ROOM_Y, ROOM_ZOOM_STEP, TABLE_SPOTS, VIEW_H, VIEW_W, clampFit, coverFit, tableAt, zoomFit, type RoomFit } from '../view/tavernStage';
import { TavernStage } from './tavernStage';

/** In a LAN battle the window closes by itself after this long without a touch. */
export const TAVERN_LAN_SECONDS = 30;
/** Where the tavern's size of letters is kept. */
export const TAVERN_FONT_KEY = 'csg.tavernFont';

/** A pointer that travelled this far was dragging, not pressing. */
const DRAG_PX = 8;
/** Two fingers on the text: so much farther apart (or nearer) is one size of letters. */
const PINCH_LETTERS = 1.25;
/** One notch of the wheel over the text is one size, however many events a touchpad sends for it. */
const WHEEL_LETTERS_MS = 160;

export interface TavernHooks {
  /** The room now; null: you are no longer in this port (the window closes). */
  view: (port: number, sitting: number) => TavernView | null;
  night: () => boolean;
  buy: (seller: number, turn: number) => void;
  /** The rumour you hold from this seller. */
  read: (port: number, seller: number) => RumourText | null;
  /** TAV-4: you shut the door behind you (the X, ESC, or the LAN countdown): back to the card of the port. */
  left: (port: number) => void;
}

export class TavernWindow {
  private readonly root: HTMLDivElement;
  private readonly stage: TavernStage;
  private shown = 0; // seconds the room has been open: the picture moves by it
  private readonly page: HTMLDivElement;
  private readonly ask: HTMLDivElement;
  private readonly scroll: HTMLDivElement;
  private readonly clock: HTMLDivElement;
  private readonly hooks: TavernHooks;
  private port = -1;
  private key = '';
  private readonly canvas: HTMLCanvasElement;
  private readonly tip: HTMLDivElement;
  private readonly frameBox: HTMLDivElement;
  /** TAV-4: where you have leaned to (null: the first look), and the box it was made for. */
  private room: RoomFit | null = null;
  private boxKey = '';
  private readonly fingers = new Map<number, { x: number; y: number }>();
  /** The drag or pinch of the picture: how far it went, so that its end is not taken for a press on a table. */
  private travelled = 0;
  private lastWheel = 0;
  private last: TavernView | null = null;
  /** The table whose little window is open (-1: none) and what it showed. */
  private tipTable = -1;
  private tipKey = '';
  /** Tables that answered with a red cross, and until when (seconds of the room). */
  private readonly crossUntil = [0, 0, 0];
  private lastMade = 0;
  private left = TAVERN_LAN_SECONDS;
  private size: TextSize = loadTextSize(TAVERN_FONT_KEY);

  constructor(hooks: TavernHooks) {
    this.hooks = hooks;
    const css = document.createElement('style');
    css.textContent = CSS;
    document.head.appendChild(css);
    const root = document.createElement('div');
    root.className = 'tv-root';
    root.innerHTML = `
      <div class="tv-left"><canvas class="tv-pic" role="img" aria-label="the room of the tavern"></canvas></div>
      <div class="tv-right"><div class="tv-page"></div></div>
      <button class="tv-fs" aria-label="text size"></button>
      <button class="tv-x" aria-label="close">X</button>
      <div class="tv-clock"></div>
      <div class="tv-tip"></div>
      <div class="tv-over tv-ask"></div>
      <div class="tv-over tv-scrollbox"></div>`;
    this.root = root;
    this.canvas = root.querySelector('.tv-pic') as HTMLCanvasElement;
    this.stage = new TavernStage(this.canvas);
    this.tip = root.querySelector('.tv-tip') as HTMLDivElement;
    this.frameBox = root.querySelector('.tv-left') as HTMLDivElement;
    this.listenToPicture();
    this.canvas.addEventListener('click', (e) => {
      if (this.travelled < DRAG_PX) this.pressTable(this.tableUnder(e));
    });
    this.page = root.querySelector('.tv-page') as HTMLDivElement;
    this.ask = root.querySelector('.tv-ask') as HTMLDivElement;
    this.scroll = root.querySelector('.tv-scrollbox') as HTMLDivElement;
    this.clock = root.querySelector('.tv-clock') as HTMLDivElement;
    this.listenToText(root.querySelector('.tv-right') as HTMLDivElement);
    (root.querySelector('.tv-x') as HTMLButtonElement).addEventListener('click', () => this.leave());
    (root.querySelector('.tv-fs') as HTMLButtonElement).addEventListener('click', () => this.nextSize());
    // The window keeps every touch to itself, and a touch starts the LAN countdown again.
    for (const type of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click']) {
      root.addEventListener(type, (e) => {
        e.stopPropagation();
        this.left = TAVERN_LAN_SECONDS;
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
    this.left = TAVERN_LAN_SECONDS;
    this.ask.style.display = 'none';
    this.scroll.style.display = 'none';
    this.root.style.display = 'flex';
    this.shown = 0;
    this.last = null;
    this.crossUntil.fill(0);
    this.stage.hover = -1;
    this.room = null;
    this.boxKey = '';
    this.fingers.clear();
    this.closeTip();
    this.stage.load();
    this.applySize();
    this.update(0, false);
    this.page.scrollTop = 0;
  }

  close(): void {
    if (this.port < 0) return;
    this.port = -1;
    this.root.style.display = 'none';
  }

  /** You go out yourself: the room closes and the port's card comes back. */
  private leave(): void {
    const port = this.port;
    if (port < 0) return;
    this.close();
    this.hooks.left(port);
  }

  /** ESC: the sheet on top first, then the room. */
  back(): void {
    if (this.ask.style.display !== 'none') this.ask.style.display = 'none';
    else if (this.tipTable >= 0 && this.scroll.style.display === 'none') this.closeTip();
    else if (this.scroll.style.display !== 'none') this.scroll.style.display = 'none';
    else this.leave();
  }

  /** Every frame. A LAN battle goes on behind the window: it counts down and closes. */
  update(seconds: number, lan: boolean): void {
    if (this.port < 0) return;
    if (lan) {
      this.left -= seconds;
      if (this.left <= 0) return this.leave();
    }
    this.shown += seconds;
    this.stage.marks = [0, 1, 2].map((i) => (this.shown < this.crossUntil[i]! ? 'cross' : this.last?.tables[i]?.state === 'heard' ? 'tick' : null));
    this.stage.draw(this.shown, this.hooks.night());
    this.placeRoom();
    this.clock.textContent = lan ? `${Math.ceil(this.left)} S` : 'PAUSED';
    const now = performance.now();
    if (now - this.lastMade < 250) return;
    this.lastMade = now;
    const view = this.hooks.view(this.port, this.shown);
    if (!view) return this.close();
    this.last = view;
    // the talk at this table has changed while the little window stood open: it goes
    if (this.tipTable >= 0 && this.tipKey !== JSON.stringify(view.tables[this.tipTable])) this.closeTip();
    this.paint(view);
  }

  /** The scroll with what you heard (also: read it again). */
  tell(text: RumourText): void {
    if (this.port < 0) return;
    this.ask.style.display = 'none';
    const paper = el('div', 'tv-paper');
    const body = el('div', 'tv-paper-body');
    body.append(el('h2', 'tv-paper-title', text.title), ...text.paragraphs.map((p) => el('p', 'tv-paper-text', p)), el('p', 'tv-paper-note', 'Written into your GOALS and MESSAGES.'));
    const row = el('div', 'tv-buttons');
    const size = button('tv-act', '', () => this.nextSize());
    size.classList.add('tv-sizer');
    row.append(size, button('tv-act', 'ROLL IT UP', () => (this.scroll.style.display = 'none')));
    paper.append(el('div', 'tv-rod'), body, row, el('div', 'tv-rod'));
    this.scroll.replaceChildren(paper);
    this.scroll.style.display = 'flex';
    this.applySize();
  }

  destroy(): void {
    this.root.remove();
  }

  /** The canvas is the whole picture: its box on the page says where every part of it is. */
  private tableUnder(e: MouseEvent): number {
    const box = this.canvas.getBoundingClientRect();
    const k = box.width / VIEW_W;
    return k > 0 ? tableAt((e.clientX - box.left) / k - ROOM_X, (e.clientY - box.top) / k - ROOM_Y) : -1;
  }

  /** Lay the picture in its frame as you have leaned. A new size of the frame (a turned phone): the first look again. */
  private placeRoom(): void {
    const w = this.frameBox.clientWidth;
    const h = this.frameBox.clientHeight;
    if (w <= 0 || h <= 0) return;
    const key = `${w}x${h}`;
    if (key !== this.boxKey) {
      this.boxKey = key;
      this.room = null;
    }
    const fit = this.room ?? coverFit(w, h);
    const s = this.canvas.style;
    s.width = `${VIEW_W * fit.scale}px`;
    s.height = `${VIEW_H * fit.scale}px`;
    s.left = `${fit.left}px`;
    s.top = `${fit.top}px`;
  }

  /** Change the look at the picture: `move` gets the fit, the point of the frame and its size. */
  private lean(x: number, y: number, move: (fit: RoomFit, x: number, y: number, w: number, h: number) => RoomFit): void {
    const at = this.frameBox.getBoundingClientRect();
    const w = this.frameBox.clientWidth;
    const h = this.frameBox.clientHeight;
    if (w <= 0 || h <= 0) return;
    this.room = move(this.room ?? coverFit(w, h), x - at.left - this.frameBox.clientLeft, y - at.top - this.frameBox.clientTop, w, h);
    this.closeTip();
    this.placeRoom();
  }

  /** TAV-4: the wheel or two fingers lean in and back; a drag looks round. */
  private listenToPicture(): void {
    const box = this.frameBox;
    box.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.lean(e.clientX, e.clientY, (f, x, y, w, h) => zoomFit(f, e.deltaY < 0 ? ROOM_ZOOM_STEP : 1 / ROOM_ZOOM_STEP, x, y, w, h));
      },
      { passive: false },
    );
    box.addEventListener('pointerdown', (e) => {
      if (this.fingers.size === 0) this.travelled = 0;
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    box.addEventListener('pointermove', (e) => {
      const was = this.fingers.get(e.pointerId);
      if (!was || (e.pointerType === 'mouse' && e.buttons === 0)) {
        this.fingers.delete(e.pointerId);
        const i = e.pointerType === 'mouse' ? this.tableUnder(e) : -1;
        this.stage.hover = i;
        this.canvas.style.cursor = i >= 0 ? 'help' : 'grab';
        return;
      }
      const other = [...this.fingers.entries()].find(([id]) => id !== e.pointerId)?.[1];
      const dx = e.clientX - was.x;
      const dy = e.clientY - was.y;
      this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (other) {
        const before = Math.hypot(was.x - other.x, was.y - other.y);
        const after = Math.hypot(e.clientX - other.x, e.clientY - other.y);
        this.travelled = DRAG_PX;
        if (before > 0) this.lean((e.clientX + other.x) / 2, (e.clientY + other.y) / 2, (f, x, y, w, h) => zoomFit({ ...f, left: f.left + dx / 2, top: f.top + dy / 2 }, after / before, x, y, w, h));
        return;
      }
      this.travelled += Math.hypot(dx, dy);
      if (this.travelled < DRAG_PX) return;
      this.stage.hover = -1;
      this.canvas.style.cursor = 'grabbing';
      this.lean(e.clientX, e.clientY, (f, _x, _y, w, h) => clampFit({ ...f, left: f.left + dx, top: f.top + dy }, w, h));
    });
    for (const type of ['pointerup', 'pointercancel'] as const) box.addEventListener(type, (e) => this.fingers.delete(e.pointerId));
    box.addEventListener('pointerleave', (e) => {
      this.fingers.delete(e.pointerId);
      this.stage.hover = -1;
    });
  }

  /** TAV-4: over the text the wheel and two fingers change the letters; Shift + wheel or a drag of the mouse rolls a long page. */
  private listenToText(side: HTMLDivElement): void {
    side.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const by = e.deltaY || e.deltaX;
        if (e.shiftKey) return void (this.page.scrollTop += by);
        const now = performance.now();
        if (by === 0 || now - this.lastWheel < WHEEL_LETTERS_MS) return;
        this.lastWheel = now;
        this.setSize(stepTextSize(this.size, -by));
      },
      { passive: false },
    );
    let apart = 0;
    const gap = (e: TouchEvent): number => Math.hypot(e.touches[0]!.clientX - e.touches[1]!.clientX, e.touches[0]!.clientY - e.touches[1]!.clientY);
    side.addEventListener('touchstart', (e) => void (apart = e.touches.length === 2 ? gap(e) : 0), { passive: true });
    side.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches.length !== 2 || apart <= 0) return;
        e.preventDefault();
        const now = gap(e);
        const ratio = now / apart;
        if (ratio < PINCH_LETTERS && ratio > 1 / PINCH_LETTERS) return;
        apart = now;
        this.setSize(stepTextSize(this.size, ratio > 1 ? 1 : -1));
      },
      { passive: false },
    );
    let from: number | null = null;
    let rolled = false;
    side.addEventListener('pointerdown', (e) => {
      rolled = false;
      from = e.pointerType === 'mouse' && e.button === 0 ? e.clientY : null;
    });
    side.addEventListener('pointermove', (e) => {
      if (from === null || e.buttons === 0) return void (from = null);
      if (!rolled && Math.abs(e.clientY - from) < DRAG_PX) return;
      rolled = true;
      this.page.scrollTop -= e.clientY - from;
      from = e.clientY;
    });
    side.addEventListener('pointerup', () => void (from = null));
    // the end of a drag is no press on a seller
    side.addEventListener(
      'click',
      (e) => {
        if (rolled) e.stopPropagation();
        rolled = false;
      },
      { capture: true },
    );
  }

  private closeTip(): void {
    this.tipTable = -1;
    this.tip.style.display = 'none';
  }

  /** A press on a table: its little window, or a red cross when there is nothing to hear. */
  private pressTable(i: number): void {
    this.closeTip();
    const t = i >= 0 ? this.last?.tables[i] : undefined;
    if (!t) return;
    if (t.state === 'empty') {
      this.crossUntil[i] = this.shown + 2;
      return;
    }
    this.tipTable = i;
    this.tipKey = JSON.stringify(t);
    this.tip.replaceChildren(...this.tipBody(t));
    this.tip.style.display = 'block';
    this.placeTip(i);
  }

  private tipBody(t: TavernTable): HTMLElement[] {
    const row = el('div', 'tv-buttons');
    const out: HTMLElement[] = [el('b', 'tv-tip-who', t.name), el('p', 'tv-tip-text', t.state === 'heard' ? 'Told you already.' : t.teaser)];
    if (t.state === 'buy') {
      const turn = this.last!.turn;
      out.push(el('div', 'tv-tip-price', `${t.price} GOLD`));
      row.append(
        button('tv-act', 'YES', () => {
          this.closeTip();
          this.hooks.buy(t.seller, turn);
        }),
        button('tv-act', 'NO', () => this.closeTip()),
      );
    } else if (t.state === 'heard') {
      row.append(
        button('tv-act', 'READ', () => {
          this.closeTip();
          const text = this.hooks.read(this.port, t.seller);
          if (text) this.tell(text);
        }),
        button('tv-act', 'OK', () => this.closeTip()),
      );
    } else {
      out.push(el('div', 'tv-tip-price', `${t.price} GOLD`), el('em', 'tv-tip-note', t.note));
      row.append(button('tv-act', 'OK', () => this.closeTip()));
    }
    out.push(row);
    return out;
  }

  /** Over its table, under it when there is no room above, and always inside the window. */
  private placeTip(i: number): void {
    const root = this.root.getBoundingClientRect();
    const box = this.canvas.getBoundingClientRect();
    const k = box.width / VIEW_W;
    const spot = TABLE_SPOTS[i]!;
    const at = (x: number, y: number): [number, number] => [box.left - root.left + (ROOM_X + x) * k, box.top - root.top + (ROOM_Y + y) * k];
    const [cx, top] = at(spot.mark.x, spot.mark.y);
    const [, bottom] = at(spot.mark.x, spot.y + spot.h);
    const w = this.tip.offsetWidth;
    const h = this.tip.offsetHeight;
    const y = top - h >= 8 ? top - h : Math.min(bottom, root.height - h - 8);
    this.tip.style.left = `${Math.round(Math.max(8, Math.min(root.width - w - 8, cx - w / 2)))}px`;
    this.tip.style.top = `${Math.round(Math.max(8, y))}px`;
  }

  private nextSize(): void {
    this.setSize(nextTextSize(this.size));
  }

  private setSize(size: TextSize): void {
    if (size === this.size) return;
    this.size = size;
    saveTextSize(TAVERN_FONT_KEY, this.size);
    this.applySize();
  }

  private applySize(): void {
    this.root.classList.toggle('tv-s0', this.size === 0);
    this.root.classList.toggle('tv-s2', this.size === 2);
    this.closeTip();
    const label = TEXT_SIZE_LABELS[this.size];
    (this.root.querySelector('.tv-fs') as HTMLButtonElement).textContent = label;
    for (const b of this.root.querySelectorAll('.tv-sizer')) b.textContent = label;
  }

  private paint(view: TavernView): void {
    const key = JSON.stringify(view);
    if (key === this.key) return;
    this.key = key;
    const at = this.page.scrollTop;
    const talk = el('ul', 'tv-talk');
    talk.append(...view.talk.map((t) => el('li', '', t)));
    this.page.replaceChildren(
      el('h1', 'tv-name', view.name),
      el('div', 'tv-keeper', `Keeper: ${view.keeper}`),
      el('p', 'tv-scene', view.scene),
      el('h3', 'tv-head', 'Talk at the tables (worth what you pay for it)'),
      talk,
      el('h3', 'tv-head', `Better news, ${view.night ? 'cheaper by night' : 'for a price'} (your purse: ${view.gold} gold)`),
      ...view.sellers.map((s) => this.sellerRow(s)),
    );
    this.page.scrollTop = at;
  }

  private sellerRow(s: TavernSeller): HTMLButtonElement {
    const b = button(`tv-seller ${s.state}`, '', () => {
      if (s.state === 'buy') this.confirm(s);
      else if (s.state === 'heard') {
        const text = this.hooks.read(this.port, s.seller);
        if (text) this.tell(text);
      }
    });
    const who = el('span', 'tv-who');
    who.append(el('b', '', s.name), el('small', '', s.about));
    if (s.note) who.append(el('em', '', s.note));
    b.append(who, el('span', 'tv-price', s.state === 'heard' ? 'HEARD' : s.price > 0 ? `${s.price} GOLD` : '--'));
    b.disabled = s.state === 'no';
    return b;
  }

  private confirm(s: TavernSeller): void {
    const box = el('div', 'tv-box');
    const row = el('div', 'tv-buttons');
    row.append(
      button('tv-act', 'YES, PAY', () => {
        this.ask.style.display = 'none';
        this.hooks.buy(s.seller, this.last?.turn ?? 0);
      }),
      button('tv-act', 'NO', () => (this.ask.style.display = 'none')),
    );
    box.append(el('div', 'tv-q', `Pay ${s.name} ${s.price} gold for a rumour?`), row);
    this.ask.replaceChildren(box);
    this.ask.style.display = 'flex';
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

function button(className: string, text: string, press: () => void): HTMLButtonElement {
  const b = el('button', className, text);
  b.addEventListener('click', press);
  return b;
}

const CSS = `
.tv-root{position:fixed;inset:0;display:none;z-index:1100;color:#f0e2bc;--fr:24px;box-sizing:border-box;gap:calc(var(--fr) * .6);
  padding:calc(var(--fr) + env(safe-area-inset-top,0px)) calc(var(--fr) + env(safe-area-inset-right,0px)) calc(var(--fr) + env(safe-area-inset-bottom,0px)) calc(var(--fr) + env(safe-area-inset-left,0px));
  background:radial-gradient(circle at 12px 12px,#e6c35c 0 3px,#160b04 4px 5px,transparent 6px),radial-gradient(circle at calc(100% - 12px) 12px,#e6c35c 0 3px,#160b04 4px 5px,transparent 6px),radial-gradient(circle at 12px calc(100% - 12px),#e6c35c 0 3px,#160b04 4px 5px,transparent 6px),radial-gradient(circle at calc(100% - 12px) calc(100% - 12px),#e6c35c 0 3px,#160b04 4px 5px,transparent 6px),repeating-linear-gradient(0deg,rgba(0,0,0,0) 0 9px,rgba(30,14,4,.35) 9px 11px,rgba(0,0,0,0) 11px 23px,rgba(255,214,150,.08) 23px 26px),linear-gradient(135deg,#8a5a2e,#6b4222 45%,#7d5029 70%,#55331a);
  box-shadow:inset 0 0 0 3px #160b04,inset 0 0 0 6px #a9743f,inset 0 0 0 8px #160b04;font-family:Silkscreen,monospace;font-size:23px;line-height:1.4;touch-action:pan-y;}
.tv-root.tv-s0{font-size:18px;}.tv-root.tv-s2{font-size:29px;}
.tv-left{flex:0 0 40%;min-width:0;height:100%;background:#0e0704;border:3px solid #c9a24a;box-shadow:0 0 0 3px #160b04,0 0 12px 4px rgba(0,0,0,.5);box-sizing:border-box;position:relative;overflow:hidden;touch-action:none;user-select:none;}
.tv-pic{position:absolute;max-width:none;image-rendering:pixelated;display:block;cursor:grab;}
.tv-right{flex:1 1 auto;min-width:0;height:100%;display:flex;flex-direction:column;border:3px solid #c9a24a;box-shadow:0 0 0 3px #160b04,0 0 12px 4px rgba(0,0,0,.5);box-sizing:border-box;background:linear-gradient(135deg,#4a2c18,#2e1a0e 60%,#3a2213);}
.tv-page{flex:1 1 auto;overflow-y:auto;touch-action:pan-y;user-select:none;padding:18px 28px 24px;-webkit-overflow-scrolling:touch;}
.tv-name{margin:0 210px 4px 0;font:bold 1.1em/1.35 "Press Start 2P",monospace;color:#ffe9b0;text-shadow:2px 2px 0 #160b04;text-transform:uppercase;}
.tv-keeper{color:#d8bf85;margin-bottom:8px;}
.tv-scene{margin:0 0 10px;font-style:italic;color:#ead9ad;}
.tv-head{margin:12px 0 6px;font-size:.95em;color:#ffd84a;text-transform:uppercase;border-bottom:2px solid #8a6a34;padding-bottom:3px;}
.tv-talk{margin:0;padding-left:20px;color:#d9c8a0;}.tv-talk li{margin-bottom:3px;}
.tv-seller{display:flex;width:100%;align-items:center;gap:12px;text-align:left;margin:0 0 8px;padding:8px 12px;min-height:48px;font:inherit;color:#2b1d10;background:linear-gradient(#f1e0b0,#dcc083);border:2px solid #160b04;border-radius:3px;cursor:pointer;}
.tv-seller:hover:not(:disabled){background:#fff1c8;}
.tv-seller:disabled{cursor:default;background:#9d8a66;color:#3a2c1a;}
.tv-who{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;}.tv-who b{color:#6a1c10;}.tv-who small{font-size:.85em;}.tv-who em{font-size:.85em;color:#6a3a10;}
.tv-price{flex:0 0 auto;font-weight:bold;white-space:nowrap;}
.tv-x,.tv-fs{position:absolute;top:calc(var(--fr) + 12px);height:40px;border:2px solid #160b04;cursor:pointer;background:linear-gradient(#e6c35c,#b8902f);color:#2a190c;z-index:2;padding:0;}
.tv-x{right:calc(var(--fr) + 12px);width:40px;border-radius:50%;font:bold 14px "Press Start 2P",monospace;}
.tv-fs{right:calc(var(--fr) + 60px);width:70px;border-radius:3px;font:bold 14px Silkscreen,monospace;}
.tv-clock{position:absolute;right:calc(var(--fr) + 138px);top:calc(var(--fr) + 24px);font-size:12px;color:#c9b27a;z-index:2;}
.tv-tip{position:absolute;display:none;z-index:2;box-sizing:border-box;width:min(16em,86vw);padding:8px 12px;text-align:center;color:#3a2410;background:#ecd9a8;border:3px solid #160b04;outline:2px solid #c9a24a;outline-offset:-7px;box-shadow:0 8px 20px rgba(0,0,0,.6);font-size:.85em;}
.tv-tip .tv-act{min-width:0;flex:1 1 0;padding:4px 6px;}
.tv-tip-who{display:block;color:#6a1c10;}.tv-tip-text{margin:4px 0;}.tv-tip-price{font-weight:bold;}.tv-tip-note{display:block;color:#6a3a10;}
.tv-over{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(10,5,2,.65);z-index:3;}
.tv-box{max-width:min(24em,90vw);padding:18px;background:linear-gradient(135deg,#6b4526,#4a2e18);border:3px solid #c9a24a;box-shadow:0 0 0 3px #160b04;text-align:center;}
.tv-q{margin-bottom:14px;color:#ffe9b0;}
.tv-buttons{display:flex;gap:12px;justify-content:center;flex:0 0 auto;padding:6px 0;}
.tv-act{font:bold .95em Silkscreen,monospace;min-width:92px;min-height:40px;padding:6px 14px;color:#2a190c;background:linear-gradient(#e6c35c,#b8902f);border:2px solid #160b04;border-radius:3px;cursor:pointer;}
.tv-paper{display:flex;flex-direction:column;width:min(46em,88vw);max-height:92%;background:#e8d3a2;color:#3a2410;box-shadow:0 10px 30px rgba(0,0,0,.6);}
.tv-rod{flex:0 0 14px;margin:0 -14px;border-radius:7px;background:linear-gradient(#b98446,#8a5a2b 40%,#5a3818);box-shadow:0 2px 4px rgba(0,0,0,.45);}
.tv-paper-body{flex:1 1 auto;overflow-y:auto;margin:8px 10px 0;padding:6px 16px;border:2px solid #7a5a2a;outline:1px solid #fff4d0;outline-offset:-4px;-webkit-overflow-scrolling:touch;}
.tv-paper-title{margin:6px 0 10px;text-align:center;font:bold 1.05em/1.4 "Press Start 2P",monospace;color:#8a2a1a;}
.tv-paper-text{margin:0 0 10px;}
.tv-paper-note{margin:0 0 6px;font-size:.85em;color:#7a5a34;text-align:center;}
@media (max-height:520px){.tv-root{font-size:15px;line-height:1.3;--fr:12px;}.tv-root.tv-s0{font-size:13px;}.tv-root.tv-s2{font-size:18px;}.tv-talk li{margin-bottom:0;}.tv-seller{min-height:40px;padding:5px 10px;margin-bottom:6px;}.tv-page{padding:8px 12px 12px;}.tv-name{font-size:1.1em;margin-right:190px;}.tv-head{margin-top:8px;}}
`;
