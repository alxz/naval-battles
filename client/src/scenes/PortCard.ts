// UI-6 (your idea 16 Dec): the port card, a window over the game: a framed picture of the port on the left (the name, the
// flag, the nation), and on the right a parchment with the tabs (overview, traffic, services, defence, trade, finance), the
// numbers live. It stays 30 s after the last touch, then goes. A page window, not a Phaser object: the letters stay sharp,
// the tabs and the scroll work with a finger, and it fits any screen (the picture grows by whole pixels only).
// What is in the tabs: view/portCard.ts. The picture: view/portPicture.ts. The window does not stop the game.

import { FLAGS, FLAG_COLOURS } from '../view/flags';
import type { FlagKey } from '../view/flags';
import { PICTURE_H, PICTURE_W, portPicture } from '../view/portPicture';
import { PORT_CARD_MS, cardTimeLeft, cardUntil } from '../view/portCard';
import type { CardTab, CardView } from '../view/portCard';

const REFRESH_MS = 330; // the numbers are made again this often

export interface PortCardHooks {
  /** The view for a port (the scene knows the world); null: nothing to show (the card closes). */
  view: (index: number) => CardView | null;
  /** What the picture needs: the town's size for a port. */
  size: (index: number) => string;
  onClose?: () => void;
}

export class PortCard {
  private readonly root: HTMLDivElement;
  private readonly card: HTMLDivElement;
  private readonly left: HTMLDivElement;
  private readonly picture: HTMLCanvasElement;
  private readonly title: HTMLDivElement;
  private readonly flag: HTMLCanvasElement;
  private readonly sub: HTMLDivElement;
  private readonly caption: HTMLDivElement;
  private readonly tabs: HTMLDivElement;
  private readonly body: HTMLDivElement;
  private readonly actions: HTMLDivElement;
  private readonly bar: HTMLDivElement;
  private readonly infoButton: HTMLButtonElement;
  private index = -1;
  private tab: CardTab = 'overview';
  private until = 0;
  private lastMade = -1e9;
  private lastKey = '';
  private shownPort = -1;
  private open_ = false;
  private readonly hooks: PortCardHooks;
  private readonly resize = (): void => this.fit();

  constructor(hooks: PortCardHooks) {
    this.hooks = hooks;
    const css = document.createElement('style');
    css.textContent = CSS;
    document.head.appendChild(css);
    const root = document.createElement('div');
    root.className = 'pc-root';
    root.innerHTML = `
      <div class="pc-card">
        <button class="pc-x" aria-label="close">X</button>
        <div class="pc-left">
          <div class="pc-frame"><canvas class="pc-pic" width="${PICTURE_W}" height="${PICTURE_H}"></canvas></div>
          <div class="pc-title"></div>
          <div class="pc-who"><canvas class="pc-flag" width="12" height="8"></canvas><div class="pc-sub"></div></div>
          <div class="pc-caption"></div>
        </div>
        <div class="pc-right">
          <div class="pc-tabs"></div>
          <div class="pc-body"></div>
          <div class="pc-actions"></div>
        </div>
        <div class="pc-time"><div class="pc-bar"></div></div>
      </div>`;
    this.root = root;
    this.card = root.querySelector('.pc-card') as HTMLDivElement;
    this.left = root.querySelector('.pc-left') as HTMLDivElement;
    this.picture = root.querySelector('.pc-pic') as HTMLCanvasElement;
    this.title = root.querySelector('.pc-title') as HTMLDivElement;
    this.flag = root.querySelector('.pc-flag') as HTMLCanvasElement;
    this.sub = root.querySelector('.pc-sub') as HTMLDivElement;
    this.caption = root.querySelector('.pc-caption') as HTMLDivElement;
    this.tabs = root.querySelector('.pc-tabs') as HTMLDivElement;
    this.body = root.querySelector('.pc-body') as HTMLDivElement;
    this.actions = root.querySelector('.pc-actions') as HTMLDivElement;
    this.bar = root.querySelector('.pc-bar') as HTMLDivElement;
    (root.querySelector('.pc-x') as HTMLButtonElement).addEventListener('click', (e) => {
      e.stopPropagation();
      this.close();
    });
    // The card keeps every touch to itself (the sea behind it must not get a tap) and a touch starts the 30 s again.
    for (const type of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'touchstart', 'mousedown', 'click']) {
      this.card.addEventListener(type, (e) => {
        e.stopPropagation();
        if (type === 'pointerdown' || type === 'wheel') this.touch();
      }, { passive: true });
    }
    document.body.appendChild(root);
    // The (i) button: on the screen whenever the ship lies in a port's water and the card is not open.
    const info = document.createElement('button');
    info.className = 'pc-info';
    info.textContent = 'i';
    info.setAttribute('aria-label', 'port card');
    info.style.display = 'none';
    document.body.appendChild(info);
    this.infoButton = info;
    window.addEventListener('resize', this.resize);
  }

  /** The (i) button: shown or hidden by the scene; `onTap` runs when pressed. */
  setInfoButton(visible: boolean, onTap?: () => void): void {
    this.infoButton.style.display = visible && !this.open_ ? 'block' : 'none';
    if (onTap) this.infoButton.onclick = (e) => {
      e.stopPropagation();
      onTap();
    };
  }

  isOpen(): boolean {
    return this.open_;
  }

  /** The port that shows now, or -1. */
  port(): number {
    return this.open_ ? this.index : -1;
  }

  /** Open the card of a port (the one that shows now: the 30 s start again). */
  open(index: number): void {
    if (index !== this.index) {
      this.tab = 'overview';
      this.lastKey = '';
    }
    this.index = index;
    this.open_ = true;
    this.until = cardUntil(performance.now());
    this.lastMade = -1e9;
    this.root.style.display = 'flex';
    this.infoButton.style.display = 'none';
    this.fit();
  }

  close(): void {
    if (!this.open_) return;
    this.open_ = false;
    this.root.style.display = 'none';
    this.hooks.onClose?.();
  }

  /** A touch of the card: the 30 s start again. */
  touch(): void {
    this.until = cardUntil(performance.now());
  }

  /** Every frame. */
  update(): void {
    const now = performance.now();
    if (!this.open_) return;
    if (now >= this.until) {
      this.close();
      return;
    }
    this.bar.style.width = `${(cardTimeLeft(this.until, now) * 100).toFixed(1)}%`;
    if (now - this.lastMade < REFRESH_MS) return;
    this.lastMade = now;
    const view = this.hooks.view(this.index);
    if (!view) {
      this.close();
      return;
    }
    this.paint(view);
  }

  destroy(): void {
    window.removeEventListener('resize', this.resize);
    this.root.remove();
    this.infoButton.remove();
  }

  // ---------------------------------------------------------------- painting

  private paint(view: CardView): void {
    if (this.shownPort !== this.index) {
      this.shownPort = this.index;
      this.paintPicture(view);
    }
    if (!view.tabs.some((t) => t.id === this.tab)) this.tab = 'overview'; // (finance went away)
    const key = JSON.stringify([this.tab, view.tabs.map((t) => t.id), view.tabs.find((t) => t.id === this.tab)?.rows]);
    if (key === this.lastKey) return;
    this.lastKey = key;
    const tabScroll = this.tabs.scrollLeft;
    this.tabs.replaceChildren(
      ...view.tabs.map((t) => {
        const b = document.createElement('button');
        b.textContent = t.label;
        b.className = t.id === this.tab ? 'pc-tab on' : 'pc-tab';
        b.addEventListener('click', (e) => {
          e.stopPropagation();
          this.tab = t.id;
          this.lastKey = '';
          this.lastMade = -1e9;
          this.touch();
        });
        return b;
      }),
    );
    this.tabs.scrollLeft = tabScroll;
    this.tabs.querySelector('.on')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    const rows = view.tabs.find((t) => t.id === this.tab)?.rows ?? [];
    const scroll = this.body.scrollTop;
    this.body.replaceChildren(
      ...rows.map((r) => {
        const row = document.createElement('div');
        row.className = 'pc-row';
        const a = document.createElement('div');
        a.className = 'pc-label';
        a.textContent = r.label;
        const b = document.createElement('div');
        b.className = r.tone ? `pc-value ${r.tone}` : 'pc-value';
        b.textContent = r.value;
        row.append(a, b);
        return row;
      }),
    );
    this.body.scrollTop = scroll;
  }

  private paintPicture(view: CardView): void {
    const pic = portPicture({ name: view.title, nation: view.nation, size: this.hooks.size(this.index) });
    const ctx = this.picture.getContext('2d');
    if (ctx) ctx.putImageData(new ImageData(new Uint8ClampedArray(pic.rgba), pic.width, pic.height), 0, 0);
    this.title.textContent = view.title.toUpperCase();
    this.sub.textContent = view.ownerName;
    this.caption.textContent = view.caption;
    const fctx = this.flag.getContext('2d');
    if (fctx) {
      fctx.clearRect(0, 0, 12, 8);
      const rows = FLAGS[(view.nation in FLAGS ? view.nation : 'struck') as FlagKey];
      rows.forEach((row, y) => {
        for (let x = 0; x < 12; x++) {
          const c = FLAG_COLOURS[row[x]!];
          if (c === undefined) continue;
          fctx.fillStyle = `#${c.toString(16).padStart(6, '0')}`;
          fctx.fillRect(x, y, 1, 1);
        }
      });
    }
  }

  /** The card takes up to 2/3 of the width (more on a narrow screen); the picture grows by whole pixels. */
  private fit(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const narrow = w < 700;
    const cardW = Math.min(narrow ? w * 0.94 : w * 0.66, 920);
    const cardH = Math.min(narrow ? h * 0.92 : h * 0.86, 560);
    this.card.style.width = `${Math.round(cardW)}px`;
    this.card.style.height = `${Math.round(cardH)}px`;
    // The picture grows by whole DEVICE pixels (k of them for one picture pixel) and the left column is as wide as the picture,
    // so it fills the column from edge to edge and stays sharp.
    const dpr = window.devicePixelRatio || 1;
    const maxW = cardW * 0.46 - 40;
    const maxH = cardH - 150;
    let k = 1;
    while (((k + 1) * PICTURE_W) / dpr <= maxW && ((k + 1) * PICTURE_H) / dpr <= maxH) k++;
    let picW = (k * PICTURE_W) / dpr;
    let picH = (k * PICTURE_H) / dpr;
    if (picW > maxW || picH > maxH) {
      const fit = Math.min(maxW / PICTURE_W, maxH / PICTURE_H); // a very small window: smaller than one device pixel a pixel
      picW = PICTURE_W * fit;
      picH = PICTURE_H * fit;
    }
    this.picture.style.width = `${picW}px`;
    this.picture.style.height = `${picH}px`;
    this.left.style.flex = `0 0 ${Math.round(picW + 24)}px`;
    this.flag.style.width = `${12 * 4}px`;
    this.flag.style.height = `${8 * 4}px`;
    this.card.classList.toggle('pc-small', narrow || h < 460);
  }

  /** The action row at the foot of the right side: the places for the buttons that come later (buy, sell, tavern). */
  setActions(buttons: readonly { label: string; enabled: boolean; onTap: () => void }[]): void {
    this.actions.replaceChildren(
      ...buttons.map((b) => {
        const el = document.createElement('button');
        el.className = 'pc-act';
        el.textContent = b.label;
        el.disabled = !b.enabled;
        el.addEventListener('click', (e) => {
          e.stopPropagation();
          b.onTap();
        });
        return el;
      }),
    );
  }
}

export { PORT_CARD_MS };

const CSS = `
.pc-root{position:fixed;inset:0;display:none;align-items:center;justify-content:center;z-index:25;pointer-events:none;font-family:Silkscreen,monospace;}
.pc-card{position:relative;pointer-events:auto;display:flex;gap:10px;box-sizing:border-box;padding:12px 12px 14px;color:#2b1d10;
  background:linear-gradient(135deg,#6b4526,#4a2e18 55%,#5d3a1f);border:3px solid #2a190c;border-radius:4px;
  box-shadow:0 0 0 2px #c9a24a,0 0 0 4px #2a190c,0 10px 30px rgba(0,0,0,.55),inset 0 0 0 2px rgba(255,220,150,.18);}
.pc-x{position:absolute;right:-8px;top:-8px;width:30px;height:30px;font:bold 12px "Press Start 2P",monospace;color:#2a190c;background:linear-gradient(#e6c35c,#b8902f);border:2px solid #2a190c;border-radius:50%;cursor:pointer;z-index:3;padding:0;}
.pc-left{flex:0 0 44%;display:flex;flex-direction:column;align-items:center;gap:6px;min-width:0;}
.pc-frame{padding:5px;background:linear-gradient(135deg,#d6b45a,#8a6a24);border:2px solid #2a190c;box-shadow:inset 0 0 0 2px #5a4010;line-height:0;}
.pc-pic{image-rendering:pixelated;display:block;}
.pc-title{font:bold 17px "Press Start 2P",monospace;color:#ffe9b0;text-align:center;text-shadow:2px 2px 0 #2a190c;margin-top:4px;word-break:break-word;}
.pc-who{display:flex;align-items:center;gap:8px;color:#ecd9a8;font-size:14px;}
.pc-caption{color:#c9b27a;font-size:12px;text-align:center;line-height:1.35;padding:0 6px;font-style:italic;}
.pc-flag{image-rendering:pixelated;border:1px solid #2a190c;}
.pc-right{flex:1;min-width:0;display:flex;flex-direction:column;background:#ead8a6;background-image:radial-gradient(rgba(120,80,20,.12) 1px,transparent 1px),linear-gradient(#f0e2b6,#e2cd92);background-size:5px 5px,100% 100%;border:2px solid #2a190c;box-shadow:inset 0 0 14px rgba(110,70,20,.45);}
.pc-tabs{display:flex;flex-wrap:nowrap;overflow-x:auto;gap:3px;padding:6px 6px 0;border-bottom:2px solid #8a6a34;scrollbar-width:none;-webkit-overflow-scrolling:touch;}.pc-tabs::-webkit-scrollbar{display:none;}
.pc-tab{flex:0 0 auto;white-space:nowrap;font:10px Silkscreen,monospace;text-transform:uppercase;padding:5px 6px;color:#5a4020;background:#d9c286;border:2px solid #8a6a34;border-bottom:none;cursor:pointer;border-radius:3px 3px 0 0;}
.pc-tab.on{background:#f4e8c2;color:#2b1d10;font-weight:bold;position:relative;top:2px;}
.pc-body{flex:1;overflow-y:auto;padding:8px 10px;-webkit-overflow-scrolling:touch;}
.pc-row{display:flex;gap:10px;padding:4px 0;border-bottom:1px dotted rgba(90,60,20,.45);font-size:12px;line-height:1.35;}
.pc-label{flex:0 0 38%;color:#6a4a20;}
.pc-value{flex:1;color:#2b1d10;word-break:break-word;}
.pc-value.good{color:#2f6b2a;}.pc-value.bad{color:#a3261c;font-weight:bold;}.pc-value.warn{color:#9a6a10;}
.pc-actions{display:flex;gap:6px;padding:6px 8px;border-top:2px solid #8a6a34;min-height:6px;}
.pc-act{font:11px Silkscreen,monospace;padding:6px 10px;background:#c9a24a;border:2px solid #2a190c;color:#2a190c;cursor:pointer;}
.pc-act:disabled{opacity:.45;cursor:default;}
.pc-time{position:absolute;left:12px;right:12px;bottom:4px;height:4px;background:rgba(0,0,0,.35);}
.pc-bar{height:100%;width:100%;background:#e6c35c;}
.pc-small .pc-row{font-size:10px;padding:3px 0;}.pc-small .pc-tab{font-size:8px;padding:4px 4px;}.pc-small .pc-caption{font-size:10px;}.pc-small .pc-title{font-size:13px;}.pc-small .pc-who{font-size:11px;}
.pc-info{position:fixed;left:8px;top:38%;width:38px;height:38px;border-radius:50%;z-index:24;font:bold 18px "Press Start 2P",monospace;color:#2a190c;background:linear-gradient(#f0d070,#c19a38);border:3px solid #2a190c;box-shadow:0 2px 6px rgba(0,0,0,.5);cursor:pointer;padding:0;}
`;
