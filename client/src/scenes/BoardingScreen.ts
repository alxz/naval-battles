import Phaser from 'phaser';
import artJson from '../data/shipArt.json';
import { boardStock, boardingOf } from '../sim/boarding';
import { crewOf } from '../sim/condition';
import { SHIP_CLASSES, WAVE } from '../sim/data';
import type { AttackPlan, Boarding, DefencePlan, ShipState, SimEvent, WaveReport, WaveStyle, World } from '../sim/types';
import { boardingLayout, inside, sliderKnobX, sliderValueAt } from '../view/boardingLayout';
import type { BoardingLayout, Rect } from '../view/boardingLayout';
import {
  CUTTERS_BEFORE,
  DEF_ITEMS,
  DEF_SLIDERS,
  autoAnswer,
  autoDefence,
  presetDefencePlan,
  ransomGold,
  setDefSlider,
  toggleDefItem,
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
import type { DefContext, DefItemKey, DefSliderKey, ItemKey, PlanContext, SliderKey } from '../view/boardingPlan';
import type { Preset } from '../sim/boarding2';
import { ICONS, ICON_COLOURS, iconSize } from '../view/boardingIcons';
import { labelMode, labelModeName, nextLabelMode, setLabelMode } from '../view/labelMode';
import type { IconKey } from '../view/boardingIcons';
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
  onPlan(plan: AttackPlan | DefencePlan): void;
  onParley(share: number): void;
  onLeave(): void;
  onAnswer(answer: 'accept' | 'refuse'): void; // M4e-4: your answer to their ransom demand
  onYield(): void; // M4e-4: you strike in the boarding
  onClosed(): void;
}

type Phase = 'plan' | 'wave' | 'end';
type Mode = 'attack' | 'defence';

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
const STRIKE_CONFIRM = 3; // M4e-4: seconds a first tap on STRIKE waits for the second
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
  private readonly icons: Phaser.GameObjects.Image[] = [];
  private readonly zone: Phaser.GameObjects.Zone;
  private width = 640;
  private height = 400;
  private lay: BoardingLayout = boardingLayout(640, 400);
  private open_ = false;
  private phase: Phase = 'plan';
  private mode: Mode = 'attack';
  private plan: AttackPlan | null = null;
  private dplan: DefencePlan | null = null; // M4e-4: your defence
  private demand: { share: number; gold: number } | null = null; // M4e-4: they ask a ransom (a card with PAY / REFUSE)
  private strikeArmed = 0; // M4e-4: seconds left to confirm STRIKE
  private refused = false;
  private preset: Preset = 'balanced';
  private auto = false;
  private autoClock = 0;
  private logLines: string[] = [];
  private logOpen = false;
  private dragging: SliderKey | DefSliderKey | null = null;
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
  private info = { round: 0, ropes: 0, thrown: false, myMorale: 0.75, foeMorale: 0.75, parleys: 0, lastEnemy: undefined as WaveStyle | undefined, myMen: 0, foeMen: 0, ropeStock: 0, items: 0 };
  private tints = { a: 0xffffff, d: 0xffffff };
  private nations = { a: 'pirates', d: 'pirates' };

  constructor(scene: Phaser.Scene, host: BoardingScreenHost) {
    this.scene = scene;
    this.host = host;
    makeFigureTextures(scene);
    makeIconTextures(scene);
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

  /**
   * Open when your grapple holds (mode 'attack') or when they grapple you (M4e-4, mode 'defence'). Your ship is always on the
   * left (red coats), theirs on the right (blue coats).
   */
  open(world: World, me: ShipState, foe: ShipState, tints: { a: number; d: number }, nations: { a: string; d: string }, mode: Mode = 'attack'): void {
    this.mode = mode;
    this.open_ = true;
    this.phase = 'plan';
    this.end = null;
    this.pendingEnd = null;
    this.pendingReport = null;
    this.waitingStep = false;
    this.parleyAsked = null;
    this.demand = null;
    this.strikeArmed = 0;
    this.officerLostA = false;
    this.officerLostD = false;
    this.lostA = 0;
    this.lostD = 0;
    this.logLines = [mode === 'attack' ? `GRAPPLED! ${crewOf(me)} MEN V ${foe.shipClass.toUpperCase()}` : `BOARDED BY A ${foe.shipClass.toUpperCase()}!`];
    this.logOpen = false;
    this.tints = tints;
    this.nations = nations;
    this.me = me;
    this.foe = foe;
    this.readWorld(world);
    this.freshPlan();
    this.autoClock = 0;
    this.zone.setSize(this.width, this.height).setInteractive();
    this.zone.input?.hitArea.setTo(0, 0, this.width, this.height);
    this.dirty = true;
  }

  /** Events of the step that fought the wave (or answered a ransom). */
  onEvent(e: SimEvent, meId: number): void {
    if (!this.open_) return;
    const att = this.mode === 'attack';
    const ours = (e.type === 'boardWave' && (att ? e.shipId === meId : e.targetId === meId));
    if (ours && e.type === 'boardWave') {
      this.pendingReport ??= e.report ?? { wave: e.wave, lostA: e.lostAttackers, lostD: e.lostDefenders, ropesCut: e.ropesCut, ropesLeft: e.ropesLeft, crossed: 0, broke: false, decks: false, officerA: false, officerD: false, styleA: 'rush', styleD: 'hold', styleWinner: null };
    }
    if (att) {
      if (e.type === 'captured' && e.byShipId === meId) this.pendingEnd = { title: 'SHIP TAKEN!', line: `YOU LOST ${e.lostAttackers}, THEY LOST ${e.lostDefenders}. PLUNDER: ${e.gold} GOLD`, good: true };
      if (e.type === 'repelled' && e.shipId === meId) this.pendingEnd = { title: 'THROWN BACK!', line: `YOU LOST ${e.lostAttackers} MEN, KILLED ${e.lostDefenders}`, good: false };
      if (e.type === 'parted' && e.shipId === meId) this.pendingEnd = { title: 'ROPES CUT!', line: `THE SHIPS PART AFTER ${e.waves} WAVES`, good: false };
      if (e.type === 'ransom' && e.shipId === meId) this.pendingEnd = { title: 'RANSOM PAID!', line: `+${e.gold} GOLD. THE SHIPS PART`, good: true };
      if (e.type === 'withdrew' && e.shipId === meId) this.pendingEnd = { title: 'CAST OFF', line: `YOU LEFT AFTER ${e.waves} WAVES`, good: false };
    } else {
      if (e.type === 'captured' && e.shipId === meId) this.pendingEnd = { title: 'YOUR SHIP IS TAKEN', line: `YOU LOST ${e.lostDefenders}, KILLED ${e.lostAttackers}`, good: false };
      if (e.type === 'repelled' && e.targetId === meId) this.pendingEnd = { title: 'THROWN BACK!', line: `THE BOARDERS GIVE UP. YOU LOST ${e.lostDefenders}`, good: true };
      if (e.type === 'parted' && e.targetId === meId) this.pendingEnd = { title: 'ROPES CUT!', line: 'YOUR CUTTERS SET YOU FREE', good: true };
      if (e.type === 'ransom' && e.targetId === meId) this.pendingEnd = { title: 'RANSOM PAID', line: `-${e.gold} GOLD. THEY CAST OFF`, good: false };
      if (e.type === 'withdrew' && e.targetId === meId) this.pendingEnd = { title: 'THEY CAST OFF!', line: `THEY GIVE UP AFTER ${e.waves} WAVES`, good: true };
    }
    if (e.type === 'parleyRefused' && e.targetId === meId) this.refused = true;
  }

  /** Enter / Space, 1-3, 4 from the scene's keys. */
  key(k: 'attack' | 'auto' | 0 | 1 | 2): void {
    if (!this.open_) return;
    if (this.phase === 'end') {
      if (k === 'attack') this.close();
      return;
    }
    if (this.demand || this.phase !== 'plan' || this.waitingStep) return;
    if (k === 'attack') this.attack();
    else if (k === 'auto') this.toggleAuto();
    else this.pickPreset(PRESETS[k]!);
  }

  update(world: World, dt: number): void {
    if (!this.open_) return;
    const b = this.me ? boardingOf(world, this.me.id) : undefined;
    if (this.strikeArmed > 0) {
      this.strikeArmed = Math.max(0, this.strikeArmed - dt);
      if (this.strikeArmed === 0) this.dirty = true;
    }
    if (this.waitingStep) {
      // The step with our plan has run when a wave came, the parley closed, they asked a ransom, or the boarding ended.
      const ended = !b || (this.mode === 'attack' ? b.attackerId !== this.me?.id : b.defenderId !== this.me?.id);
      const fought = this.pendingReport !== null;
      const answered = this.parleyAsked !== null && (!b || !b.parley);
      const asked = this.mode === 'defence' && !!b && b.parley?.from === 'attacker' && b.waiting === 'parley';
      if (ended || fought || answered || asked) {
        this.waitingStep = false;
        if (this.parleyAsked !== null && !this.pendingEnd && b && this.refused) this.logLines.push(`THEY REFUSE ${Math.round(this.parleyAsked * 100)}%!`);
        this.parleyAsked = null;
        this.refused = false;
        if (fought) this.startWave(b);
        else if (ended) this.finish(this.pendingEnd ?? { title: 'THE FIGHT IS OVER', line: '', good: false });
        else if (asked && b?.parley) this.showDemand(b.parley.share);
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
          if (this.auto) this.freshPlan();
          else this.keepPlan();
          this.autoClock = 0;
        }
        this.dirty = true;
      }
    } else if (this.phase === 'plan' && this.auto && !this.waitingStep) {
      this.autoClock += dt;
      if (this.autoClock >= AUTO_DELAY) {
        if (this.demand) this.answer(autoAnswer(this.info.myMen, this.info.foeMen, this.info.myMorale, this.demand.share));
        else this.attack();
      }
    }
    if (this.dirty) this.draw();
    this.drawFx();
  }

  // --- actions ------------------------------------------------------------------------------------------------------

  private ctx(): PlanContext {
    return { crew: this.info.myMen, ropeStock: this.info.ropeStock, items: this.info.items, ropesNow: this.info.ropes, thrown: this.info.thrown };
  }

  private dctx(): DefContext {
    return { crew: this.info.myMen, items: this.info.items, ropes: this.info.ropes, thrown: this.info.thrown };
  }

  /** A new plan for this mode: AUTO's, or the chosen preset's. */
  private freshPlan(): void {
    if (this.mode === 'attack') {
      this.plan = this.auto ? autoPlan(this.ctx(), this.info.foeMen, this.info.myMorale, this.info.lastEnemy) : presetPlan(this.preset, this.ctx(), this.info.lastEnemy);
    } else {
      this.dplan = this.auto ? autoDefence(this.dctx(), this.info.foeMen, this.info.myMorale, this.info.lastEnemy) : presetDefencePlan(this.preset, this.dctx(), this.info.lastEnemy);
    }
  }

  /** The last plan carried to the next wave, fitted to the men and ropes left. */
  private keepPlan(): void {
    if (this.mode === 'attack') {
      const p = this.plan ?? presetPlan(this.preset, this.ctx(), this.info.lastEnemy);
      this.plan = setSlider(p, this.ctx(), 'boarders', p.boarders);
    } else {
      const p = this.dplan ?? presetDefencePlan(this.preset, this.dctx(), this.info.lastEnemy);
      this.dplan = setDefSlider(p, this.dctx(), 'cutters', p.cutters);
    }
  }

  private attack(): void {
    const plan = this.mode === 'attack' ? this.plan : this.dplan;
    if (!plan || this.phase !== 'plan' || this.waitingStep || this.demand) return;
    this.pendingReport = null;
    this.waitingStep = true;
    this.host.onPlan(plan);
  }

  private toggleAuto(): void {
    this.auto = !this.auto;
    this.autoClock = 0;
    if (this.auto) this.freshPlan();
    this.dirty = true;
  }

  private pickPreset(p: Preset): void {
    this.preset = p;
    this.auto = false;
    this.freshPlan();
    this.dirty = true;
  }

  /** They demand a ransom (you defend): a card with PAY / REFUSE over the scene. */
  private showDemand(share: number): void {
    const gold = ransomGold(this.me?.gold ?? 0, share);
    this.demand = { share, gold };
    this.autoClock = 0;
    this.logLines.push(`THEY DEMAND ${Math.round(share * 100)}%: ${gold} GOLD`);
  }

  private answer(a: 'accept' | 'refuse'): void {
    if (!this.demand) return;
    this.logLines.push(a === 'accept' ? 'YOU PAY THE RANSOM' : 'YOU REFUSE TO PAY!');
    this.demand = null;
    this.waitingStep = true;
    this.host.onAnswer(a);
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
    this.demand = null;
    this.logLines.push(card.title);
    this.dirty = true;
  }

  private startWave(b: Boarding | undefined): void {
    const r = b?.report && b.report.wave === this.pendingReport?.wave ? b.report : this.pendingReport!;
    this.pendingReport = null;
    const att = this.mode === 'attack';
    for (const line of reportLines(r, att ? 'attacker' : 'defender')) this.logLines.push(line);
    // Left (a) is always you, right (d) always them.
    const myLost = att ? r.lostA : r.lostD;
    const foeLost = att ? r.lostD : r.lostA;
    this.lostA += myLost;
    this.lostD += foeLost;
    if (att ? r.officerA : r.officerD) this.officerLostA = true;
    if (att ? r.officerD : r.officerA) this.officerLostD = true;
    const sent = att ? (this.plan?.boarders ?? 0) : Math.round(this.info.foeMen * 0.5);
    this.anim = { t: 0, lostA: myLost, lostD: foeLost, ropesCut: r.ropesCut, crossed: r.crossed || Math.min(sent, Math.max(0, r.ropesLeft) * WAVE.menPerRope), decks: r.decks, seed: r.wave * 7919 + r.lostA * 31 + r.lostD };
    this.phase = 'wave';
  }

  private readWorld(world: World): void {
    const me = this.me ? world.ships.find((s) => s.id === this.me!.id) : undefined;
    const foe = this.foe ? world.ships.find((s) => s.id === this.foe!.id) : undefined;
    if (me) this.me = me;
    if (foe) this.foe = foe;
    const b = me ? boardingOf(world, me.id) : undefined;
    const stock = me ? boardStock(me) : { ropes: 0, items: 0 };
    const att = this.mode === 'attack';
    this.info = {
      round: b?.round ?? this.info.round,
      ropes: b?.ropes ?? 0,
      thrown: b?.thrown ?? false,
      myMorale: b ? (att ? b.moraleA : b.moraleD) : this.info.myMorale,
      foeMorale: b ? (att ? b.moraleD : b.moraleA) : this.info.foeMorale,
      parleys: b?.parleys ?? this.info.parleys,
      lastEnemy: att ? b?.styleD : b?.styleA,
      myMen: me ? Math.floor(crewOf(me)) : 0,
      foeMen: foe ? Math.floor(crewOf(foe)) : 0,
      ropeStock: stock.ropes,
      items: stock.items,
    };
  }

  private demandButtons(): { pay: Rect; refuse: Rect } {
    const sc = this.lay.scene;
    const w = this.lay.big ? 130 : 90;
    const h = this.lay.big ? 30 : 22;
    const y = Math.round(sc.y + sc.h * 0.6);
    return { pay: { x: Math.round(sc.x + sc.w / 2 - w - 8), y, w, h }, refuse: { x: Math.round(sc.x + sc.w / 2 + 8), y, w, h } };
  }

  private tap(x: number, y: number): void {
    const l = this.lay;
    if (inside(l.modeButton, x, y)) {
      const next = nextLabelMode(labelMode());
      setLabelMode(next);
      this.logLines.push(`BUTTONS: ${labelModeName(next)}`);
      this.dirty = true;
      return;
    }
    if (this.phase === 'end') {
      if (inside(this.endButton(), x, y)) this.close();
      return;
    }
    if (this.demand) {
      const d = this.demandButtons();
      if (inside(d.pay, x, y)) this.answer('accept');
      else if (inside(d.refuse, x, y)) this.answer('refuse');
      else if (inside(l.auto, x, y)) this.toggleAuto();
      return;
    }
    if (inside(l.logButton, x, y) || (this.logOpen && inside(l.scene, x, y))) {
      this.logOpen = !this.logOpen;
      this.dirty = true;
      return;
    }
    if (this.phase !== 'plan' || this.waitingStep) return;
    if (this.mode === 'attack') this.tapAttack(x, y);
    else this.tapDefence(x, y);
    PRESETS.forEach((p, i) => {
      if (inside(l.presets[i]!, x, y)) this.pickPreset(p);
    });
    if (inside(l.auto, x, y)) this.toggleAuto();
    if (inside(l.action, x, y)) this.attack();
    const share = nextRansomShare(this.info.parleys);
    if (inside(l.ransom, x, y) && share !== null && this.info.round >= 1) {
      this.parleyAsked = share;
      this.refused = false;
      this.logLines.push(this.mode === 'attack' ? `YOU DEMAND ${Math.round(share * 100)}% OF THEIR GOLD` : `YOU OFFER ${Math.round(share * 100)}% OF YOUR GOLD`);
      this.waitingStep = true;
      this.host.onParley(share);
    }
    this.dirty = true;
  }

  private tapAttack(x: number, y: number): void {
    const l = this.lay;
    if (!this.plan) return;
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
    if (inside(l.leave, x, y)) {
      this.waitingStep = true;
      this.host.onLeave();
    }
  }

  private tapDefence(x: number, y: number): void {
    const l = this.lay;
    if (!this.dplan) return;
    const c = this.dctx();
    DEF_SLIDERS.forEach((key, i) => {
      if (!inside(l.sliders[i]!, x, y)) return;
      this.dragging = key;
      this.auto = false;
      this.drag(x);
    });
    if (inside(l.style, x, y)) {
      this.dplan = { ...this.dplan, style: nextStyle(this.dplan.style) };
      this.auto = false;
    }
    DEF_ITEMS.forEach((key, i) => {
      if (inside(l.items[i]!, x, y)) {
        this.dplan = toggleDefItem(this.dplan!, c, key);
        this.auto = false;
      }
    });
    // STRIKE asks once more: the first tap arms it for STRIKE_CONFIRM seconds ("SURE?"), the second strikes.
    if (inside(l.leave, x, y)) {
      if (this.strikeArmed > 0) {
        this.strikeArmed = 0;
        this.logLines.push('YOU STRIKE YOUR COLOURS');
        this.waitingStep = true;
        this.host.onYield();
      } else this.strikeArmed = STRIKE_CONFIRM;
    }
  }

  private drag(x: number): void {
    if (!this.dragging) return;
    const i = (this.mode === 'attack' ? (SLIDERS as readonly string[]) : (DEF_SLIDERS as readonly string[])).indexOf(this.dragging);
    if (i < 0) return;
    const at = sliderValueAt(this.lay.sliders[i]!, x, this.sliderScale(this.dragging));
    if (this.mode === 'attack' && this.plan) {
      const key = this.dragging as SliderKey;
      const c = this.ctx();
      const v = Math.max(sliderMin(this.plan, c, key), at);
      this.plan = setSlider(this.plan, c, key, Math.min(v, sliderMax(this.plan, c, key)));
    } else if (this.mode === 'defence' && this.dplan) {
      this.dplan = setDefSlider(this.dplan, this.dctx(), this.dragging as DefSliderKey, at);
    }
    this.dirty = true;
  }

  /** A slider's full scale: its own limit with the others at 0, so the knob does not jump while the others change. */
  private sliderScale(key: SliderKey | DefSliderKey): number {
    if (this.mode === 'defence') {
      const c = this.dctx();
      if (key === 'cutters') return Math.max(1, c.thrown ? 2 * c.ropes : Math.floor(c.crew * CUTTERS_BEFORE));
      return Math.max(1, Math.floor(c.crew));
    }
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
    for (const i of this.icons) i.setVisible(false);
    this.zone.disableInteractive();
  }

  private textIndex = 0;
  private text(kind: TextKind, words: string | readonly string[], x: number, y: number, colour = '#ffffff', originX = 0.5, maxW = 0): Phaser.GameObjects.Text {
    let t = this.texts[this.textIndex];
    if (!t) {
      t = this.scene.add.text(0, 0, '', textStyle(kind, colour)).setScrollFactor(0).setDepth(DEPTH + 5);
      this.texts.push(t);
    }
    // M4e-5: a text that has a box (maxW) never leaves it. `words` may list shorter wordings, tried in order at the same
    // size; if none fits, the last one steps the size down (24 > 16 > 8 px, then the narrow font) and as a last resort is
    // cut. The width is measured from the real picture, so both fonts are right.
    const variants = typeof words === 'string' ? [words] : words;
    const ladder: TextKind[] = ['huge', 'big', 'main', 'small'];
    let k = kind;
    this.applyKind(t, k, colour);
    let s = variants[0] ?? '';
    paint(t, s, colour);
    if (maxW > 0) {
      for (const v of variants) {
        s = v;
        paint(t, s, colour);
        if (t.width <= maxW) break;
      }
      let at = ladder.indexOf(k);
      while (t.width > maxW && at < ladder.length - 1) {
        at++;
        k = ladder[at]!;
        this.applyKind(t, k, colour);
        paint(t, s, colour);
      }
      let cut = s;
      while (t.width > maxW && cut.length > 1) {
        cut = cut.slice(0, -1);
        paint(t, cut, colour);
      }
    }
    // Whole pixels only: a centred text of odd width would sit on a half pixel and shimmer, so the left edge is rounded.
    t.setOrigin(0, 0).setPosition(Math.round(x - t.width * originX), Math.round(y + (kindPx(kind) - kindPx(k)) / 2)).setVisible(true);
    this.textIndex++;
    return t;
  }

  private applyKind(t: Phaser.GameObjects.Text, kind: TextKind, colour: string): void {
    const style = textStyle(kind, colour);
    if (t.style.fontFamily !== style.fontFamily || t.style.fontSize !== style.fontSize) t.setStyle(style);
  }

  private iconIndex = 0;
  /** A pictogram (white, tinted) centred at (cx, cy); `scale` whole numbers only. */
  private icon(key: IconKey, cx: number, cy: number, tint: number, scale: number): void {
    let im = this.icons[this.iconIndex];
    if (!im) {
      im = this.scene.add.image(0, 0, `bi-${key}`).setScrollFactor(0).setDepth(DEPTH + 5);
      this.icons.push(im);
    }
    const size = iconSize(key);
    im.setTexture(`bi-${key}`).setOrigin(0, 0).setScale(scale).setTint(tint).setVisible(true);
    im.setPosition(Math.round(cx - (size.w * scale) / 2), Math.round(cy - (size.h * scale) / 2));
    this.iconIndex++;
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
    this.iconIndex = 0;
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
    if (this.demand && this.phase === 'plan') this.drawDemand(u, big);
    if (this.phase === 'end' && this.end) this.drawEnd(u, big);
    const shipsShown = this.phase !== 'end' && !this.logOpen && !this.demand;
    for (const o of [this.shipA, this.sailsA, this.shipD, this.sailsD, this.flagA, this.flagD]) if (!shipsShown) o.setVisible(false);
    for (let i = this.textIndex; i < this.texts.length; i++) this.texts[i]!.setVisible(false);
    for (let i = this.iconIndex; i < this.icons.length; i++) this.icons[i]!.setVisible(false);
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
    const dplan = this.mode === 'defence' ? this.dplan : null;
    const up = (side: 'a' | 'd', men: number): void => {
      // Snipers up in the rigging: above the deck, near the masts.
      const sn = Math.ceil(men / per);
      for (let i = 0; i < sn; i++) {
        const p = this.deckPoint(side, -0.3 + (0.6 * i) / Math.max(1, sn), 0);
        figs.push({ x: p.x, y: p.y - Math.round(this.hullSpan(side).half * 0.55), side, officer: false, fallen: false });
      }
    };
    if (dplan && this.phase !== 'end') {
      // M4e-4: your defence: line 1 at the rail toward them, line 2 behind it, cutters at the rope ends, the rest aft.
      place('a', dplan.line1, -0.7, 0.7, 0.55, 0.85, !this.officerLostA);
      place('a', dplan.line2, -0.6, 0.6, 0.05, 0.35);
      place('a', dplan.cutters, -0.6, 0.6, 0.95, 1.0);
      place('a', Math.max(0, myMen - dplan.line1 - dplan.line2 - dplan.cutters - dplan.snipers), -0.5, 0.4, -0.75, -0.3);
      up('a', dplan.snipers);
    } else if (plan && this.mode === 'attack' && this.phase !== 'end') {
      const committed = plan.boarders + plan.snipers + plan.holders;
      place('a', plan.boarders, -0.7, 0.7, 0.55, 0.85, !this.officerLostA);
      place('a', plan.holders, -0.6, 0.6, 0.95, 1.0);
      place('a', Math.max(0, myMen - committed), -0.6, 0.5, -0.7, -0.1);
      up('a', plan.snipers);
    } else {
      place('a', myMen, -0.6, 0.6, -0.5, 0.8, !this.officerLostA);
    }
    // Theirs, as we expect it (we do not see their plan): defending, a line at the rail and one behind; attacking (M4e-4),
    // boarders crowding their rail, a few up in the rigging, the rest aft.
    if (this.mode === 'attack') {
      place('d', foeMen * 0.5, -0.7, 0.7, 0.6, 0.9, !this.officerLostD);
      place('d', foeMen * 0.3, -0.6, 0.6, 0.1, 0.4);
      place('d', foeMen * 0.2, -0.5, 0.5, -0.7, -0.3);
    } else {
      place('d', foeMen * 0.55, -0.7, 0.7, 0.6, 0.95, !this.officerLostD);
      up('d', foeMen * 0.1);
      place('d', foeMen * 0.35, -0.5, 0.5, -0.7, -0.2);
    }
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
      if (!f || this.phase === 'end' || this.logOpen || this.demand) return void img.setVisible(false);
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
    if (!this.open_ || this.phase === 'end' || this.logOpen || this.demand) return;
    const thrown = this.info.thrown;
    const planned = this.mode === 'attack' ? (this.plan?.ropes ?? 0) : 0; // defending, we see their ropes only once thrown
    const ropes = this.phase === 'wave' ? this.info.ropes + this.anim.ropesCut : thrown ? this.info.ropes : planned;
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
      if (this.auto && !this.waitingStep && !this.demand) {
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
        // Attacking, your men cross to them; defending (M4e-4), theirs cross to you.
        const from = this.mode === 'attack' ? e.a : e.d;
        const to = this.mode === 'attack' ? e.d : e.a;
        const x = from.x + (to.x - from.x) * k;
        const y = from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * 3;
        g.fillStyle(this.mode === 'attack' ? COLOURS.red : COLOURS.blue, 1).fillRect(Math.round(x) - scale, Math.round(y) - 3 * scale, 2 * scale, 3 * scale);
      }
    }
    // 2.0 - 3.2 s: the clash at their rail: flashes, smoke, men falling.
    if (t >= 1.9 && t < 3.3 && holding.length > 0) {
      const rail = this.mode === 'attack' ? 'd' : 'a'; // the clash is on the defender's deck
      for (let i = 0; i < 10; i++) {
        const p = this.deckPoint(rail, -0.7 + 1.4 * r(), 0.4 + 0.6 * r());
        if (Math.floor((t * 10 + i * 3) % 4) === 0) g.fillStyle(i % 3 ? 0xffffff : 0xffc040, 1).fillRect(p.x - scale, p.y - 4 * scale, 2 * scale, 2 * scale);
      }
      for (let i = 4; i < 10; i++) {
        const p = this.deckPoint(rail, -0.6 + 0.2 * (i - 4), 0.8);
        this.puff(i, p.x, p.y - 6, Math.min(1, (t - 1.9) * 1.5), scale);
      }
      const k = Math.min(1, (t - 2.0) / 1.0);
      const fa = Math.round(Math.min(14, this.anim.lostA / per) * k);
      const fd = Math.round(Math.min(14, this.anim.lostD / per) * k);
      for (let i = 0; i < fa + fd; i++) {
        const p = this.deckPoint(rail, -0.7 + 1.4 * r(), 0.5 + 0.5 * r());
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
    const word = this.mode === 'attack' ? 'BOARDING' : 'BOARDED!';
    const title = this.text(titleKind, this.phase === 'end' ? word : `${word} - WAVE ${wave}/${WAVE.maxWaves}`, h.x + h.w / 2, h.y + 3, '#ffe066', 0.5, h.w - 12);
    const lineY = h.y + (big ? 33 : 14);
    const small: TextKind = big ? 'main' : 'small';
    const me = this.me?.shipClass.toUpperCase() ?? '';
    const foe = this.foe?.shipClass.toUpperCase() ?? '';
    // A computer: the names on the second line (the 16 px title fills the first); a phone: beside the 8 px title.
    const nameY = big ? h.y + 23 : h.y + 3;
    const nameW = big ? Math.floor(h.w / 2) - 10 : Math.floor((h.w - title.width) / 2) - 10;
    this.text(small, [`YOU ${me} ${this.info.myMen} MEN`, `${me} ${this.info.myMen}`, `${this.info.myMen}`], h.x + 6, nameY, '#ff9a8a', 0, nameW);
    const band = enemyBand(this.info.foeMen, this.info.round + 1);
    this.text(small, [`${foe} ${band} MEN`, `${foe} ${band}`, band], h.x + h.w - 6, nameY, '#9ab8ff', 1, nameW);
    const bw = Math.min(big ? 150 : 90, Math.floor(h.w * 0.22));
    this.text('small', 'MORALE', h.x + 6, lineY, '#cfe6f7', 0);
    this.bar(u, h.x + 6 + 40, lineY + 2, bw, big ? 5 : 4, this.info.myMorale, 0xd8b040);
    this.text('small', 'MORALE', h.x + h.w - 6, lineY, '#cfe6f7', 1);
    this.bar(u, h.x + h.w - 6 - 40 - bw, lineY + 2, bw, big ? 5 : 4, this.info.foeMorale, 0xd8b040);
    const ropes =
      this.mode === 'defence'
        ? this.info.thrown
          ? `THEIR ROPES ${this.info.ropes}`
          : 'ROPES: NOT YET'
        : this.info.thrown
          ? `ROPES ${this.info.ropes} HOLD`
          : `ROPES ${this.plan?.ropes ?? 0} OF ${this.info.ropeStock}`;
    const ropeNum = this.mode === 'defence' ? (this.info.thrown ? `${this.info.ropes}` : '-') : this.info.thrown ? `${this.info.ropes}` : `${this.plan?.ropes ?? 0}/${this.info.ropeStock}`;
    const midW = h.w - 2 * (6 + 40 + bw) - 8;
    const full = this.text('small', `${ropes}   ITEMS ${this.info.items}`, h.x + h.w / 2, lineY, '#e8d8a8', 0.5);
    if (full.width > midW) {
      // Too narrow for the words: pictograms (anchor = ropes, bomb = items) and the numbers.
      this.textIndex--;
      const a = this.text('small', ropeNum, 0, lineY, '#e8d8a8', 0);
      const b = this.text('small', `${this.info.items}`, 0, lineY, '#e8d8a8', 0);
      const total = 12 + 2 + a.width + 8 + 10 + 2 + b.width;
      let cx = h.x + (h.w - total) / 2;
      this.icon('anchor', cx + 6, lineY + 4, 0xe8d8a8, 1);
      a.setX(Math.round(cx + 14));
      cx += 14 + a.width + 8;
      this.icon('bomb', cx + 5, lineY + 4, 0xe8d8a8, 1);
      b.setX(Math.round(cx + 12));
    }
  }

  /** The four sliders and four items of this mode: label, value, scale, greyed. */
  private controlRows(): { sliders: { name: string; value: number; scale: number; off: boolean }[]; items: { name: string; on: boolean }[]; style: WaveStyle } | null {
    if (this.mode === 'attack') {
      const plan = this.plan;
      if (!plan) return null;
      const c = this.ctx();
      const names: Record<SliderKey, string> = { ropes: 'ROPES', boarders: 'BOARDERS', snipers: 'SNIPERS', holders: 'HOLDERS' };
      const itemNames: Record<ItemKey, string> = { grape: 'GRAPE', grenades: 'GRENADES', armour: 'ARMOUR', rum: 'RUM' };
      return {
        sliders: SLIDERS.map((k) => ({ name: names[k], value: plan[k], scale: this.sliderScale(k), off: k === 'ropes' && c.thrown })),
        items: ITEMS.map((k) => ({ name: itemNames[k], on: plan[k] })),
        style: plan.style,
      };
    }
    const plan = this.dplan;
    if (!plan) return null;
    const names: Record<DefSliderKey, string> = { line1: 'LINE 1', line2: 'LINE 2', snipers: 'SNIPERS', cutters: 'CUTTERS' };
    const itemNames: Record<DefItemKey, string> = { nets: 'NETS', grenades: 'GRENADES', armour: 'ARMOUR', rum: 'RUM' };
    return {
      sliders: DEF_SLIDERS.map((k) => ({ name: names[k], value: plan[k], scale: this.sliderScale(k), off: false })),
      items: DEF_ITEMS.map((k) => ({ name: itemNames[k], on: plan[k] })),
      style: plan.style,
    };
  }

  /**
   * One labelled control (M4e-5): a coloured pictogram and a short word as a group centred in `r`, by the player's choice
   * (labelMode): 'both' (default), 'icons' only, or 'text' only. `words` lists wordings from long to short; the first that fits
   * is used (an empty last one leaves the pictogram alone). Pictograms keep their own colours; `dim` greys them.
   */
  private labelled(r: Rect, key: IconKey | null, words: readonly string[], colour: string, dim: boolean, big: boolean, kindOverride?: TextKind): void {
    const mode = labelMode();
    const scale = big ? 2 : 1;
    const midY = r.y + Math.round((r.h - 8) / 2);
    const tint = dim ? 0x7a8a9a : 0xffffff;
    const showIcon = key !== null && mode !== 'text';
    const showWord = mode !== 'icons' || key === null;
    if (!showWord) {
      this.icon(key!, r.x + r.w / 2, r.y + r.h / 2, tint, scale);
      return;
    }
    const iw = showIcon ? iconSize(key!).w * scale : 0;
    const gap = showIcon ? 4 : 0;
    // In text-only mode the words are not trimmed to nothing: drop an empty wording.
    const list = showIcon ? words : words.filter((w) => w !== '');
    const kind: TextKind = kindOverride ?? (mode === 'text' ? (big ? 'main' : 'small') : 'small');
    const t = this.text(kind, list.length > 0 ? list : [''], 0, midY, colour, 0, r.w - iw - gap - 6);
    const total = iw + (t.text === '' ? 0 : gap) + t.width;
    const x0 = r.x + (r.w - total) / 2;
    if (showIcon) this.icon(key!, x0 + iw / 2, r.y + r.h / 2, tint, scale);
    t.setX(Math.round(x0 + iw + (t.text === '' ? 0 : gap)));
  }

  /** Like `labelled`, but the pictogram is always drawn at 1 x (the small item boxes). */
  private labelledSmall(r: Rect, key: IconKey | null, words: readonly string[], colour: string, dim: boolean): void {
    this.labelled(r, key, words, colour, dim, false);
  }

  private drawControls(u: Phaser.GameObjects.Graphics, big: boolean): void {
    const l = this.lay;
    const rows = this.controlRows();
    if (!rows) return;
    const locked = this.phase !== 'plan' || this.waitingStep || this.demand !== null;
    const mode = labelMode();
    const sc = big ? 2 : 1; // pictograms: whole-number scale
    const iconPx = (key: IconKey): number => iconSize(key).w * sc;
    const sliderIcons: Record<string, IconKey[]> = {
      ROPES: ['anchor'], BOARDERS: ['cutlass'], SNIPERS: ['sight'], HOLDERS: ['shield'], 'LINE 1': ['shield'], 'LINE 2': ['shield', 'shield'], CUTTERS: ['axe'],
    };
    const shortName: Record<string, string> = { ROPES: 'ROPES', BOARDERS: 'BOARD', SNIPERS: 'SNIPE', HOLDERS: 'HOLD', 'LINE 1': 'L1', 'LINE 2': 'L2', CUTTERS: 'CUT' };
    rows.sliders.forEach((sl, i) => {
      const r = l.sliders[i]!;
      this.plate(u, r, COLOURS.plate, sl.off ? COLOURS.dim : COLOURS.edge, 0.95);
      const tint = sl.off ? 0x7a8a9a : 0xffffff;
      const keys = mode === 'text' ? [] : (sliderIcons[sl.name] ?? []);
      const colour = sl.off ? '#7a8a9a' : '#ffffff';
      // Words from long to short; the exact number always stays.
      const words = mode === 'icons' ? [`${sl.value}`] : [`${sl.name} ${sl.value}`, `${shortName[sl.name] ?? sl.name} ${sl.value}`, `${sl.value}`];
      const iconsW = keys.reduce((n, k) => n + iconPx(k) + 1, -1);
      const num = this.text('small', words, 0, r.y + 3 + (big ? 7 : 0), colour, 0, r.w - 8 - (keys.length > 0 ? iconsW + 4 : 0));
      const total = (keys.length > 0 ? iconsW + 4 : 0) + num.width;
      let cx = r.x + (r.w - total) / 2;
      const rowMid = r.y + 3 + (big ? 11 : 4);
      keys.forEach((k) => {
        this.icon(k, cx + iconPx(k) / 2, rowMid, tint, sc);
        cx += iconPx(k) + 1;
      });
      num.setX(Math.round(cx + (keys.length > 0 ? 3 : 0)));
      const ty = r.y + r.h - (big ? 14 : 10);
      u.fillStyle(0x30465e, 1).fillRect(r.x + 4, ty, r.w - 8, big ? 5 : 4);
      const kx = sliderKnobX(r, sl.value, sl.scale);
      u.fillStyle(sl.off ? 0x5a6a7a : this.mode === 'attack' ? 0xd04a3a : 0x3f6fd0, 1).fillRect(r.x + 4, ty, kx - r.x - 4, big ? 5 : 4);
      u.fillStyle(sl.off ? 0x7a8a9a : 0xffe066, 1).fillRect(kx - (big ? 3 : 2), ty - (big ? 4 : 3), big ? 6 : 4, big ? 13 : 10);
    });
    const st = l.style;
    this.plate(u, st, COLOURS.off, COLOURS.edge, 0.95);
    this.text('small', 'STYLE', st.x + st.w / 2, st.y + 2, '#cfe6f7', 0.5, st.w - 4);
    this.text('main', styleWord(rows.style), st.x + st.w / 2, st.y + (big ? 14 : 11), '#ffe066', 0.5, st.w - 4);
    this.text('small', this.info.lastEnemy ? `THEY: ${styleWord(this.info.lastEnemy)}` : 'THEY: ?', st.x + st.w / 2, st.y + st.h - (big ? 12 : 10), '#9ab8ff', 0.5, st.w - 4);
    const itemIcons: Record<string, IconKey> = { GRAPE: 'grape', GRENADES: 'bomb', ARMOUR: 'helmet', RUM: 'bottle', NETS: 'net' };
    const itemWords: Record<string, string[]> = { GRAPE: ['GRAPE'], GRENADES: ['GRENADES', 'BOMBS', 'BOMB'], ARMOUR: ['ARMOUR', 'ARMOR', 'MAIL'], RUM: ['RUM'], NETS: ['NETS', 'NET'] };
    rows.items.forEach((it, i) => {
      const r = l.items[i]!;
      this.plate(u, r, it.on ? COLOURS.on : COLOURS.plate, it.on ? 0x9be08b : COLOURS.dim, 0.95);
      const ik = itemIcons[it.name];
      const words = itemWords[it.name] ?? [it.name];
      // A computer draws the pictogram at its size (12 px); a phone's item row is only 14 px high, so it also stays 1 x.
      const rr: Rect = { ...r };
      this.labelledSmall(rr, ik ?? null, [...words, ''], it.on ? '#ffffff' : '#9aa8b4', !it.on);
    });
    const presetNames: Record<Preset, string[]> = { rush: ['RUSH'], balanced: ['BALANCED', 'BALANCE', 'BAL'], careful: ['CAREFUL', 'CARE'] };
    const presetIcons: Record<Preset, IconKey> = { rush: 'rush', balanced: 'balance', careful: 'eye' };
    PRESETS.forEach((p, i) => {
      const r = l.presets[i]!;
      const on = !this.auto && this.preset === p;
      this.plate(u, r, on ? 0x274a72 : COLOURS.plate, on ? COLOURS.gold : COLOURS.edge, 0.95);
      this.labelled(r, presetIcons[p], [...presetNames[p], ''], on ? '#ffe066' : '#ffffff', false, big);
    });
    this.plate(u, l.auto, this.auto ? COLOURS.on : COLOURS.plate, this.auto ? 0x9be08b : COLOURS.edge, 0.95);
    this.labelled(l.auto, 'auto', ['AUTO', ''], this.auto ? '#ffffff' : '#cfe6f7', false, big);
    const share = nextRansomShare(this.info.parleys);
    const canParley = share !== null && this.info.round >= 1;
    this.plate(u, l.ransom, COLOURS.plate, canParley ? COLOURS.edge : COLOURS.dim, 0.95);
    const verb = this.mode === 'attack' ? 'RANSOM' : 'OFFER';
    const pct = share !== null ? `${Math.round(share * 100)}%` : '';
    this.labelled(l.ransom, 'coin', share !== null ? [`${verb} ${pct}`, pct] : ['NO PARLEY', ''], canParley ? '#ffffff' : '#6a7a8a', !canParley, big);
    const armed = this.strikeArmed > 0;
    this.plate(u, l.leave, armed ? 0x6a1c1c : COLOURS.plate, armed ? 0xff8a7a : COLOURS.edge, 0.95);
    if (armed) this.labelled(l.leave, 'flag', ['SURE?', ''], '#ffd0c8', false, big);
    else this.labelled(l.leave, this.mode === 'attack' ? 'exit' : 'flag', this.mode === 'attack' ? ['LEAVE', ''] : ['STRIKE', ''], '#ffffff', false, big);
    const a = l.action;
    u.fillStyle(locked ? 0x6a5a2a : COLOURS.gold, 1).fillRect(a.x, a.y, a.w, a.h);
    u.lineStyle(1, 0xffffff, 1).strokeRect(a.x + 0.5, a.y + 0.5, a.w - 1, a.h - 1);
    const go = this.mode === 'attack' ? 'ATTACK!' : 'HOLD!';
    const actionWords = locked ? ['...'] : this.auto ? ['AUTO...'] : [go, go.replace('!', '')];
    this.labelled({ x: a.x, y: a.y + (big ? 8 : 4), w: a.w, h: a.h - (big ? 16 : 8) }, this.mode === 'attack' ? 'swords' : 'shield', actionWords, '#1b1b1b', locked, big, big ? 'big' : 'main');
    if (locked) u.fillStyle(0x000000, 0.25).fillRect(l.sliders[0]!.x, l.sliders[0]!.y, l.action.x - l.sliders[0]!.x - 2, l.action.y + l.action.h - l.sliders[0]!.y);
  }

  /** M4e-4: their ransom demand over the scene: the share, the gold, PAY and REFUSE (AUTO answers by the bots' rule). */
  private drawDemand(u: Phaser.GameObjects.Graphics, big: boolean): void {
    const d = this.demand!;
    const sc = this.lay.scene;
    u.fillStyle(0x07111d, 0.82).fillRect(sc.x + 1, sc.y + 1, sc.w - 2, sc.h - 2);
    this.text(big ? 'big' : 'main', 'THEY DEMAND A RANSOM', sc.x + sc.w / 2, sc.y + sc.h * 0.22, '#ffe066', 0.5, sc.w - 12);
    this.text(big ? 'main' : 'small', `${Math.round(d.share * 100)}% OF YOUR GOLD: ${d.gold} GOLD. THEY CAST OFF IF YOU PAY`, sc.x + sc.w / 2, sc.y + sc.h * 0.22 + (big ? 26 : 16), '#e8f2fa', 0.5, sc.w - 12);
    const bt = this.demandButtons();
    u.fillStyle(COLOURS.gold, 1).fillRect(bt.pay.x, bt.pay.y, bt.pay.w, bt.pay.h);
    this.labelled(bt.pay, 'coin', ['PAY', ''], '#1b1b1b', false, false, 'main');
    u.fillStyle(0x6a1c1c, 1).fillRect(bt.refuse.x, bt.refuse.y, bt.refuse.w, bt.refuse.h);
    u.lineStyle(1, 0xffffff, 1).strokeRect(bt.refuse.x + 0.5, bt.refuse.y + 0.5, bt.refuse.w - 1, bt.refuse.h - 1);
    this.labelled(bt.refuse, 'cross', ['REFUSE', 'NO', ''], '#ffffff', false, false, 'main');
    if (this.auto) {
      u.fillStyle(COLOURS.gold, 0.5).fillRect(bt.pay.x, bt.pay.y + bt.pay.h + 4, Math.round((bt.refuse.x + bt.refuse.w - bt.pay.x) * Math.min(1, this.autoClock / AUTO_DELAY)), 2);
    }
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
      lines.forEach((s, i) => this.text(kind, s, sc.x + 6, sc.y + 4 + i * lineH, '#e8f2fa', 0, sc.w - 12));
    } else {
      u.fillStyle(0x07111d, 0.75).fillRect(l.log.x, l.log.y, l.log.w, l.log.h);
      this.text(kind, this.logLines[this.logLines.length - 1] ?? '', l.log.x + 4, l.log.y + Math.round((l.log.h - 8) / 2), '#e8f2fa', 0, l.log.w - 8);
    }
    this.plate(u, l.modeButton, COLOURS.plate, COLOURS.edge, 0.95);
    const mode = labelMode();
    this.text('small', mode === 'both' ? 'I+A' : mode === 'icons' ? 'I' : 'A', l.modeButton.x + l.modeButton.w / 2, l.modeButton.y + Math.floor((l.modeButton.h - 8) / 2), '#ffe066', 0.5, l.modeButton.w - 4);
    this.plate(u, l.logButton, COLOURS.plate, COLOURS.edge, 0.95);
    this.icon(this.logOpen ? 'cross' : 'lines', l.logButton.x + l.logButton.w / 2, l.logButton.y + l.logButton.h / 2, 0xffffff, 1);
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
    this.text(big ? 'huge' : 'big', e.title, sc.x + sc.w / 2, sc.y + sc.h * 0.25, e.good ? '#7be07b' : '#ff8a7a', 0.5, sc.w - 12);
    this.text(big ? 'main' : 'small', e.line, sc.x + sc.w / 2, sc.y + sc.h * 0.25 + (big ? 34 : 22), '#e8f2fa', 0.5, sc.w - 12);
    const b = this.endButton();
    u.fillStyle(COLOURS.gold, 1).fillRect(b.x, b.y, b.w, b.h);
    this.text('main', 'CONTINUE', b.x + b.w / 2, b.y + Math.round((b.h - 8) / 2), '#1b1b1b', 0.5, b.w - 8);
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

const KIND_PX: Record<TextKind, number> = { small: 8, main: 8, big: 16, huge: 24 };
function kindPx(kind: TextKind): number {
  return KIND_PX[kind];
}

/** One white texture per pictogram (view/boardingIcons.ts). */
function makeIconTextures(scene: Phaser.Scene): void {
  (Object.keys(ICONS) as IconKey[]).forEach((key) => {
    if (scene.textures.exists(`bi-${key}`)) return;
    const rows = ICONS[key];
    const size = iconSize(key);
    const colours = ICON_COLOURS[key];
    const g = scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const c = row[x];
        if (c === '.' || c === undefined) continue;
        g.fillStyle(c === 'a' ? colours.accent : c === 'w' ? 0xffffff : colours.base, 1).fillRect(x, y, 1, 1);
      }
    });
    g.generateTexture(`bi-${key}`, size.w, size.h);
    g.destroy();
  });
}
