import Phaser from 'phaser';
import artJson from '../data/shipArt.json';
import { boardStock, boardingOf } from '../sim/boarding';
import { crewOf } from '../sim/condition';
import { SHIP_CLASSES, WAVE } from '../sim/data';
import type { AttackPlan, Boarding, ShipState, SimEvent, WaveReport, WaveStyle, World } from '../sim/types';
import { boardingLayout, inside, sliderKnobX, sliderValueAt } from '../view/boardingLayout';
import type { BoardingLayout, Rect } from '../view/boardingLayout';
import {
  ITEMS,
  PRESETS,
  SLIDERS,
  autoPlan,
  enemyBand,
  menPerFigure,
  nextRansomShare,
  nextStyle,
  presetPlan,
  reportLines,
  setSlider,
  sliderMax,
  sliderMin,
  styleWord,
  toggleItem,
} from '../view/boardingPlan';
import type { ItemKey, PlanContext, SliderKey } from '../view/boardingPlan';
import type { Preset } from '../sim/boarding2';
import { paint, textStyle } from './text';
import type { TextKind } from './text';

/**
 * M4e-3 (D102): the boarding screen for the attacker (you grappled them). Solo stands still while it is open; each wave is
 * fought at once when you press ATTACK! (the scene runs one step with your plan), then played as a short animation.
 *
 *   header   BOARDING - WAVE n/4, your men and morale (left), theirs as a band (right), ropes and items in the middle
 *   scene    the game's own ship pictures, bow south and half turned away from each other (yours: frame 11 of 32, south-west;
 *            theirs: frame 5, south-east), ropes between them, the crews as figures (red coats yours, blue theirs), officers
 *            in black tricornes with gold epaulettes, both flags on staffs
 *   sliders  ROPES (first wave only) / BOARDERS / SNIPERS / HOLDERS with the exact number above, the STYLE, the four items
 *   buttons  RUSH / BALANCED / CAREFUL, AUTO (the bosun plans and attacks), RANSOM n%, LEAVE, ATTACK!
 * Keys: Enter or Space = ATTACK!, 1 / 2 / 3 = presets, 4 = AUTO. The rules of the controls are pure in view/boardingPlan.ts.
 */
export interface BoardingScreenHost {
  onPlan(plan: AttackPlan): void;
  onParley(share: number): void;
  onLeave(): void;
  onClosed(): void;
}

type Phase = 'plan' | 'wave' | 'end';

interface EndCard {
  title: string;
  line: string;
  good: boolean;
}

interface Figure {
  x: number;
  y: number;
  side: 'a' | 'd';
  officer: boolean;
  fallen: boolean;
}

const POOL = 110;
const WAVE_SECONDS = 3.4; // the animation of one wave
const AUTO_DELAY = 0.9; // AUTO presses ATTACK! this long after the plan shows
const SHIP_FRAME_A = 11; // of 32: bow south-west (your ship, on the left)
const SHIP_FRAME_D = 5; // bow south-east (theirs, on the right)
const DEPTH = 200;
const COLOURS = { plate: 0x0d1a2b, edge: 0xcfe6f7, gold: 0xffe066, red: 0xd04a3a, blue: 0x3f6fd0, dim: 0x4a5a6a, on: 0x2f6b3a, off: 0x1c3a5c };

/** A small fixed random sequence for the animation (the look only, never the rules). */
function rand(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export class BoardingScreen {
  private readonly scene: Phaser.Scene;
  private readonly host: BoardingScreenHost;
  private readonly bg: Phaser.GameObjects.Graphics;
  private readonly shipA: Phaser.GameObjects.Image;
  private readonly sailsA: Phaser.GameObjects.Image;
  private readonly shipD: Phaser.GameObjects.Image;
  private readonly sailsD: Phaser.GameObjects.Image;
  private readonly flagA: Phaser.GameObjects.Image;
  private readonly flagD: Phaser.GameObjects.Image;
  private readonly figures: Phaser.GameObjects.Image[] = [];
  private readonly smoke: Phaser.GameObjects.Image[] = [];
  private readonly fx: Phaser.GameObjects.Graphics;
  private readonly ui: Phaser.GameObjects.Graphics;
  private readonly texts: Phaser.GameObjects.Text[] = [];
  private readonly zone: Phaser.GameObjects.Zone;
  private width = 640;
  private height = 400;
  private lay: BoardingLayout = boardingLayout(640, 400);
  private open_ = false;
  private phase: Phase = 'plan';
  private plan: AttackPlan | null = null;
  private preset: Preset = 'balanced';
  private auto = false;
  private autoClock = 0;
  private logLines: string[] = [];
  private logOpen = false;
  private dragging: SliderKey | null = null;
  private waitingStep = false; // a plan or a parley was sent; the next step answers
  private parleyAsked: number | null = null;
  private anim = { t: 0, lostA: 0, lostD: 0, ropesCut: 0, crossed: 0, decks: false, seed: 1 };
  private end: EndCard | null = null;
  private pendingEnd: EndCard | null = null;
  private pendingReport: WaveReport | null = null;
  private officerLostA = false;
  private officerLostD = false;
  private dirty = true;
  // What the screen knows of the fight (refreshed from the world between waves).
  private me: ShipState | null = null;
  private foe: ShipState | null = null;
  private info = { round: 0, ropes: 0, thrown: false, moraleA: 0.75, moraleD: 0.75, parleys: 0, lastEnemy: undefined as WaveStyle | undefined, myMen: 0, foeMen: 0, ropeStock: 0, items: 0 };
  private tints = { a: 0xffffff, d: 0xffffff };
  private nations = { a: 'pirates', d: 'pirates' };

  constructor(scene: Phaser.Scene, host: BoardingScreenHost) {
    this.scene = scene;
    this.host = host;
    makeFigureTextures(scene);
    // Order matters (see the Phaser notes): plates, pictures, effects, texts last.
    this.bg = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH);
    const img = (d: number): Phaser.GameObjects.Image => scene.add.image(0, 0, 'bf-a').setScrollFactor(0).setDepth(d).setVisible(false);
    this.shipA = img(DEPTH + 1);
    this.sailsA = img(DEPTH + 1.1);
    this.shipD = img(DEPTH + 1);
    this.sailsD = img(DEPTH + 1.1);
    this.flagA = img(DEPTH + 1.2).setOrigin(0, 1);
    this.flagD = img(DEPTH + 1.2).setOrigin(1, 1);
    for (let i = 0; i < POOL; i++) this.figures.push(img(DEPTH + 2).setOrigin(0.5, 1));
    for (let i = 0; i < 10; i++) this.smoke.push(scene.add.image(0, 0, 'bf-smoke').setScrollFactor(0).setDepth(DEPTH + 3).setVisible(false));
    this.fx = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH + 2.5);
    this.ui = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH + 4);
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 6);
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer) => this.tap(p.x, p.y));
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.open_ && this.dragging && p.isDown) this.drag(p.x);
    });
    scene.input.on('pointerup', () => (this.dragging = null));
    this.hideAll();
  }

  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.lay = boardingLayout(width, height);
    this.dirty = true;
  }

  isOpen(): boolean {
    return this.open_;
  }

  /** Open for your grapple of `foe` (call once, when the boarding starts). */
  open(world: World, me: ShipState, foe: ShipState, tints: { a: number; d: number }, nations: { a: string; d: string }): void {
    this.open_ = true;
    this.phase = 'plan';
    this.end = null;
    this.pendingEnd = null;
    this.pendingReport = null;
    this.waitingStep = false;
    this.parleyAsked = null;
    this.officerLostA = false;
    this.officerLostD = false;
    this.lostA = 0;
    this.lostD = 0;
    this.logLines = [`GRAPPLED! ${crewOf(me)} MEN V ${foe.shipClass.toUpperCase()}`];
    this.logOpen = false;
    this.tints = tints;
    this.nations = nations;
    this.me = me;
    this.foe = foe;
    this.readWorld(world);
    this.plan = this.auto ? this.autoPlanNow() : presetPlan(this.preset, this.ctx(), this.info.lastEnemy);
    this.autoClock = 0;
    this.zone.setSize(this.width, this.height).setInteractive();
    this.zone.input?.hitArea.setTo(0, 0, this.width, this.height);
    this.dirty = true;
  }

  /** Events of the step that fought your wave (or answered your ransom). */
  onEvent(e: SimEvent, meId: number): void {
    if (!this.open_) return;
    if (e.type === 'boardWave' && e.shipId === meId) {
      // The report itself is read from the boarding (or, at the end, made from the event).
      this.pendingReport ??= e.report ?? { wave: e.wave, lostA: e.lostAttackers, lostD: e.lostDefenders, ropesCut: e.ropesCut, ropesLeft: e.ropesLeft, crossed: 0, broke: false, decks: false, officerA: false, officerD: false, styleA: this.plan?.style ?? 'rush', styleD: this.info.lastEnemy ?? 'hold', styleWinner: null };
    }
    if (e.type === 'captured' && e.byShipId === meId) this.pendingEnd = { title: 'SHIP TAKEN!', line: `YOU LOST ${e.lostAttackers}, THEY LOST ${e.lostDefenders}. PLUNDER: ${e.gold} GOLD`, good: true };
    if (e.type === 'repelled' && e.shipId === meId) this.pendingEnd = { title: 'THROWN BACK!', line: `YOU LOST ${e.lostAttackers} MEN, KILLED ${e.lostDefenders}`, good: false };
    if (e.type === 'parted' && e.shipId === meId) this.pendingEnd = { title: 'ROPES CUT!', line: `THE SHIPS PART AFTER ${e.waves} WAVES`, good: false };
    if (e.type === 'ransom' && e.shipId === meId) this.pendingEnd = { title: 'RANSOM PAID!', line: `+${e.gold} GOLD. THE SHIPS PART`, good: true };
    if (e.type === 'withdrew' && e.shipId === meId) this.pendingEnd = { title: 'CAST OFF', line: `YOU LEFT AFTER ${e.waves} WAVES`, good: false };
  }

  /** Enter / Space, 1-3, 4 from the scene's keys. */
  key(k: 'attack' | 'auto' | 0 | 1 | 2): void {
    if (!this.open_) return;
    if (this.phase === 'end') {
      if (k === 'attack') this.close();
      return;
    }
    if (this.phase !== 'plan' || this.waitingStep) return;
    if (k === 'attack') this.attack();
    else if (k === 'auto') this.toggleAuto();
    else this.pickPreset(PRESETS[k]!);
  }

  update(world: World, dt: number): void {
    if (!this.open_) return;
    const b = this.me ? boardingOf(world, this.me.id) : undefined;
    if (this.waitingStep) {
      // The step with our plan has run when the wave count moved, the parley closed, or the boarding ended.
      const ended = !b || b.attackerId !== this.me?.id;
      const fought = this.pendingReport !== null;
      const answered = this.parleyAsked !== null && (!b || !b.parley);
      if (ended || fought || answered) {
        this.waitingStep = false;
        if (this.parleyAsked !== null && !this.pendingEnd && b) this.logLines.push(`THEY REFUSE ${Math.round(this.parleyAsked * 100)}%!`);
        this.parleyAsked = null;
        if (fought) this.startWave(b);
        else if (ended) this.finish(this.pendingEnd ?? { title: 'THE FIGHT IS OVER', line: '', good: false });
        if (b) this.readWorld(world);
        this.dirty = true;
      }
    }
    if (this.phase === 'wave') {
      this.anim.t += dt;
      if (this.anim.t >= WAVE_SECONDS) {
        if (this.pendingEnd || !b) this.finish(this.pendingEnd ?? { title: 'THE FIGHT IS OVER', line: '', good: false });
        else {
          this.phase = 'plan';
          this.readWorld(world);
          this.plan = this.auto ? this.autoPlanNow() : this.keepPlan();
          this.autoClock = 0;
        }
        this.dirty = true;
      }
    } else if (this.phase === 'plan' && this.auto && !this.waitingStep) {
      this.autoClock += dt;
      if (this.autoClock >= AUTO_DELAY) this.attack();
    }
    if (this.dirty) this.draw();
    this.drawFx();
  }

  // --- actions ------------------------------------------------------------------------------------------------------

  private ctx(): PlanContext {
    return { crew: this.info.myMen, ropeStock: this.info.ropeStock, items: this.info.items, ropesNow: this.info.ropes, thrown: this.info.thrown };
  }

  private autoPlanNow(): AttackPlan {
    return autoPlan(this.ctx(), this.info.foeMen, this.info.moraleA, this.info.lastEnemy);
  }

  /** The last plan carried to the next wave, fitted to the men and ropes left. */
  private keepPlan(): AttackPlan {
    const p = this.plan ?? presetPlan(this.preset, this.ctx(), this.info.lastEnemy);
    return setSlider(p, this.ctx(), 'boarders', p.boarders);
  }

  private attack(): void {
    if (!this.plan || this.phase !== 'plan' || this.waitingStep) return;
    this.pendingReport = null;
    this.waitingStep = true;
    this.host.onPlan(this.plan);
  }

  private toggleAuto(): void {
    this.auto = !this.auto;
    this.autoClock = 0;
    if (this.auto) this.plan = this.autoPlanNow();
    this.dirty = true;
  }

  private pickPreset(p: Preset): void {
    this.preset = p;
    this.auto = false;
    this.plan = presetPlan(p, this.ctx(), this.info.lastEnemy);
    this.dirty = true;
  }

  private close(): void {
    this.open_ = false;
    this.hideAll();
    this.host.onClosed();
  }

  private finish(card: EndCard): void {
    this.phase = 'end';
    this.end = card;
    this.logLines.push(card.title);
    this.dirty = true;
  }

  private startWave(b: Boarding | undefined): void {
    const r = b?.report && b.report.wave === this.pendingReport?.wave ? b.report : this.pendingReport!;
    this.pendingReport = null;
    for (const line of reportLines(r)) this.logLines.push(line);
    this.lostA += r.lostA;
    this.lostD += r.lostD;
    if (r.officerA) this.officerLostA = true;
    if (r.officerD) this.officerLostD = true;
    this.anim = { t: 0, lostA: r.lostA, lostD: r.lostD, ropesCut: r.ropesCut, crossed: r.crossed || Math.min(this.plan?.boarders ?? 0, Math.max(0, r.ropesLeft) * WAVE.menPerRope), decks: r.decks, seed: r.wave * 7919 + r.lostA * 31 + r.lostD };
    this.phase = 'wave';
  }

  private readWorld(world: World): void {
    const me = this.me ? world.ships.find((s) => s.id === this.me!.id) : undefined;
    const foe = this.foe ? world.ships.find((s) => s.id === this.foe!.id) : undefined;
    if (me) this.me = me;
    if (foe) this.foe = foe;
    const b = me ? boardingOf(world, me.id) : undefined;
    const stock = me ? boardStock(me) : { ropes: 0, items: 0 };
    this.info = {
      round: b?.round ?? this.info.round,
      ropes: b?.ropes ?? 0,
      thrown: b?.thrown ?? false,
      moraleA: b?.moraleA ?? this.info.moraleA,
      moraleD: b?.moraleD ?? this.info.moraleD,
      parleys: b?.parleys ?? this.info.parleys,
      lastEnemy: b?.styleD,
      myMen: me ? Math.floor(crewOf(me)) : 0,
      foeMen: foe ? Math.floor(crewOf(foe)) : 0,
      ropeStock: stock.ropes,
      items: stock.items,
    };
  }

  private tap(x: number, y: number): void {
    const l = this.lay;
    if (this.phase === 'end') {
      if (inside(this.endButton(), x, y)) this.close();
      return;
    }
    if (inside(l.logButton, x, y) || (this.logOpen && inside(l.scene, x, y))) {
      this.logOpen = !this.logOpen;
      this.dirty = true;
      return;
    }
    if (this.phase !== 'plan' || this.waitingStep || !this.plan) return;
    const c = this.ctx();
    SLIDERS.forEach((key, i) => {
      if (!inside(l.sliders[i]!, x, y) || (key === 'ropes' && c.thrown)) return;
      this.dragging = key;
      this.auto = false;
      this.drag(x);
    });
    if (inside(l.style, x, y)) {
      this.plan = { ...this.plan, style: nextStyle(this.plan.style) };
      this.auto = false;
    }
    ITEMS.forEach((key, i) => {
      if (inside(l.items[i]!, x, y)) {
        this.plan = toggleItem(this.plan!, c, key);
        this.auto = false;
      }
    });
    PRESETS.forEach((p, i) => {
      if (inside(l.presets[i]!, x, y)) this.pickPreset(p);
    });
    if (inside(l.auto, x, y)) this.toggleAuto();
    if (inside(l.action, x, y)) this.attack();
    if (inside(l.leave, x, y)) {
      this.waitingStep = true;
      this.host.onLeave();
    }
    const share = nextRansomShare(this.info.parleys);
    if (inside(l.ransom, x, y) && share !== null && this.info.round >= 1) {
      this.parleyAsked = share;
      this.logLines.push(`YOU DEMAND ${Math.round(share * 100)}% OF THEIR GOLD`);
      this.waitingStep = true;
      this.host.onParley(share);
    }
    this.dirty = true;
  }

  private drag(x: number): void {
    if (!this.dragging || !this.plan) return;
    const i = SLIDERS.indexOf(this.dragging);
    const c = this.ctx();
    const max = sliderMax(this.plan, c, this.dragging);
    const v = Math.max(sliderMin(this.plan, c, this.dragging), sliderValueAt(this.lay.sliders[i]!, x, this.sliderScale(this.dragging)));
    this.plan = setSlider(this.plan, c, this.dragging, Math.min(v, max));
    this.dirty = true;
  }

  /** A slider's full scale: its own limit with the others at 0, so the knob does not jump while the others change. */
  private sliderScale(key: SliderKey): number {
    if (!this.plan) return 1;
    const c = this.ctx();
    if (key === 'ropes') return Math.max(1, sliderMax(this.plan, c, 'ropes'));
    if (key === 'holders') return Math.max(1, c.thrown ? c.ropesNow : this.plan.ropes);
    return Math.max(1, Math.floor(c.crew * (1 - WAVE.reserveShare)));
  }

  // --- drawing --------------------------------------------------------------------------------------------------------

  private hideAll(): void {
    this.bg.clear();
    this.fx.clear();
    this.ui.clear();
    for (const o of [this.shipA, this.sailsA, this.shipD, this.sailsD, this.flagA, this.flagD, ...this.figures, ...this.smoke]) o.setVisible(false);
    for (const t of this.texts) t.setVisible(false);
    this.zone.disableInteractive();
  }

  private textIndex = 0;
  private text(kind: TextKind, s: string, x: number, y: number, colour = '#ffffff', originX = 0.5): void {
    let t = this.texts[this.textIndex];
    if (!t) {
      t = this.scene.add.text(0, 0, '', textStyle(kind, colour)).setScrollFactor(0).setDepth(DEPTH + 5);
      this.texts.push(t);
    }
    const style = textStyle(kind, colour);
    if (t.style.fontFamily !== style.fontFamily || t.style.fontSize !== style.fontSize) t.setStyle(style);
    paint(t, s, colour).setOrigin(originX, 0).setPosition(Math.round(x), Math.round(y)).setVisible(true);
    this.textIndex++;
  }

  private plate(g: Phaser.GameObjects.Graphics, r: Rect, fill: number, edge: number, alpha = 1): void {
    g.fillStyle(fill, alpha).fillRect(r.x, r.y, r.w, r.h);
    g.lineStyle(1, edge, 1).strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
  }

  private shipScale(): number {
    const sc = this.lay.scene;
    const fa = frameOf(this.me?.shipClass ?? 'sloop') * 2;
    const fd = frameOf(this.foe?.shipClass ?? 'sloop') * 2;
    // The frames have room round the ship (masts, shadow): the ship itself fills about 60% of one.
    const k = Math.min((sc.w * 0.85) / (fa + fd), (sc.h * 1.6) / Math.max(fa, fd), 2);
    return Math.max(0.25, Math.floor(k * 4) / 4);
  }

  /** The two ships' centres and the scale of their pictures. */
  private shipPlaces(): { ax: number; ay: number; dx: number; dy: number; k: number } {
    const sc = this.lay.scene;
    const k = this.shipScale();
    // Side by side as in a real boarding: each hull's half width on the screen, and a gap of about a hull's beam between them.
    const ext = (side: 'a' | 'd'): number => {
      const s = this.hullSpan(side, k);
      return Math.abs(s.ax) * s.half + Math.abs(s.px) * s.beam;
    };
    const gap = Math.round(this.hullSpan('a', k).beam * 1.6);
    const cx = sc.x + sc.w / 2;
    const y = Math.round(sc.y + sc.h * 0.58);
    return { ax: Math.round(cx - ext('a') - gap / 2), ay: y, dx: Math.round(cx + ext('d') + gap / 2), dy: y, k };
  }

  private draw(): void {
    this.dirty = false;
    this.textIndex = 0;
    const l = this.lay;
    const big = l.big;
    const g = this.bg.clear();
    const u = this.ui.clear();
    // The whole screen: a dark sea; the scene: a sea under a sky.
    g.fillStyle(0x07111d, 0.96).fillRect(0, 0, this.width, this.height);
    const sc = l.scene;
    const bands = [0x24456f, 0x1f3f69, 0x1b3a63, 0x17345c, 0x132f56, 0x102a50];
    bands.forEach((c, i) => g.fillStyle(c, 1).fillRect(sc.x, sc.y + Math.floor((sc.h * i) / bands.length), sc.w, Math.ceil(sc.h / bands.length) + 1));
    g.lineStyle(1, COLOURS.edge, 0.6).strokeRect(sc.x + 0.5, sc.y + 0.5, sc.w - 1, sc.h - 1);
    for (let i = 0; i < 26; i++) {
      const r = rand(i * 97 + 5);
      g.fillStyle(0x3a6a9a, 0.5).fillRect(Math.round(sc.x + r() * (sc.w - 10)), Math.round(sc.y + 6 + r() * (sc.h - 14)), 6, 1);
    }
    this.drawShips();
    this.drawHeader(u, big);
    this.drawControls(u, big);
    this.drawLog(u, big);
    if (this.phase === 'end' && this.end) this.drawEnd(u, big);
    const shipsShown = this.phase !== 'end' && !this.logOpen;
    for (const o of [this.shipA, this.sailsA, this.shipD, this.sailsD, this.flagA, this.flagD]) if (!shipsShown) o.setVisible(false);
    for (let i = this.textIndex; i < this.texts.length; i++) this.texts[i]!.setVisible(false);
    this.layFigures();
  }

  private drawShips(): void {
    const p = this.shipPlaces();
    const put = (hull: Phaser.GameObjects.Image, sails: Phaser.GameObjects.Image, ship: ShipState | null, owner: 'player' | 'enemy', frame: number, x: number, y: number, tint: number): void => {
      if (!ship) return;
      const key = `${ship.shipClass}_${owner}_32_2x`;
      const sk = `${ship.shipClass}_sails_32_2x`;
      if (!this.scene.textures.exists(key)) {
        hull.setVisible(false);
        sails.setVisible(false);
        return;
      }
      hull.setTexture(key, frame).setOrigin(artJson.anchorX, artJson.anchorY).setScale(p.k).setPosition(x, y).setVisible(true);
      if (this.scene.textures.exists(sk)) sails.setTexture(sk, frame).setOrigin(artJson.anchorX, artJson.anchorY).setScale(p.k).setPosition(x, y).setTint(tint).setVisible(true);
      else sails.setVisible(false);
    };
    put(this.shipA, this.sailsA, this.me, 'player', SHIP_FRAME_A, p.ax, p.ay, this.tints.a);
    put(this.shipD, this.sailsD, this.foe, 'enemy', SHIP_FRAME_D, p.dx, p.dy, this.tints.d);
    // Flags on staffs at the sterns (the outer ends), twice their HUD size.
    const fs = this.lay.big ? 2 : 1;
    const stA = this.deckPoint('a', -0.85, -0.3); // at the stern (u = -1), on the far side
    const stD = this.deckPoint('d', -0.85, -0.3);
    if (this.scene.textures.exists(`flag-${this.nations.a}`)) this.flagA.setTexture(`flag-${this.nations.a}`).setScale(fs).setPosition(stA.x + 1, stA.y - 10 * fs + 6).setVisible(true);
    if (this.scene.textures.exists(`flag-${this.nations.d}`)) this.flagD.setTexture(`flag-${this.nations.d}`).setScale(fs).setPosition(stD.x - 1, stD.y - 10 * fs + 6).setVisible(true);
    const g = this.bg;
    g.lineStyle(1, 0x2a1c10, 1);
    g.lineBetween(stA.x, stA.y, stA.x, stA.y - 10 * fs - 2);
    g.lineBetween(stD.x, stD.y, stD.x, stD.y - 10 * fs - 2);
  }

  /** Half the ship's length on the screen (px) and its axis (bow direction) as drawn. */
  private hullSpan(side: 'a' | 'd', scale?: number): { half: number; ax: number; ay: number; px: number; py: number; beam: number } {
    const ship = side === 'a' ? this.me : this.foe;
    const p = SHIP_CLASSES[ship?.shipClass ?? 'sloop']!;
    const k = scale ?? this.shipScale();
    const pxPerM = artJson.size * 2 * k;
    const frame = side === 'a' ? SHIP_FRAME_A : SHIP_FRAME_D;
    const h = (frame / 32) * Math.PI * 2;
    const ax = Math.cos(h);
    const ay = Math.sin(h) * artJson.heightScale;
    const n = Math.hypot(ax, ay);
    // The side toward the other ship: perpendicular to the axis, pointing to the middle of the scene.
    let px = -ay / n;
    let py = ax / n;
    if ((side === 'a' && px < 0) || (side === 'd' && px > 0)) {
      px = -px;
      py = -py;
    }
    return { half: (p.length * pxPerM * 0.42) / 1, ax: ax / n, ay: ay / n, px, py, beam: p.beam * pxPerM * 0.35 };
  }

  /** A point on the deck: `u` along the hull (-1 stern .. 1 bow), `v` across (1 = the rail toward the enemy, -1 the far rail). */
  private deckPoint(side: 'a' | 'd', u: number, v: number): { x: number; y: number } {
    const p = this.shipPlaces();
    const s = this.hullSpan(side);
    const cx = side === 'a' ? p.ax : p.dx;
    const cy = (side === 'a' ? p.ay : p.dy) - s.beam * 0.4;
    // u: the stern is -1 (sterns face up-left for yours, up-right for theirs: away from the bows).
    return { x: Math.round(cx + s.ax * s.half * u + s.px * s.beam * v), y: Math.round(cy + s.ay * s.half * u + s.py * s.beam * v) };
  }

  private ropeEnds(n: number): { a: { x: number; y: number }; d: { x: number; y: number } }[] {
    const out = [];
    for (let i = 0; i < n; i++) {
      const u = n === 1 ? 0 : -0.6 + (1.2 * i) / (n - 1);
      out.push({ a: this.deckPoint('a', u, 1), d: this.deckPoint('d', u, 1) });
    }
    return out;
  }

  /** The figures where the plan puts the men (one figure = several men), fallen ones where the last wave left them. */
  private layFigures(): void {
    const figs: Figure[] = [];
    const plan = this.plan;
    const per = menPerFigure(Math.max(this.info.myMen, this.info.foeMen, 1));
    const r = rand(this.info.round * 131 + 7);
    const place = (side: 'a' | 'd', men: number, u0: number, u1: number, v0: number, v1: number, officer = false): void => {
      const n = Math.ceil(Math.max(0, men) / per);
      for (let i = 0; i < n; i++) {
        const u = u0 + (u1 - u0) * ((i + 0.5) / Math.max(1, n)) + (r() - 0.5) * 0.05;
        const v = v0 + (v1 - v0) * r();
        const p = this.deckPoint(side, u, v);
        figs.push({ x: p.x, y: p.y, side, officer: officer && i === 0, fallen: false });
      }
    };
    const myMen = this.info.myMen;
    const foeMen = this.info.foeMen;
    if (plan && this.phase !== 'end') {
      const committed = plan.boarders + plan.snipers + plan.holders;
      place('a', plan.boarders, -0.7, 0.7, 0.55, 0.85, !this.officerLostA);
      place('a', plan.holders, -0.6, 0.6, 0.95, 1.0);
      place('a', Math.max(0, myMen - committed), -0.6, 0.5, -0.7, -0.1);
      // Snipers up in the rigging: above the deck, near the masts.
      const sn = Math.ceil(plan.snipers / per);
      for (let i = 0; i < sn; i++) {
        const p = this.deckPoint('a', -0.3 + (0.6 * i) / Math.max(1, sn), 0);
        figs.push({ x: p.x, y: p.y - Math.round(this.hullSpan('a').half * 0.55), side: 'a', officer: false, fallen: false });
      }
    } else {
      place('a', myMen, -0.6, 0.6, -0.5, 0.8, !this.officerLostA);
    }
    // Theirs: a line at the rail, a second line behind, some up in the rigging (what we expect; we do not see their plan).
    place('d', foeMen * 0.5, -0.7, 0.7, 0.6, 0.9, !this.officerLostD);
    place('d', foeMen * 0.3, -0.6, 0.6, 0.1, 0.4);
    place('d', foeMen * 0.2, -0.5, 0.5, -0.7, -0.3);
    // Fallen men of this boarding lie on the decks (a few, for the look).
    const fallen = (side: 'a' | 'd', n: number): void => {
      for (let i = 0; i < Math.min(12, n); i++) {
        const p = this.deckPoint(side, -0.8 + 1.6 * r(), -0.2 + 1.1 * r());
        figs.push({ x: p.x, y: p.y, side, officer: false, fallen: true });
      }
    };
    // During a wave the new dead fall in the animation; they lie on the deck from the next plan on.
    const now = this.phase === 'wave' ? this.anim : { lostA: 0, lostD: 0 };
    fallen('a', Math.round(((this.lostSoFar('a') - now.lostA) / per) * 0.5));
    fallen('d', Math.round(((this.lostSoFar('d') - now.lostD) / per) * 0.5));
    if (this.officerLostA) figs.push({ ...this.deckPoint('a', 0.1, 0.7), side: 'a', officer: true, fallen: true });
    if (this.officerLostD) figs.push({ ...this.deckPoint('d', 0.1, 0.7), side: 'd', officer: true, fallen: true });
    figs.sort((a, b) => a.y - b.y);
    const scale = this.lay.big ? 2 : 1;
    this.figures.forEach((img, i) => {
      const f = figs[i];
      if (!f || this.phase === 'end' || this.logOpen) return void img.setVisible(false);
      const key = f.fallen ? (f.officer ? 'bf-xo' : 'bf-x') : f.side === 'a' ? (f.officer ? 'bf-ao' : 'bf-a') : f.officer ? 'bf-do' : 'bf-d';
      img.setTexture(key).setScale(scale).setPosition(f.x, f.y).setVisible(true).setData('home', { x: f.x, y: f.y, side: f.side, fallen: f.fallen });
    });
  }

  private lostA = 0;
  private lostD = 0;
  private lostSoFar(side: 'a' | 'd'): number {
    return side === 'a' ? this.lostA : this.lostD;
  }

  /** Every frame: ropes, the wave animation (shots, cut ropes, men crossing, the clash), AUTO's countdown. */
  private drawFx(): void {
    const g = this.fx.clear();
    for (const s of this.smoke) s.setVisible(false);
    if (!this.open_ || this.phase === 'end' || this.logOpen) return;
    const thrown = this.info.thrown;
    const ropes = this.phase === 'wave' ? this.info.ropes + this.anim.ropesCut : thrown ? this.info.ropes : (this.plan?.ropes ?? 0);
    const ends = this.ropeEnds(ropes);
    const t = this.anim.t;
    const scale = this.lay.big ? 2 : 1;
    ends.forEach((e, i) => {
      const cut = this.phase === 'wave' && i < this.anim.ropesCut && t > 0.7;
      if (cut && t > 1.0) return; // gone
      g.lineStyle(scale, cut ? 0xff5040 : 0xe8d8a8, thrown || this.phase === 'wave' ? 1 : 0.45);
      g.lineBetween(e.a.x, e.a.y, e.d.x, e.d.y);
      if (cut) {
        const mx = (e.a.x + e.d.x) / 2;
        const my = (e.a.y + e.d.y) / 2;
        g.lineStyle(2, 0xff5040, 1).lineBetween(mx - 4, my - 4, mx + 4, my + 4).lineBetween(mx - 4, my + 4, mx + 4, my - 4);
      }
    });
    if (this.phase !== 'wave') {
      if (this.auto && !this.waitingStep) {
        const a = this.lay.action;
        g.fillStyle(COLOURS.gold, 0.35).fillRect(a.x, a.y + a.h - 3, Math.round(a.w * Math.min(1, this.autoClock / AUTO_DELAY)), 3);
      }
      return;
    }
    const r = rand(this.anim.seed);
    const per = menPerFigure(Math.max(this.info.myMen, this.info.foeMen, 1));
    // 0 - 0.7 s: snipers fire (flashes and smoke in the rigging).
    if (t < 0.9) {
      for (let i = 0; i < 4; i++) {
        const side = i % 2 ? 'd' : 'a';
        const p = this.deckPoint(side, -0.3 + 0.2 * i, 0);
        const y = p.y - Math.round(this.hullSpan(side).half * 0.55);
        const on = Math.floor((t + i * 0.13) * 8) % 3 === 0;
        if (on) g.fillStyle(0xfff2a0, 1).fillRect(p.x - scale, y - scale, 2 * scale, 2 * scale);
        this.puff(i, p.x + (side === 'a' ? 4 : -4), y - 2, Math.min(1, t * 2), scale);
      }
    }
    // 1.0 - 2.0 s: the boarders cross on the ropes that hold.
    const holding = ends.slice(this.anim.ropesCut);
    if (t >= 1.0 && t < 2.2 && holding.length > 0) {
      const crossing = Math.min(28, Math.ceil(this.anim.crossed / per));
      for (let i = 0; i < crossing; i++) {
        const e = holding[i % holding.length]!;
        const k = Math.min(1, Math.max(0, (t - 1.0 - (i / crossing) * 0.5) / 0.6));
        if (k <= 0 || k >= 1) continue;
        const x = e.a.x + (e.d.x - e.a.x) * k;
        const y = e.a.y + (e.d.y - e.a.y) * k - Math.sin(k * Math.PI) * 3;
        g.fillStyle(COLOURS.red, 1).fillRect(Math.round(x) - scale, Math.round(y) - 3 * scale, 2 * scale, 3 * scale);
      }
    }
    // 2.0 - 3.2 s: the clash at their rail: flashes, smoke, men falling.
    if (t >= 1.9 && t < 3.3 && holding.length > 0) {
      for (let i = 0; i < 10; i++) {
        const p = this.deckPoint('d', -0.7 + 1.4 * r(), 0.4 + 0.6 * r());
        if (Math.floor((t * 10 + i * 3) % 4) === 0) g.fillStyle(i % 3 ? 0xffffff : 0xffc040, 1).fillRect(p.x - scale, p.y - 4 * scale, 2 * scale, 2 * scale);
      }
      for (let i = 4; i < 10; i++) {
        const p = this.deckPoint('d', -0.6 + 0.2 * (i - 4), 0.8);
        this.puff(i, p.x, p.y - 6, Math.min(1, (t - 1.9) * 1.5), scale);
      }
      const k = Math.min(1, (t - 2.0) / 1.0);
      const fa = Math.round(Math.min(14, this.anim.lostA / per) * k);
      const fd = Math.round(Math.min(14, this.anim.lostD / per) * k);
      for (let i = 0; i < fa + fd; i++) {
        const p = this.deckPoint('d', -0.7 + 1.4 * r(), 0.5 + 0.5 * r());
        g.fillStyle(i < fa ? 0x7a2a20 : 0x24406f, 1).fillRect(p.x - 3 * scale, p.y - scale, 6 * scale, 2 * scale);
      }
    }
  }

  private puff(i: number, x: number, y: number, k: number, scale: number): void {
    const s = this.smoke[i];
    if (!s) return;
    s.setPosition(Math.round(x), Math.round(y - k * 6)).setScale(scale * (0.6 + k)).setAlpha(0.8 * (1 - k * 0.7)).setVisible(true);
  }

  private bar(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, k: number, colour: number): void {
    g.fillStyle(0x10161c, 1).fillRect(x, y, w, h);
    g.fillStyle(colour, 1).fillRect(x, y, Math.round(w * Math.max(0, Math.min(1, k))), h);
  }

  private drawHeader(u: Phaser.GameObjects.Graphics, big: boolean): void {
    const h = this.lay.header;
    this.plate(u, h, COLOURS.plate, COLOURS.edge, 0.95);
    const wave = Math.min(this.info.round + 1, WAVE.maxWaves);
    const titleKind: TextKind = big ? 'big' : 'main';
    this.text(titleKind, this.phase === 'end' ? 'BOARDING' : `BOARDING - WAVE ${wave}/${WAVE.maxWaves}`, h.x + h.w / 2, h.y + 3, '#ffe066');
    const lineY = h.y + (big ? 33 : 14);
    const small: TextKind = big ? 'main' : 'small';
    const me = this.me?.shipClass.toUpperCase() ?? '';
    const foe = this.foe?.shipClass.toUpperCase() ?? '';
    // A computer: the names on the second line (the 16 px title fills the first); a phone: beside the 8 px title.
    const nameY = big ? h.y + 23 : h.y + 3;
    this.text(small, `YOU ${me} ${this.info.myMen} MEN`, h.x + 6, nameY, '#ff9a8a', 0);
    this.text(small, `${foe} ${enemyBand(this.info.foeMen, this.info.round + 1)} MEN`, h.x + h.w - 6, nameY, '#9ab8ff', 1);
    const bw = Math.min(big ? 150 : 90, Math.floor(h.w * 0.22));
    this.text('small', 'MORALE', h.x + 6, lineY, '#cfe6f7', 0);
    this.bar(u, h.x + 6 + 40, lineY + 2, bw, big ? 5 : 4, this.info.moraleA, 0xd8b040);
    this.text('small', 'MORALE', h.x + h.w - 6, lineY, '#cfe6f7', 1);
    this.bar(u, h.x + h.w - 6 - 40 - bw, lineY + 2, bw, big ? 5 : 4, this.info.moraleD, 0xd8b040);
    const ropes = this.info.thrown ? `ROPES ${this.info.ropes} HOLD` : `ROPES ${this.plan?.ropes ?? 0} OF ${this.info.ropeStock}`;
    this.text('small', `${ropes}   ITEMS ${this.info.items}`, h.x + h.w / 2, lineY, '#e8d8a8');
  }

  private drawControls(u: Phaser.GameObjects.Graphics, big: boolean): void {
    const l = this.lay;
    const plan = this.plan;
    if (!plan) return;
    const c = this.ctx();
    const locked = this.phase !== 'plan' || this.waitingStep;
    const label: TextKind = big ? 'main' : 'small';
    const names: Record<SliderKey, string> = { ropes: 'ROPES', boarders: 'BOARDERS', snipers: 'SNIPERS', holders: 'HOLDERS' };
    SLIDERS.forEach((key, i) => {
      const r = l.sliders[i]!;
      const off = key === 'ropes' && c.thrown;
      this.plate(u, r, COLOURS.plate, off ? COLOURS.dim : COLOURS.edge, 0.95);
      const value = plan[key];
      this.text(label, `${names[key]} ${value}`, r.x + r.w / 2, r.y + 3, off ? '#7a8a9a' : '#ffffff');
      const ty = r.y + r.h - (big ? 14 : 10);
      const scale = this.sliderScale(key);
      u.fillStyle(0x30465e, 1).fillRect(r.x + 4, ty, r.w - 8, big ? 5 : 4);
      const kx = sliderKnobX(r, value, scale);
      u.fillStyle(off ? 0x5a6a7a : 0xd04a3a, 1).fillRect(r.x + 4, ty, kx - r.x - 4, big ? 5 : 4);
      u.fillStyle(off ? 0x7a8a9a : 0xffe066, 1).fillRect(kx - (big ? 3 : 2), ty - (big ? 4 : 3), big ? 6 : 4, big ? 13 : 10);
    });
    const st = l.style;
    this.plate(u, st, COLOURS.off, COLOURS.edge, 0.95);
    this.text('small', 'STYLE', st.x + st.w / 2, st.y + 2, '#cfe6f7');
    this.text(big ? 'main' : 'main', styleWord(plan.style), st.x + st.w / 2, st.y + (big ? 14 : 11), '#ffe066');
    this.text('small', this.info.lastEnemy ? `THEY: ${styleWord(this.info.lastEnemy)}` : 'THEY: ?', st.x + st.w / 2, st.y + st.h - (big ? 12 : 10), '#9ab8ff');
    const itemNames: Record<ItemKey, string> = { grape: 'GRAPE', grenades: 'GRENADES', armour: 'ARMOUR', rum: 'RUM' };
    ITEMS.forEach((key, i) => {
      const r = l.items[i]!;
      this.plate(u, r, plan[key] ? COLOURS.on : COLOURS.plate, plan[key] ? 0x9be08b : COLOURS.dim, 0.95);
      this.text('small', itemNames[key], r.x + r.w / 2, r.y + Math.round((r.h - 8) / 2), plan[key] ? '#ffffff' : '#9aa8b4');
    });
    const presetNames: Record<Preset, string> = { rush: 'RUSH', balanced: 'BALANCED', careful: 'CAREFUL' };
    PRESETS.forEach((p, i) => {
      const r = l.presets[i]!;
      const on = !this.auto && this.preset === p;
      this.plate(u, r, on ? 0x274a72 : COLOURS.plate, on ? COLOURS.gold : COLOURS.edge, 0.95);
      this.text(big ? 'main' : 'small', presetNames[p], r.x + r.w / 2, r.y + Math.round((r.h - 8) / 2), on ? '#ffe066' : '#ffffff');
    });
    this.plate(u, l.auto, this.auto ? COLOURS.on : COLOURS.plate, this.auto ? 0x9be08b : COLOURS.edge, 0.95);
    this.text(big ? 'main' : 'small', 'AUTO', l.auto.x + l.auto.w / 2, l.auto.y + Math.round((l.auto.h - 8) / 2), this.auto ? '#ffffff' : '#cfe6f7');
    const share = nextRansomShare(this.info.parleys);
    const canParley = share !== null && this.info.round >= 1;
    this.plate(u, l.ransom, COLOURS.plate, canParley ? COLOURS.edge : COLOURS.dim, 0.95);
    this.text(big ? 'main' : 'small', share !== null ? `RANSOM ${Math.round(share * 100)}%` : 'NO PARLEY', l.ransom.x + l.ransom.w / 2, l.ransom.y + Math.round((l.ransom.h - 8) / 2), canParley ? '#ffffff' : '#6a7a8a');
    this.plate(u, l.leave, COLOURS.plate, COLOURS.edge, 0.95);
    this.text(big ? 'main' : 'small', 'LEAVE', l.leave.x + l.leave.w / 2, l.leave.y + Math.round((l.leave.h - 8) / 2), '#ffffff');
    const a = l.action;
    u.fillStyle(locked ? 0x6a5a2a : COLOURS.gold, 1).fillRect(a.x, a.y, a.w, a.h);
    u.lineStyle(1, 0xffffff, 1).strokeRect(a.x + 0.5, a.y + 0.5, a.w - 1, a.h - 1);
    const kind: TextKind = big ? 'big' : 'main';
    this.text(kind, locked ? '...' : this.auto ? 'AUTO...' : 'ATTACK!', a.x + a.w / 2, a.y + Math.round((a.h - (big ? 16 : 8)) / 2), '#1b1b1b');
    if (locked) u.fillStyle(0x000000, 0.25).fillRect(l.sliders[0]!.x, l.sliders[0]!.y, l.action.x - l.sliders[0]!.x - 2, l.action.y + l.action.h - l.sliders[0]!.y);
  }

  private drawLog(u: Phaser.GameObjects.Graphics, big: boolean): void {
    const l = this.lay;
    const kind: TextKind = big ? 'main' : 'small';
    if (this.logOpen) {
      const sc = l.scene;
      u.fillStyle(0x07111d, 0.9).fillRect(sc.x + 1, sc.y + 1, sc.w - 2, sc.h - 2);
      const lineH = big ? 12 : 10;
      const rows = Math.floor((sc.h - 8) / lineH) - 1;
      const lines = this.logLines.slice(-rows);
      lines.forEach((s, i) => this.text(kind, s, sc.x + 6, sc.y + 4 + i * lineH, '#e8f2fa', 0));
    } else {
      u.fillStyle(0x07111d, 0.75).fillRect(l.log.x, l.log.y, l.log.w, l.log.h);
      this.text(kind, this.logLines[this.logLines.length - 1] ?? '', l.log.x + 4, l.log.y + Math.round((l.log.h - 8) / 2), '#e8f2fa', 0);
    }
    this.plate(u, l.logButton, COLOURS.plate, COLOURS.edge, 0.95);
    this.text(kind, this.logOpen ? '[-]' : '[+]', l.logButton.x + l.logButton.w / 2, l.logButton.y + Math.round((l.logButton.h - 8) / 2), '#ffffff');
  }

  private endButton(): Rect {
    const sc = this.lay.scene;
    const w = this.lay.big ? 160 : 110;
    const h = this.lay.big ? 30 : 22;
    return { x: Math.round(sc.x + (sc.w - w) / 2), y: Math.round(sc.y + sc.h * 0.62), w, h };
  }

  private drawEnd(u: Phaser.GameObjects.Graphics, big: boolean): void {
    const sc = this.lay.scene;
    const e = this.end!;
    u.fillStyle(0x07111d, 0.85).fillRect(sc.x + 1, sc.y + 1, sc.w - 2, sc.h - 2);
    this.text(big ? 'huge' : 'big', e.title, sc.x + sc.w / 2, sc.y + sc.h * 0.25, e.good ? '#7be07b' : '#ff8a7a');
    this.text(big ? 'main' : 'small', e.line, sc.x + sc.w / 2, sc.y + sc.h * 0.25 + (big ? 34 : 22), '#e8f2fa');
    const b = this.endButton();
    u.fillStyle(COLOURS.gold, 1).fillRect(b.x, b.y, b.w, b.h);
    this.text('main', 'CONTINUE', b.x + b.w / 2, b.y + Math.round((b.h - 8) / 2), '#1b1b1b');
  }
}

function frameOf(shipClass: string): number {
  const frames: Record<string, number> = artJson.frames ?? {};
  return frames[shipClass] ?? artJson.frame;
}

/**
 * The crew figures, drawn once into textures (3 x 7 logical px): a hat, a face, a coat in the crew's colour, white trousers,
 * a cutlass. Officers: a black tricorne and gold epaulettes. The fallen lie on their side. A small smoke puff.
 */
function makeFigureTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('bf-a')) return;
  const make = (key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void): void => {
    const g = scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
    draw(g);
    g.generateTexture(key, w, h);
    g.destroy();
  };
  const man = (coat: number, officer: boolean) => (g: Phaser.GameObjects.Graphics): void => {
    g.fillStyle(officer ? 0x111111 : 0x3a2a1a, 1).fillRect(officer ? 0 : 1, 0, officer ? 5 : 3, 1); // hat (a tricorne is wider)
    g.fillStyle(0xe8b890, 1).fillRect(1, 1, 3, 2); // face
    g.fillStyle(coat, 1).fillRect(1, 3, 3, 2); // coat
    if (officer) g.fillStyle(0xffd040, 1).fillRect(0, 3, 1, 1).fillRect(4, 3, 1, 1); // epaulettes
    g.fillStyle(0xf0f0f0, 1).fillRect(1, 5, 3, 2); // trousers
    g.fillStyle(0xd0d8e0, 1).fillRect(4, 2, 1, 3); // the cutlass
  };
  make('bf-a', 5, 7, man(COLOURS.red, false));
  make('bf-ao', 5, 7, man(COLOURS.red, true));
  make('bf-d', 5, 7, man(COLOURS.blue, false));
  make('bf-do', 5, 7, man(COLOURS.blue, true));
  const lying = (officer: boolean) => (g: Phaser.GameObjects.Graphics): void => {
    g.fillStyle(0x8a8a8a, 1).fillRect(0, 1, 7, 2);
    g.fillStyle(0xc8a080, 1).fillRect(0, 1, 2, 2);
    if (officer) g.fillStyle(0xffd040, 1).fillRect(3, 0, 1, 1);
  };
  make('bf-x', 7, 3, lying(false));
  make('bf-xo', 7, 3, lying(true));
  make('bf-smoke', 8, 8, (g) => {
    g.fillStyle(0xe8e8e8, 0.55).fillCircle(4, 4, 4);
    g.fillStyle(0xffffff, 0.7).fillCircle(3, 3, 2);
  });
}
