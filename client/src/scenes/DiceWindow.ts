// FUN-1: the dice game "Liar" with the crew, a window over the whole screen. The ship sails on under it; an enemy in sight closes it (sim/dice.ts).
// The first page tells the rules (Solo waits); then three men with their cups, the last word in the middle, your dice and your word at the bottom.
import { shown } from '../view/lang';
import { DICE } from '../sim/dice';
import type { DiceBid, DiceGame } from '../sim/types';
import { RULES, bidWords, changeBid, diceView, readyBid } from '../view/dice';
import type { DiceView, SailorView } from '../view/dice';
import type { FaceKey } from '../view/crewPicture';
import { WindowKeys, button, dieEl, el, faceEl, keepTouches } from './crewDom';
import { LetterSize } from './letterGestures';

/** On a LAN the page with the rules closes by itself after this long without a touch. */
const LAN_SECONDS = 40;

export interface DiceHooks {
  game: () => DiceGame | undefined;
  /** Why no game can begin now ('': it can). */
  problem: () => string;
  start: () => void;
  bid: (b: DiceBid) => void;
  call: () => void;
  next: () => void;
  leave: () => void;
  /** Cups on wood. */
  knock: (loud: boolean) => void;
}

export class DiceWindow {
  private readonly root: HTMLDivElement;
  private readonly page: HTMLDivElement;
  private readonly ask: HTMLDivElement;
  private readonly clock: HTMLDivElement;
  private readonly letters: LetterSize;
  private readonly keys: WindowKeys;
  private readonly hooks: DiceHooks;
  private readonly faces = new Map<string, HTMLCanvasElement>();
  private open_ = false;
  private key = '';
  private word: DiceBid | null = null;
  private turnKey = '';
  private left = LAN_SECONDS;
  private hadGame = false;

  constructor(hooks: DiceHooks) {
    this.hooks = hooks;
    const css = document.createElement('style');
    css.textContent = CSS;
    document.head.appendChild(css);
    const root = el('div', 'di-root');
    root.innerHTML = '<div class="di-page"></div><div class="di-clock"></div><button class="di-fs" aria-label="text size"></button><button class="di-x" aria-label="close">X</button><div class="di-ask"></div>';
    this.root = root;
    this.page = root.querySelector('.di-page') as HTMLDivElement;
    this.ask = root.querySelector('.di-ask') as HTMLDivElement;
    this.clock = root.querySelector('.di-clock') as HTMLDivElement;
    (root.querySelector('.di-x') as HTMLButtonElement).addEventListener('click', () => this.back());
    keepTouches(root, () => (this.left = LAN_SECONDS));
    this.letters = new LetterSize(root.querySelector('.di-fs') as HTMLButtonElement, root, this.page, (size) => {
      root.classList.toggle('di-s0', size === 0);
      root.classList.toggle('di-s2', size === 2);
    });
    this.keys = new WindowKeys((k) => this.press(k));
    document.body.appendChild(root);
  }

  isOpen(): boolean {
    return this.open_;
  }

  /** A game goes on (then the sea does too); false: the rules, or the end of a game. */
  playing(): boolean {
    const g = this.open_ ? this.hooks.game() : undefined;
    return !!g && g.phase !== 'over';
  }

  open(): void {
    this.open_ = true;
    this.key = '';
    this.turnKey = '';
    this.left = LAN_SECONDS;
    this.hadGame = this.hooks.game() !== undefined;
    this.ask.style.display = 'none';
    this.root.style.display = 'flex';
    this.page.scrollTop = 0;
    this.keys.hold(true);
    this.update(0, false);
  }

  close(): void {
    if (!this.open_) return;
    this.open_ = false;
    this.root.style.display = 'none';
    this.keys.hold(false);
  }

  /** ESC or the X: with gold on the table he is asked first. */
  back(): void {
    if (this.ask.style.display === 'flex') return void (this.ask.style.display = 'none');
    if (!this.playing()) return this.leave();
    const box = el('div', 'di-box');
    const row = el('div', 'di-row');
    row.append(button('di-act', 'GET UP', () => this.leave()), button('di-act', 'PLAY ON', () => (this.ask.style.display = 'none')));
    box.append(el('div', 'di-q', 'GET UP FROM THE GAME?'), el('p', '', `YOUR ${DICE.stake} GOLD STAYS ON THE TABLE`), row);
    this.ask.replaceChildren(box);
    this.ask.style.display = 'flex';
  }

  /** Every frame. */
  update(seconds: number, lan: boolean): void {
    if (!this.open_) return;
    const g = this.hooks.game();
    if (!g && this.hadGame) return this.close(); // SAIL! (the scene tells why)
    this.hadGame = g !== undefined;
    if (!g && lan && (this.left -= seconds) <= 0) return this.close();
    this.clock.textContent = shown(g ? '' : lan ? `${Math.ceil(this.left)} S` : 'PAUSED');
    if (!g) return this.paintRules();
    const turn = `${g.round}|${g.phase}|${g.turn}|${g.bid?.count ?? 0}|${g.bid?.face ?? 0}`;
    if (turn !== this.turnKey) {
      const before = this.turnKey;
      this.turnKey = turn;
      this.word = g.phase === 'bid' && g.turn === 0 ? readyBid(g) : null;
      if (g.phase === 'show') this.hooks.knock(true);
      else if (g.phase === 'bid' && !g.bid && before !== '') this.hooks.knock(false);
    }
    const key = `${turn}|${this.word?.count ?? 0}|${this.word?.face ?? 0}|${g.seats.map((s) => s.dice.length).join()}`;
    if (key === this.key) return;
    this.key = key;
    this.paintGame(g, diceView(g));
  }

  destroy(): void {
    this.keys.hold(false);
    this.letters.stop();
    this.root.remove();
  }

  private leave(): void {
    if (this.hooks.game()) this.hooks.leave();
    this.close();
  }

  private press(k: string): void {
    this.left = LAN_SECONDS;
    if (k === 'Escape') return this.back();
    if (this.ask.style.display === 'flex') return;
    const g = this.hooks.game();
    const go = k === 'Enter' || k === ' ';
    if (!g || g.phase === 'over') {
      if (go && this.hooks.problem() === '') this.hooks.start();
    } else if (g.phase === 'show') {
      if (go) this.hooks.next();
    } else if (g.turn === 0) {
      if (k === 'ArrowLeft') this.change('less');
      else if (k === 'ArrowRight') this.change('more');
      else if (k === 'ArrowUp') this.change('face');
      else if (k === 'ArrowDown') this.change('faceBack');
      else if (go) this.say();
      else if (k.toLowerCase() === 'l' && g.bid) this.hooks.call();
    }
  }

  private change(what: 'less' | 'more' | 'face' | 'faceBack'): void {
    const g = this.hooks.game();
    if (g && this.word) this.word = changeBid(g, this.word, what);
  }

  private say(): void {
    if (this.word) this.hooks.bid(this.word);
  }

  private face(key: string): HTMLCanvasElement {
    let c = this.faces.get(key);
    if (!c) this.faces.set(key, (c = faceEl(key as FaceKey, 'di-face')));
    return c;
  }

  private head(line: string): HTMLDivElement {
    const h = el('div', 'di-head');
    h.append(el('h1', '', 'LIAR: DICE WITH THE CREW'), el('div', 'di-line', line));
    return h;
  }

  private paintRules(): void {
    const problem = this.hooks.problem();
    const key = `rules|${problem}`;
    if (key === this.key) return;
    this.key = key;
    const men = el('div', 'di-men');
    for (const k of ['jack', 'tom', 'pierre']) men.append(this.face(k));
    const list = el('ol', 'di-rules');
    list.append(...RULES.map((r) => el('li', '', r)));
    const sheet = el('div', 'di-sheet');
    sheet.append(men, list);
    const row = el('div', 'di-row');
    row.append(button('di-act di-big', `SIT DOWN: ${DICE.stake} GOLD`, () => this.hooks.start(), problem === ''));
    if (problem !== '') row.append(el('span', 'di-why', problem));
    this.page.replaceChildren(this.head('OLD TOM, ONE-EYED PIERRE AND JACK THE BOY HAVE A FREE HOUR'), sheet, row);
  }

  private sailor(s: SailorView): HTMLDivElement {
    const card = el('div', `di-man${s.thinks ? ' thinks' : ''}${s.out ? ' out' : ''}`);
    const text = el('div', 'di-mantext');
    text.append(el('b', '', s.name), el('span', 'di-nature', s.nature));
    if (s.dice.length > 0) {
      const dice = el('div', 'di-dice small');
      dice.append(...s.dice.map((d) => dieEl(d.face, d.counts ? 'counts' : 'dull')));
      text.append(dice);
    } else if (!s.out) text.append(el('div', 'di-cup'));
    text.append(el('span', 'di-left', s.left));
    card.append(this.face(s.key), text);
    if (s.said) card.append(el('div', 'di-said', s.said));
    return card;
  }

  private paintGame(g: DiceGame, v: DiceView): void {
    const men = el('div', 'di-table');
    men.append(...v.sailors.map((s) => this.sailor(s)));
    const speech = el('div', `di-speech${v.good === null ? '' : v.good ? ' good' : ' bad'}`);
    speech.append(el('b', '', v.speech), el('span', '', v.under));
    const low = el('div', 'di-low');
    const mine = el('div', 'di-mine');
    const dice = el('div', 'di-dice');
    dice.append(...v.mine.map((d) => dieEl(d.face, g.phase === 'show' ? (d.counts ? 'counts' : 'dull') : '')));
    if (g.phase === 'over') mine.append(el('span', '', `STAKE ${g.stake} GOLD`));
    else mine.append(el('span', '', 'YOUR DICE: ONLY YOU SEE THEM'), dice, el('span', 'di-gold', 'A ONE COUNTS AS ANY FACE'), el('span', 'di-help', v.help));
    low.append(mine);
    if (g.phase === 'bid') {
      const w = this.word;
      const word = el('div', `di-word${v.myTurn ? '' : ' wait'}`);
      const row = el('div', 'di-row');
      const less = button('di-step', '-', () => this.change('less'), v.myTurn && !!w && changeBid(g, w, 'less') !== w);
      const more = button('di-step', '+', () => this.change('more'), v.myTurn && !!w && changeBid(g, w, 'more') !== w);
      less.setAttribute('aria-label', 'fewer');
      more.setAttribute('aria-label', 'more');
      const face = button('di-step di-pick', '', () => this.change('face'), v.myTurn && !!w);
      face.setAttribute('aria-label', 'another face');
      face.append(dieEl(w?.face ?? 2));
      row.append(less, el('span', 'di-count', w ? String(w.count) : '-'), more, el('span', 'di-times', 'TIMES'), face);
      word.append(el('span', '', v.myTurn ? 'YOUR WORD (TAP THE DIE: ANOTHER FACE)' : 'WAIT FOR YOUR TURN'), row, button('di-act di-raise', w ? `SAY: ${bidWords(w)}` : v.myTurn ? 'NOTHING MORE CAN BE SAID' : 'SAY', () => this.say(), v.myTurn && !!w));
      low.append(word, button('di-act di-liar', 'LIAR!', () => this.hooks.call(), v.canCall));
    } else if (g.phase === 'show') low.append(button('di-act di-liar', 'NEXT ROUND', () => this.hooks.next()));
    else {
      const problem = this.hooks.problem();
      low.append(button('di-act di-liar', `AGAIN: ${g.stake} GOLD`, () => this.hooks.start(), problem === ''), button('di-act di-liar', 'GET UP', () => this.leave()));
      if (problem !== '') mine.append(el('span', 'di-why', problem));
    }
    this.page.replaceChildren(this.head('THE SHIP SAILS ON. AN ENEMY IN SIGHT ENDS THE GAME'), men, speech, low);
  }
}

const CSS = `
.di-root{position:fixed;inset:0;display:none;z-index:1100;--fr:22px;--fs:20px;--die:52px;box-sizing:border-box;color:#f3e2b4;font-family:Silkscreen,monospace;font-size:var(--fs);line-height:1.25;
  padding:calc(var(--fr) + env(safe-area-inset-top,0px)) calc(var(--fr) + env(safe-area-inset-right,0px)) calc(var(--fr) + env(safe-area-inset-bottom,0px)) calc(var(--fr) + env(safe-area-inset-left,0px));
  background:repeating-linear-gradient(0deg,rgba(0,0,0,0) 0 27px,rgba(20,9,3,.5) 27px 30px),linear-gradient(135deg,#6e4322,#55321a 45%,#63391d 70%,#432611);box-shadow:inset 0 0 0 4px #160b04,inset 0 0 0 7px #8a5c32,inset 0 0 0 10px #160b04;}
.di-page{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:14px;overflow-y:auto;touch-action:pan-y;}
.di-head{margin-right:140px;}.di-head h1{margin:0 0 6px;font:bold 1.15em/1.3 "Press Start 2P",monospace;color:#f0c750;}.di-line{font-size:.85em;}
.di-x{position:absolute;top:calc(var(--fr) + env(safe-area-inset-top,0px));right:calc(var(--fr) + env(safe-area-inset-right,0px));width:44px;height:44px;border:2px solid #160b04;border-radius:50%;font:bold 14px "Press Start 2P",monospace;color:#2a190c;background:linear-gradient(#e6c35c,#b8902f);cursor:pointer;padding:0;}
.di-fs{position:absolute;top:calc(var(--fr) + 2px + env(safe-area-inset-top,0px));right:calc(var(--fr) + env(safe-area-inset-right,0px) + 54px);width:70px;height:40px;border:2px solid #160b04;border-radius:3px;font:bold 11px "Press Start 2P",monospace;color:#2a190c;background:linear-gradient(#e6c35c,#b8902f);cursor:pointer;padding:0;}
.di-clock{position:absolute;right:calc(var(--fr) + env(safe-area-inset-right,0px));bottom:calc(var(--fr) - 6px);font-size:12px;}
.di-table{display:flex;gap:16px;flex:1 1 auto;min-height:0;}
.di-man{flex:1 1 0;min-width:0;position:relative;display:flex;gap:14px;align-items:center;padding:12px;color:#2b1d10;background:linear-gradient(#f0e2b6,#e2cd92);border:3px solid #160b04;box-shadow:inset 0 0 0 3px #c9a24a;box-sizing:border-box;}
.di-man.thinks{box-shadow:inset 0 0 0 3px #c9a24a,0 0 0 4px #ffdf6a;}.di-man.out{filter:grayscale(1) brightness(.7);}
.di-face{flex:0 0 auto;width:min(156px,44%);aspect-ratio:1;image-rendering:pixelated;border:2px solid #160b04;}
.di-mantext{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:4px;align-items:flex-start;}.di-mantext b{line-height:1.1;}
.di-nature{color:#7a5a34;font-size:.85em;}.di-left{font-size:.85em;}
.di-cup{width:78px;height:62px;margin:2px 0 4px;background:linear-gradient(90deg,#a9683a 0 14%,#8a4f28 14% 60%,#6d3b1c 60%);clip-path:polygon(14% 0,86% 0,100% 100%,0 100%);box-shadow:inset 0 -12px 0 -4px #40200e;}
.di-said{position:absolute;left:50%;bottom:-10px;transform:translateX(-50%);white-space:nowrap;font-size:.8em;padding:1px 10px;color:#fbeec4;background:#4a1512;border:2px solid #160b04;}
.di-speech{flex:0 0 auto;align-self:center;max-width:100%;box-sizing:border-box;margin-top:4px;text-align:center;padding:10px 24px;color:#2b1d10;background:#fbf1cf;border:3px solid #160b04;box-shadow:inset 0 0 0 3px #c9a24a;display:flex;flex-direction:column;gap:4px;}
.di-speech b{font-size:1.35em;color:#8a1f1a;}.di-speech span{font-size:.8em;color:#5a3a10;}.di-speech.good b{color:#2f6b2a;}
.di-low{flex:0 0 auto;display:flex;gap:22px;align-items:stretch;padding-bottom:4px;}
.di-mine{flex:1 1 0;min-width:0;display:flex;flex-direction:column;gap:6px;justify-content:center;font-size:.85em;}
.di-gold{color:#f0c750;}.di-help{color:#d9c08a;}
.di-dice{display:flex;gap:8px;min-height:var(--die);}.di-dice.small{--die:30px;gap:4px;flex-wrap:wrap;}
.cr-die{width:var(--die,40px);height:var(--die,40px);box-sizing:border-box;flex:0 0 auto;display:grid;grid-template-columns:repeat(3,1fr);grid-template-rows:repeat(3,1fr);padding:calc(var(--die,40px)*.12);background:#f3ead0;border:2px solid #160b04;box-shadow:inset -3px -3px 0 #cdbf98;}
.cr-die i{margin:12%;}.cr-die i.on{background:#22160d;}.cr-die i.on.red{background:#b3261e;}
.cr-die.counts{background:#ffe07a;box-shadow:0 0 0 3px #ffb52e;}.cr-die.dull{opacity:.5;}
.di-word{flex:0 0 auto;display:flex;flex-direction:column;gap:8px;justify-content:center;font-size:.85em;}.di-word.wait{opacity:.5;}
.di-row{display:flex;gap:10px;align-items:center;}
.di-step{width:54px;height:54px;font:bold 20px "Press Start 2P",monospace;color:#2a190c;background:linear-gradient(#e6c35c,#b8902f);border:3px solid #160b04;cursor:pointer;padding:0;display:flex;align-items:center;justify-content:center;}
.di-step:disabled{background:#9c8556;color:#6a5330;cursor:default;}.di-pick{width:64px;--die:42px;}
.di-count{min-width:66px;height:54px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font-size:1.7em;color:#2b1d10;background:#fbf1cf;border:3px solid #160b04;}
.di-act{font:bold 1em Silkscreen,monospace;min-height:50px;padding:6px 18px;color:#2a190c;background:linear-gradient(#e6c35c,#b8902f);border:3px solid #160b04;cursor:pointer;}
.di-act:disabled{background:#9c8556;color:#5f4a2a;cursor:default;}.di-act:hover:not(:disabled),.di-step:hover:not(:disabled){background:linear-gradient(#f4d67a,#cda23c);}
.di-raise{min-width:19em;}.di-liar{flex:0 0 auto;min-width:9em;font-size:1.2em;}.di-big{font-size:1.15em;}
.di-sheet{display:flex;gap:20px;align-items:center;padding:16px 20px;color:#2b1d10;background:linear-gradient(#f0e2b6,#e2cd92);border:3px solid #160b04;box-shadow:inset 0 0 0 3px #c9a24a;}
.di-men{flex:0 0 156px;display:flex;flex-direction:column;gap:8px;}.di-men .di-face{width:130px;}
.di-rules{margin:0;padding-left:1.6em;display:flex;flex-direction:column;gap:.55em;}.di-why{color:#ffb59a;}
.di-ask{position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(10,5,2,.65);}
.di-box{padding:18px;text-align:center;color:#2b1d10;background:#f0e2b6;border:3px solid #c9a24a;box-shadow:0 0 0 3px #160b04;max-width:90vw;box-sizing:border-box;}.di-box .di-row{justify-content:center;}.di-q{color:#8a2a1a;font-weight:bold;}
.di-root.di-s0{--fs:17px;}.di-root.di-s2{--fs:24px;}
@media (min-height:760px){.di-page{justify-content:space-between;}.di-table{flex:0 1 auto;}.di-man{flex-direction:column;padding:16px 16px 26px;text-align:center;}.di-face{width:min(208px,80%);}.di-mantext{align-items:center;min-height:118px;justify-content:center;}.di-sheet{flex:1 1 auto;}.di-men .di-face{width:156px;}.di-rules{gap:1em;}}
@media (max-height:520px){.di-root{--fr:12px;--fs:13px;--die:34px;}.di-root.di-s0{--fs:12px;}.di-root.di-s2{--fs:16px;}
.di-page{gap:7px;}.di-head h1{margin-bottom:2px;}.di-table{gap:10px;}.di-man{padding:7px;gap:8px;}.di-face{width:min(84px,42%);}.di-cup{width:44px;height:32px;margin:0;}.di-mantext{gap:1px;}
.di-said{bottom:-8px;}.di-speech{padding:5px 16px;gap:1px;margin-top:2px;}.di-low{gap:14px;}.di-mine{gap:3px;}.di-dice{gap:5px;}.di-dice.small{--die:20px;gap:3px;}
.di-word{gap:4px;}.di-row{gap:7px;}.di-step{width:44px;height:44px;}.di-count{height:44px;min-width:46px;}.di-pick{width:50px;--die:32px;}.di-act{min-height:44px;padding:4px 12px;}.di-raise{min-width:18em;}.di-liar{min-width:7em;}
.di-sheet{padding:8px 12px;gap:12px;}.di-men{flex-basis:66px;gap:4px;}.di-men .di-face{width:62px;}.di-rules{gap:.25em;}.di-clock{bottom:4px;}}
`;
