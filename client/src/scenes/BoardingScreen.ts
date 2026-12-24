import Phaser from 'phaser';
import artJson from '../data/shipArt.json';
import { boardStock, boardingOf } from '../sim/boarding';
import { crewOf } from '../sim/condition';
import { BOARD_CRIES, NET, WAVE } from '../sim/data';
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
  waveResultCard,
} from '../view/boardingPlan';
import type { DefContext, DefItemKey, DefSliderKey, ItemKey, PlanContext, SliderKey } from '../view/boardingPlan';
import { nestPlaces } from '../sim/boarding2';
import type { Preset } from '../sim/boarding2';
import { iconSize } from '../view/boardingIcons';
import { makeIconTextures } from './iconTextures';
import { labelMode, labelModeName, nextLabelMode, setLabelMode, useDefaultLabelMode } from '../view/labelMode';
import type { LabelMode } from '../view/labelMode';
import type { IconKey } from '../view/boardingIcons';
import { HOVER_SECONDS, LONG_PRESS_SECONDS, PRESS_SLOP_PX, TIP_STAY_SECONDS, tipBox, tipText, wrapWords } from '../view/boardingTips';
import type { TipKey } from '../view/boardingTips';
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
  onSound(): void; // M4e-5b: sound on / off (the whole game)
  sfx(key: 'musket' | 'steel' | 'roar' | 'cannon' | 'hit_wood', loudness: number, pan: number): void; // M4e-5c: boarding sounds
  soundOn(): boolean;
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

/** M4e-5b: a smoke puff that grows, fades and drifts with the wind (screen px). */
interface Puff {
  x: number;
  y: number;
  age: number;
  life: number;
  size: number; // px at the start
  grey: boolean; // dark (powder) or white
}

/** A bright flash (muzzle, grenade) for a short time. */
interface Flash {
  x: number;
  y: number;
  age: number;
  life: number;
  r: number;
  hot: boolean; // a grenade: orange and bigger
}

const POOL = 110;
const WAIT_FAILSAFE_SECONDS = 1.5; // M4g-5
const WAVE_SECONDS = 3.6; // the animation of one wave
const END_SECONDS = 15; // M4c-7: the end card goes away by itself (CONTINUE sooner)
const RESULT_SECONDS = 6; // M4f-2: the wave result card stays this long (a tap, Enter or Space closes it sooner)
const AUTO_DELAY = 0.9; // AUTO presses ATTACK! this long after the plan shows
const STRIKE_CONFIRM = 3; // M4e-4: seconds a first tap on STRIKE waits for the second
const SHIP_FRAME_A = 11; // of 32: bow south-west (your ship, on the left)
const SHIP_FRAME_D = 5; // bow south-east (theirs, on the right)
const DEPTH = 200;
const WIDEN = 1.5; // M4e-5b (your wish 6 Dec): the ships are drawn 1.5 x wider, room for crews, nets and fights
const PUFFS = 90; // smoke puffs in the pool
const VISIBLE_TOP = 0.28; // the ship pictures: the mast tops are this far down the frame
const VISIBLE_H = 0.64; // and the ship is this tall (share of the frame)
const FLAG_W = 14; // the flag pictures are 14 x 10
const FLAG_H = 10;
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
  private puffs: Puff[] = [];
  private flashes: Flash[] = [];
  /** UI 4 (your wish 10 Dec): the fallen go over the rail into the sea, float a moment and melt away. */
  // UI 5: the fallen go over the side as the crew's own pictures, turned on their backs (a quarter, then a half turn), then into the sea.
  private bodies: { x: number; y: number; vx: number; vy: number; rot: number; spin: number; waterY: number; age: number; key: string; wet: boolean }[] = [];
  private bodyImgs: Phaser.GameObjects.Image[] = [];
  private fired = new Set<string>(); // which shots of this wave were already fired (each fires once)
  private wind = { x: 1, y: 0 }; // where the smoke drifts (screen, px per second)
  private readonly fx: Phaser.GameObjects.Graphics;
  private readonly ui: Phaser.GameObjects.Graphics;
  private readonly tipG: Phaser.GameObjects.Graphics; // M4e-5b: the tip box, over the texts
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
  private netLeft = -1; // MP-2 (LAN rules): whole seconds until the host decides for us (-1: not waiting / Solo)
  private logOpen = false;
  private toastText = '';
  private toastLeft = 0;
  private endLeft = 0; // M4c-7: the end card closes itself after END_SECONDS
  private dragging: SliderKey | DefSliderKey | null = null;
  private waitingStep = false; // a plan or a parley was sent; the next step answers
  private waitSince = 0; // M4g-5: seconds the screen has waited for that step (a failsafe frees the buttons)
  private parleyAsked: number | null = null;
  private refusedDemand = false; // BS-1a: we said FIGHT ON; without a plan under way no wave follows, so the closed talk ends the wait
  private anim = { t: 0, lostA: 0, lostD: 0, ropesCut: 0, crossed: 0, decks: false, seed: 1 };
  private end: EndCard | null = null;
  private pendingEnd: EndCard | null = null;
  private pendingReport: WaveReport | null = null;
  private lastReport: WaveReport | null = null; // M4f-2: the wave just fought, for the result card
  private resultCard: { title: string; lines: string[]; left: number } | null = null; // M4f-2: the card in the middle after a wave
  private officerLostA = false;
  private officerLostD = false;
  private dirty = true;
  // M4e-5b: tips. A press waits to see if it is a tap (on release) or a long press (a tip); the mouse resting shows a tip too.
  private pressAt: { x: number; y: number; t: number; moved: boolean; acted: boolean; tip: boolean } | null = null;
  private hoverAt: { x: number; y: number; t: number; key: TipKey | null } | null = null;
  private tip: { key: TipKey; rect: Rect; stay: number } | null = null; // stay: seconds left (Infinity while hovered)
  private pulse = 0; // M4e-5b: BOARDED! blinks red and yellow
  private vetAtOpen = 0; // M4e-5c: your crew's veterancy (%) when the boarding began
  // What the screen knows of the fight (refreshed from the world between waves).
  private me: ShipState | null = null;
  private foe: ShipState | null = null;
  private info = { round: 0, ropes: 0, thrown: false, myMorale: 0.75, foeMorale: 0.75, parleys: 0, lastEnemy: undefined as WaveStyle | undefined, heard: undefined as WaveStyle | undefined, myMen: 0, foeMen: 0, ropeStock: 0, items: 0 };
  private tints = { a: 0xffffff, d: 0xffffff };
  private nations = { a: 'pirates', d: 'pirates' };

  constructor(scene: Phaser.Scene, host: BoardingScreenHost) {
    this.scene = scene;
    this.host = host;
    makeFigureTextures(scene);
    makeIconTextures(scene);
    // Order matters (see the Phaser notes): plates, pictures, effects, texts last.
    this.bg = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH);
    const img = (d: number): Phaser.GameObjects.Image => scene.add.image(0, 0, 'bf-p1-a').setScrollFactor(0).setDepth(d).setVisible(false);
    this.shipA = img(DEPTH + 1);
    this.sailsA = img(DEPTH + 1.1);
    this.shipD = img(DEPTH + 1);
    this.sailsD = img(DEPTH + 1.1);
    this.flagA = img(DEPTH + 1.2).setOrigin(0, 1);
    this.flagD = img(DEPTH + 1.2).setOrigin(1, 1);
    for (let i = 0; i < POOL; i++) this.figures.push(img(DEPTH + 2).setOrigin(0.5, 1));
    for (let i = 0; i < 28; i++) this.bodyImgs.push(img(DEPTH + 2.2).setOrigin(0.5, 0.5));
    for (let i = 0; i < PUFFS; i++) this.smoke.push(scene.add.image(0, 0, 'bf-smoke').setScrollFactor(0).setDepth(DEPTH + 3).setVisible(false));
    this.fx = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH + 2.5);
    this.ui = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH + 4);
    this.tipG = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH + 6.5);
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 6);
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer) => this.press(p.x, p.y));
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.open_) return;
      if (this.dragging && p.isDown) this.drag(p.x);
      if (this.pressAt && Math.hypot(p.x - this.pressAt.x, p.y - this.pressAt.y) > PRESS_SLOP_PX) this.pressAt.moved = true;
      if (!p.isDown && !p.wasTouch) this.hover(p.x, p.y);
    });
    scene.input.on('pointerup', (p: Phaser.Input.Pointer) => this.release(p.x, p.y));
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
    if (!this.lay.big) useDefaultLabelMode('icons'); // M4c-5b: a phone: pictograms only, unless the player chose otherwise
    this.phase = 'plan';
    this.end = null;
    this.pendingEnd = null;
    this.pendingReport = null;
    this.lastReport = null;
    this.resultCard = null;
    this.waitingStep = false;
    this.parleyAsked = null;
    this.refusedDemand = false;
    this.demand = null;
    this.strikeArmed = 0;
    this.officerLostA = false;
    this.officerLostD = false;
    this.lostA = 0;
    this.lostD = 0;
    this.logLines = [mode === 'attack' ? `GRAPPLED! ${Math.floor(crewOf(me))} MEN V ${foe.shipClass.toUpperCase()}` : `BOARDED BY A ${foe.shipClass.toUpperCase()}!`];
    this.logOpen = false;
    this.pressAt = null;
    this.hoverAt = null;
    this.tip = null;
    this.puffs = [];
    this.flashes = [];
    this.bodies = [];
    this.fired.clear();
    // The smoke goes where the wind blows (the wind comes FROM fromRad), on the screen as on the chart (north up).
    const toRad = world.wind.fromRad + Math.PI;
    const speed = 10 + 22 * world.wind.strength;
    this.wind = { x: Math.cos(toRad) * speed, y: Math.sin(toRad) * speed * 0.5 };
    this.tints = tints;
    this.nations = nations;
    this.me = me;
    this.foe = foe;
    this.vetAtOpen = Math.round((me.veterancy ?? 0) * 100);
    this.readWorld(world);
    this.hearCry(world);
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
      if (k === 'attack' && !this.logOpen) this.close();
      else if (k === 'attack') {
        this.logOpen = false;
        this.dirty = true;
      }
      return;
    }
    if (this.resultCard) {
      this.resultCard = null;
      this.dirty = true;
      if (k === 'attack') return;
    }
    if (this.demand || this.phase !== 'plan' || this.waitingStep) return;
    if (k === 'attack') this.attack();
    else if (k === 'auto') this.toggleAuto();
    else this.pickPreset(PRESETS[k]!);
  }

  update(world: World, dt: number): void {
    if (!this.open_) return;
    this.updateTips(dt);
    if (this.mode === 'defence' && this.phase !== 'end') {
      const before = Math.floor(this.pulse / 0.5);
      this.pulse += dt;
      if (Math.floor(this.pulse / 0.5) !== before) this.dirty = true;
    }
    const b = this.me ? boardingOf(world, this.me.id) : undefined;
    if (this.strikeArmed > 0) {
      this.strikeArmed = Math.max(0, this.strikeArmed - dt);
      if (this.strikeArmed === 0) this.dirty = true;
    }
    if (this.waitingStep) {
      this.waitSince += dt;
      if (this.waitSince > WAIT_FAILSAFE_SECONDS) {
        // M4g-5 (your log 9 Dec): a step that brings no answer must not lock the screen: free the buttons, the player tries again.
        this.waitingStep = false;
        this.waitSince = 0;
        this.parleyAsked = null;
        this.dirty = true;
      }
    }
    if (this.waitingStep) {
      // The step with our plan has run when a wave came, the parley closed, they asked a ransom, or the boarding ended.
      const ended = !b || (this.mode === 'attack' ? b.attackerId !== this.me?.id : b.defenderId !== this.me?.id);
      const fought = this.pendingReport !== null;
      const answered = this.parleyAsked !== null && (!b || !b.parley);
      const asked = this.mode === 'defence' && !!b && b.parley?.from === 'attacker';
      const settled = this.refusedDemand && !!b && !b.parley && !(this.mode === 'attack' ? b.attPlan : b.defPlan);
      if (ended || fought || answered || asked || settled) {
        this.waitingStep = false;
        this.refusedDemand = false;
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
    // MP-2 (LAN rules): the sea does not wait for this screen. A wave (AUTO, our plan was late), the end of the boarding or a
    // demand refused by the timer can come while we still plan.
    if (world.net && this.phase === 'plan' && !this.waitingStep) {
      const ended = !b || (this.mode === 'attack' ? b.attackerId !== this.me?.id : b.defenderId !== this.me?.id);
      if (this.demand && (!b || !b.parley)) {
        this.demand = null;
        this.logLines.push('TIME UP: REFUSED');
        this.dirty = true;
      }
      if (this.pendingReport !== null && b && !ended) {
        this.logLines.push('TIME UP: AUTO WAVE');
        this.startWave(b);
        this.dirty = true;
      } else if (ended || this.pendingEnd) {
        this.finish(this.pendingEnd ?? { title: 'THE FIGHT IS OVER', line: '', good: false });
        this.dirty = true;
      }
    }
    const left = world.net && b?.waiting ? Math.max(0, Math.ceil((b.waiting === 'parley' ? NET.parleyAnswerSeconds : NET.boardPlanSeconds) - (b.waitSeconds ?? 0))) : -1;
    if (left !== this.netLeft) {
      this.netLeft = left;
      this.dirty = true;
    }
    // M4g-5: a ransom asked of you is always shown, whatever the screen was doing when it came.
    if (this.mode === 'defence' && this.phase === 'plan' && !this.waitingStep && !this.demand && b?.parley?.from === 'attacker') {
      this.showDemand(b.parley.share);
      this.dirty = true;
    }
    if (this.toastLeft > 0) {
      this.toastLeft -= dt;
      if (this.toastLeft <= 0) this.dirty = true;
    }
    if (this.phase === 'end' && !this.logOpen) {
      this.endLeft -= dt;
      if (this.endLeft <= 0) return void this.close();
    }
    if (this.resultCard) {
      this.resultCard.left -= dt;
      if (this.resultCard.left <= 0 || this.phase !== 'plan') {
        this.resultCard = null;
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
          this.hearCry(world);
          if (this.lastReport) this.resultCard = { ...waveResultCard(this.lastReport, this.mode === 'attack' ? 'attacker' : 'defender', this.info), left: RESULT_SECONDS };
          if (this.auto) this.freshPlan();
          else this.keepPlan();
          this.autoClock = 0;
        }
        this.dirty = true;
      }
    } else if (this.phase === 'plan' && this.auto && !this.waitingStep) {
      this.autoClock += dt;
      if (this.autoClock >= AUTO_DELAY) {
        if (this.demand) this.answer(this.demand.gold < 1 ? 'refuse' : autoAnswer(this.info.myMen, this.info.foeMen, this.info.myMorale, this.demand.share));
        else this.attack();
      }
    }
    if (this.dirty) this.draw();
    this.drawFx(dt);
  }

  // --- actions ------------------------------------------------------------------------------------------------------

  private ctx(): PlanContext {
    return { crew: this.info.myMen, ropeStock: this.info.ropeStock, items: this.info.items, ropesNow: this.info.ropes, thrown: this.info.thrown, nests: nestPlaces(this.me?.shipClass ?? '') };
  }

  private dctx(): DefContext {
    return { crew: this.info.myMen, items: this.info.items, ropes: this.info.ropes, thrown: this.info.thrown, nests: nestPlaces(this.me?.shipClass ?? '') };
  }

  /** A new plan for this mode: AUTO's, or the chosen preset's. */
  private freshPlan(): void {
    if (this.mode === 'attack') {
      this.plan = this.auto ? autoPlan(this.ctx(), this.info.foeMen, this.info.myMorale, this.info.heard ?? this.info.lastEnemy) : presetPlan(this.preset, this.ctx(), this.info.heard ?? this.info.lastEnemy);
    } else {
      this.dplan = this.auto ? autoDefence(this.dctx(), this.info.foeMen, this.info.myMorale, this.info.heard ?? this.info.lastEnemy) : presetDefencePlan(this.preset, this.dctx(), this.info.heard ?? this.info.lastEnemy);
    }
  }

  /** The last plan carried to the next wave, fitted to the men and ropes left. */
  private keepPlan(): void {
    if (this.mode === 'attack') {
      const p = this.plan ?? presetPlan(this.preset, this.ctx(), this.info.heard ?? this.info.lastEnemy);
      this.plan = setSlider(p, this.ctx(), 'boarders', p.boarders);
    } else {
      const p = this.dplan ?? presetDefencePlan(this.preset, this.dctx(), this.info.heard ?? this.info.lastEnemy);
      this.dplan = setDefSlider(p, this.dctx(), 'cutters', p.cutters);
    }
  }

  private attack(): void {
    const plan = this.mode === 'attack' ? this.plan : this.dplan;
    if (!plan || this.phase !== 'plan' || this.waitingStep || this.demand) return;
    this.pendingReport = null;
    this.waitingStep = true;
    this.waitSince = 0;
    this.host.onPlan(plan);
  }

  /** M4c-5: a phone's preset list is open (a long press on the preset button). */
  private presetMenuOpen = false;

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
    const gold = ransomGold(Math.floor(this.me?.gold ?? 0), share);
    this.demand = { share, gold };
    this.autoClock = 0;
    this.logLines.push(`THEY DEMAND ${Math.round(share * 100)}%: ${gold} GOLD`);
  }

  private answer(a: 'accept' | 'refuse'): void {
    if (!this.demand) return;
    this.logLines.push(a === 'accept' ? 'YOU PAY THE RANSOM' : 'YOU REFUSE TO PAY!');
    this.demand = null;
    this.refusedDemand = a === 'refuse';
    this.waitingStep = true;
    this.waitSince = 0;
    this.host.onAnswer(a);
    this.dirty = true;
  }

  private close(): void {
    this.presetMenuOpen = false;
    this.open_ = false;
    this.hideAll();
    this.host.onClosed();
  }

  private finish(card: EndCard): void {
    this.phase = 'end';
    this.endLeft = END_SECONDS;
    this.end = card;
    this.demand = null;
    this.logLines.push(card.title);
    // M4e-5c: a fought boarding won makes your crew more veteran (better snipers, harder blows).
    const vet = Math.round((this.me?.veterancy ?? 0) * 100);
    if (card.good && vet > this.vetAtOpen) this.logLines.push(`YOUR CREW: VETERANS ${vet}% (+${vet - this.vetAtOpen})`);
    this.dirty = true;
  }

  private startWave(b: Boarding | undefined): void {
    const r = b?.report && b.report.wave === this.pendingReport?.wave ? b.report : this.pendingReport!;
    this.pendingReport = null;
    this.lastReport = r;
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
    this.fired.clear();
    this.phase = 'wave';
  }

  /** BS-1a: the log shows what their captain cries before the coming wave (it may be a lie). The new screen will show it by him. */
  private hearCry(world: World): void {
    const b = this.me ? boardingOf(world, this.me.id) : undefined;
    const cry = this.mode === 'attack' ? b?.cryD : b?.cryA;
    if (cry) this.logLines.push(`THEY SHOUT: ${BOARD_CRIES[cry.style][cry.line] ?? ''}`);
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
      heard: (att ? b?.cryD : b?.cryA)?.style, // BS-1a: what their captain cries now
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
    if (this.resultCard && inside(this.cardRect(), x, y)) {
      this.resultCard = null; // M4f-2: a tap on the card or the scene closes it
      this.dirty = true;
      return;
    }
    const sideOn = !this.sideHidden(); // M4c-7: the side buttons lie under every card and the tactic list
    if (sideOn && inside(l.modeButton, x, y)) {
      const next = nextLabelMode(labelMode());
      setLabelMode(next);
      this.toastText = `BUTTONS: ${labelModeName(next)}`; // M4c-7: a small note in the log bar, not a log line
      this.toastLeft = 2;
      this.dirty = true;
      return;
    }
    if (sideOn && inside(l.soundButton, x, y)) {
      this.host.onSound();
      this.dirty = true;
      return;
    }
    if ((sideOn && inside(l.logButton, x, y)) || (this.logOpen && inside(l.scene, x, y))) {
      // M4e-5b (your test 6 Dec): the log opens also after the fight, to read how it went.
      this.logOpen = !this.logOpen;
      this.dirty = true;
      return;
    }
    if (this.phase === 'end') {
      if (inside(this.endButton(), x, y)) this.close();
      return;
    }
    if (this.demand) {
      const d = this.demandButtons();
      if (inside(d.pay, x, y)) this.answer(this.demand && this.demand.gold >= 1 ? 'accept' : 'refuse'); // UI 3: no gold, no deal
      else if (inside(d.refuse, x, y)) this.answer('refuse');
      else if (inside(l.auto, x, y)) this.toggleAuto();
      return;
    }
    // M4g-5: the ways out (LEAVE / STRIKE, RANSOM / OFFER) work in every plan state, also while a step is awaited.
    if (this.phase === 'plan' && this.tapExit(x, y)) {
      this.dirty = true;
      return;
    }
    if (this.phase !== 'plan' || this.waitingStep) return;
    if (this.presetMenuOpen) {
      const k = l.presetMenu.findIndex((r) => inside(r, x, y));
      if (k >= 0) this.pickPreset(PRESETS[k]!);
      this.presetMenuOpen = false;
      this.dirty = true;
      return;
    }
    if (l.presets.length === 1 && inside(l.presets[0]!, x, y)) {
      this.pickPreset(PRESETS[(PRESETS.indexOf(this.preset) + 1) % PRESETS.length]!);
      return;
    }
    if (this.mode === 'attack') this.tapAttack(x, y);
    else this.tapDefence(x, y);
    if (l.presets.length === PRESETS.length) {
      PRESETS.forEach((p, i) => {
        if (inside(l.presets[i]!, x, y)) this.pickPreset(p);
      });
    }
    if (inside(l.auto, x, y)) this.toggleAuto();
    if (inside(l.action, x, y)) this.attack();
    this.dirty = true;
  }

  /** M4g-5: LEAVE / STRIKE and RANSOM / OFFER, always pressable. Returns true when the tap was on one of them. */
  private tapExit(x: number, y: number): boolean {
    const l = this.lay;
    if (inside(l.leave, x, y)) {
      if (this.mode === 'attack') {
        this.waitingStep = true;
        this.waitSince = 0;
        this.host.onLeave();
      } else if (this.strikeArmed > 0) {
        // STRIKE asks once more: the first tap arms it for STRIKE_CONFIRM seconds ("SURE?"), the second strikes.
        this.strikeArmed = 0;
        this.logLines.push('YOU STRIKE YOUR COLOURS');
        this.waitingStep = true;
        this.waitSince = 0;
        this.host.onYield();
      } else this.strikeArmed = STRIKE_CONFIRM;
      return true;
    }
    const share = nextRansomShare(this.info.parleys);
    if (inside(l.ransom, x, y)) {
      if (share !== null && (this.info.round >= 1 || this.mode === 'defence') && !this.demand && (this.mode === 'attack' || (this.me?.gold ?? 0) >= 1)) {
        this.parleyAsked = share;
        this.refused = false;
        this.logLines.push(this.mode === 'attack' ? `YOU DEMAND ${Math.round(share * 100)}% OF THEIR GOLD` : `YOU OFFER ${Math.round(share * 100)}% OF YOUR GOLD`);
        this.waitingStep = true;
        this.waitSince = 0;
        this.host.onParley(share);
      }
      return true;
    }
    return false;
  }

  /** A finger or the mouse goes down: sliders move at once; everything else waits for the release (a tap) or a long press (a tip). */
  private press(x: number, y: number): void {
    this.tip = null;
    this.hoverAt = null;
    const onSlider = this.lay.sliders.some((r) => inside(r, x, y)) && this.phase === 'plan' && !this.waitingStep && !this.demand && !this.logOpen;
    this.pressAt = { x, y, t: 0, moved: false, acted: onSlider, tip: false };
    if (onSlider) this.tap(x, y);
    this.dirty = true;
  }

  private release(x: number, y: number): void {
    this.dragging = null;
    const p = this.pressAt;
    this.pressAt = null;
    if (!this.open_ || !p) return;
    if (p.tip) {
      if (this.tip) this.tip.stay = TIP_STAY_SECONDS;
      return;
    }
    if (!p.acted && Math.hypot(x - p.x, y - p.y) <= PRESS_SLOP_PX * 2) this.tap(p.x, p.y);
  }

  private hover(x: number, y: number): void {
    const c = this.controlAt(x, y);
    const key = c?.key ?? null;
    if (!this.hoverAt || this.hoverAt.key !== key) {
      this.hoverAt = { x, y, t: 0, key };
      if (this.tip && this.tip.stay === Infinity && this.tip.key !== key) {
        this.tip = null;
        this.dirty = true;
      }
    }
  }

  private updateTips(dt: number): void {
    const p = this.pressAt;
    if (p && !p.tip && !p.moved) {
      p.t += dt;
      const c = p.t >= LONG_PRESS_SECONDS ? this.controlAt(p.x, p.y) : null;
      if (c && this.lay.presets.length === 1 && c.key === 'rush' && this.phase === 'plan' && !this.waitingStep) {
        p.tip = true; // M4c-5: a long press on the phone's preset button opens the list of the three
        this.presetMenuOpen = true;
        this.dirty = true;
      } else if (c) {
        p.tip = true;
        this.dragging = null;
        this.tip = { ...c, stay: Infinity };
        this.dirty = true;
      }
    }
    const h = this.hoverAt;
    if (h && h.key && !this.pressAt && !this.tip) {
      h.t += dt;
      const c = h.t >= HOVER_SECONDS ? this.controlAt(h.x, h.y) : null;
      if (c) {
        this.tip = { ...c, stay: Infinity };
        this.dirty = true;
      }
    }
    if (this.tip && this.tip.stay !== Infinity) {
      this.tip.stay -= dt;
      if (this.tip.stay <= 0) {
        this.tip = null;
        this.dirty = true;
      }
    }
  }

  /** The control under (x, y) and the tip it has (null: none there, or covered by a card). */
  private controlAt(x: number, y: number): { key: TipKey; rect: Rect } | null {
    const l = this.lay;
    const att = this.mode === 'attack';
    const list: [Rect, TipKey][] = this.sideHidden() ? [] : [[l.soundButton, 'sound'], [l.modeButton, 'labels'], [l.logButton, 'log']];
    if (this.phase !== 'end' && !this.demand && !this.resultCard && !this.logOpen) {
      const sliders: TipKey[] = att ? ['ropes', 'boarders', 'snipers', 'holders'] : ['line1', 'line2', 'defSnipers', 'cutters'];
      const items: TipKey[] = att ? ['grape', 'grenades', 'armour', 'rum'] : ['nets', 'grenades', 'armour', 'rum'];
      l.sliders.forEach((r, i) => list.push([r, sliders[i]!]));
      if (!this.sideHidden()) l.items.forEach((r, i) => list.push([r, items[i]!]));
      const presets: TipKey[] = ['rush', 'balanced', 'careful'];
      l.presets.forEach((r, i) => list.push([r, presets[i]!]));
      list.push([l.style, 'style'], [l.auto, 'auto'], [l.ransom, att ? 'ransom' : 'offer'], [l.leave, att ? 'leave' : 'strike'], [l.action, att ? 'attack' : 'hold']);
    }
    const hit = list.find(([r]) => inside(r, x, y));
    return hit ? { key: hit[1], rect: hit[0] } : null;
  }

  /** The tip box over everything: words wrapped to the box, above the control (below when there is no room). */
  /** M4c-7: the card of a wave result covers the scene and the row of sliders under it. */
  private cardRect(): Rect {
    const l = this.lay;
    const bottom = l.sliders[0] ? l.sliders[0].y + l.sliders[0].h : l.scene.y + l.scene.h;
    return { x: l.scene.x, y: l.scene.y, w: l.scene.w, h: bottom - l.scene.y };
  }

  /** M4c-7: something lies over the scene: the side buttons (log, sound, labels, items) hide. */
  private sideHidden(): boolean {
    return this.logOpen || this.demand !== null || this.phase === 'end' || this.resultCard !== null || this.presetMenuOpen;
  }

  private drawTip(u: Phaser.GameObjects.Graphics, big: boolean): void {
    if (!this.tip) return;
    const kind: TextKind = big ? 'main' : 'small';
    const lineH = big ? 12 : 9;
    const maxW = Math.min(big ? 340 : 200, this.width - 16); // M4c-5c: a phone's tip is narrower and tighter
    const probe = this.text(kind, '', 0, -100, '#ffffff', 0);
    const measure = (str: string): number => {
      paint(probe, str, '#ffffff');
      return probe.width;
    };
    const lines = wrapWords(tipText(this.tip.key), maxW - 12, measure);
    this.textIndex--;
    probe.setVisible(false);
    const w = Math.min(maxW, Math.max(...lines.map(measure)) + 12);
    const box = tipBox(this.tip.rect, w, lines.length * lineH + 8, { w: this.width, h: this.height });
    u.fillStyle(0x1a1408, 0.97).fillRect(box.x, box.y, box.w, box.h);
    u.lineStyle(1, COLOURS.gold, 1).strokeRect(box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1);
    u.lineStyle(1, COLOURS.gold, 0.8).strokeRect(this.tip.rect.x + 0.5, this.tip.rect.y + 0.5, this.tip.rect.w - 1, this.tip.rect.h - 1);
    lines.forEach((line, i) => this.text(kind, line, box.x + 6, box.y + 4 + i * lineH, '#ffe8b0', 0, box.w - 8).setDepth(DEPTH + 7));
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
    this.tipG.clear();
    for (const o of [this.shipA, this.sailsA, this.shipD, this.sailsD, this.flagA, this.flagD, ...this.figures, ...this.smoke, ...this.bodyImgs]) o.setVisible(false);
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
    t.setDepth(DEPTH + 5);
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

  /**
   * M4e-5b (your wish 6 Dec): the ships fill the scene. The bigger of the two sets the scale: its picture reaches from the
   * top of the scene to below the bottom (the bowsprit may hide under the controls); the other is drawn at the same scale,
   * so a sloop beside a frigate looks small. Both are 1.5 x wider (WIDEN). Quarter steps, so the pixels stay even.
   */
  private shipScale(): number {
    const sc = this.lay.scene;
    const fa = frameOf(this.me?.shipClass ?? 'sloop') * 2;
    const fd = frameOf(this.foe?.shipClass ?? 'sloop') * 2;
    // Measured on the pictures (frame 11 and 5 of 32): the ship fills 28% .. 92% of its frame's height and about 45% of its
    // (widened) width.
    const kH = (sc.h * 1.06) / (Math.max(fa, fd) * VISIBLE_H);
    const flagRoom = (FLAG_W + 12) * (this.lay.big ? 3 : 2); // a flag on a staff each side
    const kW = (sc.w - 2 * flagRoom) / ((fa + fd) * 0.45 * WIDEN * 1.04);
    const k = Math.min(kH, kW);
    return Math.max(0.25, Math.floor(k * 4) / 4);
  }

  /** The two ships' centres (their anchor points) and the scale of their pictures: side by side, the hulls almost touching. */
  private shipPlaces(): { ax: number; ay: number; dx: number; dy: number; k: number } {
    const sc = this.lay.scene;
    const k = this.shipScale();
    const wa = this.visibleW('a', k);
    const wd = this.visibleW('d', k);
    const gap = Math.round(Math.min(wa, wd) * 0.04);
    const left = sc.x + (sc.w - (wa + gap + wd)) / 2;
    const fmax = Math.max(frameOf(this.me?.shipClass ?? 'sloop'), frameOf(this.foe?.shipClass ?? 'sloop')) * 2 * k;
    // The bigger ship's mast tops a little below the top of the scene.
    const y = Math.round(sc.y + 6 + fmax * (artJson.anchorY - VISIBLE_TOP));
    return { ax: Math.round(left + wa / 2), ay: y, dx: Math.round(left + wa + gap + wd / 2), dy: y, k };
  }

  /** The width of a ship's picture on the screen (px): about 45% of its widened frame. */
  private visibleW(side: 'a' | 'd', k: number): number {
    const ship = side === 'a' ? this.me : this.foe;
    return frameOf(ship?.shipClass ?? 'sloop') * 2 * k * 0.45 * WIDEN;
  }

  /** The box round a ship's picture on the screen (left, top, width, height). */
  private shipBox(side: 'a' | 'd'): { l: number; t: number; w: number; h: number } {
    const p = this.shipPlaces();
    const ship = side === 'a' ? this.me : this.foe;
    const f = frameOf(ship?.shipClass ?? 'sloop') * 2 * p.k;
    const w = this.visibleW(side, p.k);
    const cx = side === 'a' ? p.ax : p.dx;
    return { l: cx - w / 2, t: (side === 'a' ? p.ay : p.dy) - (artJson.anchorY - VISIBLE_TOP) * f, w, h: f * VISIBLE_H };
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
    if (this.phase !== 'end' && !this.logOpen && !this.demand && !this.resultCard) this.drawDebris(g);
    // M4e-5b: the ships are bigger than the scene: everything outside it is covered (the controls lie over the bows).
    u.fillStyle(0x07111d, 1);
    u.fillRect(0, 0, this.width, sc.y).fillRect(0, sc.y + sc.h, this.width, this.height - sc.y - sc.h);
    u.fillRect(0, sc.y, sc.x, sc.h).fillRect(sc.x + sc.w, sc.y, this.width - sc.x - sc.w, sc.h);
    u.lineStyle(1, COLOURS.edge, 0.6).strokeRect(sc.x + 0.5, sc.y + 0.5, sc.w - 1, sc.h - 1);
    this.drawHeader(u, big);
    this.drawControls(u, big);
    this.drawLog(u, big);
    if (this.demand && this.phase === 'plan') this.drawDemand(u, big);
    if (this.resultCard && this.phase === 'plan' && !this.demand && !this.logOpen) this.drawResult(u);
    if (this.phase === 'end' && this.end && !this.logOpen) this.drawEnd(u, big);
    this.tipG.clear();
    this.drawTip(this.tipG, big);
    const shipsShown = this.phase !== 'end' && !this.logOpen && !this.demand && !this.resultCard;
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
      hull.setTexture(key, frame).setOrigin(artJson.anchorX, artJson.anchorY).setScale(p.k * WIDEN, p.k).setPosition(x, y).setVisible(true);
      // M4c-5b: no sails on a phone (less clutter).
      if (this.lay.big && this.scene.textures.exists(sk)) sails.setTexture(sk, frame).setOrigin(artJson.anchorX, artJson.anchorY).setScale(p.k * WIDEN, p.k).setPosition(x, y).setTint(tint).setVisible(true);
      else sails.setVisible(false);
    };
    put(this.shipA, this.sailsA, this.me, 'player', SHIP_FRAME_A, p.ax, p.ay, this.tints.a);
    put(this.shipD, this.sailsD, this.foe, 'enemy', SHIP_FRAME_D, p.dx, p.dy, this.tints.d);
    // M4e-5b (your wish 6 Dec): each flag on its own staff at the outer side of its ship, with water between: yours on the
    // left of your ship, theirs on the right of theirs.
    const sc = this.lay.scene;
    const fs = this.lay.big ? 3 : 2;
    const fw = FLAG_W * fs;
    const outA = Math.round(p.ax - this.visibleW('a', p.k) / 2 - 10 * fs);
    const outD = Math.round(p.dx + this.visibleW('d', p.k) / 2 + 10 * fs);
    const ax = Math.max(sc.x + 6, outA - fw);
    const dx = Math.min(sc.x + sc.w - 6 - fw, outD);
    const top = Math.round(sc.y + sc.h * 0.16);
    const staff = Math.round(FLAG_H * fs * 2.6);
    const g = this.bg;
    if (this.phase === 'end' || this.logOpen || this.demand || this.resultCard) return; // the cards cover the scene: no staffs through them
    g.fillStyle(0x3a2814, 1).fillRect(ax - 2, top, 2, staff).fillRect(dx + fw, top, 2, staff);
    g.fillStyle(0xd8b040, 1).fillRect(ax - 3, top - 2, 4, 2).fillRect(dx + fw - 1, top - 2, 4, 2);
    if (this.scene.textures.exists(`flag-${this.nations.a}`)) this.flagA.setTexture(`flag-${this.nations.a}`).setOrigin(0, 0).setScale(fs).setPosition(ax, top).setVisible(true);
    if (this.scene.textures.exists(`flag-${this.nations.d}`)) this.flagD.setTexture(`flag-${this.nations.d}`).setOrigin(0, 0).setScale(fs).setPosition(dx, top).setVisible(true);
    // UI 4 (your test 10 Dec): under each flag, whose side it is (you are always on the left).
    const under = top + FLAG_H * fs + 3;
    this.text('small', ['YOUR SIDE'], Math.round(ax + fw / 2), under, '#9fe39f', 0.5);
    this.text('small', ['ENEMY'], Math.round(dx + fw / 2), under, '#ff9a8a', 0.5);
  }

  /** M4e-5b (your wish 6 Dec): planks and splinters in the water round the ships after the first wave (more each wave). */
  private drawDebris(g: Phaser.GameObjects.Graphics): void {
    const waves = this.info.round;
    if (waves < 1) return;
    const sc = this.lay.scene;
    const p = this.shipPlaces();
    const r = rand(77 + (this.me?.id ?? 0) * 13 + (this.foe?.id ?? 0));
    const n = Math.min(36, 7 * waves);
    const k = this.lay.big ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 'd' : 'a';
      const cx = side === 'a' ? p.ax : p.dx;
      const x = Math.round(cx + (r() - 0.5) * this.visibleW(side, p.k) * 1.4);
      const y = Math.round(p.ay + (r() - 0.3) * sc.h * 0.55);
      if (x < sc.x + 2 || x > sc.x + sc.w - 10 || y < sc.y + 2 || y > sc.y + sc.h - 4) continue;
      const kind = r();
      if (kind < 0.45) {
        // a plank: a few px long, light top edge
        const len = (4 + Math.floor(r() * 6)) * k;
        g.fillStyle(0x6a4a2a, 1).fillRect(x, y, len, k * 2);
        g.fillStyle(0x9a7448, 1).fillRect(x, y, len, k);
      } else if (kind < 0.8) {
        // splinters
        g.fillStyle(0x8a6438, 1).fillRect(x, y, 2 * k, k).fillRect(x + 3 * k, y + k, k, k).fillRect(x + k, y + 2 * k, 2 * k, k);
      } else {
        // a broken spar with a rag of sail
        g.fillStyle(0x5a3c20, 1).fillRect(x, y, 9 * k, k);
        g.fillStyle(0xd8ccb0, 0.9).fillRect(x + 2 * k, y + k, 4 * k, 2 * k);
      }
      g.fillStyle(0xbcd8ee, 0.35).fillRect(x - k, y + 2 * k, 3 * k, k); // a ripple
    }
  }

  /**
   * A point on the deck: `u` along the hull (-1 stern .. 1 bow), `v` across (1 = the rail toward the enemy, -1 the far rail).
   * M4e-5b: measured on the pictures (yours: bow south-west, frame 11; theirs: the mirror, frame 5): the deck runs from the
   * stern at (84%, 20%) of the picture's box to the bow at (22%, 84%); its half beam is 11% of the box's width.
   */
  private deckPoint(side: 'a' | 'd', u: number, v: number): { x: number; y: number } {
    const b = this.shipBox(side);
    const mirror = side === 'd';
    const sx = b.l + b.w * (mirror ? 0.16 : 0.84);
    const sy = b.t + b.h * 0.2;
    const bx = b.l + b.w * (mirror ? 0.78 : 0.22);
    const by = b.t + b.h * 0.84;
    const k = (u + 1) / 2;
    const dx = bx - sx;
    const dy = by - sy;
    const len = Math.hypot(dx, dy) || 1;
    // The side toward the other ship: perpendicular to the deck, pointing to the middle of the scene.
    let nx = dy / len;
    let ny = -dx / len;
    if ((side === 'a' && nx < 0) || (side === 'd' && nx > 0)) {
      nx = -nx;
      ny = -ny;
    }
    const half = b.w * 0.11;
    return { x: Math.round(sx + dx * k + nx * half * v), y: Math.round(sy + dy * k + ny * half * v) };
  }

  /** How high above the deck the snipers sit in the rigging (px). */
  private riggingH(side: 'a' | 'd'): number {
    return Math.round(this.shipBox(side).h * 0.22);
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
    const per = menPerFigure(Math.max(this.info.myMen, this.info.foeMen, 1)) * (this.lay.big ? 1 : 2); // M4c-5: a phone draws half as many figures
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
        figs.push({ x: p.x, y: p.y - this.riggingH(side), side, officer: false, fallen: false });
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
    // M4e-5b: each captain stands aft, by the wheel.
    if (this.phase !== 'end') {
      figs.push({ ...this.deckPoint('a', -0.8, -0.1), side: 'a', officer: true, fallen: false });
      figs.push({ ...this.deckPoint('d', -0.8, -0.1), side: 'd', officer: true, fallen: false });
    }
    if (this.officerLostA) figs.push({ ...this.deckPoint('a', 0.1, 0.7), side: 'a', officer: true, fallen: true });
    if (this.officerLostD) figs.push({ ...this.deckPoint('d', 0.1, 0.7), side: 'd', officer: true, fallen: true });
    figs.sort((a, b) => a.y - b.y);
    const scale = this.figScale();
    this.figures.forEach((img, i) => {
      const f = figs[i];
      if (!f || this.phase === 'end' || this.logOpen || this.demand || this.resultCard) return void img.setVisible(false);
      const key = f.fallen ? (f.officer ? 'bf-xo' : 'bf-x') : figureKey(f.side === 'a' ? this.nations.a : this.nations.d, f.side, f.officer, i);
      img.setTexture(key).setScale(scale).setPosition(f.x, f.y).setVisible(true).setData('home', { x: f.x, y: f.y, side: f.side, fallen: f.fallen });
    });
  }

  /** M4e-5b: the figures (and the marks of the wave) grow with the ships: whole steps, at least 1. */
  private figScale(): number {
    return Math.max(1, Math.round(this.shipScale() * 0.9));
  }

  private lostA = 0;
  private lostD = 0;
  private lostSoFar(side: 'a' | 'd'): number {
    return side === 'a' ? this.lostA : this.lostD;
  }

  /** Every frame: ropes, the wave animation (shots, cut ropes, men crossing, the clash), smoke and flashes, AUTO's countdown. */
  private drawFx(dt: number): void {
    const g = this.fx.clear();
    const hidden = !this.open_ || this.phase === 'end' || this.logOpen || this.demand !== null || this.resultCard !== null;
    this.stepParticles(dt);
    if (hidden) {
      for (const s of this.smoke) s.setVisible(false);
      return;
    }
    const thrown = this.info.thrown;
    const planned = this.mode === 'attack' ? (this.plan?.ropes ?? 0) : 0; // defending, we see their ropes only once thrown
    const ropes = this.phase === 'wave' ? this.info.ropes + this.anim.ropesCut : thrown ? this.info.ropes : planned;
    const ends = this.ropeEnds(ropes);
    const t = this.anim.t;
    const scale = this.figScale();
    // M4e-5b: boarding nets along your rail when you defend with them.
    if (this.mode === 'defence' && this.dplan?.nets) this.drawNets(g, scale);
    ends.forEach((e, i) => {
      const cut = this.phase === 'wave' && i < this.anim.ropesCut && t > 0.7;
      if (cut && t > 1.0) return; // gone
      g.lineStyle(scale, cut ? 0xff5040 : 0xe8d8a8, thrown || this.phase === 'wave' ? 1 : 0.45);
      g.lineBetween(e.a.x, e.a.y, e.d.x, e.d.y);
      // a grapnel at the far end
      g.fillStyle(0x9aa0a8, thrown || this.phase === 'wave' ? 1 : 0.45).fillRect(e.d.x - scale, e.d.y - scale, 2 * scale, 2 * scale);
      if (cut) {
        const mx = (e.a.x + e.d.x) / 2;
        const my = (e.a.y + e.d.y) / 2;
        g.lineStyle(2, 0xff5040, 1).lineBetween(mx - 4, my - 4, mx + 4, my + 4).lineBetween(mx - 4, my + 4, mx + 4, my - 4);
      }
    });
    if (this.phase === 'wave') this.waveFx(g, ends, t, scale);
    else if (this.auto && !this.waitingStep && !this.demand) {
      const a = this.lay.action;
      g.fillStyle(COLOURS.gold, 0.35).fillRect(a.x, a.y + a.h - 3, Math.round(a.w * Math.min(1, this.autoClock / AUTO_DELAY)), 3);
    }
    this.drawParticles(g, scale);
  }

  /** The wave, second by second: grape, snipers, men crossing on the ropes, the clash with muskets and grenades, men falling. */
  private waveFx(g: Phaser.GameObjects.Graphics, ends: { a: { x: number; y: number }; d: { x: number; y: number } }[], t: number, scale: number): void {
    const r = rand(this.anim.seed);
    const per = menPerFigure(Math.max(this.info.myMen, this.info.foeMen, 1));
    const att = this.mode === 'attack';
    const big = this.lay.big;
    // Who does what: the attacker's side and the defender's side on the screen (you are always on the left, 'a').
    const attSide: 'a' | 'd' = att ? 'a' : 'd';
    const defSide: 'a' | 'd' = att ? 'd' : 'a';
    const grape = att ? !!this.plan?.grape : false;
    const grenades = att ? !!this.plan?.grenades : !!this.dplan?.grenades;
    // 0.1 - 0.5 s: a load of grape from the attacker's rail (when it was used).
    if (grape) {
      for (let i = 0; i < 6; i++) {
        this.once(`grape${i}`, t >= 0.1 + i * 0.06, () => {
          const p = this.deckPoint(attSide, -0.6 + 0.24 * i, 1);
          this.flash(p.x, p.y - 2 * scale, 0.18, 5 * scale, false);
          this.smokeAt(p.x, p.y - 3 * scale, 3, 9 * scale, true);
          if (i % 2 === 0) this.host.sfx('cannon', 0.35, this.panOf(p.x));
        });
      }
    }
    // 0 - 0.9 s: snipers fire from the rigging, both sides (a flash, then a puff that drifts away).
    for (let i = 0; i < 6; i++) {
      const side: 'a' | 'd' = i % 2 ? 'd' : 'a';
      this.once(`snipe${i}`, t >= 0.05 + i * 0.13, () => {
        const p = this.deckPoint(side, -0.3 + 0.12 * i, 0);
        const y = p.y - this.riggingH(side);
        this.flash(p.x, y, 0.16, 4 * scale, false);
        this.smokeAt(p.x + (side === 'a' ? 3 : -3) * scale, y - scale, 2, 7 * scale, false);
        this.host.sfx('musket', 0.45, this.panOf(p.x));
      });
    }
    // 1.0 - 2.2 s: the boarders cross on the ropes that hold (with a roar), and steel rings in the clash.
    const holding = ends.slice(this.anim.ropesCut);
    if (holding.length > 0) {
      this.once('roar', t >= 0.95, () => this.host.sfx('roar', 0.6, 0));
      this.once('steel1', t >= 2.0, () => this.host.sfx('steel', 0.55, att ? 0.3 : -0.3));
      this.once('steel2', t >= 2.6, () => this.host.sfx('steel', 0.45, att ? 0.4 : -0.4));
    }
    if (t >= 1.0 && t < 2.2 && holding.length > 0) {
      const crossing = Math.min(28, Math.ceil(this.anim.crossed / per));
      for (let i = 0; i < crossing; i++) {
        const e = holding[i % holding.length]!;
        const k = Math.min(1, Math.max(0, (t - 1.0 - (i / crossing) * 0.5) / 0.6));
        if (k <= 0 || k >= 1) continue;
        // Attacking, your men cross to them; defending (M4e-4), theirs cross to you.
        const from = att ? e.a : e.d;
        const to = att ? e.d : e.a;
        const x = from.x + (to.x - from.x) * k;
        const y = from.y + (to.y - from.y) * k - Math.sin(k * Math.PI) * 4 * scale;
        g.fillStyle(att ? COLOURS.red : COLOURS.blue, 1).fillRect(Math.round(x) - scale, Math.round(y) - 3 * scale, 2 * scale, 3 * scale);
        g.fillStyle(0xe8b890, 1).fillRect(Math.round(x) - scale, Math.round(y) - 4 * scale, 2 * scale, scale);
      }
    }
    // 1.9 - 3.3 s: the clash on the defender's deck: a musket volley, grenades, steel flashing, smoke, men falling.
    if (holding.length > 0) {
      for (let i = 0; i < 8; i++) {
        this.once(`volley${i}`, t >= 1.85 + i * 0.05, () => {
          const p = this.deckPoint(defSide, -0.7 + 0.2 * i, 0.85);
          this.flash(p.x, p.y - 4 * scale, 0.18, 5 * scale, false);
          this.smokeAt(p.x, p.y - 5 * scale, 3, 9 * scale, false);
          if (i % 2 === 0) this.host.sfx('musket', 0.55, this.panOf(p.x));
        });
      }
      if (grenades) {
        for (let i = 0; i < 3; i++) {
          this.once(`grenade${i}`, t >= 2.1 + i * 0.25, () => {
            const p = this.deckPoint(defSide, -0.4 + 0.4 * i, 0.6);
            this.flash(p.x, p.y - 3 * scale, 0.35, (big ? 14 : 8), true);
            this.smokeAt(p.x, p.y - 4 * scale, 4, 12 * scale, true);
            this.host.sfx('hit_wood', 0.6, this.panOf(p.x));
          });
        }
      }
    }
    if (t >= 1.9 && t < 3.3 && holding.length > 0) {
      for (let i = 0; i < 12; i++) {
        const p = this.deckPoint(defSide, -0.7 + 1.4 * r(), 0.4 + 0.6 * r());
        if (Math.floor((t * 10 + i * 3) % 4) === 0) g.fillStyle(i % 3 ? 0xffffff : 0xffc040, 1).fillRect(p.x - scale, p.y - 4 * scale, 2 * scale, 2 * scale);
      }
      // One falling figure for every `per` men lost (the same count the crowd is drawn with), at most 10 a side, at least 1.
      for (const side of ['a', 'd'] as const) {
        const lost = side === 'a' ? this.anim.lostA : this.anim.lostD;
        if (lost <= 0) continue;
        const n = Math.min(10, Math.max(1, Math.round(lost / per)));
        for (let i = 0; i < n; i++) {
          this.once(`body${side}${i}`, t >= 1.9 + (i / n) * 1.3, () => {
            const p = this.deckPoint(side, -0.7 + 1.4 * r(), 0.2 + 0.6 * r());
            const sc2 = Math.max(2, this.figScale());
            const dir = side === 'a' ? -1 : 1;
            const key = figureKey(side === 'a' ? this.nations.a : this.nations.d, side, false, i + (side === 'a' ? 0 : 50));
            this.bodies.push({ x: p.x, y: p.y - 4 * sc2, vx: dir * (8 + 10 * r()) * sc2, vy: -12 * sc2, rot: 0, spin: dir * (3 + 2 * r()), waterY: p.y + (10 + 6 * r()) * sc2, age: 0, key, wet: false });
          });
        }
      }
    }
  }

  /** Where an x on the screen is for the speakers: -1 left .. 1 right. */
  private panOf(x: number): number {
    return Math.max(-1, Math.min(1, (x - this.width / 2) / (this.width / 2)));
  }

  /** Do `fn` once in this wave, when `when` first becomes true. */
  private once(key: string, when: boolean, fn: () => void): void {
    if (!when || this.fired.has(key)) return;
    this.fired.add(key);
    fn();
  }

  private flash(x: number, y: number, life: number, r: number, hot: boolean): void {
    this.flashes.push({ x, y, age: 0, life, r, hot });
  }

  /** `n` puffs round (x, y), `size` px across at the start; grey = black powder smoke, else white. */
  private smokeAt(x: number, y: number, n: number, size: number, grey: boolean): void {
    const r = rand(Math.round(x * 31 + y * 17 + this.puffs.length));
    for (let i = 0; i < n; i++) {
      this.puffs.push({ x: x + (r() - 0.5) * size, y: y + (r() - 0.5) * size * 0.5, age: 0, life: 2.6 + r() * 1.8, size: size * (1.1 + r() * 0.8), grey });
    }
    if (this.puffs.length > PUFFS) this.puffs.splice(0, this.puffs.length - PUFFS);
  }

  private stepParticles(dt: number): void {
    for (const p of this.puffs) {
      p.age += dt;
      const k = Math.min(1, p.age / p.life);
      p.x += this.wind.x * dt * (0.4 + k);
      p.y += (this.wind.y * (0.4 + k) - 6) * dt; // and it rises a little
    }
    this.puffs = this.puffs.filter((p) => p.age < p.life);
    for (const b of this.bodies) {
      b.age += dt;
      if (!b.wet) {
        b.vy += 140 * dt; // falling
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.rot = Math.sign(b.spin) * Math.min(Math.PI, b.age * Math.abs(b.spin));
        if (b.y >= b.waterY) {
          b.wet = true;
          b.y = b.waterY;
          b.age = 0; // from here the age counts the time in the water
        }
      }
    }
    this.bodies = this.bodies.filter((b) => !b.wet || b.age < 2.6);
    for (const f of this.flashes) f.age += dt;
    this.flashes = this.flashes.filter((f) => f.age < f.life);
  }

  private drawParticles(g: Phaser.GameObjects.Graphics, scale: number): void {
    const sc = this.lay.scene;
    const sc2 = Math.max(2, this.figScale());
    this.bodyImgs.forEach((img, i) => {
      const b = this.bodies[i];
      if (!b || this.phase === 'end' || this.logOpen) return void img.setVisible(false);
      const x = Math.round(b.x);
      const y = Math.round(b.y);
      if (x < sc.x || x > sc.x + sc.w || y < sc.y || y > sc.y + sc.h) return void img.setVisible(false);
      if (!b.wet) {
        img.setTexture(b.key).setScale(sc2).setPosition(x, y).setRotation(b.rot).clearTint().setAlpha(1).setVisible(true);
      } else {
        const k = Math.min(1, b.age / 2.6); // in the water: lying on its back, going dark and thin, then gone
        img.setTexture(b.key).setScale(sc2, sc2 * (1 - 0.5 * k)).setPosition(x, y).setRotation(Math.PI / 2 * (b.spin < 0 ? -1 : 1) * (1 + k * 0.2)).setTint(0x7aa0c0).setAlpha(Math.max(0, 0.9 * (1 - k))).setVisible(true);
        g.fillStyle(0xbcd8ee, 0.5 * (1 - k)).fillRect(x - 5 * sc2, y + 3 * sc2, 10 * sc2, sc2); // the ripple
      }
    });
    this.smoke.forEach((img, i) => {
      const p = this.puffs[i];
      if (!p) return void img.setVisible(false);
      const k = Math.min(1, p.age / p.life);
      const size = p.size * (1 + 2.2 * k);
      const visible = p.x > sc.x && p.x < sc.x + sc.w && p.y > sc.y && p.y < sc.y + sc.h;
      img.setPosition(Math.round(p.x), Math.round(p.y)).setScale(size / 16).setTint(p.grey ? 0x8a8680 : 0xf4f2ec).setAlpha(Math.min(1, 1.35 * (1 - k) ** 1.3)).setVisible(visible);
    });
    for (const f of this.flashes) {
      const k = f.age / f.life;
      const r = Math.max(1, Math.round(f.r * (f.hot ? 0.6 + k : 1 - k * 0.5)));
      if (f.hot) {
        g.fillStyle(0xff6a1a, 0.9 * (1 - k)).fillCircle(f.x, f.y, r + 2 * scale);
        g.fillStyle(0xffc040, 1 - k).fillCircle(f.x, f.y, r);
        g.fillStyle(0xffffff, 1 - k).fillCircle(f.x, f.y, Math.max(1, Math.round(r / 2)));
      } else {
        g.fillStyle(0xffd060, 0.9 * (1 - k)).fillCircle(f.x, f.y, r);
        g.fillStyle(0xffffff, 1 - k).fillCircle(f.x, f.y, Math.max(1, Math.round(r / 2)));
      }
    }
  }

  /** Boarding nets: a net of cords over your rail (you defend with NETS). */
  private drawNets(g: Phaser.GameObjects.Graphics, scale: number): void {
    g.lineStyle(1, 0xcab88a, 0.85);
    const steps = 9;
    for (let i = 0; i < steps; i++) {
      const u = -0.8 + (1.6 * i) / (steps - 1);
      const lo = this.deckPoint('a', u, 1.05);
      g.lineBetween(lo.x, lo.y, lo.x, lo.y - 7 * scale);
    }
    for (let j = 0; j < 3; j++) {
      const a = this.deckPoint('a', -0.8, 1.05);
      const b = this.deckPoint('a', 0.8, 1.05);
      const dy = (2 + j * 2.5) * scale;
      g.lineBetween(a.x, a.y - dy, b.x, b.y - dy);
    }
  }

  private bar(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, k: number, colour: number): void {
    g.fillStyle(0x10161c, 1).fillRect(x, y, w, h);
    g.fillStyle(colour, 1).fillRect(x, y, Math.round(w * Math.max(0, Math.min(1, k))), h);
  }

  private drawHeader(u: Phaser.GameObjects.Graphics, big: boolean): void {
    const h = this.lay.header;
    // M4e-5b (your test 6 Dec): when they board you, the header is red and BOARDED! blinks yellow and red: danger.
    const danger = this.mode === 'defence' && this.phase !== 'end';
    const blink = danger && Math.floor(this.pulse / 0.5) % 2 === 1;
    if (danger) this.plate(u, h, 0x4a0c0c, blink ? 0xffe066 : 0xff5040, 0.97);
    else this.plate(u, h, COLOURS.plate, COLOURS.edge, 0.95);
    const wave = Math.min(this.info.round + 1, WAVE.maxWaves);
    const titleKind: TextKind = 'big';
    const word = this.mode === 'attack' ? 'BOARDING' : 'BOARDED!';
    // M4c-5b: a phone: 16 px for the title, the names and the men; the title is just WAVE n/4 (the header is red when boarded).
    const titleText = big ? `${word} - WAVE ${wave}/${WAVE.maxWaves}` : `WAVE ${wave}/${WAVE.maxWaves}`;
    const timed = this.netLeft >= 0 && this.phase === 'plan' ? `${titleText}  ${this.netLeft} S` : titleText; // MP-2: the LAN timer
    const title = this.text(titleKind, this.phase === 'end' ? word : timed, h.x + h.w / 2, h.y + 3, blink ? '#ff6a4a' : '#ffe066', 0.5, h.w - 12);
    const lineY = h.y + (big ? 33 : 21);
    const small: TextKind = big ? 'main' : 'big';
    const short: Record<string, string> = { SLOOP: 'SLOOP', FLUYT: 'FLUYT', CARAVEL: 'CARAV', BRIGANTINE: 'BRIG', FRIGATE: 'FRIG' };
    const full = (c: string | undefined): string => c?.toUpperCase() ?? '';
    const me = big ? full(this.me?.shipClass) : (short[full(this.me?.shipClass)] ?? full(this.me?.shipClass));
    const foe = big ? full(this.foe?.shipClass) : (short[full(this.foe?.shipClass)] ?? full(this.foe?.shipClass));
    // A computer: the names on the second line (the 16 px title fills the first); a phone: beside the 8 px title.
    const nameY = big ? h.y + 23 : h.y + 3;
    const nameW = big ? Math.floor(h.w / 2) - 10 : Math.floor((h.w - title.width) / 2) - 10;
    this.text(small, big ? [`YOU ${me} ${this.info.myMen} MEN`, `${me} ${this.info.myMen}`, `${this.info.myMen}`] : [`${me} ${this.info.myMen}`, `${this.info.myMen}`], h.x + 6, nameY, '#ff9a8a', 0, nameW);
    const band = enemyBand(this.info.foeMen, this.info.round + 1);
    this.text(small, big ? [`${foe} ${band} MEN`, `${foe} ${band}`, band] : [`${foe} ${band}`, band], h.x + h.w - 6, nameY, '#9ab8ff', 1, nameW);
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
    const fullLine = this.text('small', `${ropes}   ITEMS ${this.info.items}`, h.x + h.w / 2, lineY, '#e8d8a8', 0.5);
    if (fullLine.width > midW) {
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
  private labelled(r: Rect, key: IconKey | null, words: readonly string[], colour: string, dim: boolean, big: boolean, kindOverride?: TextKind, forceBoth = false): void {
    const phone = !this.lay.big;
    const mode: LabelMode = forceBoth ? 'both' : labelMode();
    const scale = big || phone ? 2 : 1;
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
    const kind: TextKind = kindOverride ?? (phone ? (mode === 'text' ? 'big' : 'main') : mode === 'text' ? (big ? 'main' : 'small') : 'small');
    const midY = r.y + Math.round((r.h - (kind === 'big' ? 16 : 8)) / 2);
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
    const sc = 2; // pictograms: whole-number scale (a phone too: M4c-5b)
    const iconPx = (key: IconKey): number => iconSize(key).w * sc;
    const sliderIcons: Record<string, IconKey[]> = {
      ROPES: ['anchor'], BOARDERS: ['cutlass'], SNIPERS: ['sight'], HOLDERS: ['shield'], 'LINE 1': ['shield'], 'LINE 2': ['shield', 'shield'], CUTTERS: ['axe'],
    };
    const shortName: Record<string, string> = { ROPES: 'ROPES', BOARDERS: 'BOARD', SNIPERS: 'SNIPE', HOLDERS: 'HOLD', 'LINE 1': 'L1', 'LINE 2': 'L2', CUTTERS: 'CUT' };
    const cardOn = this.resultCard !== null && this.phase === 'plan' && !this.demand && !this.logOpen;
    if (!cardOn) rows.sliders.forEach((sl, i) => {
      const r = l.sliders[i]!;
      this.plate(u, r, COLOURS.plate, sl.off ? COLOURS.dim : COLOURS.edge, 0.95);
      const tint = sl.off ? 0x7a8a9a : 0xffffff;
      const keys = mode === 'text' ? [] : (sliderIcons[sl.name] ?? []);
      const colour = sl.off ? '#7a8a9a' : '#ffffff';
      // Words from long to short; the exact number always stays.
      const words = mode === 'icons' ? [`${sl.value}`] : [`${sl.name} ${sl.value}`, `${shortName[sl.name] ?? sl.name} ${sl.value}`, `${sl.value}`];
      const iconsW = keys.reduce((n, k) => n + iconPx(k) + 1, -1);
      // M4c-5c (your note 7 Dec: only numbers on the buttons): a phone in pictograms mode adds the short word above the number.
      const withWord = !big && mode === 'icons';
      const num = this.text(big ? 'small' : 'big', words, 0, r.y + (big ? 10 : withWord ? 12 : 5), colour, 0, r.w - 8 - (keys.length > 0 ? iconsW + 4 : 0));
      const total = (keys.length > 0 ? iconsW + 4 : 0) + num.width;
      let cx = r.x + (r.w - total) / 2;
      const rowMid = r.y + 3 + 11;
      keys.forEach((k) => {
        this.icon(k, cx + iconPx(k) / 2, rowMid, tint, sc);
        cx += iconPx(k) + 1;
      });
      num.setX(Math.round(cx + (keys.length > 0 ? 3 : 0)));
      if (withWord) this.text('main', [shortName[sl.name] ?? sl.name, ''], num.x, r.y + 3, sl.off ? '#6a7a8a' : '#9fc4e0', 0, r.x + r.w - 3 - num.x);
      const ty = r.y + r.h - 14;
      u.fillStyle(0x30465e, 1).fillRect(r.x + 4, ty, r.w - 8, 5);
      const kx = sliderKnobX(r, sl.value, sl.scale);
      u.fillStyle(sl.off ? 0x5a6a7a : this.mode === 'attack' ? 0xd04a3a : 0x3f6fd0, 1).fillRect(r.x + 4, ty, kx - r.x - 4, 5);
      u.fillStyle(sl.off ? 0x7a8a9a : 0xffe066, 1).fillRect(kx - 3, ty - 4, 6, 13);
    });
    const st = l.style;
    if (!cardOn) {
    this.plate(u, st, COLOURS.off, COLOURS.edge, 0.95);
    this.text('small', 'STYLE', st.x + st.w / 2, st.y + 2, '#cfe6f7', 0.5, st.w - 4);
    this.text(big ? 'main' : 'big', styleWord(rows.style), st.x + st.w / 2, st.y + (big ? 14 : 14), '#ffe066', 0.5, st.w - 4);
    this.text('small', this.info.lastEnemy ? `THEY: ${styleWord(this.info.lastEnemy)}` : 'THEY: ?', st.x + st.w / 2, st.y + st.h - (big ? 12 : 11), '#9ab8ff', 0.5, st.w - 4);
    }
    const itemIcons: Record<string, IconKey> = { GRAPE: 'grape', GRENADES: 'bomb', ARMOUR: 'helmet', RUM: 'bottle', NETS: 'net' };
    const itemWords: Record<string, string[]> = { GRAPE: ['GRAPE'], GRENADES: ['GRENADES', 'BOMBS', 'BOMB'], ARMOUR: ['ARMOUR', 'ARMOR', 'MAIL'], RUM: ['RUM'], NETS: ['NETS', 'NET'] };
    if (!this.sideHidden()) rows.items.forEach((it, i) => {
      const r = l.items[i]!;
      this.plate(u, r, it.on ? COLOURS.on : COLOURS.plate, it.on ? 0x9be08b : COLOURS.dim, 0.95);
      const ik = itemIcons[it.name];
      const words = itemWords[it.name] ?? [it.name];
      // A computer draws the pictogram at its size (12 px); a phone's item row is only 14 px high, so it also stays 1 x.
      const rr: Rect = { ...r };
      if (l.big) this.labelledSmall(rr, ik ?? null, [...words, ''], it.on ? '#ffffff' : '#9aa8b4', !it.on);
      else if (ik) this.icon(ik, r.x + r.w / 2, r.y + r.h / 2, it.on ? 0xffffff : 0x7a8a9a, 2); // M4c-5b: a phone: the picture only, 2 x
    });
    const presetNames: Record<Preset, string[]> = { rush: ['RUSH'], balanced: ['BALANCED', 'BALANCE', 'BAL'], careful: ['CAREFUL', 'CARE'] };
    const presetIcons: Record<Preset, IconKey> = { rush: 'rush', balanced: 'balance', careful: 'eye' };
    if (l.presets.length === 1) {
      // M4c-5: ONE preset button: the chosen preset's picture and word, and "..." in the corner: a long press lists the three.
      const r = l.presets[0]!;
      this.plate(u, r, this.auto ? COLOURS.plate : 0x274a72, this.auto ? COLOURS.edge : COLOURS.gold, 0.95);
      this.labelled({ ...r, w: r.w - 8 }, presetIcons[this.preset], [...presetNames[this.preset], ''], this.auto ? '#ffffff' : '#ffe066', false, true);
      u.fillStyle(0xffe066, 1);
      for (let d = 0; d < 3; d++) u.fillRect(r.x + r.w - 9 + d * 3, r.y + r.h - 4, 1, 1);
    }
    (l.presets.length === PRESETS.length ? PRESETS : []).forEach((p, i) => {
      const r = l.presets[i]!;
      const on = !this.auto && this.preset === p;
      this.plate(u, r, on ? 0x274a72 : COLOURS.plate, on ? COLOURS.gold : COLOURS.edge, 0.95);
      this.labelled(r, presetIcons[p], [...presetNames[p], ''], on ? '#ffe066' : '#ffffff', false, big);
    });
    this.plate(u, l.auto, this.auto ? COLOURS.on : COLOURS.plate, this.auto ? 0x9be08b : COLOURS.edge, 0.95);
    this.labelled(l.auto, 'auto', ['AUTO', ''], this.auto ? '#ffffff' : '#cfe6f7', false, big);
    const share = nextRansomShare(this.info.parleys);
    const canParley = share !== null && (this.info.round >= 1 || this.mode === 'defence') && (this.mode === 'attack' || (this.me?.gold ?? 0) >= 1); // BS-1a: an offer may come before the first wave; UI 3: no gold, nothing to offer
    this.plate(u, l.ransom, COLOURS.plate, canParley ? COLOURS.edge : COLOURS.dim, 0.95);
    const verb = this.mode === 'attack' ? 'RANSOM' : 'OFFER';
    const pct = share !== null ? `${Math.round(share * 100)}%` : '';
    this.labelled(l.ransom, 'coin', big ? (share !== null ? [`${verb} ${pct}`, pct] : ['NO PARLEY', '']) : share !== null ? [pct] : [''], canParley ? '#ffffff' : '#6a7a8a', !canParley, big, big ? undefined : 'big', !big);
    const armed = this.strikeArmed > 0;
    this.plate(u, l.leave, armed ? 0x6a1c1c : COLOURS.plate, armed ? 0xff8a7a : COLOURS.edge, 0.95);
    if (armed) this.labelled(l.leave, 'flag', big ? ['SURE?', ''] : ['SURE?', '?'], '#ffd0c8', false, big, big ? undefined : 'big', !big);
    else this.labelled(l.leave, this.mode === 'attack' ? 'exit' : 'flag', this.mode === 'attack' ? ['LEAVE', ''] : ['STRIKE', ''], '#ffffff', false, big);
    const a = l.action;
    u.fillStyle(locked ? 0x6a5a2a : COLOURS.gold, 1).fillRect(a.x, a.y, a.w, a.h);
    u.lineStyle(1, 0xffffff, 1).strokeRect(a.x + 0.5, a.y + 0.5, a.w - 1, a.h - 1);
    const go = this.mode === 'attack' ? 'ATTACK!' : 'HOLD!';
    const actionWords = locked ? ['...'] : this.auto ? ['AUTO...'] : [go, go.replace('!', '')];
    this.labelled({ x: a.x, y: a.y + (big ? 8 : 2), w: a.w, h: a.h - (big ? 16 : 4) }, this.mode === 'attack' ? 'swords' : 'shield', actionWords, '#1b1b1b', locked, big, 'big', !big);
    if (this.presetMenuOpen && l.presetMenu.length === PRESETS.length) {
      PRESETS.forEach((p, i) => {
        const r = l.presetMenu[i]!;
        const on = !this.auto && this.preset === p;
        this.plate(u, r, on ? 0x274a72 : 0x10223a, on ? COLOURS.gold : COLOURS.edge, 1);
        this.labelled(r, presetIcons[p], presetNames[p], on ? '#ffe066' : '#ffffff', false, true, 'big', true);
      });
    }
    if (locked) u.fillStyle(0x000000, 0.25).fillRect(l.sliders[0]!.x, l.sliders[0]!.y, l.action.x - l.sliders[0]!.x - 2, l.action.y + l.action.h - l.sliders[0]!.y);
  }

  /** M4e-4: their ransom demand over the scene: the share, the gold, PAY and REFUSE (AUTO answers by the bots' rule). */
  private drawDemand(u: Phaser.GameObjects.Graphics, big: boolean): void {
    const d = this.demand!;
    const sc = this.lay.scene;
    u.fillStyle(0x07111d, 0.97).fillRect(sc.x + 1, sc.y + 1, sc.w - 2, sc.h - 2);
    this.text(big ? 'big' : 'main', 'THEY DEMAND A RANSOM', sc.x + sc.w / 2, sc.y + sc.h * 0.22, '#ffe066', 0.5, sc.w - 12);
    this.text(big ? 'main' : 'small', `${Math.round(d.share * 100)}% OF YOUR GOLD: ${d.gold} GOLD. THEY CAST OFF IF YOU PAY`, sc.x + sc.w / 2, sc.y + sc.h * 0.22 + (big ? 26 : 16), '#e8f2fa', 0.5, sc.w - 12);
    const bt = this.demandButtons();
    const canPay = d.gold >= 1;
    u.fillStyle(canPay ? COLOURS.gold : 0x3a4654, 1).fillRect(bt.pay.x, bt.pay.y, bt.pay.w, bt.pay.h);
    this.labelled(bt.pay, 'coin', canPay ? ['PAY', ''] : ['NO GOLD', ''], canPay ? '#1b1b1b' : '#8a99a8', !canPay, false, 'main');
    u.fillStyle(0x6a1c1c, 1).fillRect(bt.refuse.x, bt.refuse.y, bt.refuse.w, bt.refuse.h);
    u.lineStyle(1, 0xffffff, 1).strokeRect(bt.refuse.x + 0.5, bt.refuse.y + 0.5, bt.refuse.w - 1, bt.refuse.h - 1);
    this.labelled(bt.refuse, 'cross', ['REFUSE', 'NO', ''], '#ffffff', false, false, 'main');
    if (this.auto) {
      u.fillStyle(COLOURS.gold, 0.5).fillRect(bt.pay.x, bt.pay.y + bt.pay.h + 4, Math.round((bt.refuse.x + bt.refuse.w - bt.pay.x) * Math.min(1, this.autoClock / AUTO_DELAY)), 2);
    }
  }

  /** M4f-2: the result of the wave in the middle of the scene on a see-through plate (a tap closes it). */
  private drawResult(u: Phaser.GameObjects.Graphics): void {
    const c = this.resultCard!;
    const r = this.cardRect();
    u.fillStyle(0x07111d, 0.98).fillRect(r.x, r.y, r.w, r.h); // M4c-7: over the scene and the sliders, almost opaque
    u.lineStyle(2, COLOURS.gold, 1).strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    const n = c.lines.length;
    const lineKind: TextKind = 'big';
    const lineH = 20;
    const titleKind: TextKind = r.h >= 24 + 12 + n * lineH + 8 ? 'huge' : 'big';
    const titleH = titleKind === 'huge' ? 24 : 16;
    const total = titleH + 10 + n * lineH;
    let y = Math.round(r.y + (r.h - total) / 2);
    this.text(titleKind, c.title, r.x + r.w / 2, y, '#ffe066', 0.5, r.w - 16);
    y += titleH + 10;
    c.lines.forEach((s, i) => this.text(lineKind, [s], r.x + r.w / 2, y + i * lineH, '#e8f2fa', 0.5, r.w - 16));
    this.text('small', 'TAP TO CLOSE', r.x + r.w / 2, r.y + r.h - 11, '#7a8a9a', 0.5);
  }

  private drawLog(u: Phaser.GameObjects.Graphics, big: boolean): void {
    const l = this.lay;
    const kind: TextKind = big ? 'main' : 'small';
    if (this.logOpen) {
      const sc = l.scene;
      u.fillStyle(0x07111d, 0.98).fillRect(sc.x + 1, sc.y + 1, sc.w - 2, sc.h - 2);
      // M4g-5: the open log reads in the same letters as the one-line log and the cards: 16 px on a phone (BIG or STD alike).
      const logKind: TextKind = big ? 'main' : 'big';
      const lineH = big ? 12 : 20;
      const rows = Math.floor((sc.h - 8) / lineH);
      const lines = this.logLines.slice(-rows);
      lines.forEach((s, i) => this.text(logKind, s, sc.x + 6, sc.y + 4 + i * lineH, '#e8f2fa', 0, sc.w - 12));
    } else if (this.phase !== 'end' && !this.resultCard && !this.demand) {
      // M4c-7: no log bar under the cards (the end card's title was shown twice); a note about the buttons is small.
      u.fillStyle(0x07111d, 0.75).fillRect(l.log.x, l.log.y, l.log.w, l.log.h);
      const note = this.toastLeft > 0 ? this.toastText : '';
      const lk: TextKind = note ? 'main' : big ? kind : 'big';
      this.text(lk, note || (this.logLines[this.logLines.length - 1] ?? ''), l.log.x + 4, l.log.y + Math.round((l.log.h - (lk === 'big' ? 16 : 8)) / 2), note ? '#ffe066' : '#e8f2fa', 0, l.log.w - 8);
    }
    if (this.sideHidden()) return; // M4c-7: the three buttons lie under the cards
    // M4e-5b: sound on / off: a speaker, with waves when on and a red cross when off.
    const sb = l.soundButton;
    this.plate(u, sb, COLOURS.plate, COLOURS.edge, 0.95);
    const on = this.host.soundOn();
    const k = big ? 1 : 2; // a phone: a bigger speaker
    const cx = Math.round(sb.x + sb.w / 2 - 3 * k);
    const cy = Math.round(sb.y + sb.h / 2);
    u.fillStyle(0xffffff, 1).fillRect(cx - 3 * k, cy - k, 2 * k, 2 * k);
    u.fillTriangle(cx - k, cy - k, cx + 2 * k, cy - 4 * k, cx + 2 * k, cy + 4 * k);
    u.fillTriangle(cx - k, cy - k, cx + 2 * k, cy + 4 * k, cx - k, cy + k);
    if (on) {
      u.fillStyle(0x9be08b, 1).fillRect(cx + 4 * k, cy - k, k, 2 * k).fillRect(cx + 6 * k, cy - 3 * k, k, 6 * k);
    } else {
      u.lineStyle(k, 0xff5040, 1).lineBetween(cx + 4 * k, cy - 2 * k, cx + 8 * k, cy + 2 * k).lineBetween(cx + 4 * k, cy + 2 * k, cx + 8 * k, cy - 2 * k);
    }
    this.plate(u, l.modeButton, COLOURS.plate, COLOURS.edge, 0.95);
    const mode = labelMode();
    this.text(big ? 'small' : 'big', mode === 'both' ? ['I+A', 'IA'] : mode === 'icons' ? 'I' : 'A', l.modeButton.x + l.modeButton.w / 2, l.modeButton.y + Math.floor((l.modeButton.h - (big ? 8 : 16)) / 2), '#ffe066', 0.5, l.modeButton.w - 4);
    this.plate(u, l.logButton, COLOURS.plate, COLOURS.edge, 0.95);
    this.icon(this.logOpen ? 'cross' : 'lines', l.logButton.x + l.logButton.w / 2, l.logButton.y + l.logButton.h / 2, 0xffffff, big ? 1 : 2);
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
    u.fillStyle(0x07111d, 0.97).fillRect(sc.x + 1, sc.y + 1, sc.w - 2, sc.h - 2);
    this.text(big ? 'huge' : 'big', e.title, sc.x + sc.w / 2, sc.y + sc.h * 0.25, e.good ? '#7be07b' : '#ff8a7a', 0.5, sc.w - 12);
    this.text('big', [e.line], sc.x + sc.w / 2, sc.y + sc.h * 0.25 + (big ? 34 : 24), '#e8f2fa', 0.5, sc.w - 12);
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
 * M4e-5b (your wish 6 Dec): the crew figures, drawn once into textures (5 x 8 logical px), by nation and side:
 *   pirates   four kinds of clothes (a bandana, a striped shirt, a bare chest with a sash, a waistcoat and a brown hat);
 *             the side colour (red: you, blue: them) is in each, so the two crews stay easy to tell apart
 *   spain     soldiers in a steel morion and breastplate, and sailors
 *   others    sailors in a tarred hat and a jacket of the side colour
 *   officers  a black tricorne edged in gold, a dark coat with gold epaulettes (a Spanish officer wears a breastplate);
 *             a pirate captain has a coat of the side colour and a white feather
 * The fallen lie on their side. A soft smoke puff (16 x 16) is tinted white or powder grey.
 */
const FIGURE_ROWS: Record<string, string[]> = {
  p1: ['.ccc.', '.kkk.', 'wwwwe', 'wwwwe', '.ccc.', '.ttt.', '.t.t.', '.d.d.'],
  p2: ['bbbbb', '.kkk.', 'wcwce', 'cwcwe', '.ddd.', '.ddd.', '.d.d.', '.b.b.'],
  p3: ['.kkk.', '.kkk.', 'kkkke', 'kkkke', '.ccc.', '.ccc.', '.c.c.', '.k.k.'],
  p4: ['ddddd', '.kkk.', 'cwcwe', 'cwcce', '.ttt.', '.ttt.', '.t.t.', '.b.b.'],
  n1: ['.bbb.', '.kkk.', 'cccce', 'cccce', '.www.', '.www.', '.w.w.', '.b.b.'],
  n2: ['.ddd.', '.kkk.', 'cwcce', 'cccce', '.www.', '.www.', '.w.w.', '.b.b.'],
  s1: ['..s..', '.sss.', 'sssss', '.kkk.', 'cssce', 'cssce', '.ccc.', '.c.c.'],
  of: ['gbbbg', 'bbbbb', '.kkk.', 'gnnng', 'ncnne', 'nnnne', '.www.', '.b.b.'],
  os: ['gbbbg', 'bbbbb', '.kkk.', 'gsssg', 'csssc', 'cnnne', '.www.', '.b.b.'],
  cp: ['w....', 'gbbbg', '.kkk.', 'gcccg', 'cwcce', 'cccce', '.ttt.', '.b.b.'],
};
const FIGURE_INK: Record<string, number> = { k: 0xe8b890, w: 0xf0f0f0, t: 0x3a3a4a, d: 0x6a4a2a, b: 0x141414, s: 0xc8ccd4, g: 0xffd040, n: 0x1c2440, e: 0xd0d8e0 };

/** The texture of one standing figure: by the side's nation, its side colour, officer or not, and its place in the crew. */
function figureKey(nation: string, side: 'a' | 'd', officer: boolean, i: number): string {
  const n = (i * 2654435761) >>> 0;
  let kind: string;
  if (officer) kind = nation === 'pirates' ? 'cp' : nation === 'spain' ? 'os' : 'of';
  else if (nation === 'pirates') kind = ['p1', 'p2', 'p3', 'p4'][n % 4]!;
  else if (nation === 'spain') kind = n % 5 < 3 ? 's1' : 'n1';
  else kind = n % 3 === 0 ? 'n2' : 'n1';
  return `bf-${kind}-${side}`;
}

function makeFigureTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('bf-p1-a')) return;
  const make = (key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void): void => {
    const g = scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
    draw(g);
    g.generateTexture(key, w, h);
    g.destroy();
  };
  for (const [kind, rows] of Object.entries(FIGURE_ROWS)) {
    for (const side of ['a', 'd'] as const) {
      const coat = side === 'a' ? COLOURS.red : COLOURS.blue;
      make(`bf-${kind}-${side}`, 5, 8, (g) => {
        rows.forEach((row, y) => {
          for (let x = 0; x < row.length; x++) {
            const c = row[x]!;
            if (c === '.') continue;
            g.fillStyle(c === 'c' ? coat : (FIGURE_INK[c] ?? 0xff00ff), 1).fillRect(x, y, 1, 1);
          }
        });
      });
    }
  }
  const lying = (officer: boolean) => (g: Phaser.GameObjects.Graphics): void => {
    g.fillStyle(0x8a8a8a, 1).fillRect(0, 1, 7, 2);
    g.fillStyle(0xc8a080, 1).fillRect(0, 1, 2, 2);
    if (officer) g.fillStyle(0xffd040, 1).fillRect(3, 0, 1, 1);
  };
  make('bf-x', 7, 3, lying(false));
  make('bf-xo', 7, 3, lying(true));
  make('bf-smoke', 16, 16, (g) => {
    g.fillStyle(0xffffff, 0.35).fillCircle(8, 8, 8);
    g.fillStyle(0xffffff, 0.45).fillCircle(7, 7, 6);
    g.fillStyle(0xffffff, 0.6).fillCircle(6, 6, 4);
    g.fillStyle(0xffffff, 0.75).fillCircle(9, 9, 3);
  });
}

const KIND_PX: Record<TextKind, number> = { small: 8, main: 8, big: 16, huge: 24 };
function kindPx(kind: TextKind): number {
  return KIND_PX[kind];
}

