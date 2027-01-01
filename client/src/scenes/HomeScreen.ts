// VB-1e: your own village, on the same field as the battle for it: your men stand on their posts and run when you post the guard
// anew. The garrison: - and + (hold: faster; right button: 10 men), or the slider. What you set is done at once.
// Keys: left / right = a man (Shift: 10), 0 = the elder decides, 1-5 = the guard, Enter or Esc = sail on. A tap on a post gathers the guard there.
import Phaser from 'phaser';
import type { SimEvent } from '../sim/types';
import { letters, setLetters } from '../view/letters';
import { TEXT_SIZE_LABELS, nextTextSize } from '../view/textSize';
import { tagPlaces } from '../view/assaultView';
import { inside, sliderKnobX, sliderValueAt } from '../view/boardingLayout';
import type { Rect } from '../view/boardingLayout';
import { ARMS_HELP, ARMS_ORDER, ARMS_WORDS, WATCH_ORDER, WATCH_WORDS } from '../view/defenceView';
import type { ArmsChoice, WatchChoice } from '../view/defenceView';
import { heldStep, homeFacts, homeLayout, posted, watchBars, watchOfRoad } from '../view/homeView';
import type { HomeLayout, HomeView } from '../view/homeView';
import type { AssaultField } from './AssaultField';
import { BoardPainter, INK } from './BoardPainter';
import { drawLand } from './landSigns';
import { LAND_GUARD } from '../view/villageScenery';

export interface HomeScreenHost {
  onCrew(ashore: number): void; // + men ashore, - men aboard
  onWatch(villageId: number, watch: WatchChoice): void;
  onArms(villageId: number, arms: ArmsChoice): void;
  onDone(): void;
}

const DEPTH = 207;
const QUIET_SECONDS = 0.45; // the men set off when the hand rests
const HOLD_DELAY = 0.4;
const HOLD_EVERY = 0.09;

export class HomeScreen {
  private readonly ui: BoardPainter;
  private readonly zone: Phaser.GameObjects.Zone;
  private readonly field: AssaultField;
  private readonly host: HomeScreenHost;
  private lay: HomeLayout = homeLayout(640, 360);
  private width = 640;
  private height = 360;
  private view: HomeView | null = null;
  private want = 0; // the garrison you set
  private quiet = 0; // seconds until it is sent
  private sent = -1; // the garrison asked for (until the world shows it)
  private sliding = false;
  private held: { sign: 1 | -1; wait: number; time: number } | null = null;
  private gold = 0;
  private placed = '';
  private readonly touch: boolean;

  constructor(scene: Phaser.Scene, field: AssaultField, touch: boolean, host: HomeScreenHost) {
    this.host = host;
    this.field = field;
    this.touch = touch;
    this.ui = new BoardPainter(scene, DEPTH);
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 5);
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer) => this.press(p.x, p.y, p.button === 2));
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => this.sliding && p.isDown && this.slide(p.x));
    scene.input.on('pointerup', () => {
      this.sliding = false;
      this.held = null;
    });
    scene.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      const watch = /^[0-5]$/.test(e.key) ? WATCH_ORDER[Number(e.key)] : undefined;
      if (this.view && watch) this.host.onWatch(this.view.villageId, watch);
    });
  }

  isOpen(): boolean {
    return this.view !== null;
  }

  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.lay = homeLayout(width, height);
    if (this.view) this.cover();
  }

  private cover(): void {
    this.zone.setSize(this.width, this.height).setInteractive();
    this.zone.input?.hitArea.setTo(0, 0, this.width, this.height);
  }

  onEvent(e: SimEvent, myId: number): void {
    if (!('shipId' in e) || e.shipId !== myId) return;
    if (e.type === 'villageLanded') this.gold = e.relation === 'own' ? e.gold : 0; // it comes before the screen opens
    if (e.type === 'villageStormed' && e.won) this.gold = e.gold;
  }

  private close(): void {
    this.view = null;
    this.held = null;
    this.sliding = false;
    this.gold = 0;
    this.zone.disableInteractive();
    this.ui.hide();
    this.field.hide();
  }

  /** Every frame; null: not at your village (or the end card of the battle still stands). */
  update(v: HomeView | null, seconds: number, lan: boolean): void {
    if (!v) {
      if (this.view) this.close();
      return;
    }
    if (!this.view) {
      this.cover();
      this.want = v.garrison;
      this.quiet = 0;
      this.sent = -1;
      this.placed = '';
      this.field.fight.settle(v.villageId, v.kind);
    }
    this.view = v;
    if (this.sent >= 0 && v.garrison === this.sent) this.sent = -1;
    if (this.held && (this.held.wait -= seconds) <= 0) {
      this.held.wait = HOLD_EVERY;
      this.move(this.held.sign * heldStep(this.held.time));
    }
    if (this.held) this.held.time += seconds;
    // Nothing pending: the slider follows the world (a new man, a full village).
    if (this.quiet <= 0 && !this.sliding && !this.held && this.sent < 0) this.want = v.garrison;
    this.want = Math.max(v.least, Math.min(this.want, v.most));
    if (this.quiet > 0 && !this.sliding && !this.held && (this.quiet -= seconds) <= 0) this.send();
    const key = [this.want, v.shares].join('|');
    if (key !== this.placed) {
      this.placed = key;
      this.field.fight.place([0, 0, 0, 0], [...posted(this.want, v.shares), 0], 'roads');
    }
    this.draw(v, seconds, lan);
  }

  private move(by: number): void {
    const v = this.view;
    if (!v) return;
    this.want = Math.max(v.least, Math.min(this.want + by, v.most));
    this.quiet = QUIET_SECONDS;
  }

  private slide(x: number): void {
    const v = this.view;
    if (!v) return;
    this.want = Math.max(v.least, Math.min(sliderValueAt(this.lay.bar, x, v.room), v.most));
    this.quiet = QUIET_SECONDS;
  }

  private send(): void {
    const v = this.view;
    this.quiet = 0;
    if (!v || this.want === v.garrison) return;
    this.sent = this.want;
    this.host.onCrew(this.want - v.garrison);
  }

  key(k: string): void {
    if (k === 'left' || k === 'left10') this.move(k === 'left' ? -1 : -10);
    else if (k === 'right' || k === 'right10') this.move(k === 'right' ? 1 : 10);
    else if (k === 'enter' || k === 'esc') this.done();
  }

  private done(): void {
    this.send();
    this.host.onDone();
  }

  private press(x: number, y: number, right: boolean): void {
    const v = this.view;
    if (!v) return;
    const l = this.lay;
    if (inside(l.letters, x, y)) return setLetters(nextTextSize(letters())); // UI-11
    if (inside(l.done, x, y)) return this.done();
    if (inside(l.minus, x, y) || inside(l.plus, x, y)) {
      const sign = inside(l.plus, x, y) ? 1 : -1;
      this.move(sign * (right ? 10 : 1));
      if (!right) this.held = { sign, wait: HOLD_DELAY, time: 0 };
      return;
    }
    if (inside(l.slide, x, y)) {
      this.sliding = true;
      return this.slide(x);
    }
    const guard = l.guards.findIndex((r) => inside(r, x, y));
    if (guard >= 0) return this.host.onWatch(v.villageId, WATCH_ORDER[guard]!);
    const arms = l.arms.findIndex((r) => inside(r, x, y));
    if (arms >= 0) return this.host.onArms(v.villageId, ARMS_ORDER[arms]!);
    if (!inside(l.field, x, y) || inside(l.armsPlate, x, y)) return;
    // A tap on a post: the guard gathers there.
    [121, 320, 517].forEach((px, road) => {
      const c = this.field.toScreen({ x: px, y: 155 });
      if (v.land.sides[road] !== 'rock' && Math.abs(x - c.x) < 48 && Math.abs(y - c.y) < 42) this.host.onWatch(v.villageId, watchOfRoad(road));
    });
  }

  // --- drawing ---

  private draw(v: HomeView, seconds: number, lan: boolean): void {
    const l = this.lay;
    const u = this.ui;
    this.field.closer = false; // (nothing to look at closer here: MOB-3b)
    this.field.draw(l.field, { ...v, fireAt: -1, smoke: null, torches: false, grape: false, gun: -1 }, 'all', v.mine, seconds);
    this.field.takeSounds();
    u.begin();
    u.plate(l.header, INK.panel, INK.panel);
    u.plate(l.panel, INK.panel, INK.panel);
    const hy = Math.round(l.header.h / 2) - 4;
    const name = u.text('main', v.name, 6, hy, '#ffe066', 0);
    u.text('main', v.captain ? `VILLAGE OF ${v.captain}` : 'YOUR VILLAGE', 6 + name.width + 12, hy, '#9be89a', 0);
    u.text('main', `${lan ? `${v.secondsLeft} S   ` : ''}SHIP ${v.aboard + v.garrison - this.want} MEN`, l.header.w - 6, hy, '#ffffff', 1);
    // What the village gives, in the corner of the picture.
    const facts = v.captain ? [`CAPTAIN ${v.captain} COMMANDS HERE`, 'YOU MAY ADD MEN TO HIS GUARD', 'THE CHEST IS HIS'] : homeFacts(v, this.gold);
    const fw = 156;
    u.plate({ x: 5, y: l.field.y + 4, w: fw, h: facts.length * 12 + 6 }, INK.panel, INK.edge, 0.82);
    facts.forEach((t, i) => u.text('small', t, 11, l.field.y + 9 + i * 12, i === 0 && this.gold > 0 ? '#ffe066' : '#ffffff', 0, fw - 10));
    if (l.field.h >= 150) drawLand(u, (p) => this.field.toScreen(p), l.field, v.land, LAND_GUARD); // (a very low picture: they would lie on the facts and the arms)
    // The men on their posts.
    const at = tagPlaces('all', v.kind, false).theirs;
    posted(this.want, v.shares).forEach((n, i) => {
      if (v.land.sides[i] === 'rock') return;
      const c = this.field.toScreen(at[i]!);
      const w = l.big ? 26 : 22;
      u.plate({ x: Math.round(c.x - w / 2), y: c.y, w, h: 14 }, INK.red, INK.light);
      u.text('main', String(n), c.x, c.y + 3, '#ffffff');
    });
    if (!this.touch && l.big) {
      const hint = 'LEFT / RIGHT: MEN   0-5: GUARD   ENTER: SAIL ON';
      u.plate({ x: Math.round(l.field.w / 2) - 150, y: l.panel.y - 16, w: 300, h: 13 }, INK.panel, INK.edge, 0.8);
      u.text('small', hint, l.field.w / 2, l.panel.y - 13, '#c5d2de', 0.5, 292);
    }
    this.drawGarrison(v);
    WATCH_ORDER.forEach((w, i) => this.drawGuard(l.guards[i]!, w, w === v.watch));
    // What the guard takes.
    u.plate(l.armsPlate, INK.panel, INK.edge, 0.86);
    u.text('small', `ARMS: ${ARMS_HELP[v.arms]}`, l.armsPlate.x + l.armsPlate.w / 2, l.armsPlate.y + 4, '#ffffff', 0.5, l.armsPlate.w - 8);
    ARMS_ORDER.forEach((a, i) => {
      const r = l.arms[i]!;
      const on = v.arms === a;
      u.plate(r, on ? 0xffffff : INK.gold, on ? INK.green : INK.light, 1, on ? 3 : 1);
      u.text('main', ARMS_WORDS[a], r.x + r.w / 2, r.y + r.h / 2 - 4, INK.dark, 0.5, r.w - 4);
    });
    u.plate(l.letters, INK.panel, INK.edge, 0.85);
    u.text('main', TEXT_SIZE_LABELS[letters()], l.letters.x + l.letters.w / 2, l.letters.y + 6, '#ffe066');
    u.plate(l.done, INK.green, INK.light);
    u.text('big', ['SAIL ON', 'SAIL'], l.done.x + l.done.w / 2, l.done.y + l.done.h / 2 - 8, '#ffffff', 0.5, l.done.w - 6);
    u.end();
  }

  private drawGarrison(v: HomeView): void {
    const l = this.lay;
    const u = this.ui;
    const step = (r: Rect, sign: string, on: boolean): void => {
      u.plate(r, on ? INK.gold : INK.dim, INK.light);
      u.text('big', sign, r.x + r.w / 2 + 1, r.y + r.h / 2 - 8, on ? INK.dark : '#9fb0c0');
    };
    step(l.minus, '-', this.want > v.least);
    step(l.plus, '+', this.want < v.most);
    u.plate(l.slide, INK.plate, INK.edge);
    const b = l.bar;
    u.text('main', [`GARRISON ${this.want} OF ${v.room}`, `GARRISON ${this.want}`], l.slide.x + l.slide.w / 2, l.slide.y + 5, '#ffffff', 0.5, l.slide.w - 8);
    const d = this.want - v.garrison;
    const what = d > 0 ? [`${d} MORE GO ASHORE`, `+${d} ASHORE`] : d < 0 ? [`${-d} BACK TO THE SHIP`, `${-d} TO THE SHIP`] : v.takeRoom > 0 ? [`THE SHIP HAS ROOM FOR ${v.takeRoom}`, `SHIP: ROOM FOR ${v.takeRoom}`] : ['THE SHIP IS FULL'];
    u.text('small', what, l.slide.x + l.slide.w / 2, l.slide.y + l.slide.h - 12, d === 0 ? '#c5d2de' : '#ffe066', 0.5, l.slide.w - 8);
    // The part you can choose is bright, the rest of the bar dark.
    const g = u.g;
    g.fillStyle(0x2b3b50, 1).fillRect(b.x, b.y, b.w, b.h);
    const from = sliderKnobX(b, v.least, v.room);
    const to = sliderKnobX(b, v.most, v.room);
    const knob = sliderKnobX(b, this.want, v.room);
    g.fillStyle(0x4d6a8a, 1).fillRect(from, b.y, Math.max(1, to - from), b.h);
    g.fillStyle(INK.mine, 1).fillRect(b.x, b.y, knob - b.x, b.h);
    g.fillStyle(0x16202e, 1).fillRect(knob - 5, b.y - 4, 10, b.h + 8);
    g.fillStyle(0xffffff, 1).fillRect(knob - 4, b.y - 3, 8, b.h + 6);
    g.fillStyle(0x8a98a8, 1).fillRect(knob - 1, b.y, 2, b.h);
  }

  /** A guard: three bars (left, gate, right) and its word. */
  private drawGuard(r: Rect, w: WatchChoice, on: boolean): void {
    const u = this.ui;
    u.plate(r, on ? 0xffffff : INK.gold, on ? INK.green : INK.light, 1, on ? 3 : 1);
    const high = r.h - 24;
    if (w === 'auto') u.icon('man', r.x + r.w / 2, r.y + 6 + high / 2, 2);
    else watchBars(w, this.view?.land.sides).forEach((k, i) => {
      const h = Math.max(3, Math.round(high * k));
      u.g.fillStyle(k === 1 ? 0xb8281f : 0x5b6a7a, 1).fillRect(Math.round(r.x + r.w / 2) - 12 + i * 9, r.y + 6 + high - h, 6, h);
    });
    u.text('main', WATCH_WORDS[w], r.x + r.w / 2, r.y + r.h - 13, INK.dark, 0.5, r.w - 5);
  }
}
