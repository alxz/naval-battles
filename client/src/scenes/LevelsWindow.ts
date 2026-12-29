// SH-1, CR-2: a window over the whole screen like the tavern, for things that have levels: the shipyard, the captain's skills. Left: a picture
// that changes with every level. Right: the rows, what the next level gives (green) and takes (red), a button. YES / NO before it is done.
// What is in it: view/levels.ts (the shape), view/shipyard.ts and view/captain.ts (the words).
import { pictureHeight } from '../view/levels';
import { shown, tr } from '../view/lang';
import { fitDom } from './fitDom';
import { LetterSize } from './letterGestures';
import type { LevelEffect, LevelRow, LevelsView, ScaleRow } from '../view/levels';
import { LEVEL_NAMES, scaleAt, scaleZones, signed } from '../view/goodName';
import { FLAGS, FLAG_COLOURS } from '../view/flags';
import type { FlagKey } from '../view/flags';


/** In a LAN battle the window closes by itself after this long without a touch. */
const LAN_SECONDS = 30;
const REFRESH_MS = 250;

export interface LevelsHooks {
  /** What it shows now for `id` (a port, or 0); null: nothing any more (the window closes). */
  view: (id: number) => LevelsView | null;
  /** YES was pressed for this row. */
  buy: (row: string) => void;
  /** CR-3a: another man was chosen. */
  tab?: (key: string) => void;
  /** You went out yourself. */
  left: (id: number) => void;
}

export class LevelsWindow {
  private readonly root: HTMLDivElement;
  private readonly frame: HTMLDivElement;
  private readonly picture: HTMLCanvasElement;
  private readonly letters: LetterSize;
  private readonly head: HTMLDivElement;
  private readonly rows: HTMLDivElement;
  private readonly clock: HTMLDivElement;
  private readonly ask: HTMLDivElement;
  private readonly hooks: LevelsHooks;
  private id = -1;
  private key = '';
  private pictureKey = '';
  private lastMade = 0;
  private left = LAN_SECONDS;

  constructor(hooks: LevelsHooks) {
    this.hooks = hooks;
    const css = document.createElement('style');
    css.textContent = CSS;
    document.head.appendChild(css);
    const root = document.createElement('div');
    root.className = 'sy-root';
    root.innerHTML = `
      <div class="sy-left"><canvas class="sy-pic" role="img"></canvas></div>
      <div class="sy-right"><div class="sy-head"></div><div class="sy-rows"></div></div>
      <div class="sy-clock"></div>
      <button class="sy-fs" aria-label="text size"></button>
      <button class="sy-x" aria-label="close">X</button>
      <div class="sy-ask"></div>`;
    this.root = root;
    this.frame = root.querySelector('.sy-left') as HTMLDivElement;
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
    this.letters = new LetterSize(root.querySelector('.sy-fs') as HTMLButtonElement, root.querySelector('.sy-right') as HTMLDivElement, this.rows, (size) => {
      root.classList.toggle('sy-s0', size === 0);
      root.classList.toggle('sy-s2', size === 2);
    });
    document.body.appendChild(root);
  }

  isOpen(): boolean {
    return this.id >= 0;
  }

  open(id: number): void {
    this.id = id;
    this.key = '';
    this.lastMade = 0;
    this.left = LAN_SECONDS;
    this.ask.style.display = 'none';
    this.root.style.display = 'flex';
    this.update(0, false);
    this.rows.scrollTop = 0;
  }

  close(): void {
    if (this.id < 0) return;
    this.id = -1;
    this.root.style.display = 'none';
  }

  /** ESC: the question first, then the yard. */
  back(): void {
    if (this.ask.style.display !== 'none') this.ask.style.display = 'none';
    else this.leave();
  }

  /** Every frame. A LAN battle goes on behind the window: it counts down and closes. */
  update(seconds: number, lan: boolean): void {
    if (this.id < 0) return;
    if (lan) {
      this.left -= seconds;
      if (this.left <= 0) return this.leave();
    }
    this.clock.classList.toggle('sy-still', !lan);
    this.clock.textContent = lan ? tr('{0} S', Math.ceil(this.left)) : tr('PAUSED');
    const now = performance.now();
    if (now - this.lastMade < REFRESH_MS) return;
    this.lastMade = now;
    const view = this.hooks.view(this.id);
    if (!view) return this.close();
    this.paint(view);
  }

  destroy(): void {
    this.letters.stop();
    this.root.remove();
  }

  private leave(): void {
    const id = this.id;
    if (id < 0) return;
    this.close();
    this.hooks.left(id);
  }

  private paint(view: LevelsView): void {
    this.root.classList.toggle('sy-wide', !view.picture); // REP-1: a page without a picture takes the whole window
    this.showPicture(view); // (the frame may have another shape now)
    const key = JSON.stringify(view);
    if (key === this.key) return;
    this.key = key;
    this.head.replaceChildren(el('h1', 'sy-name', view.title), el('div', 'sy-purse', view.line));
    if (view.tabs) {
      const tabs = el('div', 'sy-tabs');
      for (const t of view.tabs) {
        const b = el('button', t.on ? 'sy-tab on' : 'sy-tab', '');
        b.textContent = t.alert ? `${shown(t.label)} !` : shown(t.label);
        b.addEventListener('click', () => {
          this.hooks.tab?.(t.key);
          this.lastMade = 0;
          this.rows.scrollTop = 0;
        });
        tabs.append(b);
      }
      this.head.append(tabs);
    }
    this.root.classList.toggle('sy-talk', view.speech !== undefined);
    if (view.speech) {
      const says = el('div', 'sy-speech');
      says.textContent = `"${shown(view.speech)}"`;
      this.head.append(says);
    }
    const at = this.rows.scrollTop;
    this.rows.replaceChildren(...view.rows.map((r) => this.rowEl(r)), ...(view.scales ? [scaleHeadEl(), ...view.scales.map(scaleEl)] : []), ...(view.foot?.length ? [footEl(view.foot)] : []));
    this.rows.scrollTop = at;
    fitDom(this.rows.querySelectorAll<HTMLElement>('.sy-scalehead .sy-bar span'), (e) => e.clientWidth - 2);
  }

  private showPicture(view: LevelsView): void {
    if (!view.picture) return;
    const h = pictureHeight(view.pictureW, view.pictureH, this.frame.clientWidth, this.frame.clientHeight);
    const key = `${view.pictureKey}|${h}`;
    if (key === this.pictureKey) return;
    this.pictureKey = key;
    const pic = view.picture(h);
    this.picture.width = pic.width;
    this.picture.height = pic.height;
    this.picture.style.objectPosition = `center ${pic.keep}`; // UI-10: it fills the frame; the other side may be cut a little
    this.picture.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(pic.rgba), pic.width, pic.height), 0, 0);
  }

  private rowEl(r: LevelRow): HTMLDivElement {
    const row = el('div', 'sy-row');
    const text = el('div', 'sy-text');
    const title = el('div', 'sy-title');
    const pips = el('span', 'sy-pips');
    for (let i = 1; i <= r.max; i++) pips.append(el('i', i <= r.level ? 'on' : ''));
    title.append(el('b', '', r.name), pips);
    text.append(title);
    const both = el('div', 'sy-both'); // now and next side by side: easy to compare, and a phone shows all three places at once
    if (r.now.length > 0) both.append(effectsEl(r.next.length > 0 ? 'NOW' : 'BEST', r.now));
    if (r.next.length > 0) both.append(effectsEl(r.nextName, r.next));
    text.append(both);
    row.append(text);
    const side = el('div', 'sy-side');
    if (r.next.length > 0) {
      const b = el('button', 'sy-act', r.button);
      b.disabled = !r.canBuy;
      b.addEventListener('click', () => this.confirm(r));
      side.append(b);
    }
    if (r.note !== '') side.append(el('small', '', r.note));
    row.append(side);
    return row;
  }

  private confirm(r: LevelRow): void {
    const box = el('div', 'sy-box');
    const buttons = el('div', 'sy-buttons');
    const yes = el('button', 'sy-act', 'YES');
    yes.addEventListener('click', () => {
      this.ask.style.display = 'none';
      this.hooks.buy(r.key);
      this.lastMade = 0;
    });
    const no = el('button', 'sy-act', 'NO');
    no.addEventListener('click', () => (this.ask.style.display = 'none'));
    buttons.append(yes, no);
    box.append(el('div', 'sy-q', r.question), effectsEl('', r.next), el('p', '', r.warning), buttons);
    this.ask.replaceChildren(box);
    this.ask.style.display = 'flex';
  }
}

const TONE = (good: boolean | null): string => (good === null ? '' : good ? 'good' : 'bad');

/** REP-1: the names of the levels over the scales. */
function scaleHeadEl(): HTMLDivElement {
  const row = el('div', 'sy-scale sy-scalehead');
  const bar = el('div', 'sy-bar');
  for (const z of scaleZones()) {
    const e = el('span', '', z.key === 'bad' ? 'BAD|scale' : LEVEL_NAMES[z.key]); // (BAD NAME is too long for its zone)
    e.style.width = `${((z.to - z.from) / 21) * 100}%`;
    bar.append(e);
  }
  row.append(el('i', 'sy-flagbox'), el('b', 'sy-side-name'), bar, el('span', 'sy-says'));
  return row;
}

/** REP-1: one side: her flag, the scale with a mark, what it means. */
function scaleEl(r: ScaleRow): HTMLDivElement {
  const row = el('div', 'sy-scale');
  const bar = el('div', 'sy-bar');
  for (const z of scaleZones()) {
    const e = el('i', `sy-z-${z.key}`);
    e.style.width = `${((z.to - z.from) / 21) * 100}%`;
    bar.append(e);
  }
  const mark = el('u', '', signed(r.value));
  mark.style.left = `${scaleAt(r.value) * 100}%`;
  bar.append(mark);
  const says = el('span', `sy-says ${TONE(r.good)}`);
  says.append(el('b', '', r.word), document.createTextNode(` ${shown(r.text)}`));
  row.append(flagEl(r.flag), el('b', 'sy-side-name', r.name), bar, says);
  return row;
}

function footEl(lines: NonNullable<LevelsView['foot']>): HTMLDivElement {
  const out = el('div', 'sy-foot');
  for (const l of lines) out.append(el('div', TONE(l.good), l.text));
  return out;
}

function flagEl(key: string): HTMLCanvasElement {
  const c = el('canvas', 'sy-flagbox');
  c.width = 12;
  c.height = 8;
  const ctx = c.getContext('2d');
  FLAGS[(key in FLAGS ? key : 'struck') as FlagKey].forEach((line, y) => {
    [...line].forEach((letter, x) => {
      const colour = FLAG_COLOURS[letter];
      if (!ctx || colour === undefined) return;
      ctx.fillStyle = `#${colour.toString(16).padStart(6, '0')}`;
      ctx.fillRect(x, y, 1, 1);
    });
  });
  return c;
}

function effectsEl(head: string, list: readonly LevelEffect[]): HTMLDivElement {
  const out = el('div', 'sy-fx');
  if (head !== '') out.append(el('span', 'sy-when', head));
  for (const e of list) out.append(el('span', e.good ? 'good' : 'bad', e.text));
  return out;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = shown(text); // (L10N-3: every text of the window goes through here)
  return e;
}

const CSS = `
.sy-root{position:fixed;inset:0;display:none;z-index:1100;--fr:20px;--fs:21px;box-sizing:border-box;gap:14px;color:#2b1d10;font-family:Silkscreen,monospace;font-size:var(--fs);line-height:1.3;
  padding:calc(var(--fr) + env(safe-area-inset-top,0px)) calc(var(--fr) + env(safe-area-inset-right,0px)) calc(var(--fr) + env(safe-area-inset-bottom,0px)) calc(var(--fr) + env(safe-area-inset-left,0px));
  background:repeating-linear-gradient(0deg,rgba(0,0,0,0) 0 9px,rgba(30,14,4,.35) 9px 11px,rgba(0,0,0,0) 11px 24px),linear-gradient(135deg,#8a5a2e,#6b4222 45%,#7d5029 70%,#55331a);box-shadow:inset 0 0 0 3px #160b04,inset 0 0 0 6px #a9743f,inset 0 0 0 8px #160b04;}
.sy-left{flex:0 0 34%;min-width:0;display:flex;align-items:center;justify-content:center;border:3px solid #c9a24a;box-shadow:0 0 0 3px #160b04;overflow:hidden;}
.sy-pic{width:100%;height:100%;object-fit:cover;image-rendering:pixelated;display:block;}
.sy-right{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;padding:12px 16px;background:linear-gradient(#f0e2b6,#e2cd92);border:3px solid #c9a24a;box-shadow:0 0 0 3px #160b04;}
.sy-name{margin:0 130px 4px 0;font:bold 1.05em/1.35 "Press Start 2P",monospace;color:#8a2a1a;}
.sy-purse{white-space:pre-wrap;margin:0 130px 8px 0;color:#5a3a10;}
.sy-tabs{display:flex;gap:8px;margin:0 0 8px;}.sy-tab{font:bold .9em Silkscreen,monospace;min-height:40px;padding:4px 14px;color:#5a3a10;background:#d3bf8c;border:2px solid #8a6a34;border-radius:3px;cursor:pointer;}.sy-tab.on{color:#2a190c;background:linear-gradient(#e6c35c,#b8902f);border-color:#160b04;}
.sy-speech{margin:0 0 10px;color:#6a2a1a;}
.sy-rows{flex:1 1 auto;min-height:0;overflow-y:auto;display:flex;flex-direction:column;gap:10px;touch-action:pan-y;-webkit-overflow-scrolling:touch;}
.sy-row{flex:1 0 auto;display:flex;align-items:center;gap:12px;padding:8px 12px;border:2px solid #8a6a34;background:#f8ecc8;}
.sy-talk .sy-row{flex:0 0 auto;}
.sy-text{flex:1 1 auto;min-width:0;}
.sy-title{display:flex;align-items:center;gap:12px;font-size:1.1em;}
.sy-pips{display:flex;gap:5px;}.sy-pips i{width:14px;height:14px;border:2px solid #2a190c;background:#cdb98a;box-sizing:border-box;}.sy-pips i.on{background:#e0a020;}
.sy-fx{display:flex;flex-direction:column;font-size:.86em;margin-top:3px;}
.sy-both{display:flex;gap:14px;}.sy-both .sy-fx{flex:1 1 0;min-width:0;}
.sy-when{color:#7a5a34;}.sy-fx .good{color:#2f6b2a;}.sy-fx .bad{color:#a3261c;}
.sy-side{flex:0 0 6.6em;display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center;}.sy-side small{font-size:.72em;color:#6a3a10;}
.sy-act{font:bold 1em Silkscreen,monospace;min-height:44px;min-width:104px;padding:6px 12px;color:#2a190c;background:linear-gradient(#e6c35c,#b8902f);border:2px solid #160b04;border-radius:3px;cursor:pointer;}
.sy-act:disabled{background:#b8a884;color:#6a5a40;cursor:default;}
.sy-x{position:absolute;top:calc(var(--fr) + 10px);right:calc(var(--fr) + env(safe-area-inset-right,0px) + 10px);width:44px;height:44px;border:2px solid #160b04;border-radius:50%;font:bold 14px "Press Start 2P",monospace;color:#2a190c;background:linear-gradient(#e6c35c,#b8902f);cursor:pointer;padding:0;}
.sy-fs{position:absolute;top:calc(var(--fr) + 12px);right:calc(var(--fr) + env(safe-area-inset-right,0px) + 62px);width:70px;height:40px;border:2px solid #160b04;border-radius:3px;font:bold 11px "Press Start 2P",monospace;color:#2a190c;background:linear-gradient(#e6c35c,#b8902f);cursor:pointer;padding:0;}
.sy-root.sy-s0{--fs:16px;}.sy-root.sy-s2{--fs:28px;}
.sy-wide .sy-left,.sy-wide .sy-still,.sy-s2 .sy-scalehead{display:none;}.sy-root.sy-wide .sy-clock{left:auto;top:auto;right:calc(var(--fr) + env(safe-area-inset-right,0px) + 10px);bottom:calc(var(--fr) + 8px);}
.sy-scale{flex:1 1 auto;display:flex;align-items:center;gap:12px;padding:4px 12px;border:2px solid #8a6a34;background:#f8ecc8;min-height:2.6em;}
.sy-scalehead{flex:0 0 auto;min-height:0;border-color:transparent;background:none;padding-top:0;padding-bottom:0;color:#7a5a34;font-size:.72em;}
.sy-flagbox{flex:0 0 48px;width:48px;height:32px;image-rendering:pixelated;}.sy-scalehead .sy-flagbox{height:0;}
.sy-side-name{flex:0 0 8.2em;}.sy-scalehead .sy-side-name{flex-basis:11.39em;}
.sy-bar{flex:1 1 0;min-width:0;display:flex;position:relative;align-items:center;}.sy-bar span{text-align:center;overflow:hidden;white-space:nowrap;}
.sy-bar i{height:.95em;box-sizing:border-box;border:2px solid #2a190c;border-right-width:0;}.sy-bar i:last-of-type{border-right-width:2px;}
.sy-z-cheat{background:#c4604c;}.sy-z-bad{background:#e0a06c;}.sy-z-stranger{background:#e2d4a8;}.sy-z-friend{background:#aecb80;}.sy-z-hero{background:#6fa85c;}
.sy-bar u{position:absolute;top:50%;transform:translate(-50%,-50%);min-width:2em;box-sizing:border-box;padding:0 3px;text-align:center;text-decoration:none;font-weight:bold;color:#ffe9b0;background:#2a190c;border:2px solid #e6c35c;border-radius:3px;line-height:1.2;}
.sy-says{flex:0 0 35%;font-size:.8em;line-height:1.15;}.sy-scalehead .sy-says{flex-basis:35%;font-size:1em;}.sy-says b{display:block;}
.sy-says.good,.sy-foot .good{color:#2f6b2a;}.sy-says.bad,.sy-foot .bad{color:#a3261c;}
.sy-foot{flex:0 0 auto;font-size:.8em;color:#5a3a10;}
.sy-clock{position:absolute;left:calc(var(--fr) + env(safe-area-inset-left,0px) + 10px);top:calc(var(--fr) + 8px);padding:2px 6px;font-size:12px;color:#ffe9b0;background:rgba(22,11,4,.6);}
.sy-ask{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(10,5,2,.65);}
.sy-box{max-width:min(27em,92vw);box-sizing:border-box;padding:16px;background:#f0e2b6;border:3px solid #c9a24a;box-shadow:0 0 0 3px #160b04;text-align:center;}
.sy-q{color:#8a2a1a;font-weight:bold;margin-bottom:6px;}.sy-box p{margin:10px 0;font-size:.8em;color:#5a3a10;}
.sy-buttons{display:flex;gap:16px;justify-content:center;}
@media (max-height:520px){.sy-root{--fr:12px;--fs:14px;gap:10px;}.sy-root.sy-s0{--fs:12px;}.sy-root.sy-s2{--fs:18px;}.sy-left{flex-basis:30%;}.sy-right{padding:6px 10px;}.sy-rows{gap:4px;}.sy-tabs{margin-bottom:3px;}.sy-tab{min-height:34px;padding:2px 10px;}.sy-speech{margin-bottom:4px;line-height:1.15;}.sy-row{padding:2px 10px;}.sy-side{flex-basis:8.6em;}.sy-side small{line-height:1.1;}.sy-scale{padding:1px 8px;gap:8px;min-height:2.3em;}.sy-flagbox{flex-basis:30px;width:30px;height:20px;}.sy-purse{margin-bottom:4px;}.sy-title{font-size:1em;line-height:1.15;}.sy-fx{margin-top:0;line-height:1.12;}.sy-pips i{width:11px;height:11px;}}
`;
