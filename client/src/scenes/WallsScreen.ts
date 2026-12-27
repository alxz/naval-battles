// LAN-4: the captain commands the defence of his village himself: the same battlefield as for those who storm it, seen from the other side.
// Before the fight he posts his men on the three roads and gives them arms; then an order for every round (it stays secret till both are ready);
// in the strong house he answers the terms. The pure part is view/wallsView.ts. It only sends commands. Keys: R V H = the order, Esc = back.
import type Phaser from 'phaser';
import type { SimEvent, VillageTrick, WaveStyle } from '../sim/types';
import { letters, setLetters } from '../view/letters';
import { TEXT_SIZE_LABELS, nextTextSize } from '../view/textSize';
import { gunNews, tagPlaces } from '../view/assaultView';
import type { AssaultResult, FieldShot } from '../view/assaultView';
import { FIGHT_T } from '../view/assaultFight';
import type { IconKey } from '../view/boardingIcons';
import { inside } from '../view/boardingLayout';
import type { Rect } from '../view/boardingLayout';
import { ARMS_HELP, ARMS_ORDER, ARMS_WORDS } from '../view/defenceView';
import type { ArmsChoice } from '../view/defenceView';
import { styleVerdict } from '../view/villageUi';
import { drawOrderCard } from './orderCard';
import { ASSAULT } from '../sim/assault';
import { peopleNews, spyWatchWords, trickButtons, type SpyWatch } from '../view/spyView';
import { TRICK_WORDS, movedPost, trickHelp, trickRow, wallsLayout, wallsResult } from '../view/wallsView';
import type { WallsLayout, WallsView } from '../view/wallsView';
import type { AssaultField } from './AssaultField';
import { BoardPainter, INK } from './BoardPainter';
import { drawCliff, drawGateGun, drawLand } from './landSigns';
import { LAND_GUARD } from '../view/villageScenery';
import { foodWords, reliefNews, reliefWords } from '../view/siegeView';
import type { SoundKey } from './Sounds';

export interface WallsScreenHost {
  onCommand(villageId: number, on: boolean): void;
  onPosts(villageId: number, men: number[]): void;
  onHelp(villageId: number, men: number): void;
  onSortie(villageId: number): void; // VB-2e
  onSpies(villageId: number): void; // VB-2f
  onDefend(villageId: number, style: WaveStyle): void;
  onArms(villageId: number, arms: ArmsChoice): void;
  onAnswer(villageId: number, accept: boolean): void;
  onTrick(villageId: number, trick: VillageTrick): void;
  sfx(key: SoundKey, loudness: number, pan: number): void;
}

const DEPTH = 206;
const HOLD_DELAY = 0.4;
const HOLD_EVERY = 0.1;
const HELP_STEP = 5; // men a press brings from the ship
const SEND_AFTER = 0.25; // the posts go out when the finger rests
const STYLES: readonly WaveStyle[] = ['rush', 'volley', 'hold'];
const STYLE_ICONS: Record<WaveStyle, IconKey> = { rush: 'swords', volley: 'volley', hold: 'shield' };
const BEATS: Record<WaveStyle, string> = { rush: 'BEATS VOLLEY', volley: 'BEATS HOLD', hold: 'BEATS RUSH' };
const ROADS = ['LEFT', 'CENTRE', 'RIGHT'] as const;
type RoundEvent = Extract<SimEvent, { type: 'villageRound' }>;

export class WallsScreen {
  private readonly ui: BoardPainter;
  private readonly zone: Phaser.GameObjects.Zone;
  private readonly field: AssaultField;
  private readonly host: WallsScreenHost;
  private width = 640;
  private height = 360;
  private lay: WallsLayout = wallsLayout(640, 360);
  private view: WallsView | null = null;
  private shown = false;
  private split = [0, 0, 0];
  private sendIn = -1;
  private order: WaveStyle | null = null; // what you told them for this round
  private fought: RoundEvent | null = null;
  private showing: RoundEvent | null = null;
  private result: AssaultResult | null = null;
  private answered = false;
  private placed = '';
  private buttons: { r: Rect; act: () => void; repeat?: boolean }[] = [];
  private trick: VillageTrick = 'none'; // VB-2c: what you prepared
  private spies: SpyWatch = 'off'; // VB-2f: told by an event, to you alone
  private spiesAt = '';
  private news = ''; // VB-2b: what came out of the forest
  private held: { act: () => void; wait: number } | null = null;

  private readonly touch: boolean;
  private downAt: { x: number; y: number } | null = null;

  constructor(scene: Phaser.Scene, field: AssaultField, host: WallsScreenHost, touch: boolean) {
    this.touch = touch;
    this.host = host;
    this.field = field;
    this.ui = new BoardPainter(scene, DEPTH + 1);
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 6);
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer) => (touch ? this.fingerDown(p.x, p.y) : this.press(p.x, p.y)));
    scene.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      this.held = null;
      if (touch) this.fingerUp(p.x, p.y);
    });
  }

  isOpen(): boolean {
    return this.shown;
  }

  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.lay = wallsLayout(width, height);
    if (this.shown) this.cover();
  }

  private cover(): void {
    this.zone.setSize(this.width, this.height).setInteractive();
    this.zone.input?.hitArea.setTo(0, 0, this.width, this.height);
  }

  private open(v: WallsView): void {
    this.shown = true;
    this.cover();
    this.view = v;
    this.split = [...v.usual];
    this.sendIn = 0; // the attacker's battle starts with what you see here
    this.order = null;
    this.fought = null;
    this.showing = null;
    this.result = null;
    this.answered = false;
    this.news = '';
    this.trick = 'none';
    const at = `${v.villageId}|${v.attackerId}`;
    if (at !== this.spiesAt) this.spies = 'off';
    this.spiesAt = at;
    this.placed = '';
    this.held = null;
    this.field.fight.reset(v.kind, v.villageId);
  }

  close(): void {
    if (!this.shown) return;
    this.shown = false;
    this.zone.disableInteractive();
    this.view = null;
    this.result = null;
    this.held = null;
    this.buttons = [];
    this.field.hide();
    this.ui.hide();
  }

  onEvent(e: SimEvent): void {
    const v = this.view;
    if (this.shown && v && e.type === 'villageCounter' && e.villageId === v.villageId) this.spies = e.found ? 'found' : 'watch';
    if (!this.shown || !v || !('villageId' in e) || e.villageId !== v.villageId || !('shipId' in e) || e.shipId !== v.attackerId) return;
    if (e.type === 'villageRound') this.fought = e;
    else if (e.type === 'villageStormed') this.result = wallsResult(v.name, e);
    else if (e.type === 'villageWithdraw') this.result = { title: 'THEY ROW AWAY', lines: [`${v.name} IS YOURS`], good: true };
  }

  private get acting(): boolean {
    return this.fought !== null || this.field.fight.playing;
  }

  /** Every frame; null: you do not command a defence (any more). */
  update(view: WallsView | null, seconds: number): void {
    if (!view && !this.result) return this.close();
    if (view && !this.shown) this.open(view);
    if (this.fought && this.view) this.act(this.fought, this.view, view);
    if (view && !this.acting && !this.result) {
      if (view.round !== this.view?.round || view.stage !== this.view.stage) this.order = null;
      if (view.stage !== 'terms') this.answered = false;
      const all = this.split.reduce((s, n) => s + n, 0);
      if (view.stage === 'posts' && all !== view.men) this.split = [...view.usual]; // a man more came: the guard as usual
      this.view = view;
      this.stand(view);
    }
    if (!this.shown || !this.view) return;
    if (this.sendIn >= 0 && (this.sendIn -= seconds) < 0 && this.view.stage === 'posts') this.host.onPosts(this.view.villageId, [...this.split]);
    if (this.held && (this.held.wait -= seconds) <= 0) {
      this.held.wait = HOLD_EVERY;
      this.held.act();
    }
    this.draw(seconds);
    for (const x of this.field.takeSounds()) this.host.sfx(x.key, x.loud, x.pan);
  }

  private stand(v: WallsView): void {
    const posts = v.stage === 'posts';
    const mine = posts ? [...this.split, 0] : v.yours;
    const theirs = posts ? [6, 6, 6, 0] : v.foes.map((n, i) => (v.theirs[i] === null ? Math.min(n, 5) : n)); // of a crowd in the bushes only some heads // on the beach nobody can count them yet
    const key = [posts, v.phase, mine, theirs, v.wood.bare, v.wood.behind?.road].join('|');
    if (key === this.placed) return;
    this.placed = key;
    this.field.fight.place(theirs, mine, posts ? 'beach' : v.phase, false, [], v.wood);
  }

  private act(e: RoundEvent, before: WallsView, after: WallsView | null): void {
    this.fought = null;
    this.showing = e;
    const next = after && after.stage !== 'posts' ? after : null;
    const known = before.stage !== 'posts';
    this.field.fight.play({
      round: e.round,
      phase: e.phase,
      next: next?.phase ?? e.phase,
      aStyle: e.aStyle,
      dStyle: e.dStyle,
      beforeA: known ? before.foes : e.a,
      beforeD: known ? before.yours : e.d,
      afterA: next?.foes ?? e.a,
      afterD: next?.yours ?? e.d,
      lostA: e.lostA,
      lostD: e.lostD,
      means: ['axes', 'axes', 'axes'],
      repelled: [false, false, false],
      end: e.end,
      ...(next ? { wood: next.wood } : {}),
      ...(e.ambush ? { ambush: e.ambush.road } : {}),
      ...(e.guns ? { guns: e.guns } : {}),
      gun: before.gun,
      grape: before.grape && !e.guns?.some((g) => g.what === 'salvo') && (e.a[1] ?? 0) > 0,
    });
    this.news = e.trail === 'passed' ? 'THEY CAME OUT OF THE FOREST BEHIND YOU!' : e.trail === 'noticed' ? 'YOUR SENTRIES MET MEN IN THE FOREST' : e.ambush ? `YOUR AMBUSH WORKED: ${e.ambush.lost} OF THEM FELL` : gunNews(e.guns, false);
    const people = peopleNews(e, false); // VB-2f
    if (people) this.news = people.text;
    if (e.relief) this.news = reliefNews(e.relief, false);
  }

  key(k: string): void {
    if (!this.shown || !this.view || this.acting) return;
    if (this.result) {
      if (k === 'enter' || k === 'esc') this.close();
    } else if (k === 'esc') this.leave();
    else if (k === 'rush' || k === 'volley' || k === 'hold') this.command(k);
  }

  private leave(): void {
    if (this.view) this.host.onCommand(this.view.villageId, false);
    this.close();
  }

  private command(style: WaveStyle): void {
    if (this.view?.stage !== 'fight') return;
    this.order = style;
    this.host.onDefend(this.view.villageId, style);
  }

  /** MOB-3b: as in the storm (scenes/AssaultScreen.ts): the buttons work when the finger goes up, two fingers look closer. */
  private fingerDown(x: number, y: number): void {
    this.downAt = null;
    if (!this.shown) return;
    this.field.close.begin();
    if (this.buttons.some((b) => b.repeat && inside(b.r, x, y))) return this.press(x, y);
    this.downAt = { x, y };
  }

  private fingerUp(x: number, y: number): void {
    const d = this.downAt;
    this.downAt = null;
    if (!this.shown || !d || this.field.close.used || Math.hypot(x - d.x, y - d.y) > 14) return;
    if (this.buttons.some((b) => inside(b.r, d.x, d.y))) this.press(d.x, d.y);
    else this.field.close.tap(d.x, d.y);
  }

  private press(x: number, y: number): void {
    const b = this.buttons.find((q) => inside(q.r, x, y));
    if (!b) return;
    b.act();
    if (b.repeat) this.held = { act: b.act, wait: HOLD_DELAY };
  }

  // --- drawing ---

  private button(r: Rect, words: string, sub: string, fill: number, act: (() => void) | null, colour = '#ffffff'): void {
    const u = this.ui;
    u.plate(r, act ? fill : INK.dim, INK.light);
    const low = r.h < 30 ? 2 : 0;
    u.text('main', words, r.x + r.w / 2, r.y + r.h / 2 - (sub ? 9 + low / 2 : 4), colour, 0.5, r.w - 4);
    if (sub) u.text('small', sub, r.x + r.w / 2, r.y + r.h / 2 + 3 - low, colour, 0.5, r.w - 4);
    if (act) this.buttons.push({ r, act });
  }

  private bar(x: number, y: number, w: number, share: number, fill: number, fromRight: boolean): void {
    const k = Math.round(w * Math.max(0, Math.min(1, share)));
    this.ui.g.fillStyle(0x2b3b50, 1).fillRect(x, y, w, 7);
    this.ui.g.fillStyle(fill, 1).fillRect(fromRight ? x + w - k : x, y, k, 7);
  }

  private tag(p: { x: number; y: number }, words: string, fill: number): void {
    const f = this.lay.field;
    const c = this.field.toScreen(p);
    if (this.field.close.look.zoom > 1 && (c.x < 0 || c.x > f.w || c.y < f.y || c.y > f.y + f.h)) return; // (MOB-3b: out of the closer look)
    const x = Math.max(16, Math.min(f.w - 16, c.x));
    const w = Math.max(20, words.length * 8 + 6);
    const r = { x: Math.round(x - w / 2), y: Math.max(f.y + 3, Math.min(f.y + f.h - 20, c.y)), w, h: 14 };
    this.ui.plate(r, fill, INK.light);
    this.ui.text('main', words, x, r.y + 3, '#ffffff');
  }

  private draw(seconds: number): void {
    const v = this.view!;
    const l = this.lay;
    const u = this.ui;
    const posts = v.stage === 'posts';
    const phase = this.field.fight.phase;
    const shot: FieldShot = posts ? 'all' : phase === 'square' || phase === 'citadel' ? 'square' : 'roads';
    this.field.closer = !this.result;
    this.field.draw(l.field, v, shot, this.result && !this.result.good && !this.acting ? v.mine : v.nation, seconds);
    this.buttons = [];
    u.begin();
    u.plate(l.header, INK.panel, INK.panel);
    u.plate(l.panel, INK.panel, INK.panel);
    const hy = Math.round(l.header.h / 2) - 4;
    const barW = Math.round(l.header.w * 0.15);
    const mine = u.text('main', `YOU ${v.men}`, 6, hy, '#ff9a8a', 0);
    this.bar(12 + mine.width, hy, barW, v.youSpirit, INK.mine, false);
    const foe = u.text('main', `${v.foe}${posts ? '' : ` ${v.hidden ? (v.them > 0 ? `${v.them}+?` : '?') : v.them}`}`, l.header.w - 6, hy, '#a9c0ff', 1, l.header.w * 0.22);
    this.bar(l.header.w - 12 - foe.width - barW, hy, barW, v.themSpirit, INK.theirs, true);
    const title = posts ? `${v.name}: TO ARMS!` : v.phase === 'citadel' ? 'LAST STAND' : v.phase === 'square' ? `THE SQUARE, ROUND ${v.round}` : `DEFENCE, ROUND ${v.round}`;
    u.text('main', [title, posts ? 'TO ARMS!' : title.replace(', ROUND', ''), title.replace('THE SQUARE, ROUND', 'SQUARE')], l.header.w / 2, hy, '#ffe066', 0.5, l.header.w - 2 * (barW + 105));
    if (this.acting) return this.drawVerdict();
    if (this.result) return this.drawResult(this.result);
    const at = tagPlaces(shot, v.kind, v.phase === 'citadel');
    (posts ? [...this.split, 0] : v.yours).forEach((n, i) => n > 0 && (i < 3 || v.phase !== 'roads') && this.tag(at.theirs[i]!, v.straw?.road === i ? `${n}+${v.straw.men} STRAW` : String(n), INK.red));
    if (!posts) v.theirs.forEach((n, i) => n !== 0 && this.tag(at.yours[i]!, n === null ? '?' : String(n), INK.blue));
    const low = l.tricksPlate.y + l.tricksPlate.h + 2; // UI-11: the signs of the land stay under the two plates
    const room = l.field.y + l.field.h - low; // LARGE letters on a phone: no room for them, the road names below stay
    if (posts && room >= 90) drawLand(u, (p) => this.field.toScreen(p), { ...l.field, y: low, h: room }, v.land, LAND_GUARD, v.fireAt);
    if (posts && v.grape) drawGateGun(u, (p) => this.field.toScreen(p));
    if (!posts && this.news !== '' && (v.phase === 'roads' || v.phase === 'square')) {
      u.plate(l.note, INK.panel, INK.gold, 0.92);
      u.text('main', this.news, l.note.x + 6, l.note.y + l.note.h / 2 - 4, '#ffe066', 0, l.note.w - 10);
    }
    if (v.relief && v.stage !== 'terms') {
      const [head, sub] = reliefWords(v.relief, false, v.siege !== null);
      if (posts) {
        const r = { x: l.tricksPlate.x, y: l.tricksPlate.y + (v.tricks.length > 1 ? l.tricksPlate.h + 3 : 0), w: l.tricksPlate.w, h: 14 };
        u.plate(r, INK.green, INK.light);
        u.text('small', head, r.x + r.w / 2, r.y + 3, '#ffffff', 0.5, r.w - 6);
      } else this.button({ ...l.relief, y: this.news !== '' ? l.relief.y : l.note.y }, head, sub, INK.green, () => undefined);
    }
    if (posts) this.drawPosts(v);
    else if (v.stage === 'terms') this.drawTerms(v);
    else this.drawOrders(v);
    if (v.stage !== 'terms') this.button(l.letters, TEXT_SIZE_LABELS[letters()], '', INK.plate, () => setLetters(nextTextSize(letters()))); // UI-11
    if (v.stage !== 'terms') this.button(l.leave, 'TO THE SHIP', '', INK.post, () => this.leave());
    u.end();
  }

  private drawPosts(v: WallsView): void {
    const l = this.lay;
    const u = this.ui;
    l.roads.forEach((r, i) => {
      if (v.land.sides[i] === 'rock') return drawCliff(u, { ...r.minus, w: r.plus.x + r.plus.w - r.minus.x }, `${ROADS[i]}: CLIFFS`, 'NO GUARD NEEDED');
      const move = (by: 1 | -1) => () => {
        this.split = movedPost(this.split, i, by, v.land.sides);
        this.sendIn = SEND_AFTER;
      };
      for (const [rect, words, by] of [[r.minus, '-', -1], [r.plus, '+', 1]] as const) {
        this.button(rect, words, '', INK.gold, move(by), INK.dark);
        this.buttons[this.buttons.length - 1]!.repeat = true;
      }
      u.plate(r.count, INK.red, INK.light);
      u.text('small', [`MEN ${ROADS[i]}`, ROADS[i]!, i === 1 ? 'MID' : ROADS[i]!], r.count.x + r.count.w / 2, r.count.y + 5, '#ffffff', 0.5, r.count.w - 4);
      u.text('big', String(this.split[i]), r.count.x + r.count.w / 2, r.count.y + r.count.h / 2 - 4, '#ffffff', 0.5, r.count.w - 4);
    });
    if (v.siege) {
      const wait = v.siege.sortieIn;
      this.button(l.sortie, wait > 0 ? `SORTIE IN ${wait}` : 'SORTIE!', wait > 0 ? 'WATCHES' : `${v.sortie} MEN STRIKE`, INK.red, wait > 0 || v.sortie <= 0 ? null : () => this.host.onSortie(v.villageId));
    }
    const [spy, spySub] = spyWatchWords(this.spies, ASSAULT.spies.counterGold);
    this.button(l.spies, spy, spySub, INK.post, this.spies === 'off' && v.spyGold > 0 ? () => this.host.onSpies(v.villageId) : null, '#ffffff');
    if (v.canHelp > 0) this.button(l.help, `+${Math.min(HELP_STEP, v.canHelp)} MEN FROM SHIP (${v.canHelp})`, '', INK.green, () => this.host.onHelp(v.villageId, HELP_STEP));
    u.plate(l.state, INK.plate, INK.gold);
    const cx = l.state.x + l.state.w / 2;
    const cy = l.state.y + l.state.h / 2;
    if (v.siege) {
      u.text('main', 'BESIEGED', cx, cy - 12, '#ff9a8a', 0.5, l.state.w - 6);
      u.text('small', [foodWords(v.siege), foodWords(v.siege).replace('FOOD: ', '')], cx, cy + 3, '#ffffff', 0.5, l.state.w - 6);
    } else u.text('main', v.toArms > 0 ? `${v.toArms} S` : 'STAND BY', cx, cy - 12, '#ffe066', 0.5, l.state.w - 6);
    if (!v.siege) u.text('small', v.toArms > 0 ? ['TILL THEY MAY COME', 'TO PREPARE'] : ['THEY MAY COME NOW', 'ANY MOMENT'], cx, cy + 3, '#ffffff', 0.5, l.state.w - 6);
    u.plate(l.armsPlate, INK.panel, INK.edge, 0.9);
    u.text('small', `ARMS: ${ARMS_HELP[v.arms]}`, l.armsPlate.x + l.armsPlate.w / 2, l.armsPlate.y + 4, '#ffffff', 0.5, l.armsPlate.w - 8);
    ARMS_ORDER.forEach((a, i) => {
      const r = l.arms[i]!;
      const on = v.arms === a;
      u.plate(r, on ? 0xffffff : INK.gold, on ? INK.green : INK.light, 1, on ? 3 : 1);
      u.text('main', ARMS_WORDS[a], r.x + r.w / 2, r.y + r.h / 2 - 4, INK.dark, 0.5, r.w - 4);
      this.buttons.push({ r, act: () => this.host.onArms(v.villageId, a) });
    });
    // VB-2c: one thing may be prepared (only what this place and hour allow).
    if (!v.tricks.includes(this.trick)) this.trick = 'none';
    if (v.tricks.length < 2) return;
    u.plate(l.tricksPlate, INK.panel, INK.edge, 0.9);
    u.text('small', trickHelp(this.trick, v.smoke), l.tricksPlate.x + l.tricksPlate.w / 2, l.tricksPlate.y + 4, '#ffffff', 0.5, l.tricksPlate.w - 8);
    const shown = trickButtons(v.tricks);
    const at = trickRow(l, shown);
    shown.forEach((t, i) => {
      const r = at[i]!;
      const on = this.trick === t;
      u.plate(r, on ? 0xffffff : INK.gold, on ? INK.green : INK.light, 1, on ? 3 : 1);
      u.text('main', TRICK_WORDS[t], r.x + r.w / 2, r.y + r.h / 2 - 4, INK.dark, 0.5, r.w - 4);
      this.buttons.push({ r, act: () => { this.trick = on ? 'none' : t; this.host.onTrick(v.villageId, this.trick); } });
    });
  }

  private drawOrders(v: WallsView): void {
    const l = this.lay;
    const u = this.ui;
    STYLES.forEach((s, i) => {
      const r = l.styles[i]!;
      const on = this.order === s;
      if (this.touch) {
        drawOrderCard(u, r, s, on);
        return void this.buttons.push({ r, act: () => this.command(s) });
      }
      u.plate(r, on ? 0xffffff : INK.gold, on ? INK.green : INK.light, 1, on ? 4 : 1);
      const ix = r.x + (r.w < 120 ? 16 : 24);
      u.plate({ x: ix - 15, y: r.y + r.h / 2 - 15, w: 30, h: 30 }, INK.post, INK.post);
      u.icon(STYLE_ICONS[s], ix, r.y + r.h / 2, 2);
      const w = r.x + r.w - ix - 24;
      u.text('big', s.toUpperCase(), ix + 19, r.y + r.h / 2 - 17, INK.dark, 0, w);
      u.text('main', [BEATS[s], BEATS[s].replace('BEATS ', '> ')], ix + 19, r.y + r.h / 2 + 6, INK.dark, 0, w);
      this.buttons.push({ r, act: () => this.command(s) });
    });
    const hurry = v.theyWait > 0 && this.order === null;
    u.plate(l.state, hurry ? INK.red : INK.plate, INK.gold);
    const cx = l.state.x + l.state.w / 2;
    const cy = l.state.y + l.state.h / 2;
    u.text('main', hurry ? `${v.theyWait} S` : this.order ? 'ORDER GIVEN' : 'YOUR ORDER?', cx, cy - 12, hurry ? '#ffffff' : '#ffe066', 0.5, l.state.w - 6);
    u.text('small', hurry ? ['THEY COME! CHOOSE', 'THEY COME!'] : this.order ? ['THEY STILL CHOOSE', 'THEY CHOOSE'] : ['IT STAYS SECRET', 'SECRET'], cx, cy + 3, '#ffffff', 0.5, l.state.w - 6);
  }

  private drawTerms(v: WallsView): void {
    const l = this.lay;
    const say = (accept: boolean) => (this.answered ? null : () => {
      this.answered = true;
      this.host.onAnswer(v.villageId, accept);
    });
    this.button(l.answers[0]!, 'ACCEPT THE TERMS', `MEN WALK FREE, KEEP ${v.keepGold} GOLD`, INK.post, say(true));
    this.button(l.answers[1]!, 'FIGHT ON', 'THEY STORM THE STRONG HOUSE', INK.red, say(false));
    this.ui.plate(l.state, INK.plate, INK.gold);
    this.ui.text('main', `${v.secondsLeft} S`, l.state.x + l.state.w / 2, l.state.y + l.state.h / 2 - 12, '#ffe066', 0.5);
    this.ui.text('small', ['THEY OFFER TERMS', 'TERMS'], l.state.x + l.state.w / 2, l.state.y + l.state.h / 2 + 3, '#ffffff', 0.5, l.state.w - 6);
  }

  private drawVerdict(): void {
    const l = this.lay;
    const u = this.ui;
    const e = this.showing;
    if (!e || e.end === 'terms') return u.end();
    const mid = Math.floor(l.panel.w * 0.3);
    const w = Math.floor((l.panel.w - mid - 16) / 2);
    const words = styleVerdict(e.dStyle, e.aStyle);
    const side = (x: number, who: string, style: WaveStyle, fill: number, won: boolean): void => {
      const r = { x, y: l.panel.y + 4, w, h: l.panel.h - 8 };
      u.plate(r, fill, won ? INK.gold : INK.light, 1, won ? 3 : 1);
      u.icon(STYLE_ICONS[style], r.x + 24, r.y + r.h / 2, 2);
      u.text('main', who, r.x + 44, r.y + 7, '#ffffff', 0, r.w - 48);
      u.text('big', style.toUpperCase(), r.x + 44, r.y + r.h - 24, '#ffffff', 0, r.w - 48);
    };
    const yours = words.startsWith('YOUR');
    const theirs = words.startsWith('THEIR');
    side(4, 'YOU', e.dStyle, INK.red, yours);
    side(l.panel.w - 4 - w, 'THEY', e.aStyle, INK.blue, theirs);
    const c = l.panel.w / 2;
    const y = l.panel.y + l.panel.h / 2;
    const over = this.field.fight.at > FIGHT_T.over;
    u.text('main', words, c, y - (over ? 18 : 4), yours ? '#9be89a' : theirs ? '#ff8a7a' : '#ffe066', 0.5, mid - 4);
    if (over) {
      u.text('main', `YOU LOST ${e.lostD}`, c, y - 3, '#ff9a8a', 0.5, mid - 4);
      u.text('main', `THEY LOST ${e.lostA}`, c, y + 10, '#a9c0ff', 0.5, mid - 4);
    }
    u.end();
  }

  private drawResult(r: AssaultResult): void {
    const f = this.lay.field;
    const u = this.ui;
    const w = Math.min(f.w - 20, 360);
    const h = 74 + r.lines.length * 14;
    const box = { x: Math.round((f.w - w) / 2), y: Math.round(f.y + (f.h - h) / 2), w, h };
    u.plate(box, r.good ? 0x1f4a26 : 0x5a1f1a, INK.gold, 0.97, 2);
    u.text('big', r.title, box.x + w / 2, box.y + 10, '#ffe066', 0.5, w - 12);
    r.lines.forEach((line, i) => u.text('main', line, box.x + w / 2, box.y + 36 + i * 14, '#ffffff', 0.5, w - 12));
    this.button({ x: box.x + w / 2 - 70, y: box.y + h - 30, w: 140, h: 22 }, 'CONTINUE', '', INK.green, () => this.close());
    u.end();
  }
}
