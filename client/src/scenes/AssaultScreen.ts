// VB-1b: the battle for a village on the screen. Four moments: the secret deeds, the plan (men and means for three roads), the
// rounds (hear their shout, choose RUSH / VOLLEY / HOLD, READY) with the square and the strong house, and the end.
// The pure part (numbers, places) is view/assaultView.ts; the field is scenes/AssaultField.ts. It only sends commands.
// Keys: Enter = the big button, Esc = back / leave, R V H = the style.
import Phaser from 'phaser';
import type { AssaultMeans, CitadelChoice, SimEvent, VillageDeed, WaveStyle } from '../sim/types';
import {
  MEANS_WORDS, READY_SECONDS, ROAD_WORDS, assaultLayout, assaultResult, defaultParty, defaultSplit, fieldPoints, movedMen, nextMeans, stylesWithTerms,
} from '../view/assaultView';
import type { AssaultLayout, AssaultResult, AssaultView } from '../view/assaultView';
import { inside } from '../view/boardingLayout';
import type { Rect } from '../view/boardingLayout';
import { waveLine } from '../view/villageUi';
import { AssaultField } from './AssaultField';
import { BoardPainter, INK } from './BoardPainter';

export interface AssaultScreenHost {
  onAttack(men: number[], means: AssaultMeans[]): void;
  onRound(style: WaveStyle, help: boolean[], citadel?: CitadelChoice): void;
  onDeed(deed: VillageDeed, road?: number): void;
  onWithdraw(): void;
}

const DEPTH = 206;
const THINK_SECONDS = 2.5; // the defenders consider your terms
const NOTE_SECONDS = 6;
const HOLD_DELAY = 0.4;
const HOLD_EVERY = 0.1;
const STYLES: readonly WaveStyle[] = ['rush', 'volley', 'hold'];
const BEATS: Record<WaveStyle, string> = { rush: 'BEATS VOLLEY', volley: 'BEATS HOLD', hold: 'BEATS RUSH' };

interface Button {
  r: Rect;
  act: () => void;
  repeat?: boolean;
}

export class AssaultScreen {
  private readonly ui: BoardPainter;
  private readonly zone: Phaser.GameObjects.Zone;
  private width = 640;
  private height = 360;
  private readonly field: AssaultField;
  private lay: AssaultLayout = assaultLayout(640, 360);
  private view: AssaultView | null = null;
  private shown = false;
  private buttons: Button[] = [];
  private tab: 'deeds' | 'plan' = 'deeds';
  private bribing = false;
  private split = [0, 0, 0];
  private means: AssaultMeans[] = ['axes', 'axes', 'axes'];
  private style: WaveStyle = 'hold';
  private help = [true, true, true];
  private count = READY_SECONDS;
  private waiting = 0; // seconds: a command is on its way, no second press
  private note: { text: string; colour: string; left: number } | null = null;
  private losses: { x: number; y: number; text: string; colour: string; left: number }[] = [];
  private think = 0;
  private result: AssaultResult | null = null;
  private ending: Extract<SimEvent, { type: 'villageStormed' }> | null = null;
  private terms = false;
  private round = 0;
  private held: { b: Button; wait: number } | null = null;
  private readonly host: AssaultScreenHost;

  constructor(scene: Phaser.Scene, host: AssaultScreenHost) {
    this.host = host;
    this.field = new AssaultField(scene, DEPTH);
    this.ui = new BoardPainter(scene, DEPTH + 1);
    // The whole screen takes the presses, so nothing under it (buttons of the sea) hears them.
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 6);
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer) => this.press(p.x, p.y));
    scene.input.on('pointerup', () => (this.held = null));
  }

  isOpen(): boolean {
    return this.shown;
  }

  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.lay = assaultLayout(width, height);
    if (this.shown) this.cover();
  }

  private cover(): void {
    this.zone.setSize(this.width, this.height).setInteractive();
    this.zone.input?.hitArea.setTo(0, 0, this.width, this.height);
  }

  private open(view: AssaultView): void {
    this.shown = true;
    this.cover();
    this.view = view;
    this.tab = view.stage === 'fight' ? 'plan' : 'deeds';
    this.bribing = false;
    this.split = defaultSplit(defaultParty(view.them, view.canLand));
    this.means = ['axes', 'axes', 'axes'];
    this.style = 'hold';
    this.help = [true, true, true];
    this.count = READY_SECONDS;
    this.waiting = 0;
    this.note = null;
    this.losses = [];
    this.think = 0;
    this.result = null;
    this.ending = null;
    this.terms = false;
    this.round = view.round;
    this.held = null;
  }

  private close(): void {
    this.shown = false;
    this.zone.disableInteractive();
    this.view = null;
    this.result = null;
    this.ending = null;
    this.held = null;
    this.buttons = [];
    this.field.hide();
    this.ui.hide();
  }

  onEvent(e: SimEvent, myId: number): void {
    if (!this.shown || !('shipId' in e) || e.shipId !== myId) return;
    if (e.type === 'villageRound') {
      this.waiting = 0;
      this.count = READY_SECONDS;
      this.help = [true, true, true];
      this.terms = e.end === 'terms';
      this.showEnd();
      this.field.volley();
      const good = e.lostD >= e.lostA;
      this.note = { text: e.end === 'terms' ? 'THE DOOR OPENS: THEY LAY DOWN THE FLAG' : `${this.think > 0 ? 'THEY REFUSE!' : `ROUND ${e.round}:`} ${waveLine(e)}`, colour: good ? '#9be89a' : '#ff8a7a', left: NOTE_SECONDS };
      const f = this.lay.field;
      const y = Math.round(f.y + f.h * 0.5);
      this.losses = [];
      if (e.lostA > 0) this.losses.push({ x: Math.round(f.x + f.w * 0.35), y, text: `YOU -${e.lostA}`, colour: '#ff8a7a', left: 2.5 });
      if (e.lostD > 0) this.losses.push({ x: Math.round(f.x + f.w * 0.65), y, text: `THEY -${e.lostD}`, colour: '#9be89a', left: 2.5 });
    } else if (e.type === 'villageDeed') {
      this.waiting = 0;
      this.bribing = false;
      const words: Record<VillageDeed, string> = { spy: 'THE SPY IS BACK: YOU SEE THEIR WATCH', bribe: 'HALF THAT WATCH SLIPS AWAY', gate: 'THE GATE WILL STAND OPEN', buy: 'THEY TAKE YOUR GOLD AND LEAVE' };
      this.note = { text: e.ok ? words[e.deed] : 'CAUGHT! THE VILLAGE IS UP', colour: e.ok ? '#9be89a' : '#ff8a7a', left: NOTE_SECONDS };
    } else if (e.type === 'villageStormed') {
      this.ending = e;
      this.showEnd();
    } else if (e.type === 'villageWithdraw') this.close();
  }

  /** The end card (the last round and the end arrive in either order). */
  private showEnd(): void {
    if (this.ending) this.result = assaultResult(this.view?.name ?? 'THE VILLAGE', this.ending, this.terms);
  }

  /** Every frame. `view` null: the landing is over, or the village is yours now (the end card stays until CONTINUE). */
  update(view: AssaultView | null, seconds: number, lan: boolean): void {
    if (!view && !this.result) {
      if (this.shown) this.close();
      return;
    }
    if (view && !this.shown) this.open(view);
    if (view && !this.result) {
      if (view.round !== this.round || view.stage !== this.view?.stage) {
        this.round = view.round;
        this.waiting = 0;
      }
      this.view = view;
      this.fitPlan(view);
    }
    if (!this.shown || !this.view) return;
    this.waiting = Math.max(0, this.waiting - seconds);
    if (this.note && (this.note.left -= seconds) <= 0) this.note = null;
    for (const l of this.losses) l.left -= seconds;
    this.losses = this.losses.filter((l) => l.left > 0);
    this.think = Math.max(0, this.think - seconds);
    if (this.held && (this.held.wait -= seconds) <= 0) {
      this.held.wait = HOLD_EVERY;
      this.held.b.act();
    }
    // READY? counts down in a fight (not in the strong house: there you choose in your own time).
    if (!this.result && this.view.stage === 'fight' && this.view.phase !== 'citadel' && this.waiting <= 0 && this.think <= 0) {
      this.count -= seconds;
      if (this.count <= 0) this.go();
    }
    this.draw(seconds, lan);
  }

  /** The plan must fit the men and items there are. */
  private fitPlan(view: AssaultView): void {
    let room = view.canLand;
    this.split = this.split.map((n) => {
      const k = Math.min(n, room);
      room -= k;
      return k;
    });
  }

  key(k: 'enter' | 'esc' | 'left' | 'right' | 'left10' | 'right10' | 'rush' | 'volley' | 'hold'): void {
    const v = this.view;
    if (!this.shown || !v) return;
    if (this.result) {
      if (k === 'enter' || k === 'esc') this.close();
      return;
    }
    if (this.think > 0) return;
    if (k === 'rush' || k === 'volley' || k === 'hold') this.style = k;
    else if (k === 'enter') {
      if (v.stage === 'fight') this.go(v.phase === 'citadel' ? 'storm' : undefined);
      else if (this.tab === 'deeds') this.tab = 'plan';
      else this.attack();
    } else if (k === 'esc') {
      if (this.bribing) this.bribing = false;
      else if (v.stage === 'landed' && this.tab === 'plan') this.tab = 'deeds';
      else this.host.onWithdraw();
    }
  }

  private attack(): void {
    if (this.waiting > 0 || this.split.every((n) => n <= 0)) return;
    this.waiting = 1;
    this.count = READY_SECONDS;
    this.host.onAttack([...this.split], [...this.means]);
  }

  private go(citadel?: CitadelChoice): void {
    if (this.waiting > 0) return;
    this.waiting = 1;
    if (citadel === 'terms') this.think = THINK_SECONDS;
    this.host.onRound(this.style, [...this.help], citadel);
  }

  private press(x: number, y: number): void {
    if (!this.shown) return;
    for (const b of this.buttons) {
      if (!inside(b.r, x, y)) continue;
      b.act();
      if (b.repeat) this.held = { b, wait: HOLD_DELAY };
      return;
    }
  }

  // --- drawing ---

  private button(r: Rect, words: string, sub: string, fill: number, act: (() => void) | null, colour = '#ffffff', picked = false): void {
    const u = this.ui;
    u.plate(r, act ? fill : INK.dim, picked ? INK.green : INK.light, 1, picked ? 3 : 1);
    const c = act ? colour : '#9fb0c0';
    const two = sub !== '';
    u.text('main', words, r.x + r.w / 2, r.y + r.h / 2 - (two ? 9 : 4), c, 0.5, r.w - 4);
    if (two) u.text('small', sub, r.x + r.w / 2, r.y + r.h / 2 + 3, c, 0.5, r.w - 4);
    if (act) this.buttons.push({ r, act });
  }

  private bar(x: number, y: number, w: number, share: number, fill: number, fromRight: boolean): void {
    const g = this.ui.g;
    g.fillStyle(0x2b3b50, 1).fillRect(x, y, w, 7);
    const k = Math.round(w * Math.max(0, Math.min(1, share)));
    g.fillStyle(fill, 1).fillRect(fromRight ? x + w - k : x, y, k, 7);
  }

  private tag(c: { x: number; y: number }, words: string, fill: number, big: boolean): void {
    const w = Math.max(big ? 22 : 18, words.length * 8 + 6);
    const r = { x: Math.round(c.x - w / 2), y: c.y, w, h: big ? 15 : 13 };
    this.ui.plate(r, fill, INK.light);
    this.ui.text('main', words, c.x, r.y + (big ? 4 : 3), '#ffffff');
  }

  private title(v: AssaultView): string {
    if (v.stage === 'landed') return this.tab === 'deeds' ? (v.night ? 'THE NIGHT BEFORE' : 'BEFORE THE STORM') : 'PLAN THE STORM';
    return v.phase === 'citadel' ? 'LAST STAND' : v.phase === 'square' ? `THE SQUARE, ROUND ${v.round}` : `ROUND ${v.round}`;
  }

  private draw(seconds: number, lan: boolean): void {
    const v = this.view!;
    const l = this.lay;
    const u = this.ui;
    this.field.draw(l.field, v, this.split, seconds);
    this.buttons = [];
    u.begin();
    u.plate(l.header, INK.panel, INK.panel);
    u.plate(l.panel, INK.panel, INK.panel);
    // Header: you, the title, them.
    const hy = Math.round(l.header.h / 2) - 4;
    const barW = Math.round(l.header.w * 0.16);
    const you = v.stage === 'landed' ? this.split.reduce((n, m) => n + m, 0) : v.you;
    const mine = u.text('main', `YOU ${you}`, 6, hy, '#ff9a8a', 0);
    this.bar(6 + mine.width + 6, hy, barW, v.youSpirit, INK.mine, false);
    const theirs = u.text('main', `${v.enemy} ${v.exact ? '' : '~'}${v.them}`, l.header.w - 6, hy, '#a9c0ff', 1);
    this.bar(l.header.w - 6 - theirs.width - 6 - barW, hy, barW, v.themSpirit, INK.theirs, true);
    u.text('main', `${this.title(v)}${lan ? `  ${v.secondsLeft} S` : ''}`, l.header.w / 2, hy, '#ffe066', 0.5, l.header.w - 2 * (barW + 110));
    if (this.result && this.think <= 0) return this.drawResult();
    // Numbers on the field.
    const at = fieldPoints(l.field);
    const fighting = v.stage === 'fight';
    const yours = fighting ? v.yours : [...this.split, 0];
    yours.forEach((n, i) => {
      if (n > 0) this.tag({ x: at.yours[i]!.x, y: at.yours[i]!.y + (l.big ? 14 : 10) }, String(n), INK.red, l.big);
    });
    v.theirs.forEach((n, i) => {
      if (i === 3 && !(n && n > 0)) return;
      if (n === 0) return;
      this.tag({ x: at.theirs[i]!.x, y: at.theirs[i]!.y - (l.big ? 38 : 30) }, n === null ? '?' : `${v.exact ? '' : '~'}${n}`, INK.blue, l.big);
    });
    for (const k of this.losses) u.text('main', k.text, k.x, k.y - Math.round((2.5 - k.left) * 8), k.colour);
    // Their captain's shout; the last round in words.
    if (fighting && v.cry && v.phase !== 'citadel') {
      u.plate(l.cry, 0xffffff, 0x16202e, 1, 2);
      u.text('main', v.cry, l.cry.x + l.cry.w / 2, l.cry.y + l.cry.h / 2 - 4, '#16202e', 0.5, l.cry.w - 8);
    }
    if (this.note) {
      u.plate(l.line, INK.panel, INK.edge, 0.85);
      u.text('main', this.note.text, l.line.x + 6, l.line.y + l.line.h / 2 - 4, this.note.colour, 0, l.line.w - 10);
    }
    if (this.think > 0) {
      u.plate(l.panel, INK.panel, INK.gold);
      u.text('main', 'THEY CONSIDER YOUR TERMS...', l.panel.w / 2, l.panel.y + l.panel.h / 2 - 4, '#ffe066');
      u.end();
      return;
    }
    if (v.stage === 'landed') {
      this.button(l.leave, v.fee > 0 ? `LEAVE  -${v.fee} G` : 'LEAVE', '', INK.post, () => this.host.onWithdraw());
      if (this.tab === 'deeds') this.drawDeeds(v);
      else this.drawPlan(v);
    } else this.drawRound(v);
    u.end();
  }

  private drawDeeds(v: AssaultView): void {
    const l = this.lay;
    if (this.bribing) {
      ROAD_WORDS.forEach((w, i) => this.button(l.cards[i]!, `BRIBE ${w}`, 'HALF LEAVE', INK.post, () => this.send('bribe', i)));
      this.button(l.cards[3]!, 'BACK', '', INK.plate, () => (this.bribing = false));
    } else {
      v.deeds.forEach((d, i) =>
        this.button(l.cards[i]!, d.title, d.open ? `${d.price}  ${d.chance}` : d.why, INK.post, d.open ? () => (d.deed === 'bribe' ? (this.bribing = true) : this.send(d.deed)) : null),
      );
    }
    this.button(l.onward, 'PLAN >', 'THE STORM', INK.green, () => (this.tab = 'plan'));
  }

  private send(deed: VillageDeed, road?: number): void {
    if (this.waiting > 0) return;
    this.waiting = 0.5;
    this.host.onDeed(deed, road);
  }

  private drawPlan(v: AssaultView): void {
    const l = this.lay;
    const u = this.ui;
    l.roads.forEach((r, i) => {
      const move = (sign: 1 | -1) => () => (this.split = movedMen(this.split, i, sign, v.canLand));
      this.button(r.minus, '-', '', INK.gold, move(-1), '#14202e');
      this.button(r.plus, '+', '', INK.gold, move(1), '#14202e');
      for (const b of this.buttons.slice(-2)) b.repeat = true;
      u.plate(r.count, INK.red, INK.light);
      u.text('small', ROAD_WORDS[i]!, r.count.x + r.count.w / 2, r.count.y + 5, '#ffffff', 0.5, r.count.w - 4);
      u.text('big', String(this.split[i]), r.count.x + r.count.w / 2, r.count.y + r.count.h / 2 - 4, '#ffffff', 0.5, r.count.w - 4);
      const words = MEANS_WORDS[this.means[i]!].split(' ');
      this.button(r.means, words[0]!, words[1] ?? '', INK.post, v.items > 0 ? () => (this.means = nextMeans(this.means, i, v.items)) : null);
    });
    const used = this.means.filter((m) => m !== 'axes').length;
    u.plate({ x: Math.round(l.panel.w / 2) - 100, y: l.panel.y - 14, w: 200, h: 13 }, INK.panel, INK.edge, 0.9);
    u.text('small', `ITEMS LEFT ${Math.max(0, v.items - used)}   MEN ${this.split.reduce((s, n) => s + n, 0)} OF ${v.canLand}`, l.panel.w / 2, l.panel.y - 11, '#ffffff', 0.5);
    this.button(l.onward, 'START', '', INK.green, this.split.some((n) => n > 0) ? () => this.attack() : null);
  }

  private drawRound(v: AssaultView): void {
    const l = this.lay;
    const citadel = v.phase === 'citadel';
    const rects = citadel ? stylesWithTerms(l) : l.styles;
    STYLES.forEach((s, i) => this.button(rects[i]!, s.toUpperCase(), BEATS[s], this.style === s ? 0xffffff : INK.gold, () => (this.style = s), '#14202e', this.style === s));
    if (citadel) {
      this.button(l.terms, 'OFFER TERMS', v.offered ? 'REFUSED' : 'IF NOT, WE STORM', INK.post, v.offered ? null : () => this.go('terms'));
      this.button(l.ready, 'STORM', 'ONE LAST ROUND', INK.green, () => this.go('storm'));
    } else this.button(l.ready, 'READY?', `${Math.max(0, Math.ceil(this.count))} S`, INK.green, this.waiting > 0 ? null : () => this.go());
    if (v.phase === 'roads') {
      v.repelled.forEach((r, i) => {
        if (!r) return;
        this.button(l.helps[i]!, this.help[i] ? 'GO HELP' : 'TO THE BOATS', `${ROAD_WORDS[i]} IS THROWN BACK`, this.help[i] ? INK.deep : INK.post, () => (this.help[i] = !this.help[i]));
      });
    }
    if (!v.repelled[0]) this.button(l.leave, v.fee > 0 ? `LEAVE  -${v.fee} G` : 'LEAVE', '', INK.post, () => this.host.onWithdraw());
  }

  private drawResult(): void {
    const l = this.lay;
    const u = this.ui;
    const r = this.result!;
    const w = Math.min(l.field.w - 20, 360);
    const h = 40 + r.lines.length * 14 + 34;
    const box = { x: Math.round((l.field.w - w) / 2), y: Math.round(l.field.y + (l.field.h - h) / 2), w, h };
    u.plate(box, r.good ? 0x1f4a26 : 0x5a1f1a, INK.gold, 0.97, 2);
    u.text('big', r.title, box.x + w / 2, box.y + 10, '#ffe066', 0.5, w - 12);
    r.lines.forEach((line, i) => u.text('main', line, box.x + w / 2, box.y + 36 + i * 14, '#ffffff', 0.5, w - 12));
    this.button({ x: box.x + w / 2 - 70, y: box.y + h - 30, w: 140, h: 22 }, 'CONTINUE', '', INK.green, () => this.close());
    u.end();
  }
}
