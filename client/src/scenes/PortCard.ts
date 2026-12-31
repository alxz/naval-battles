// UI-6 (your idea 16 Dec): the port card, a window over the game: a framed picture of the port on the left (the name, the
// flag, the nation), and on the right a parchment with the tabs (overview, traffic, services, defence, trade, finance), the
// numbers live. It stays 30 s after the last touch, then goes. A page window, not a Phaser object: the letters stay sharp,
// the tabs and the scroll work with a finger, and it fits any screen (the picture grows by whole pixels only).
// What is in the tabs: view/portCard.ts. The picture: view/portPicture.ts. The window does not stop the game.

import { FLAGS, FLAG_COLOURS } from '../view/flags';
import type { FlagKey } from '../view/flags';
import { PICTURE_H, PICTURE_W, portPicture } from '../view/portPicture';
import { PORT_CARD_MS, cardTimeLeft, cardUntil } from '../view/portCard';
import { nightPicture } from '../view/night';
import type { CardRow, CardTab, CardView } from '../view/portCard';
import { rewardPicture } from '../view/rewardPicture';
import { gazetteLine } from '../view/gazette';
import type { Gazette } from '../view/gazette';
import { letters, onLetters, setLetters } from '../view/letters';
import { nextTextSize, stepTextSize } from '../view/textSize';
import { fitDom } from './fitDom';
import { onLetterGesture } from './letterGestures';
import { shown, tr } from '../view/lang';
import { PAGE_WORDS, portHead, portTiles } from '../view/portTiles';
import type { PortTile } from '../view/portTiles';
import { ICONS, ICON_COLOURS, iconSize } from '../view/boardingIcons';
import type { IconKey } from '../view/boardingIcons';
import { PortPictureLook } from './portPictureLook';

// GN-2d (your test 20 Dec): three text sizes for the card, kept in the browser. TAV-2 (your test 22 Dec): all three much bigger.
const FONT_STEPS = [1, 1.3, 1.65] as const;
const PHONE_FONT_STEPS = [0.9, 1.1, 1.35] as const;

const REFRESH_MS = 330; // the numbers are made again this often

export interface PortCardHooks {
  /** MOB-3b: a touch screen: big squares in place of the tabs. */
  touch?: boolean;
  /** The view for a port (the scene knows the world); null: nothing to show (the card closes). */
  view: (index: number) => CardView | null;
  /** What the picture needs: the town's size for a port. */
  size: (index: number) => string;
  onClose?: () => void;
  /** LS-6: a button of the BOARD tab was pressed (`accept:N` / `abandon`). */
  act?: (id: string, index: number) => void;
  /** TAV-1: the TAVERN button was pressed. */
  tavern?: (index: number) => void;
  /** SH-1: the SHIPYARD button was pressed. */
  shipyard?: (index: number) => void;
  /** CR-3a: the GOVERNOR button was pressed. */
  governor?: (index: number) => void;
  /** UI-10: the CAPTAIN button was pressed. */
  captain?: (index: number) => void;
}

/** A phone's screen: the card has smaller letters and a narrower picture. */
function isPhone(): boolean {
  return window.innerWidth < 900 || window.innerHeight < 520;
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
  private readonly wrap: HTMLDivElement;
  private readonly actions: HTMLDivElement;
  private readonly bar: HTMLDivElement;
  private readonly infoButton: HTMLButtonElement;
  private readonly toast: HTMLDivElement;
  private readonly fontButton: HTMLButtonElement;
  private readonly ask: HTMLDivElement;
  private stopLetters: () => void = () => undefined;
  private dark = 0;
  private toastTimer = 0;
  private index = -1;
  private tab: CardTab = 'overview';
  private home = false; // MOB-3b: a touch screen shows the squares; false: a page
  private readonly look: PortPictureLook | null = null;
  private until = 0;
  private lastMade = -1e9;
  private lastKey = '';
  private shownPort = -1;
  private shownDark = -1;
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
        <button class="pc-fs" aria-label="text size"></button>
        <div class="pc-ask" style="display:none"></div>
        <div class="pc-left">
          <div class="pc-frame"><canvas class="pc-pic" width="${PICTURE_W}" height="${PICTURE_H}"></canvas></div>
          <div class="pc-title"></div>
          <div class="pc-who"><canvas class="pc-flag" width="12" height="8"></canvas><div class="pc-sub"></div></div>
          <div class="pc-caption"></div>
        </div>
        <div class="pc-right">
          <div class="pc-tabs"></div>
          <div class="pc-wrap"><div class="pc-body"></div></div>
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
    this.wrap = root.querySelector('.pc-wrap') as HTMLDivElement;
    this.body.addEventListener('scroll', () => this.markMore(), { passive: true });
    this.actions = root.querySelector('.pc-actions') as HTMLDivElement;
    this.bar = root.querySelector('.pc-bar') as HTMLDivElement;
    (root.querySelector('.pc-x') as HTMLButtonElement).addEventListener('click', (e) => {
      e.stopPropagation();
      this.close();
    });
    this.ask = root.querySelector('.pc-ask') as HTMLDivElement;
    this.fontButton = root.querySelector('.pc-fs') as HTMLButtonElement;
    this.fontButton.addEventListener('click', (e) => {
      e.stopPropagation();
      setLetters(nextTextSize(letters()));
      this.touch();
    });
    onLetterGesture(this.wrap, this.body, (by) => {
      setLetters(stepTextSize(letters(), by));
      this.touch();
    });
    this.stopLetters = onLetters(() => this.applyFont());
    this.applyFont();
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
    const toast = document.createElement('div');
    toast.className = 'pc-toast';
    toast.style.display = 'none';
    document.body.appendChild(toast);
    this.toast = toast;
    window.addEventListener('resize', this.resize);
    if (hooks.touch) {
      this.card.classList.add('pc-touch');
      this.look = new PortPictureLook(this.picture, () => this.touch());
    }
  }

  /** The (i) button: shown or hidden by the scene; `onTap` runs when pressed. */
  setInfoButton(visible: boolean, onTap?: () => void): void {
    this.infoButton.style.display = visible && !this.open_ ? 'block' : 'none';
    if (onTap) this.infoButton.onclick = (e) => {
      e.stopPropagation();
      onTap();
    };
  }

  /** TAV-4: the (i) button floats at the port's pier (page pixels of its middle). */
  placeInfoButton(x: number, y: number): void {
    this.infoButton.style.left = `${x}px`;
    this.infoButton.style.top = `${y}px`;
  }

  /** A short note over the sea (two seconds), for a key that found nothing. */
  hint(text: string): void {
    this.toast.textContent = shown(text);
    this.toast.style.display = 'block';
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => (this.toast.style.display = 'none'), 2000);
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
    this.home = this.hooks.touch === true;
    this.lastKey = '';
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
    this.look?.close();
    this.ask.style.display = 'none';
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
    this.stopLetters();
    window.removeEventListener('resize', this.resize);
    this.root.remove();
    this.infoButton.remove();
    this.toast.remove();
    this.look?.destroy();
  }

  // ---------------------------------------------------------------- painting

  private paint(view: CardView): void {
    const darkKey = Math.round((view.dark ?? 0) * 8); // LS-2: the picture is painted again when the light changes a step
    if (this.shownPort !== this.index || this.shownDark !== darkKey) {
      this.shownPort = this.index;
      this.shownDark = darkKey;
      this.paintPicture(view);
    }
    this.dark = view.dark ?? 0;
    if (!view.tabs.some((t) => t.id === this.tab)) this.tab = 'overview'; // (finance went away)
    const key = JSON.stringify([this.home, view.relation, view.wanted, view.guns, view.tabs.find((t) => t.id === 'board')?.rows.length, this.tab, view.tavern, view.shipyard, view.captain, view.governor, view.tabs.map((t) => t.id), view.tabs.find((t) => t.id === this.tab)?.rows, this.tab === 'board' ? view.boardActions : this.tab === 'services' ? view.serviceActions : null, this.tab === 'news' ? view.gazette : null, this.dark >= 0.5]);
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.card.classList.toggle('pc-home', this.home);
    if (this.home) return this.paintHome(view);
    const tabScroll = this.tabs.scrollLeft;
    this.tabs.replaceChildren(
      ...view.tabs.map((t) => {
        const b = document.createElement('button');
        b.textContent = shown(`${t.label}|tab`); // (one word, many meanings: 'Port')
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
    const doors: HTMLButtonElement[] = [];
    if (view.tavern) doors.push(this.doorEl('Tavern', this.hooks.tavern));
    if (view.shipyard) doors.push(this.doorEl('Shipyard', this.hooks.shipyard));
    if (view.governor) doors.push(this.doorEl(`${view.nation === 'pirates' ? 'The chief' : 'Governor'}${view.governor.sign ? ' *' : ''}`, this.hooks.governor)); // CR-3a
    if (view.captain) doors.push(this.doorEl(view.captain.star ? 'Captain *' : 'Captain', this.hooks.captain));
    this.tabs.children[0]?.after(...doors);
    if (this.hooks.touch) this.tabs.replaceChildren(...this.pageHead(view)); // MOB-3b
    const actions: NonNullable<CardView['boardActions']> = (this.tab === 'board' ? view.boardActions : this.tab === 'services' ? view.serviceActions : undefined) ?? [];
    this.setActions(actions.map((a) => ({ label: shown(a.label), enabled: a.enabled, onTap: () => (a.ask ? this.askYes(shown(a.ask.q), [shown(a.ask.what)], a.id) : this.act(a.id)) })));
    this.tabs.scrollLeft = tabScroll;
    this.tabs.querySelector('.on')?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    const rows = view.tabs.find((t) => t.id === this.tab)?.rows ?? [];
    const scroll = this.body.scrollTop;
    if (this.tab === 'news' && view.gazette) this.body.replaceChildren(this.gazetteEl(view.gazette));
    const say = this.tab === 'dev' ? (text: string): string => text : shown; // the developer's page stays English
    if (this.tab !== 'news' || !view.gazette) this.body.replaceChildren(
      ...rows.map((r) => {
        const row = document.createElement('div');
        row.className = r.head ? 'pc-row pc-head' : r.act ? 'pc-row pc-job' : 'pc-row';
        const a = document.createElement('div');
        a.className = r.value === '' && r.tone === 'bad' ? 'pc-label bad' : 'pc-label';
        if (r.pay !== undefined) a.append(this.pileCanvas(r.pay, false, 2)); // GN-2d: the doubloons of each job
        a.append(document.createTextNode(say(r.label)));
        const b = document.createElement('div');
        b.className = r.tone ? `pc-value ${r.tone}` : 'pc-value';
        b.textContent = say(r.value);
        row.append(a, b);
        if (r.act) {
          row.title = tr('Take this job');
          row.addEventListener('click', (e) => {
            e.stopPropagation();
            this.askJob(r);
          });
        }
        return row;
      }),
    );
    this.body.classList.toggle('pc-board', this.tab === 'board'); // LIFE-1: the jobs take the width, the pay only what it needs
    this.body.scrollTop = scroll;
    this.markMore();
  }

  /** MOB-3b (your mock-up 26 Dec): what the port is to you, and eight squares to press. */
  private paintHome(view: CardView): void {
    const head = portHead(view);
    const line = document.createElement('button');
    line.className = `pc-line ${head.tone}`;
    line.setAttribute('aria-label', 'about the port');
    const words = document.createElement('span');
    words.textContent = shown(head.words);
    const guns = document.createElement('span');
    guns.className = 'pc-guns';
    if (view.guns) guns.append(iconCanvas('ball', 2), document.createTextNode(tr('{0} GUNS|fort', view.guns)));
    const more = document.createElement('b');
    more.textContent = 'i';
    line.append(words, guns, more);
    line.addEventListener('click', (e) => {
      e.stopPropagation();
      this.goTo('overview');
    });
    this.tabs.replaceChildren(line);
    this.setActions([]);
    const grid = document.createElement('div');
    grid.className = view.governor ? 'pc-tiles nine' : 'pc-tiles';
    grid.append(...portTiles(view).map((t) => this.tileEl(t)));
    this.body.classList.remove('pc-board');
    this.body.replaceChildren(grid);
    fitDom(grid.querySelectorAll('span'), (e) => (e.parentElement?.clientWidth ?? 0) - 6);
    // a long word before it pushes the (i) under the X: the number of the guns alone is enough
    if (more.getBoundingClientRect().right > (this.card.querySelector('.pc-x')?.getBoundingClientRect().left ?? Infinity) && guns.lastChild) guns.lastChild.textContent = String(view.guns);
    this.body.scrollTop = 0;
    this.markMore();
  }

  private tileEl(t: PortTile): HTMLButtonElement {
    const b = document.createElement('button');
    b.className = t.on ? 'pc-tile' : 'pc-tile pale';
    const word = document.createElement('span');
    word.textContent = shown(t.word);
    const box = document.createElement('div');
    box.className = 'pc-iconbox';
    box.append(iconCanvas(t.icon, isPhone() ? 4 : 7));
    b.append(box, word);
    if (t.badge) {
      const n = document.createElement('i');
      n.textContent = t.badge;
      b.append(n);
    }
    b.addEventListener('click', (e) => {
      e.stopPropagation();
      this.touch();
      if (t.id === 'leave') this.close();
      else if (!t.on) this.hint(t.why ?? 'NOT HERE');
      else if (t.page) this.goTo(t.page);
      else if (t.id === 'tavern') this.hooks.tavern?.(this.index);
      else if (t.id === 'yard') this.hooks.shipyard?.(this.index);
      else if (t.id === 'governor') this.hooks.governor?.(this.index);
      else if (t.id === 'captain') this.hooks.captain?.(this.index);
    });
    return b;
  }

  /** Another page, or the squares again (null). */
  private goTo(page: CardTab | null): void {
    this.toast.style.display = 'none';
    this.home = page === null;
    if (page) this.tab = page;
    this.body.scrollTop = 0;
    this.lastKey = '';
    this.lastMade = -1e9;
    this.touch();
  }

  /** The head of a page: BACK to the squares, its name (and the way to the developer's page). */
  private pageHead(view: CardView): HTMLElement[] {
    const back = document.createElement('button');
    back.className = 'pc-back';
    back.append(iconCanvas('exit', 2), document.createTextNode(tr('BACK|page')));
    back.addEventListener('click', (e) => {
      e.stopPropagation();
      this.goTo(null);
    });
    const name = document.createElement('span');
    name.className = 'pc-page';
    name.textContent = shown(PAGE_WORDS[this.tab]);
    const out: HTMLElement[] = [back, name];
    if (this.tab === 'overview' && view.tabs.some((t) => t.id === 'dev')) {
      const dev = document.createElement('button');
      dev.className = 'pc-back';
      dev.textContent = 'DEV';
      dev.addEventListener('click', (e) => {
        e.stopPropagation();
        this.goTo('dev');
      });
      out.push(dev);
    }
    return out;
  }

  /** A gold button among the tabs: the way into a house of the port. */
  private doorEl(label: string, go?: (index: number) => void): HTMLButtonElement {
    const door = document.createElement('button');
    door.textContent = shown(`${label}|door`);
    door.className = 'pc-tab pc-door';
    door.addEventListener('click', (e) => {
      e.stopPropagation();
      this.touch();
      go?.(this.index);
    });
    return door;
  }

  /** GN-2d: the text size of the card (S / M / L): the button shows which is on. */
  private applyFont(): void {
    const steps = isPhone() ? PHONE_FONT_STEPS : FONT_STEPS;
    this.card.style.setProperty('--pcf', String(steps[letters()] ?? 1));
    this.fontButton.innerHTML = ['a', 'A', 'A'].map((t, i) => (i === letters() ? `<b>${t}</b>` : `<i>${t}</i>`)).join('');
  }

  /** GN-2d: the reward as a canvas (pixel art scaled by whole pixels). */
  private pileCanvas(gold: number, props: boolean, scale: number): HTMLCanvasElement {
    const pic = rewardPicture(gold, this.dark, props);
    const c = document.createElement('canvas');
    c.width = pic.width;
    c.height = pic.height;
    c.className = props ? 'pc-reward' : 'pc-pile';
    c.style.width = `${pic.width * scale}px`;
    c.style.height = `${pic.height * scale}px`;
    c.getContext('2d')?.putImageData(new ImageData(new Uint8ClampedArray(pic.rgba), pic.width, pic.height), 0, 0);
    return c;
  }

  /** GN-2d (your test 20 Dec): a tap on a job asks first: TAKE THIS JOB? with the pile of doubloons it pays. */
  private askJob(r: CardRow): void {
    this.askYes(tr('TAKE THIS JOB?'), [`${shown(r.label.replace(/^\d+\.\s*/, ''))}: ${shown(r.value)}`, ...(r.warn ? [shown(r.warn)] : [])], r.act, r.pay ?? 0);
  }

  /** The order goes out, and the card is painted again at once. */
  private act(id: string): void {
    this.hooks.act?.(id, this.index);
    this.lastKey = '';
    this.lastMade = -1e9;
    this.touch();
  }

  /** YES / NO over the card (its words come in the language of the player); `pay`: with the pile of doubloons. */
  private askYes(question: string, lines: readonly string[], act?: string, pay?: number): void {
    const box = document.createElement('div');
    box.className = 'pc-ask-box';
    const h = document.createElement('div');
    h.className = 'pc-ask-q';
    h.textContent = question;
    const what = lines.map((line, i) => {
      const el = document.createElement('div');
      el.className = i === 0 ? 'pc-ask-what' : 'pc-ask-what pc-ask-warn';
      el.textContent = line;
      return el;
    });
    const buttons = document.createElement('div');
    buttons.className = 'pc-ask-buttons';
    const yes = document.createElement('button');
    yes.className = 'pc-act';
    yes.textContent = tr('YES');
    const no = document.createElement('button');
    no.className = 'pc-act';
    no.textContent = tr('NO');
    yes.addEventListener('click', (e) => {
      e.stopPropagation();
      this.ask.style.display = 'none';
      if (act) this.act(act);
    });
    no.addEventListener('click', (e) => {
      e.stopPropagation();
      this.ask.style.display = 'none';
      this.touch();
    });
    buttons.append(yes, no);
    box.append(h, ...(pay !== undefined ? [this.pileCanvas(pay, true, window.innerHeight < 350 ? 2 : 3)] : []), ...what, buttons);
    this.ask.replaceChildren(box);
    this.ask.style.display = 'flex';
    this.touch();
  }

  /** GN-2d (your wish 20 Dec): the town gazette: a masthead and two columns, each with its heading. */
  private gazetteEl(g: Gazette): HTMLDivElement {
    const root = document.createElement('div');
    root.className = 'pc-gz';
    const mast = document.createElement('div');
    mast.className = 'pc-gz-mast';
    mast.textContent = shown(g.masthead);
    const date = document.createElement('div');
    date.className = 'pc-gz-date';
    date.textContent = shown(g.dateline);
    const cols = document.createElement('div');
    cols.className = 'pc-gz-cols';
    for (const c of g.columns) {
      const col = document.createElement('div');
      col.className = 'pc-gz-col';
      const head = document.createElement('div');
      head.className = 'pc-gz-head';
      head.textContent = shown(c.head);
      col.append(head);
      for (const it of c.items) {
        const p = document.createElement('p');
        const t = document.createElement('b');
        t.textContent = `${shown(it.title)}. `;
        p.append(t, document.createTextNode(gazetteLine(it.text)));
        col.append(p);
      }
      cols.append(col);
    }
    root.append(mast, date, cols);
    return root;
  }

  /** A MORE shadow shows that the list goes on below (a phone has no mouse wheel). */
  private markMore(): void {
    const b = this.body;
    this.wrap.classList.toggle('pc-more', b.scrollHeight - b.scrollTop - b.clientHeight > 4);
  }

  private paintPicture(view: CardView): void {
    const pic = portPicture({ name: view.title, nation: view.nation, size: this.hooks.size(this.index) });
    const ctx = this.picture.getContext('2d');
    const dark = view.dark ?? 0;
    if (ctx) ctx.putImageData(new ImageData(dark > 0.02 ? nightPicture(pic.rgba, dark) : new Uint8ClampedArray(pic.rgba), pic.width, pic.height), 0, 0);
    this.title.textContent = shown(view.title).toUpperCase();
    this.sub.textContent = shown(view.ownerName);
    this.caption.textContent = shown(view.caption);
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

  /**
   * UI-7 (your test 17 Dec): bigger letters. LIFE-1 (your wish 22 Dec): the card takes 90% of a computer screen and 95% of a phone's; the picture
   * grows by whole device pixels; on a phone the picture column is narrow (its caption goes) so the text gets the room, and the
   * text scrolls with a visible bar.
   */
  private fit(): void {
    this.look?.fit();
    const w = window.innerWidth;
    const h = window.innerHeight;
    const phone = isPhone();
    this.applyFont();
    const share = phone ? 0.98 : 0.96;
    const cardW = w * share;
    const cardH = h * share;
    this.card.style.width = `${Math.round(cardW)}px`;
    this.card.style.height = `${Math.round(cardH)}px`;
    const dpr = window.devicePixelRatio || 1;
    const maxW = cardW * (phone ? 0.25 : 0.32) - 24;
    const maxH = cardH - (phone ? 110 : 150);
    let k = 1;
    while (((k + 1) * PICTURE_W) / dpr <= maxW && ((k + 1) * PICTURE_H) / dpr <= maxH) k++;
    let picW = (k * PICTURE_W) / dpr;
    let picH = (k * PICTURE_H) / dpr;
    if (picW > maxW || picH > maxH) {
      const fit = Math.min(maxW / PICTURE_W, maxH / PICTURE_H);
      picW = PICTURE_W * fit;
      picH = PICTURE_H * fit;
    }
    this.picture.style.width = `${picW}px`;
    this.picture.style.height = `${picH}px`;
    this.left.style.flex = `0 0 ${Math.round(picW + 24)}px`;
    this.flag.style.width = `${12 * 3}px`;
    this.flag.style.height = `${8 * 3}px`;
    this.card.classList.toggle('pc-small', phone);
    this.card.classList.toggle('pc-big', !phone);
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

/** A pictogram of the game (view/boardingIcons.ts) as a canvas for the page; whole pixels. */
function iconCanvas(key: IconKey, scale: number): HTMLCanvasElement {
  const { w, h } = iconSize(key);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.className = 'pc-icon';
  c.style.width = `${w * scale}px`;
  c.style.height = `${h * scale}px`;
  const ctx = c.getContext('2d');
  const colours: Record<string, number> = { '#': ICON_COLOURS[key].base, a: ICON_COLOURS[key].accent, w: 0xffffff, b: 0xb07a45 };
  if (ctx) ICONS[key].forEach((row, y) => [...row].forEach((k, x) => {
    const colour = colours[k];
    if (colour === undefined) return;
    ctx.fillStyle = `#${colour.toString(16).padStart(6, '0')}`;
    ctx.fillRect(x, y, 1, 1);
  }));
  return c;
}

export { PORT_CARD_MS };

const CSS = `
.pc-root{position:fixed;inset:0;display:none;align-items:center;justify-content:center;z-index:1090;pointer-events:none;font-family:Silkscreen,monospace;}
.pc-card{position:relative;pointer-events:auto;display:flex;gap:12px;box-sizing:border-box;padding:14px 14px 18px;color:#2b1d10;
  background:linear-gradient(135deg,#6b4526,#4a2e18 55%,#5d3a1f);border:3px solid #2a190c;border-radius:4px;
  box-shadow:0 0 0 2px #c9a24a,0 0 0 4px #2a190c,0 10px 30px rgba(0,0,0,.55),inset 0 0 0 2px rgba(255,220,150,.18);}
.pc-x{position:absolute;right:-10px;top:-10px;width:40px;height:40px;font:bold 14px "Press Start 2P",monospace;color:#2a190c;background:linear-gradient(#e6c35c,#b8902f);border:2px solid #2a190c;border-radius:50%;cursor:pointer;z-index:3;padding:0;}
.pc-left{flex:0 0 36%;display:flex;flex-direction:column;align-items:center;gap:8px;min-width:0;}
.pc-frame{padding:5px;background:linear-gradient(135deg,#d6b45a,#8a6a24);border:2px solid #2a190c;box-shadow:inset 0 0 0 2px #5a4010;line-height:0;}
.pc-pic{image-rendering:pixelated;display:block;}
.pc-title{font:bold 20px "Press Start 2P",monospace;color:#ffe9b0;text-align:center;text-shadow:2px 2px 0 #2a190c;margin-top:4px;word-break:break-word;line-height:1.25;}
.pc-who{display:flex;align-items:center;gap:8px;color:#ecd9a8;font-size:16px;}
.pc-caption{color:#c9b27a;font-size:16px;text-align:center;line-height:1.35;padding:0 6px;font-style:italic;}
.pc-flag{image-rendering:pixelated;border:1px solid #2a190c;}
.pc-right{flex:1;min-width:0;display:flex;flex-direction:column;background:#ead8a6;background-image:radial-gradient(rgba(120,80,20,.12) 1px,transparent 1px),linear-gradient(#f0e2b6,#e2cd92);background-size:5px 5px,100% 100%;border:2px solid #2a190c;box-shadow:inset 0 0 14px rgba(110,70,20,.45);}
.pc-tabs{display:flex;flex-wrap:nowrap;overflow-x:auto;gap:4px;padding:8px 8px 0;border-bottom:3px solid #8a6a34;scrollbar-width:none;-webkit-overflow-scrolling:touch;}.pc-tabs::-webkit-scrollbar{display:none;}
.pc-tab{flex:0 0 auto;white-space:nowrap;font:16px Silkscreen,monospace;text-transform:uppercase;padding:8px 14px;color:#5a4020;background:#d9c286;border:2px solid #8a6a34;border-bottom:none;cursor:pointer;border-radius:3px 3px 0 0;}
.pc-tab.pc-door{background:linear-gradient(#e6c35c,#b8902f);color:#2a190c;border-color:#2a190c;font-weight:bold;}
.pc-tab.on{background:#f4e8c2;color:#2b1d10;font-weight:bold;position:relative;top:3px;}
.pc-wrap{position:relative;flex:1;min-height:0;display:flex;}
.pc-wrap.pc-more::after{content:"${tr('MORE')} \\25BC";position:absolute;left:0;right:16px;bottom:0;height:30px;display:flex;align-items:flex-end;justify-content:center;padding-bottom:2px;font:12px Silkscreen,monospace;color:#6a4a20;background:linear-gradient(rgba(234,216,166,0),#e2cd92 80%);pointer-events:none;}
.pc-body{flex:1;overflow-y:auto;padding:8px 12px;-webkit-overflow-scrolling:touch;scrollbar-width:auto;scrollbar-color:#8a6a34 #d9c286;}
.pc-body::-webkit-scrollbar{width:14px;}.pc-body::-webkit-scrollbar-track{background:#d9c286;border-left:2px solid #8a6a34;}.pc-body::-webkit-scrollbar-thumb{background:#8a6a34;border:2px solid #d9c286;border-radius:6px;}
.pc-row{display:flex;gap:12px;padding:7px 0;border-bottom:1px dotted rgba(90,60,20,.45);font-size:16px;line-height:1.35;}
.pc-label{flex:0 0 38%;color:#6a4a20;}
.pc-value{flex:1;color:#2b1d10;word-break:break-word;}
.pc-head{padding:10px 0 4px;border-bottom:2px solid #8a6a34;font-weight:bold;letter-spacing:1px;}.pc-head .pc-value{display:none;}.pc-head .pc-label{flex:1;color:#5a3a10;}
.pc-value.good{color:#2f6b2a;}.pc-value.bad{color:#a3261c;font-weight:bold;}.pc-value.warn{color:#9a6a10;}
.pc-actions{display:flex;gap:6px;padding:0 8px;border-top:2px solid #8a6a34;min-height:0;}.pc-actions:not(:empty){padding:6px 8px;}
.pc-act{font:16px Silkscreen,monospace;padding:8px 14px;background:#c9a24a;border:2px solid #2a190c;color:#2a190c;cursor:pointer;}
.pc-act:disabled{opacity:.45;cursor:default;}
.pc-time{position:absolute;left:14px;right:14px;bottom:5px;height:5px;background:rgba(0,0,0,.35);}
.pc-bar{height:100%;width:100%;background:#e6c35c;}
.pc-big .pc-row{font-size:20px;padding:9px 0;}.pc-big .pc-tab{font-size:19px;padding:10px 18px;}.pc-big .pc-title{font-size:24px;}.pc-big .pc-who{font-size:20px;}.pc-big .pc-caption{font-size:18px;}.pc-big .pc-head{font-size:20px;}
.pc-small{gap:8px;padding:10px 10px 14px;}
.pc-small .pc-title{font-size:14px;}.pc-small .pc-who{font-size:14px;}.pc-small .pc-caption{display:none;}
.pc-small .pc-tab{font-size:14px;padding:7px 10px;}.pc-small .pc-row{padding:6px 0;}.pc-small .pc-x{width:40px;height:40px;top:-4px;right:-6px;}.pc-small .pc-fs{top:-4px;}
.pc-toast{position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:1096;padding:8px 14px;font:16px Silkscreen,monospace;color:#ffe9b0;background:rgba(42,25,12,.88);border:2px solid #c9a24a;pointer-events:none;}
.pc-info{position:fixed;left:8px;top:38%;transform:translate(-50%,-50%);width:44px;height:44px;border-radius:50%;z-index:24;font:bold 20px "Press Start 2P",monospace;color:#2a190c;background:linear-gradient(#f0d070,#c19a38);border:3px solid #2a190c;box-shadow:0 2px 6px rgba(0,0,0,.5);cursor:pointer;padding:0;opacity:.82;}
.pc-fs{position:absolute;right:38px;top:-10px;height:32px;padding:0 8px;font:14px "Press Start 2P",monospace;color:#2a190c;background:linear-gradient(#e6c35c,#b8902f);border:2px solid #2a190c;border-radius:6px;cursor:pointer;z-index:3;display:flex;align-items:flex-end;gap:4px;}
.pc-fs i{font-style:normal;opacity:.45;}.pc-fs i:first-child,.pc-fs b:first-child{font-size:10px;}.pc-fs b:last-child,.pc-fs i:last-child{font-size:18px;}
.pc-fs b{text-decoration:underline;}
.pc-card .pc-row,.pc-card .pc-head{font-size:calc(16px * var(--pcf,1));}
.pc-big .pc-row,.pc-big .pc-head{font-size:calc(20px * var(--pcf,1));}
.pc-card .pc-tab{font-size:calc(16px * min(var(--pcf,1),1.35));}.pc-big .pc-tab{font-size:calc(19px * min(var(--pcf,1),1.35));}.pc-small .pc-tab{font-size:calc(14px * min(var(--pcf,1),1.2));}
.pc-big .pc-tabs{flex-wrap:wrap;}.pc-big .pc-tab.on{top:0;}
.pc-big .pc-title{font-size:calc(22px * min(var(--pcf,1),1.35));}.pc-big .pc-who{font-size:calc(19px * var(--pcf,1));}.pc-big .pc-caption{font-size:calc(17px * var(--pcf,1));}
.pc-big .pc-act{font-size:calc(17px * var(--pcf,1));}
.pc-job{cursor:pointer;}.pc-job:hover{background:rgba(201,162,74,.35);}.pc-job .pc-label{color:#3a2a10;font-weight:bold;}
.pc-board .pc-row{align-items:center;gap:20px;}.pc-board .pc-label{flex:1 1 auto;min-width:0;}.pc-board .pc-value{flex:0 0 auto;text-align:right;white-space:nowrap;font-weight:bold;}
.pc-pile{image-rendering:pixelated;vertical-align:middle;margin-right:8px;}
.pc-ask{position:absolute;inset:0;z-index:4;align-items:center;justify-content:center;background:rgba(20,10,4,.55);}
.pc-ask-box{display:flex;flex-direction:column;align-items:center;gap:10px;padding:16px 22px;background:#ead8a6;border:3px solid #2a190c;box-shadow:0 0 0 2px #c9a24a,0 8px 20px rgba(0,0,0,.5);max-width:80%;}
.pc-ask-q{font:16px "Press Start 2P",monospace;color:#2a190c;}
.pc-ask-what{font-size:calc(16px * var(--pcf,1));color:#3a2a10;text-align:center;}.pc-ask-warn{color:#a3261c;margin-top:4px;}.pc-label.bad{color:#a3261c;}
.pc-ask-buttons{display:flex;gap:16px;}
.pc-reward{image-rendering:pixelated;background:#5a3a1f;border:2px solid #2a190c;}
.pc-gz{font-family:Georgia,"Times New Roman",serif;color:#24170a;}
.pc-gz-mast{font:bold calc(22px * var(--pcf,1)) "Press Start 2P",monospace;text-align:center;letter-spacing:1px;border-bottom:3px double #5a3a10;padding:6px 0;}
.pc-gz-date{text-align:center;font-style:italic;font-size:calc(14px * var(--pcf,1));padding:4px 0 8px;border-bottom:1px solid #8a6a34;}
.pc-gz-cols{display:grid;grid-template-columns:1fr 1fr;gap:0;}
.pc-gz-col{padding:6px 12px;}.pc-gz-col+.pc-gz-col{border-left:1px solid #8a6a34;}
.pc-gz-head{font:bold calc(14px * var(--pcf,1)) Silkscreen,monospace;text-align:center;border-bottom:2px solid #5a3a10;margin-bottom:6px;padding-bottom:3px;}
.pc-gz p{margin:0 0 10px;font-size:calc(16px * var(--pcf,1));line-height:1.35;text-align:justify;}
.pc-gz p b{font-family:Silkscreen,monospace;font-weight:bold;}
.pc-icon{image-rendering:pixelated;display:block;}
.pc-look{position:fixed;inset:0;z-index:1095;display:none;background:#140c06;overflow:hidden;touch-action:none;}
.pc-look canvas{position:absolute;image-rendering:pixelated;touch-action:none;}
.pc-look .pc-x{top:max(8px,env(safe-area-inset-top));right:max(12px,env(safe-area-inset-right));width:48px;height:48px;}
.pc-touch .pc-pic{touch-action:none;cursor:pointer;}
.pc-touch .pc-x{width:48px;height:48px;font-size:18px;}.pc-touch .pc-fs{right:46px;height:40px;}
.pc-home .pc-fs{display:none;}
.pc-touch .pc-tabs{align-items:center;gap:12px;padding:6px 100px 6px 8px;}.pc-touch.pc-home .pc-tabs{padding-right:50px;}
.pc-back{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 14px;font:18px Silkscreen,monospace;color:#ffe9b0;background:#4a2e18;border:2px solid #c9a24a;cursor:pointer;}
.pc-page{font:22px Silkscreen,monospace;color:#2b1d10;}
.pc-line{flex:1;display:flex;align-items:center;gap:18px;min-height:44px;padding:0 6px;font:24px Silkscreen,monospace;color:#2b1d10;background:none;border:none;text-align:left;cursor:pointer;white-space:nowrap;}
.pc-line.bad{color:#a3261c;}.pc-line.good{color:#2f6b2a;}
.pc-guns{display:flex;align-items:center;gap:8px;font-size:18px;color:#5a4020;}
.pc-line b{margin-left:auto;width:32px;height:32px;line-height:28px;text-align:center;border:2px solid #2a190c;border-radius:50%;font:bold 16px/28px "Press Start 2P",monospace;color:#2a190c;background:linear-gradient(#f0d070,#c19a38);}
.pc-home .pc-body{overflow:hidden;padding:8px;display:flex;}
.pc-tiles{flex:1;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-template-rows:repeat(2,minmax(0,1fr));gap:8px;}
.pc-tiles.nine{grid-template-columns:repeat(5,minmax(0,1fr));}.pc-tiles.nine .pc-tile:nth-child(8){grid-column:span 2;}
.pc-tile{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:space-evenly;min-width:0;min-height:0;padding:4px 0;font:clamp(14px,2.35vw,26px) Silkscreen,monospace;color:#ffe9b0;background:#4a2e18;border:3px solid #c9a24a;cursor:pointer;}
.pc-iconbox{height:84px;display:flex;align-items:center;}.pc-small .pc-iconbox{height:48px;}
.pc-tile:active{background:#6b4526;}
.pc-tile.pale{color:#8a7448;background:#d3bf8c;border-color:#b39a62;}.pc-tile.pale .pc-icon{opacity:.35;}
.pc-tile i{position:absolute;top:4px;right:4px;min-width:26px;height:26px;padding:0 5px;box-sizing:border-box;font:normal 16px/24px Silkscreen,monospace;text-align:center;color:#fff;background:#b8281f;border:1px solid #fff;border-radius:13px;}
.pc-small .pc-gz p{font-size:calc(13px * var(--pcf,1));}.pc-small .pc-gz-mast{font-size:calc(14px * var(--pcf,1));}
`;
