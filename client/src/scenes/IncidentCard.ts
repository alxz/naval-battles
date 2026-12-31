// FUN-1: the card of a small incident on board: a picture, a few words, two or three answers with what they bring (view/aboard.ts). In Solo and in
// a career the sea stands still under it. On a LAN it does not: a button knocks first, and the card covers only its own place.
import { shown } from '../view/lang';
import type { AskView } from '../view/aboard';
import { WindowKeys, button, el, faceEl, keepTouches } from './crewDom';
import { LetterSize } from './letterGestures';

/** The card comes by itself: a press that was meant for the sea must not answer it. */
const DEAF_MS = 600;

export interface IncidentHooks<K extends string> {
  answer: (answer: K) => void;
  shut: K; // what shutting the card means
}

/** `K`: the answers it can bring. ECO-1b: the plunder is shared on the same card. */
export class IncidentCard<K extends string> {
  private readonly root: HTMLDivElement;
  private readonly page: HTMLDivElement;
  private readonly clock: HTMLDivElement;
  private readonly knock: HTMLButtonElement;
  private readonly letters: LetterSize;
  private readonly keys: WindowKeys;
  private readonly hooks: IncidentHooks<K>;
  private opened = 0; // when (ms); 0: closed
  private key = '';
  private view: AskView<K> | null = null;

  constructor(hooks: IncidentHooks<K>) {
    this.hooks = hooks;
    const css = document.createElement('style');
    css.textContent = CSS;
    document.head.appendChild(css);
    const root = el('div', 'in-root');
    root.innerHTML = '<div class="in-card"><div class="in-page"></div><div class="in-clock"></div><button class="in-fs" aria-label="text size"></button><button class="in-x" aria-label="close">X</button></div>';
    this.root = root;
    this.page = root.querySelector('.in-page') as HTMLDivElement;
    this.clock = root.querySelector('.in-clock') as HTMLDivElement;
    (root.querySelector('.in-x') as HTMLButtonElement).addEventListener('click', () => this.give(this.hooks.shut));
    keepTouches(root.firstElementChild as HTMLElement, () => undefined);
    root.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.letters = new LetterSize(root.querySelector('.in-fs') as HTMLButtonElement, root.firstElementChild as HTMLElement, this.page, (size) => {
      root.classList.toggle('in-s0', size === 0);
      root.classList.toggle('in-s2', size === 2);
    });
    this.knock = button('in-knock', '', () => this.open());
    keepTouches(this.knock, () => undefined);
    document.body.append(root, this.knock);
    this.keys = new WindowKeys((k) => {
      if (k === 'Escape') this.give(this.hooks.shut);
      const a = this.view?.answers[Number(k) - 1];
      if (a?.on) this.give(a.key);
    });
  }

  isOpen(): boolean {
    return this.opened > 0;
  }

  /** Every frame. `view`: the incident that waits (null: none); `covered`: something else has the screen; `left`: seconds until it goes away (a LAN), else null. */
  update(view: AskView<K> | null, covered: boolean, left: number | null): void {
    this.view = view;
    if (!view || (covered && !this.isOpen())) {
      this.close();
      this.show(this.knock, false);
      return;
    }
    if (!this.isOpen()) {
      if (left === null) this.open();
      else this.knock.textContent = `${shown(view.title)} ${Math.ceil(left)}`;
    }
    this.show(this.knock, !this.isOpen());
    if (!this.isOpen()) return;
    this.root.classList.toggle('in-lan', left !== null);
    this.clock.textContent = shown(left === null ? 'PAUSED' : `${Math.ceil(left)} S`);
    const key = JSON.stringify(view);
    if (key === this.key) return;
    this.key = key;
    this.paint(view);
  }

  close(): void {
    if (!this.opened) return;
    this.opened = 0;
    this.key = '';
    this.root.style.display = 'none';
    this.keys.hold(false);
  }

  destroy(): void {
    this.keys.hold(false);
    this.letters.stop();
    this.root.remove();
    this.knock.remove();
  }

  private open(): void {
    this.opened = performance.now();
    this.root.style.display = 'flex';
    this.page.scrollTop = 0;
    this.keys.hold(true);
  }

  private give(answer: K): void {
    if (!this.opened || performance.now() - this.opened < DEAF_MS) return;
    this.close();
    this.hooks.answer(answer);
  }

  private show(e: HTMLElement, on: boolean): void {
    const d = on ? 'block' : 'none';
    if (e.style.display !== d) e.style.display = d;
  }

  private paint(v: AskView<K>): void {
    const words = el('div', 'in-words');
    words.append(el('p', '', v.story), el('p', 'in-speech', `"${shown(v.speech)}"`));
    const top = el('div', 'in-top');
    top.append(faceEl(v.face, 'in-face'), words);
    this.root.classList.toggle('in-four', v.answers.length > 3);
    this.page.replaceChildren(el('h1', 'in-title', v.title), top, ...v.answers.map((a) => {
      const b = button('in-answer', '', () => this.give(a.key), a.on);
      b.append(el('b', '', a.label), el('span', '', a.does));
      return b;
    }));
  }
}

const CSS = `
.in-root{position:fixed;inset:0;display:none;z-index:1090;align-items:center;justify-content:flex-end;padding:20px 40px;box-sizing:border-box;background:rgba(6,14,24,.35);--fs:20px;font-family:Silkscreen,monospace;font-size:var(--fs);line-height:1.3;color:#2b1d10;}
.in-root.in-lan{background:none;pointer-events:none;}
.in-card{pointer-events:auto;position:relative;width:min(680px,100%);max-height:100%;display:flex;box-sizing:border-box;border:3px solid #c9a24a;box-shadow:0 0 0 3px #160b04,0 0 0 13px #5a371d,0 0 0 16px #160b04;background:linear-gradient(#f0e2b6,#e2cd92);}
.in-page{flex:1 1 auto;min-width:0;overflow-y:auto;padding:18px 22px;display:flex;flex-direction:column;gap:12px;touch-action:pan-y;}
.in-title{margin:0 124px 2px 0;font:bold 1.1em/1.4 "Press Start 2P",monospace;color:#8a1f1a;}
.in-top{display:flex;gap:18px;align-items:center;}
.in-face{flex:0 0 208px;width:208px;height:208px;image-rendering:pixelated;box-shadow:0 0 0 3px #d2a63f;margin:3px;}
.in-words p{margin:0 0 .7em;}.in-speech{color:#6a2a1a;}
.in-answer{display:flex;flex-direction:column;gap:2px;width:100%;box-sizing:border-box;text-align:left;font:1em/1.25 Silkscreen,monospace;color:#2a190c;padding:9px 14px;min-height:56px;justify-content:center;background:linear-gradient(#e2b84a,#cf9f36);border:3px solid #160b04;border-radius:0;cursor:pointer;flex:0 0 auto;}
.in-answer:hover:not(:disabled),.in-answer:focus-visible{background:linear-gradient(#f2d06a,#dcae44);outline:none;}
.in-answer span{font-size:.82em;color:#2f4d16;}
.in-answer:disabled{background:#c3b48c;color:#6a5a40;cursor:default;}.in-answer:disabled span{color:#8a3a2a;}
.in-x{position:absolute;top:10px;right:10px;width:44px;height:44px;border:2px solid #160b04;border-radius:50%;font:bold 14px "Press Start 2P",monospace;color:#2a190c;background:linear-gradient(#e6c35c,#b8902f);cursor:pointer;padding:0;}
.in-fs{position:absolute;top:12px;right:62px;width:66px;height:40px;border:2px solid #160b04;border-radius:3px;font:bold 11px "Press Start 2P",monospace;color:#2a190c;background:linear-gradient(#e6c35c,#b8902f);cursor:pointer;padding:0;}
.in-clock{position:absolute;right:12px;top:58px;font-size:12px;color:#7a5a34;}
.in-knock{position:fixed;left:50%;top:calc(64px + env(safe-area-inset-top,0px));transform:translateX(-50%);display:none;z-index:30;font:bold 15px Silkscreen,monospace;min-height:44px;padding:6px 16px;color:#2a190c;background:linear-gradient(#f0d070,#c89a34);border:3px solid #160b04;cursor:pointer;animation:in-bob 1.2s steps(2) infinite;}
@keyframes in-bob{50%{margin-top:-4px;}}
.in-root.in-s0{--fs:16px;}.in-root.in-s2{--fs:26px;}
@media (max-width:1000px) and (min-height:521px){.in-root{justify-content:center;}}
@media (max-height:520px){.in-root{--fs:14px;justify-content:center;padding:14px calc(18px + env(safe-area-inset-right,0px)) 14px calc(18px + env(safe-area-inset-left,0px));}.in-root.in-s0{--fs:12px;}.in-root.in-s2{--fs:18px;}
.in-card{width:min(720px,100%);box-shadow:0 0 0 3px #160b04,0 0 0 8px #5a371d,0 0 0 10px #160b04;}
.in-page{display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto auto auto auto 1fr;column-gap:14px;row-gap:6px;padding:10px 14px;}
.in-title{grid-column:1/3;margin-bottom:4px;line-height:1.7;}
.in-top{grid-column:1;grid-row:2/6;flex-direction:column;align-items:flex-start;gap:6px;width:200px;}.in-face{flex-basis:104px;width:104px;height:104px;}
.in-words p{margin-bottom:.4em;line-height:1.15;}
.in-answer{grid-column:2;min-height:50px;padding:5px 10px;line-height:1.15;align-self:center;}
.in-title{margin-right:190px;}.in-x{width:40px;height:40px;top:6px;right:8px;}.in-fs{top:7px;right:54px;height:38px;}.in-clock{top:20px;right:130px;font-size:11px;}
.in-s2 .in-top{width:250px;}.in-s2 .in-face{flex-basis:72px;width:72px;height:72px;}
.in-four .in-page{grid-template-rows:auto repeat(4,max-content) 1fr;}.in-four .in-top{grid-row:2/7;align-self:start;}.in-four .in-answer{min-height:44px;height:auto;overflow:visible;}
.in-knock{top:calc(46px + env(safe-area-inset-top,0px));font-size:13px;}}
@media (max-height:340px){.in-four .in-speech{display:none;}.in-four .in-face{flex-basis:80px;width:80px;height:80px;}.in-four .in-top{width:150px;}}
`;
