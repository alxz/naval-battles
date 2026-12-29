import Phaser from 'phaser';
import { shown } from '../view/lang';
import tune from '../data/boardScreen.json';
import type { PostingSettings } from '../view/settings';
import { letters, setLetters } from '../view/letters';
import { TEXT_SIZE_LABELS, nextTextSize } from '../view/textSize';
import { nestPlaces, officersLeft } from '../sim/boarding2';
import { BOARD_CRIES, NET, WAVE } from '../sim/data';
import type { AttackAim, AttackPlan, AttackPost, Boarding, DefenceAim, DefencePlan, DefencePost, ShipState, SimEvent, WaveReport, WaveStyle, World } from '../sim/types';
import { boardStock, boardingOf } from '../sim/boarding';
import { crewOf } from '../sim/condition';
import {
  NOT_READY, OFFER_SHARES, aimsOf, attackPlanOf, bosunPost, bosunStyle, crewName, defencePlanOf, lossWords, pickCount, postWords, postsOf, restartCount, styleTally, talksLeft, tickCount, waveWords,
} from '../view/boardChoice';
import type { BoardMode, BoardPost, Odds, ReadyCount, WaveWords } from '../view/boardChoice';
import { boardLayout, offerBack } from '../view/boardLayout';
import type { BoardLayout } from '../view/boardLayout';
import { figuresFor, menPerMan, sizeFor, zoomAt } from '../view/boardStage';
import {
  CUTTERS_BEFORE, DEF_ITEMS, DEF_SLIDERS, ITEMS, SLIDERS, STYLES, autoAnswer, enemyBand, ransomGold, reportLines, setDefSlider, setSlider, sliderMax, sliderMin, styleWord, toggleDefItem, toggleItem,
} from '../view/boardingPlan';
import type { DefContext, DefSliderKey, PlanContext, SliderKey } from '../view/boardingPlan';
import type { IconKey } from '../view/boardingIcons';
import { inside, sliderKnobX, sliderValueAt } from '../view/boardingLayout';
import type { Rect } from '../view/boardingLayout';
import { HOVER_SECONDS, LONG_PRESS_SECONDS, PRESS_SLOP_PX, TIP_STAY_SECONDS, tipBox, tipText, wrapWords } from '../view/boardingTips';
import type { TipKey } from '../view/boardingTips';
import { labelMode, labelModeName, nextLabelMode, setLabelMode } from '../view/labelMode';
import { BoardPainter, INK } from './BoardPainter';
import { BoardStage } from './BoardStage';
import { crySound, soundFirst, soundSeconds, soundSlot } from '../view/boardFx';
import type { SoundKey } from './Sounds';
import type { StageCrew, StageSounds, StageState } from './BoardStage';
import { makeIconTextures } from './iconTextures';
import type { TextKind } from './text';
import { drawOrderCard } from './orderCard';

/**
 * BS-1b (D142): the boarding screen. Solo stands still while it is open; each wave is fought at once when it goes (the scene runs
 * one step with your plan), then played as a short scene. The parts:
 *
 *   BoardScreen (this)   what is open, what was chosen, the talk with the simulation, the buttons
 *   BoardStage           the two ships and their crews
 *   BoardPainter         plates, texts, pictograms
 *   view/board*.ts       the pure rules of the screen: the layout, the READY count, the bosun, the words
 *
 * You are always on the left. One wave: hear their cry, choose a style (RUSH, VOLLEY, HOLD), READY? counts 15 s, READY starts at once.
 * Keys: 1 2 3 = styles, Q W E = where the men go, Enter or Space = READY, 4 = AUTO.
 */
export interface BoardScreenHost extends StageSounds {
  onPlan(plan: AttackPlan | DefencePlan): void;
  onParley(share: number): void;
  onLeave(): void;
  onAnswer(answer: 'accept' | 'refuse'): void;
  onYield(): void;
  onClosed(): void;
  onSound(): void; // sound on / off (the whole game)
  soundOn(): boolean;
  posting: PostingSettings; // SET-1: AUTO and the posts as the captain left them
}

/** The keys of the screen: READY, AUTO, a style (0-2) or a post of the men. */
export type BoardKey = 'ready' | 'auto' | 'post0' | 'post1' | 'post2' | 0 | 1 | 2;

type Phase = 'plan' | 'wave' | 'end';
type Page = 'styles' | 'details' | 'offer';

interface EndCard {
  title: string[]; // one or two lines
  good: boolean;
  lines: string[];
}

interface Info {
  round: number;
  ropes: number;
  thrown: boolean;
  myMorale: number;
  foeMorale: number;
  parleys: number;
  last: WaveStyle | undefined; // their style of the last wave
  heard: WaveStyle | undefined; // what their captain cries now
  cry: string;
  myMen: number;
  foeMen: number;
  ropeStock: number;
  items: number;
  myOfficers: number;
  foeOfficers: number;
  myHurt: number;
  foeHurt: number;
  cutShare: number | null;
}

const DEPTH = 200;
const WAIT_FAILSAFE_SECONDS = 1.5; // a step that brings no answer must not lock the screen
const DOUBLE_TAP_SECONDS = 0.35;
const STYLE_ICONS: Record<WaveStyle, IconKey> = { rush: 'swords', volley: 'volley', hold: 'shield' };
const BEATS: Record<WaveStyle, WaveStyle> = { rush: 'volley', volley: 'hold', hold: 'rush' };
const POST_ICONS: Record<BoardPost, IconKey> = { pikes: 'pikes', cut: 'axe', masts: 'sight', board: 'cutlass', guard: 'ropes' };
const ITEM_ICONS: Record<string, IconKey> = { grape: 'grape', grenades: 'bomb', armour: 'helmet', rum: 'bottle', nets: 'net' };

export class BoardScreen {
  private readonly scene: Phaser.Scene;
  private readonly host: BoardScreenHost;
  private readonly stage: BoardStage;
  private readonly ui: BoardPainter;
  private readonly tips: BoardPainter;
  private readonly zone: Phaser.GameObjects.Zone;
  private width = 640;
  private height = 360;
  private lay: BoardLayout = boardLayout(640, 360);
  private open_ = false;
  private mode: BoardMode = 'attack';
  private phase: Phase = 'plan';
  private page: Page = 'styles';
  private edge: 'none' | 'menu' | 'men' = 'none'; // a phone: which buttons are open at the edges of the scene
  private logOpen = false;
  private dirty = true;
  // The choice.
  private count: ReadyCount = NOT_READY;
  private post: BoardPost | null = null; // null: the bosun decides
  private aim = 0;
  private custom = false; // the numbers were changed by hand in DETAILS
  private plan: AttackPlan | null = null;
  private dplan: DefencePlan | null = null;
  private auto = false;
  private autoClock = 0;
  private share = 0; // GOLD: which of the shares is chosen
  private dragging = -1;
  // The talk with the simulation.
  private waitingStep = false; // a command was sent; the next step answers
  private waitSince = 0;
  private parleyAsked: number | null = null;
  private refused = false;
  private refusedDemand = false; // we said FIGHT ON; without a plan under way no wave follows, so the closed talk ends the wait
  private demand: { share: number; gold: number; offer: boolean } | null = null; // they want gold (or, LAN, they offer it)
  private strikeArmed = 0;
  private netLeft = -1; // LAN: whole seconds until the host decides for us
  private pendingReport: WaveReport | null = null;
  private pendingEnd: EndCard | null = null;
  // What came of it.
  private waveT = 0;
  private words: WaveWords | null = null;
  private wordsLeft = 0;
  private reports: WaveReport[] = [];
  private end: EndCard | null = null;
  private endLeft = 0;
  private log: string[] = [];
  private toast = '';
  private toastLeft = 0;
  private vetAtOpen = 0;
  private free = false;
  private taken: 'a' | 'd' | null = null;
  // Fingers and the mouse.
  private pressAt: { x: number; y: number; t: number; moved: boolean; acted: boolean; tip: boolean; view: { x: number; y: number } } | null = null;
  private pinch: { dist: number; zoom: number } | null = null;
  private lastTap = { x: 0, y: 0, ago: 9 };
  private hoverAt: { t: number; key: TipKey | null; x: number; y: number } | null = null;
  private tip: { key: TipKey; rect: Rect; stay: number } | null = null;
  private me: ShipState | null = null;
  private foe: ShipState | null = null;
  private nations = { a: 'pirates', d: 'pirates' };
  private info: Info = { round: 0, ropes: 0, thrown: false, myMorale: 0.75, foeMorale: 0.75, parleys: 0, last: undefined, heard: undefined, cry: '', myMen: 0, foeMen: 0, ropeStock: 0, items: 0, myOfficers: 1, foeOfficers: 1, myHurt: 0, foeHurt: 0, cutShare: null };

  private readonly touch: boolean;

  constructor(scene: Phaser.Scene, host: BoardScreenHost, touch = false) {
    this.touch = touch;
    this.scene = scene;
    this.host = host;
    makeIconTextures(scene);
    this.stage = new BoardStage(scene, DEPTH, { sfx: (key, loudness, pan) => this.sound(key, loudness, pan) });
    this.ui = new BoardPainter(scene, DEPTH + 4);
    this.tips = new BoardPainter(scene, DEPTH + 7);
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 6);
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer) => this.press(p.x, p.y));
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => this.move(p));
    scene.input.on('pointerup', (p: Phaser.Input.Pointer) => this.release(p.x, p.y));
    scene.input.on('wheel', (p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      if (this.open_ && !this.logOpen && inside(this.lay.scene, p.x, p.y)) this.zoomTo(this.stage.look.zoom + (dy < 0 ? 1 : -1), p.x, p.y);
    });
    this.hideAll();
  }

  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.lay = boardLayout(width, height);
    this.stage.setFrame(this.lay.scene, sizeFor(this.lay.scene.h));
    if (this.open_) this.zone.input?.hitArea.setTo(0, 0, width, height);
    this.showCrews();
    this.dirty = true;
  }

  isOpen(): boolean {
    return this.open_;
  }

  /** SET-1: the post you chose the last time on this side of a boarding (null: the bosun decides). */
  private rememberedPost(): BoardPost | null {
    const p = this.host.posting;
    const post = this.mode === 'attack' ? p.attackPost : p.defencePost;
    return postsOf(this.mode).find((x) => x === post) ?? null;
  }

  private rememberPost(): void {
    const p = this.host.posting;
    if (this.mode === 'attack') p.attackPost = this.post;
    else p.defencePost = this.post;
  }

  /** Open when your grapple holds ('attack') or when they grapple you ('defence'). */
  open(world: World, me: ShipState, foe: ShipState, nations: { a: string; d: string }, mode: BoardMode): void {
    this.mode = mode;
    this.open_ = true;
    this.phase = 'plan';
    this.page = 'styles';
    this.edge = 'none';
    this.logOpen = false;
    this.count = NOT_READY;
    this.post = this.rememberedPost();
    this.aim = 0;
    this.custom = false;
    this.auto = this.host.posting.boardAuto; // SET-1: AUTO stays as you left it
    this.autoClock = 0;
    this.share = 0;
    this.dragging = -1;
    this.waitingStep = false;
    this.parleyAsked = null;
    this.refused = false;
    this.refusedDemand = false;
    this.demand = null;
    this.strikeArmed = 0;
    this.pendingReport = null;
    this.pendingEnd = null;
    this.words = null;
    this.reports = [];
    this.end = null;
    this.free = false;
    this.taken = null;
    this.toastLeft = 0;
    this.pressAt = null;
    this.pinch = null;
    this.tip = null;
    this.hoverAt = null;
    this.log = [mode === 'attack' ? `GRAPPLED! ${Math.floor(crewOf(me))} MEN AGAINST A ${foe.shipClass.toUpperCase()}` : `BOARDED BY A ${foe.shipClass.toUpperCase()}!`];
    this.me = me;
    this.foe = foe;
    this.nations = nations;
    this.vetAtOpen = Math.round((me.veterancy ?? 0) * 100);
    this.info.round = 0;
    this.info.cutShare = null;
    this.info.thrown = false;
    this.info.myHurt = 0;
    this.info.foeHurt = 0;
    // The smoke goes where the wind blows (it comes FROM fromRad), as on the chart: north is up.
    const to = world.wind.fromRad + Math.PI;
    const speed = 5 + 11 * world.wind.strength;
    this.stage.open(me.shipClass, foe.shipClass, nations, { x: Math.cos(to) * speed, y: Math.sin(to) * speed * 0.5 });
    this.readWorld(world);
    this.hearCry();
    this.freshPlan();
    this.zone.setSize(this.width, this.height).setInteractive();
    this.zone.input?.hitArea.setTo(0, 0, this.width, this.height);
    this.dirty = true;
  }

  // --- the simulation tells ---------------------------------------------------------------------------------------------

  /** Events of the step that fought the wave (or answered a ransom). */
  onEvent(e: SimEvent, meId: number): void {
    if (!this.open_) return;
    const att = this.mode === 'attack';
    if (e.type === 'boardWave' && (att ? e.shipId === meId : e.targetId === meId)) {
      this.pendingReport ??= e.report ?? { wave: e.wave, lostA: e.lostAttackers, lostD: e.lostDefenders, ropesCut: e.ropesCut, ropesLeft: e.ropesLeft, crossed: 0, broke: false, decks: false, officerA: false, officerD: false, styleA: 'rush', styleD: 'rush', styleWinner: null };
    }
    const mine = (lostA: number, lostD: number): string[] => [`YOU LOST ${att ? lostA : lostD}`, '', `THEY LOST ${att ? lostD : lostA}`]; // '' is filled with hurt and killed at the end
    if (att) {
      if (e.type === 'captured' && e.byShipId === meId) this.pendingEnd = { title: ['SHIP', 'TAKEN!'], good: true, lines: [...mine(e.lostAttackers, e.lostDefenders), `PLUNDER ${e.gold} GOLD`] };
      if (e.type === 'repelled' && e.shipId === meId) this.pendingEnd = { title: ['THROWN', 'BACK!'], good: false, lines: mine(e.lostAttackers, e.lostDefenders) };
      if (e.type === 'parted' && e.shipId === meId) this.pendingEnd = { title: ['ROPES', 'CUT!'], good: false, lines: ['THE SHIPS PART'] };
      if (e.type === 'ransom' && e.shipId === meId) this.pendingEnd = { title: ['THEY', 'PAY!'], good: true, lines: [`+${e.gold} GOLD`, 'THE SHIPS PART'] };
      if (e.type === 'withdrew' && e.shipId === meId) this.pendingEnd = { title: ['CAST', 'OFF'], good: false, lines: [`YOU LEFT AFTER ${e.waves} WAVE${e.waves === 1 ? '' : 'S'}`] };
    } else {
      if (e.type === 'captured' && e.shipId === meId) this.pendingEnd = { title: ['SHIP', 'LOST'], good: false, lines: mine(e.lostAttackers, e.lostDefenders) };
      if (e.type === 'repelled' && e.targetId === meId) this.pendingEnd = { title: ['THROWN', 'BACK!'], good: true, lines: mine(e.lostAttackers, e.lostDefenders) };
      if (e.type === 'parted' && e.targetId === meId) this.pendingEnd = { title: ['YOU ARE', 'FREE!'], good: true, lines: ['ALL ROPES ARE CUT'] };
      if (e.type === 'ransom' && e.targetId === meId) this.pendingEnd = { title: ['RANSOM', 'PAID'], good: false, lines: [`-${e.gold} GOLD`, 'THEY CAST OFF'] };
      if (e.type === 'withdrew' && e.targetId === meId) this.pendingEnd = { title: ['THEY', 'GIVE UP'], good: true, lines: [`AFTER ${e.waves} WAVE${e.waves === 1 ? '' : 'S'}`] };
    }
    if (e.type === 'parleyRefused' && e.targetId === meId) this.refused = true;
  }

  update(world: World, dt: number): void {
    if (!this.open_) return;
    this.updateTips(dt);
    this.lastTap.ago += dt;
    this.updatePinch();
    const b = this.me ? boardingOf(world, this.me.id) : undefined;
    const over = !b || (this.mode === 'attack' ? b.attackerId !== this.me?.id : b.defenderId !== this.me?.id);
    this.clocks(dt);
    this.updateWait(world, b, over, dt);
    this.updateLan(world, b, over);
    // A ransom asked of you is always shown, whatever the screen was doing when it came.
    if (this.phase === 'plan' && !this.waitingStep && !this.demand && b?.parley && (b.parley.from === 'attacker') === (this.mode === 'defence')) {
      this.showDemand(b.parley.share, b.parley.from === 'defender');
    }
    if (this.phase === 'wave') {
      this.waveT += dt;
      if (this.waveT >= tune.waveSeconds) this.afterWave(world, over);
    } else if (this.phase === 'plan' && !this.waitingStep) {
      if (this.auto) this.autoTurn(dt);
      else this.runCount(dt);
    }
    if (this.phase === 'end' && !this.logOpen) {
      this.endLeft -= dt;
      if (this.endLeft <= 0) return void this.close();
    }
    if (!this.open_) return;
    this.stage.update(dt);
    if (this.dirty) this.draw();
  }

  /** The small clocks: STRIKE's second press, the result beside the ships, a note. */
  private clocks(dt: number): void {
    const run = (left: number): number => {
      if (left <= 0) return 0;
      if (left - dt <= 0) this.dirty = true;
      return Math.max(0, left - dt);
    };
    this.strikeArmed = run(this.strikeArmed);
    this.toastLeft = run(this.toastLeft);
    if (this.phase === 'plan') {
      this.wordsLeft = run(this.wordsLeft);
      if (this.wordsLeft === 0) this.words = null;
    }
  }

  /** The step with our command has run when a wave came, the talk closed, they asked for gold, or the boarding ended. */
  private updateWait(world: World, b: Boarding | undefined, over: boolean, dt: number): void {
    if (!this.waitingStep) return;
    this.waitSince += dt;
    if (this.waitSince > WAIT_FAILSAFE_SECONDS) {
      this.stopWaiting();
      this.dirty = true;
      return;
    }
    const fought = this.pendingReport !== null;
    const answered = this.parleyAsked !== null && !b?.parley;
    const asked = !!b?.parley && (b.parley.from === 'attacker') === (this.mode === 'defence');
    const settled = this.refusedDemand && !!b && !b.parley && !(this.mode === 'attack' ? b.attPlan : b.defPlan);
    if (!over && !fought && !answered && !asked && !settled) return;
    if (this.parleyAsked !== null && b && this.refused) {
      this.log.push(`THEY REFUSE ${Math.round(this.parleyAsked * 100)}%!`);
      this.note('THEY REFUSE!');
    }
    this.stopWaiting();
    if (b && !fought) this.readWorld(world); // after a wave the numbers wait for the end of its scene
    if (fought) this.startWave(b);
    else if (over) this.finish(this.pendingEnd);
    else if (asked && b?.parley) this.showDemand(b.parley.share, b.parley.from === 'defender');
    this.dirty = true;
  }

  private stopWaiting(): void {
    this.waitingStep = false;
    this.waitSince = 0;
    this.parleyAsked = null;
    this.refused = false;
    this.refusedDemand = false;
  }

  /** LAN: the sea does not wait for this screen. A wave, the end or a demand refused by the timer can come while we still plan. */
  private updateLan(world: World, b: Boarding | undefined, over: boolean): void {
    if (world.net && this.phase === 'plan' && !this.waitingStep) {
      if (this.demand && !b?.parley) {
        this.demand = null;
        this.log.push('TIME UP: REFUSED');
        this.dirty = true;
      }
      if (this.pendingReport !== null) {
        this.log.push('TIME UP: THE BOSUN FOUGHT THIS WAVE');
        this.startWave(b);
      } else if (over || this.pendingEnd) this.finish(this.pendingEnd);
    }
    const left = world.net && b?.waiting ? Math.max(0, Math.ceil((b.waiting === 'parley' ? NET.parleyAnswerSeconds : NET.boardPlanSeconds) - (b.waitSeconds ?? 0))) : -1;
    if (left !== this.netLeft) {
      this.netLeft = left;
      this.dirty = true;
    }
  }

  private runCount(dt: number): void {
    if (this.demand || this.page !== 'styles' || this.logOpen) return; // while he reads or bargains the count stands (the host's clock in LAN runs on)
    const before = Math.ceil(this.count.left);
    const r = tickCount(this.count, dt, this.netLeft);
    this.count = r.count;
    if (Math.ceil(r.count.left) !== before) this.dirty = true;
    if (r.go) this.ready();
  }

  /** AUTO: the bosun shows his choice for a moment, then presses READY. */
  private autoTurn(dt: number): void {
    const before = this.autoClock;
    this.autoClock += dt;
    if (this.demand) {
      if (this.autoClock >= tune.autoGoSeconds) this.answer(this.demand.offer ? 'accept' : this.demand.gold < 1 ? 'refuse' : autoAnswer(this.info.myMen, this.info.foeMen, this.info.myMorale, this.demand.share));
      return;
    }
    if (before < tune.autoPickSeconds && this.autoClock >= tune.autoPickSeconds) {
      this.count = pickCount(bosunStyle(this.odds(), this.info.heard, this.info.last));
      this.dirty = true;
    }
    if (this.autoClock >= tune.autoGoSeconds) this.ready();
  }

  // --- what happens -------------------------------------------------------------------------------------------------------

  private odds(): Odds {
    return { mine: this.info.myMen, theirs: this.info.foeMen, morale: this.info.myMorale, cutShare: this.info.cutShare };
  }

  private actx(): PlanContext {
    return { crew: this.info.myMen, ropeStock: this.info.ropeStock, items: this.info.items, ropesNow: this.info.ropes, thrown: this.info.thrown, nests: nestPlaces(this.me?.shipClass ?? '') };
  }

  private dctx(): DefContext {
    return { crew: this.info.myMen, items: this.info.items, ropes: this.info.ropes, thrown: this.info.thrown, nests: nestPlaces(this.me?.shipClass ?? '') };
  }

  /** The post the men have now: the player's, else the bosun's. */
  private postNow(): BoardPost {
    return this.post ?? bosunPost(this.mode, this.odds());
  }

  /** The plan of the post; numbers changed by hand are kept and fitted to the men left. */
  private freshPlan(): void {
    const style = this.count.style ?? 'hold';
    const aim = aimsOf(this.mode)[this.aim]!;
    if (this.mode === 'attack') {
      const c = this.actx();
      this.plan = this.custom && this.plan ? { ...setSlider(this.plan, c, 'boarders', this.plan.boarders), style } : attackPlanOf(this.postNow() as AttackPost, c, style, aim as AttackAim);
    } else {
      const c = this.dctx();
      this.dplan = this.custom && this.dplan ? { ...setDefSlider(this.dplan, c, 'cutters', this.dplan.cutters), style } : defencePlanOf(this.postNow() as DefencePost, c, style, aim as DefenceAim);
    }
    this.showCrews();
  }

  private send(act: () => void): void {
    this.waitingStep = true;
    this.waitSince = 0;
    this.dirty = true;
    act();
  }

  private pick(style: WaveStyle): void {
    if (this.phase !== 'plan' || this.waitingStep || this.demand) return;
    this.auto = false;
    this.host.posting.boardAuto = false;
    this.page = 'styles';
    this.words = null;
    this.count = pickCount(style);
    this.dirty = true;
  }

  private ready(): void {
    if (this.phase !== 'plan' || this.waitingStep || this.demand) return;
    const style = this.count.style;
    if (!style) return this.note('CHOOSE A STYLE');
    this.freshPlan();
    const plan = this.mode === 'attack' ? this.plan : this.dplan;
    if (!plan) return;
    this.pendingReport = null;
    this.words = null;
    this.edge = 'none';
    this.page = 'styles';
    this.send(() => this.host.onPlan({ ...plan, style }));
  }

  /** A post; the same again on MASTS: the other target. */
  private choosePost(i: number): void {
    if (this.phase !== 'plan' || this.waitingStep || this.demand) return;
    const p = postsOf(this.mode)[i];
    if (!p) return;
    if (p === 'masts' && this.post === 'masts' && !this.custom) this.aim = 1 - this.aim;
    this.post = p;
    this.rememberPost();
    this.custom = false;
    this.auto = false;
    this.host.posting.boardAuto = false;
    this.count = restartCount(this.count);
    this.freshPlan();
    this.dirty = true;
  }

  private toggleAuto(): void {
    this.auto = !this.auto;
    this.host.posting.boardAuto = this.auto;
    this.autoClock = 0;
    this.edge = 'none';
    this.page = 'styles';
    if (this.auto) {
      this.post = null;
      this.rememberPost();
      this.custom = false;
      this.count = NOT_READY;
      this.freshPlan();
    }
    this.dirty = true;
  }

  private canBargain(): boolean {
    return talksLeft(this.info.parleys) > 0 && (this.mode === 'defence' ? (this.me?.gold ?? 0) >= 1 : this.info.round >= 1);
  }

  private showDemand(share: number, offer: boolean): void {
    const purse = Math.floor((offer ? this.foe?.gold : this.me?.gold) ?? 0);
    const gold = ransomGold(purse, share);
    this.demand = { share, gold, offer };
    this.autoClock = 0;
    this.page = 'styles';
    this.edge = 'none';
    this.log.push(offer ? `THEY OFFER ${gold} GOLD` : `THEY WANT ${Math.round(share * 100)}%: ${gold} GOLD`);
    this.dirty = true;
  }

  private answer(a: 'accept' | 'refuse'): void {
    if (!this.demand) return;
    this.log.push(a === 'refuse' ? 'YOU FIGHT ON!' : this.demand.offer ? 'YOU TAKE THE GOLD' : 'YOU PAY');
    this.demand = null;
    this.refusedDemand = a === 'refuse';
    this.send(() => this.host.onAnswer(a));
  }

  private bargain(): void {
    const share = OFFER_SHARES[this.share]!;
    this.page = 'styles';
    this.parleyAsked = share;
    this.refused = false;
    this.log.push(this.mode === 'attack' ? `YOU DEMAND ${Math.round(share * 100)}% OF THEIR GOLD` : `YOU OFFER ${Math.round(share * 100)}% OF YOUR GOLD`);
    this.send(() => this.host.onParley(share));
  }

  private leaveOrStrike(): void {
    if (this.mode === 'attack') return this.send(() => this.host.onLeave());
    if (this.strikeArmed > 0) {
      this.strikeArmed = 0;
      this.log.push('YOU STRIKE YOUR COLOURS');
      this.edge = 'none';
      return this.send(() => this.host.onYield());
    }
    this.strikeArmed = tune.strikeSeconds;
    this.dirty = true;
  }

  private startWave(b: Boarding | undefined): void {
    const r = b?.report && b.report.wave === this.pendingReport?.wave ? b.report : this.pendingReport!;
    this.pendingReport = null;
    const att = this.mode === 'attack';
    this.reports.push(r);
    for (const line of reportLines(r, att ? 'attacker' : 'defender')) this.log.push(line);
    this.words = waveWords(r, this.mode);
    this.wordsLeft = tune.resultSeconds;
    this.phase = 'wave';
    this.waveT = 0;
    this.page = 'styles';
    this.edge = 'none';
    this.demand = null;
    // The same number of men a figure as on the decks now, so the stage loses about what the crews lose.
    const per = menPerMan(this.info.myMen, this.info.foeMen, sizeFor(this.lay.scene.h));
    const lost = { a: att ? r.lostA : r.lostD, d: att ? r.lostD : r.lostA };
    const hurt = { a: (att ? r.woundedA : r.woundedD) ?? 0, d: (att ? r.woundedD : r.woundedA) ?? 0 };
    const lostA = figuresFor(lost.a, per);
    const lostD = figuresFor(lost.d, per);
    this.stage.play({
      throws: !this.stageThrown,
      ropes: r.ropesLeft + r.ropesCut,
      cut: r.ropesCut,
      cross: figuresFor(r.crossed, per),
      lostA,
      lostD,
      hurtA: Math.min(lostA, Math.round((lostA * hurt.a) / Math.max(1, lost.a))),
      hurtD: Math.min(lostD, Math.round((lostD * hurt.d) / Math.max(1, lost.d))),
      styleA: att ? r.styleA : r.styleD,
      styleD: att ? r.styleD : r.styleA,
      grenades: (att ? this.plan?.grenades : this.dplan?.grenades) === true,
      officerA: att ? r.officerA : r.officerD,
      officerD: att ? r.officerD : r.officerA,
      seed: r.wave * 7919 + Math.round(r.lostA) * 31 + Math.round(r.lostD),
    });
    this.stageThrown = true;
    this.dirty = true;
  }
  private stageThrown = false;

  private afterWave(world: World, over: boolean): void {
    this.dirty = true;
    const r = this.reports[this.reports.length - 1];
    if (r) this.addHurt(r);
    if (this.pendingEnd || over) {
      this.readWorld(world);
      return this.finish(this.pendingEnd);
    }
    this.phase = 'plan';
    if (r) this.info.cutShare = r.ropesCut / Math.max(1, r.ropesCut + r.ropesLeft);
    this.readWorld(world);
    this.hearCry();
    this.count = NOT_READY;
    this.autoClock = 0;
    this.freshPlan();
  }

  private addHurt(r: WaveReport): void {
    const att = this.mode === 'attack';
    this.info.myHurt += (att ? r.woundedA : r.woundedD) ?? 0;
    this.info.foeHurt += (att ? r.woundedD : r.woundedA) ?? 0;
  }

  private finish(card: EndCard | null): void {
    const e = card ?? { title: ['THE FIGHT', 'IS OVER'], good: false, lines: [] };
    const title = e.title.join(' ');
    this.phase = 'end';
    this.page = 'styles';
    this.edge = 'none';
    this.words = null;
    this.demand = null;
    this.pendingEnd = null;
    this.endLeft = tune.endSeconds;
    this.zoomTo(1, 0, 0); // the whole scene for the end
    const lost = this.reports.reduce((n, r) => n + (this.mode === 'attack' ? r.lostA : r.lostD), 0);
    const struck = title === 'SHIP LOST' && this.reports.length === 0;
    this.end = { ...e, lines: struck ? ['YOU STRUCK', 'YOUR COLOURS'] : e.lines.map((s) => (s === '' ? lossWords(lost, this.info.myHurt) : s)) };
    this.log.push(title);
    const vet = Math.round((this.me?.veterancy ?? 0) * 100);
    if (e.good && vet > this.vetAtOpen) this.log.push(`YOUR CREW: VETERANS ${vet}% (+${vet - this.vetAtOpen})`);
    if (title === 'SHIP TAKEN!') this.taken = 'a';
    else if (title === 'SHIP LOST') this.taken = 'd';
    else this.free = true;
    this.showCrews();
    this.dirty = true;
  }

  private close(): void {
    this.open_ = false;
    this.stageThrown = false;
    this.hideAll();
    this.host.onClosed();
  }

  private note(words: string): void {
    this.toast = words;
    this.toastLeft = 2;
    this.dirty = true;
  }

  private hearCry(): void {
    if (!this.info.cry || !this.info.heard) return;
    this.log.push(`THEY SHOUT: ${this.info.cry}`);
    // BS-1c: the horn and the words, from their side (the right).
    const key = crySound(this.info.heard, BOARD_CRIES[this.info.heard].indexOf(this.info.cry));
    if (key) this.sound(key, 0.9, 0.5);
  }

  /** Every sound of this screen goes through here, so that no more than a few are heard at once. */
  private sound(key: SoundKey, loudness: number, pan: number): void {
    const ends = soundSlot(this.soundEnds, this.scene.time.now / 1000, soundSeconds(key), tune.maxSounds, soundFirst(key));
    if (!ends) return;
    this.soundEnds = ends;
    this.host.sfx(key, loudness, pan);
  }
  private soundEnds: number[] = [];

  private readWorld(world: World): void {
    const me = this.me ? world.ships.find((s) => s.id === this.me!.id) : undefined;
    const foe = this.foe ? world.ships.find((s) => s.id === this.foe!.id) : undefined;
    if (me) this.me = me;
    if (foe) this.foe = foe;
    const b = me ? boardingOf(world, me.id) : undefined;
    const stock = me ? boardStock(me) : { ropes: 0, items: 0 };
    const att = this.mode === 'attack';
    const cry = att ? b?.cryD : b?.cryA;
    const old = this.info;
    this.info = {
      ...old,
      round: b?.round ?? Math.max(old.round, this.reports.length),
      ropes: b?.ropes ?? 0,
      thrown: b?.thrown ?? old.thrown,
      myMorale: b ? (att ? b.moraleA : b.moraleD) : old.myMorale,
      foeMorale: b ? (att ? b.moraleD : b.moraleA) : old.foeMorale,
      parleys: b?.parleys ?? old.parleys,
      last: att ? b?.styleD : b?.styleA,
      heard: cry?.style,
      cry: cry ? (BOARD_CRIES[cry.style][cry.line] ?? '') : '',
      myMen: me ? Math.floor(crewOf(me)) : 0,
      foeMen: foe ? Math.floor(crewOf(foe)) : 0,
      ropeStock: stock.ropes,
      items: stock.items,
      myOfficers: b && me ? officersLeft(me.shipClass, (att ? b.downA : b.downD) ?? 0) : old.myOfficers,
      foeOfficers: b && foe ? officersLeft(foe.shipClass, (att ? b.downD : b.downA) ?? 0) : old.foeOfficers,
    };
    this.stageThrown = this.info.thrown;
    this.showCrews();
  }

  /** Where the figures stand: yours by your plan, theirs as anyone would suppose (the screen never tells their plan). */
  private showCrews(): void {
    if (!this.open_) return;
    const att = this.mode === 'attack';
    const i = this.info;
    const per = menPerMan(i.myMen, i.foeMen, sizeFor(this.lay.scene.h));
    const lying = (hurt: number): number => Math.min(4, Math.round(hurt / per));
    const p = this.plan;
    const d = this.dplan;
    const mine: StageCrew =
      att && p
        ? { men: i.myMen, front: p.boarders + p.holders, back: Math.max(0, i.myMen - p.boarders - p.holders - p.snipers), tops: p.snipers, axes: 0, pikes: false, officers: i.myOfficers, hurt: lying(i.myHurt), nets: false }
        : { men: i.myMen, front: (d?.line1 ?? 1) + (d?.cutters ?? 0), back: Math.max(0, i.myMen - (d?.line1 ?? 0) - (d?.cutters ?? 0) - (d?.snipers ?? 0)), tops: d?.snipers ?? 0, axes: d?.cutters ?? 0, pikes: this.postNow() === 'pikes', officers: i.myOfficers, hurt: lying(i.myHurt), nets: d?.nets === true };
    const n = i.foeMen;
    const theirs: StageCrew = { men: n, front: n * 0.62, back: n * 0.25, tops: n * 0.13, axes: att ? n * 0.08 : 0, pikes: false, officers: i.foeOfficers, hurt: lying(i.foeHurt), nets: false };
    const state: StageState = { a: mine, d: theirs, ropes: this.free ? 0 : i.ropes, attacker: att ? 'a' : 'd', free: this.free, taken: this.taken };
    this.stage.setState(state);
  }

  // --- keys, fingers, the mouse -------------------------------------------------------------------------------------------

  key(k: BoardKey): void {
    if (!this.open_) return;
    this.tip = null;
    if (this.phase === 'end' || this.logOpen) {
      if (k !== 'ready') return;
      if (this.logOpen) this.logOpen = false;
      else this.close();
      this.dirty = true;
      return;
    }
    if (this.demand || this.phase !== 'plan') return;
    if (k === 'auto') return this.toggleAuto();
    if (k === 'ready') return this.page === 'offer' ? this.bargain() : this.ready();
    if (k === 'post0' || k === 'post1' || k === 'post2') return this.choosePost(Number(k[4]));
    this.pick(STYLES[k]!);
  }

  private press(x: number, y: number): void {
    this.tip = null;
    this.hoverAt = null;
    this.dirty = true;
    const slider = this.sliderAt(x, y);
    this.pressAt = { x, y, t: 0, moved: false, acted: slider >= 0, tip: false, view: { ...this.stage.look } };
    this.dragging = slider;
    if (slider >= 0) this.drag(x);
  }

  private move(p: Phaser.Input.Pointer): void {
    if (!this.open_) return;
    const at = this.pressAt;
    if (at && p.isDown && !this.pinch) {
      if (this.dragging >= 0) this.drag(p.x);
      if (Math.hypot(p.x - at.x, p.y - at.y) > PRESS_SLOP_PX) at.moved = true;
      // One finger moves the scene when it is bigger than its frame.
      if (at.moved && this.dragging < 0 && this.stage.look.zoom > 1 && inside(this.lay.scene, at.x, at.y)) {
        this.stage.look = { zoom: this.stage.look.zoom, x: at.view.x + p.x - at.x, y: at.view.y + p.y - at.y };
        at.acted = true;
      }
    }
    if (!p.isDown && !p.wasTouch) this.hover(p.x, p.y);
  }

  private release(x: number, y: number): void {
    const p = this.pressAt;
    this.pressAt = null;
    this.dragging = -1;
    if (!this.open_ || !p) return;
    if (p.tip) {
      if (this.tip) this.tip.stay = TIP_STAY_SECONDS;
      return;
    }
    if (!p.acted && Math.hypot(x - p.x, y - p.y) <= PRESS_SLOP_PX * 2) this.tap(p.x, p.y);
  }

  /** Two fingers on the scene: closer or farther. Let go: the nearest whole size, so the pixels stay even. */
  private updatePinch(): void {
    const { pointer1, pointer2 } = this.scene.input;
    const sc = this.lay.scene;
    const both = pointer1?.isDown === true && pointer2?.isDown === true;
    if (!both) {
      if (this.pinch) {
        this.pinch = null;
        this.pressAt = null;
        this.zoomTo(Math.round(this.stage.look.zoom), sc.x + sc.w / 2, sc.y + sc.h / 2);
      }
      return;
    }
    const dist = Math.max(10, Math.hypot(pointer1.x - pointer2.x, pointer1.y - pointer2.y));
    const mx = (pointer1.x + pointer2.x) / 2;
    const my = (pointer1.y + pointer2.y) / 2;
    if (!this.pinch) {
      if (!inside(sc, mx, my) || this.logOpen) return;
      this.pinch = { dist, zoom: this.stage.look.zoom };
      if (this.pressAt) this.pressAt.acted = true;
    }
    this.zoomTo((this.pinch.zoom * dist) / this.pinch.dist, mx, my);
  }

  private zoomTo(zoom: number, x: number, y: number): void {
    const sc = this.lay.scene;
    this.stage.look = zoomAt(this.stage.look, zoom, x - sc.x, y - sc.y, sc.w, sc.h);
    this.dirty = true;
  }

  private tap(x: number, y: number): void {
    this.dirty = true;
    if (this.logOpen) {
      this.logOpen = false;
      return;
    }
    const hit = this.buttons().find((b) => inside(b.r, x, y));
    if (hit) return void hit.act();
    const sc = this.lay.scene;
    if (!inside(sc, x, y)) return;
    if (this.edge !== 'none') {
      this.edge = 'none';
      return;
    }
    const twice = this.lastTap.ago < DOUBLE_TAP_SECONDS && Math.hypot(x - this.lastTap.x, y - this.lastTap.y) < 20;
    this.lastTap = { x, y, ago: 0 };
    if (twice) this.zoomTo(this.stage.look.zoom > 1 ? 1 : 2, x, y);
  }

  /** Every button there is now: its place, its tip, what it does. Drawing, taps and tips all use this list's rules. */
  private buttons(): { r: Rect; tip: TipKey; act: () => void }[] {
    const l = this.lay;
    const att = this.mode === 'attack';
    const out: { r: Rect; tip: TipKey; act: () => void }[] = [];
    const add = (r: Rect | null | undefined, tip: TipKey, act: () => void): void => {
      if (r) out.push({ r, tip, act });
    };
    const openLog = (): void => {
      this.logOpen = true;
      this.edge = 'none';
    };
    const sound = (): void => this.host.onSound();
    const letterSize = (): void => setLetters(nextTextSize(letters()));
    const labels = (): void => {
      setLabelMode(nextLabelMode(labelMode()));
      this.note(labelModeName(labelMode()));
    };
    if (this.phase === 'end') {
      add(l.go, 'menu', () => this.close());
      add(l.story, 'log', openLog);
      out[0]!.tip = 'log';
      return out;
    }
    if (l.big) {
      add(l.log, 'log', openLog);
      add(l.sound, 'sound', sound);
      add(l.labels, 'labels', labels);
      add(l.letters, 'letters', letterSize);
    } else if (this.edge === 'menu') {
      add(l.log, 'log', openLog);
      add(l.sound, 'sound', sound);
      add(l.labels, 'labels', labels);
      add(l.letters, 'letters', letterSize);
      add(l.auto, 'auto', () => this.toggleAuto());
      if (this.phase === 'plan') {
        add(l.strike, att ? 'leave' : 'strike', () => this.leaveOrStrike());
        if (!this.demand) {
          add(l.gold, att ? 'ransom' : 'offer', () => this.openOffer());
          add(l.details, 'details', () => this.openDetails());
        }
      }
    } else if (this.edge === 'none') add(l.menu, 'menu', () => void (this.edge = 'menu'));
    if (this.phase !== 'plan') {
      if (l.big) add(l.auto, 'auto', () => this.toggleAuto());
      return out;
    }
    if (this.demand) {
      add(l.pay, 'pay', () => this.answer(this.demand!.offer || this.demand!.gold >= 1 ? 'accept' : 'refuse'));
      add(l.fight, 'fight', () => this.answer('refuse'));
      return out;
    }
    if (this.page === 'details') {
      const items: readonly TipKey[] = att ? ITEMS : DEF_ITEMS;
      const names: readonly TipKey[] = att ? ['ropes', 'boarders', 'snipers', 'holders'] : ['line1', 'line2', 'defSnipers', 'cutters'];
      l.sliders.forEach((r, i) => add(r, names[i]!, () => undefined));
      l.items.forEach((r, i) => add(r, items[i]!, () => this.item(i)));
      add(l.back, 'back', () => void (this.page = 'styles'));
      return out;
    }
    if (this.page === 'offer') {
      l.sums.forEach((r, i) => add(r, 'sum', () => void (this.share = i)));
      add(l.offer, att ? 'ransom' : 'offer', () => this.bargain());
      add(offerBack(l), 'back', () => void (this.page = 'styles'));
      return out;
    }
    const cards: TipKey[] = ['cardRush', 'cardVolley', 'cardHold'];
    l.cards.forEach((r, i) => add(r, cards[i]!, () => this.pick(STYLES[i]!)));
    add(l.ready, 'ready', () => this.ready());
    const tips: readonly TipKey[] = att ? ['board', 'guard', 'mastsA'] : ['pikes', 'cut', 'mastsD'];
    if (l.big) {
      l.posts.forEach((r, i) => add(r, tips[i]!, () => this.choosePost(i)));
      add(l.auto, 'auto', () => this.toggleAuto());
      add(l.gold, att ? 'ransom' : 'offer', () => this.openOffer());
      add(l.strike, att ? 'leave' : 'strike', () => this.leaveOrStrike());
      add(l.details, 'details', () => this.openDetails());
    } else {
      add(l.men, 'men', () => void (this.edge = this.edge === 'men' ? 'none' : 'men'));
      if (this.edge === 'men') {
        l.posts.forEach((r, i) => add(r, tips[i]!, () => {
          if (this.post !== postsOf(this.mode)[i]) this.choosePost(i);
          if (this.post !== 'masts') this.edge = 'none';
        }));
        if (this.postNow() === 'masts') l.aims.forEach((r, i) => add(r, 'aim', () => {
          this.aim = i;
          this.count = restartCount(this.count);
          this.freshPlan();
          this.edge = 'none';
        }));
      }
    }
    return out;
  }

  private openOffer(): void {
    this.edge = 'none';
    if (!this.canBargain()) return this.note(talksLeft(this.info.parleys) === 0 ? 'NO MORE TALKS' : this.mode === 'defence' ? 'YOU HAVE NO GOLD' : 'AFTER THE FIRST WAVE');
    this.auto = false;
    this.page = 'offer';
    this.share = 0;
  }

  private openDetails(): void {
    this.edge = 'none';
    this.auto = false;
    this.page = 'details';
    this.freshPlan();
  }

  private touched(): void {
    this.custom = true;
    this.auto = false;
    this.count = restartCount(this.count);
    this.showCrews();
    this.dirty = true;
  }

  private item(i: number): void {
    if (this.mode === 'attack' && this.plan) this.plan = toggleItem(this.plan, this.actx(), ITEMS[i]!);
    else if (this.dplan) this.dplan = toggleDefItem(this.dplan, this.dctx(), DEF_ITEMS[i]!);
    this.touched();
  }

  private sliderAt(x: number, y: number): number {
    if (this.page !== 'details' || this.phase !== 'plan' || this.waitingStep || this.demand || this.logOpen) return -1;
    const i = this.lay.sliders.findIndex((r) => inside(r, x, y));
    return i === 0 && this.mode === 'attack' && this.info.thrown ? -1 : i;
  }

  private drag(x: number): void {
    const i = this.dragging;
    const r = this.lay.sliders[i];
    if (!r) return;
    const at = sliderValueAt(r, x, this.sliderScale(i));
    if (this.mode === 'attack' && this.plan) {
      const key: SliderKey = SLIDERS[i]!;
      const c = this.actx();
      this.plan = setSlider(this.plan, c, key, Math.min(Math.max(sliderMin(this.plan, c, key), at), sliderMax(this.plan, c, key)));
    } else if (this.dplan) this.dplan = setDefSlider(this.dplan, this.dctx(), DEF_SLIDERS[i]!, at);
    this.touched();
  }

  /** A slider's full scale: its own limit with the others at 0, so the knob does not jump while the others change. */
  private sliderScale(i: number): number {
    if (this.mode === 'defence') {
      const c = this.dctx();
      const key: DefSliderKey = DEF_SLIDERS[i]!;
      if (key === 'cutters') return Math.max(1, c.thrown ? 2 * c.ropes : Math.floor(c.crew * CUTTERS_BEFORE));
      return Math.max(1, Math.floor(c.crew));
    }
    const c = this.actx();
    if (!this.plan) return 1;
    const key: SliderKey = SLIDERS[i]!;
    if (key === 'ropes') return Math.max(1, sliderMax(this.plan, c, 'ropes'));
    if (key === 'holders') return Math.max(1, c.thrown ? c.ropesNow : this.plan.ropes);
    return Math.max(1, Math.floor(c.crew * (1 - WAVE.reserveShare)));
  }

  // --- tips ---------------------------------------------------------------------------------------------------------------

  private tipAt(x: number, y: number): { key: TipKey; rect: Rect } | null {
    if (this.logOpen || this.phase === 'end') return null;
    const b = this.buttons().find((q) => inside(q.r, x, y));
    return b ? { key: b.tip, rect: b.r } : null;
  }

  private hover(x: number, y: number): void {
    const key = this.tipAt(x, y)?.key ?? null;
    if (this.hoverAt && this.hoverAt.key === key) return;
    this.hoverAt = { t: 0, key, x, y };
    if (this.tip && this.tip.stay === Infinity && this.tip.key !== key) {
      this.tip = null;
      this.dirty = true;
    }
  }

  private updateTips(dt: number): void {
    const p = this.pressAt;
    if (p && !p.tip && !p.moved && !p.acted) {
      p.t += dt;
      const c = p.t >= LONG_PRESS_SECONDS ? this.tipAt(p.x, p.y) : null;
      if (c) {
        p.tip = true;
        this.tip = { ...c, stay: Infinity };
        this.dirty = true;
      }
    }
    const h = this.hoverAt;
    if (h && h.key && !this.pressAt && !this.tip) {
      h.t += dt;
      const c = h.t >= HOVER_SECONDS ? this.tipAt(h.x, h.y) : null;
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

  // --- drawing --------------------------------------------------------------------------------------------------------------

  private hideAll(): void {
    this.stage.hide();
    this.ui.hide();
    this.tips.hide();
    this.zone.disableInteractive();
  }

  private draw(): void {
    this.dirty = false;
    const u = this.ui;
    const l = this.lay;
    u.begin();
    if (!this.logOpen) {
      if (this.phase !== 'end' && this.edge === 'none') this.drawCry();
      this.drawResult();
      this.drawCorner();
    } else this.drawLog();
    u.g.fillStyle(INK.panel, 1).fillRect(l.panel.x, l.panel.y, l.panel.w, l.panel.h).fillRect(l.header.x, l.header.y, l.header.w, l.header.h);
    this.drawHeader();
    if (this.phase === 'end') this.drawEnd();
    else if (this.demand) this.drawDemand();
    else if (this.page === 'details' && this.phase === 'plan') this.drawDetails();
    else if (this.page === 'offer' && this.phase === 'plan') this.drawOffer();
    else this.drawStyles();
    if (!this.logOpen && this.edge !== 'none') this.drawEdges();
    if (this.toastLeft > 0) {
      const sc = l.scene;
      const t = u.text('main', this.toast, sc.x + sc.w / 2, sc.y + 8, '#ffe066', 0.5, sc.w - 20);
      u.g.fillStyle(INK.panel, 0.9).fillRect(t.x - 6, t.y - 4, t.width + 12, 16);
    }
    u.end();
    this.drawTip();
  }

  private drawHeader(): void {
    const u = this.ui;
    const h = this.lay.header;
    const i = this.info;
    const band = this.taken === 'a' || i.foeMen === 0 ? `${i.foeMen}` : enemyBand(i.foeMen, i.round + 1);
    const wave = Math.min(WAVE.maxWaves, i.round + (this.phase === 'plan' ? 1 : 0)) || 1;
    if (this.lay.big) {
      const bw = Math.floor((h.w - 20) * 0.345);
      u.text('big', [`YOU ${i.myMen}`], h.x + 10, 6, '#ff9a8a', 0, bw - 50);
      u.text('small', 'SPIRIT', h.x + 10 + bw, 11, '#e8f2fa', 1);
      const n = u.text('big', band, h.x + h.w - 10, 6, '#b3c1ff', 1, bw - 40);
      u.text('main', [crewName(this.nations.d), ''], n.x - 6, 12, '#b3c1ff', 1, bw - n.width - 44);
      u.text('small', 'SPIRIT', h.x + h.w - 10 - bw, 11, '#e8f2fa', 0);
      this.spirit(h.x + 10, 26, bw, 11, i.myMorale, false);
      this.spirit(h.x + h.w - 10 - bw, 26, bw, 11, i.foeMorale, true);
      const ropes = i.thrown ? `ROPES ${i.ropes}` : this.mode === 'attack' ? `ROPES ${this.plan?.ropes ?? 0}` : 'NO ROPES YET';
      const mw = h.w - 2 * bw - 34;
      u.text('main', [`WAVE ${wave} OF ${WAVE.maxWaves}`, `${wave}/${WAVE.maxWaves}`], h.x + h.w / 2, 10, '#ffe066', 0.5, mw);
      u.text('main', [ropes], h.x + h.w / 2, 26, '#ffffff', 0.5, mw);
      return;
    }
    const me = u.text('main', `YOU ${i.myMen}`, h.x + 5, 6, '#ff9a8a', 0);
    const them = u.text('main', band, h.x + h.w - 5, 6, '#b3c1ff', 1);
    const mid = u.text('main', [`${wave}/${WAVE.maxWaves}${i.thrown ? ` R${i.ropes}` : ''}`], h.x + h.w / 2, 6, '#ffe066', 0.5);
    const lx = h.x + 5 + me.width + 8;
    const rx = mid.x + mid.width + 10;
    this.spirit(lx, 6, mid.x - 10 - lx, 8, i.myMorale, false);
    this.spirit(rx, 6, them.x - 8 - rx, 8, i.foeMorale, true);
  }

  /** The spirit of a crew; at the yellow mark it gives up. Theirs fills from the right, so the two bars face each other. */
  private spirit(x: number, y: number, w: number, h: number, value: number, theirs: boolean): void {
    const g = this.ui.g;
    const v = Math.round((w - 2) * Math.min(1, Math.max(0, value)));
    const mark = Math.round((w - 2) * WAVE.repelMorale);
    g.fillStyle(0xffffff, 1).fillRect(x, y, w, h);
    g.fillStyle(0x2a3a4e, 1).fillRect(x + 1, y + 1, w - 2, h - 2);
    g.fillStyle(theirs ? INK.theirs : INK.mine, 1).fillRect(theirs ? x + w - 1 - v : x + 1, y + 1, v, h - 2);
    g.fillStyle(INK.gold, 1).fillRect(theirs ? x + w - 1 - mark : x + mark, y - 2, 2, h + 4);
  }

  /** Their captain's cry, or his price, by his ship. */
  private drawCry(): void {
    const l = this.lay;
    const sc = l.scene;
    const d = this.demand;
    const words = d ? (d.offer ? `TAKE ${d.gold} GOLD AND LET US GO` : `${d.gold} GOLD OR WE FIGHT`) : this.phase === 'plan' && !this.waitingStep ? this.info.cry : '';
    if (!words) return;
    const u = this.ui;
    const clear = l.big || letters() > 0; // UI-11: all the lines of a shout in one kind of letters
    const kind: TextKind = clear ? 'main' : 'small';
    const w = l.big ? Math.min(140, Math.floor(sc.w * 0.215)) : clear ? Math.min(100, Math.floor(sc.w * 0.235)) : Math.min(84, Math.floor(sc.w * 0.2));
    const px = clear ? 8 : 6;
    const lines = wrapWords(shown(words), w - 14, (s) => s.length * px);
    const lh = l.big ? 12 : 9;
    const h = lines.length * lh + (l.big ? 12 : 8);
    const r = { x: sc.x + sc.w - w - (l.big ? 8 : 4), y: sc.y + Math.round(sc.h * 0.4), w, h };
    u.plate(r, 0xffffff, 0x14202e, 1, l.big ? 2 : 1);
    lines.forEach((s, i) => u.text(kind, s, r.x + 7, r.y + (l.big ? 7 : 4) + i * lh, INK.dark, 0, w - 10));
  }

  /** What the wave did, told by the ships: the styles, the men lost, the ropes. */
  private drawResult(): void {
    const r = this.words;
    if (!r || this.phase === 'end' || this.edge !== 'none') return;
    const l = this.lay;
    const sc = l.scene;
    const u = this.ui;
    const big = l.big;
    const say = (kind: TextKind, s: string, x: number, y: number, fill: number, ox: number): void => {
      const t = u.text(kind, s, x, y, '#ffffff', ox);
      const p = big ? 5 : 3;
      u.plate({ x: t.x - p, y: t.y - p, w: t.width + 2 * p - 1, h: t.height + 2 * p - 1 }, fill, 0xffffff, 1);
    };
    const line = big ? 22 : 15;
    const m = big ? 14 : 8;
    const kind: TextKind = big ? 'main' : 'small';
    const fill = r.won === null ? INK.dim : r.won ? INK.deep : INK.red;
    // The styles are told at once, the losses when the fight is over.
    say(kind, `${r.styles}: ${r.verdict}`, sc.x + sc.w / 2, sc.y + sc.h - (big ? 18 : 13), fill, 0.5);
    if (this.phase === 'wave' && this.waveT < 3.4) return;
    say(big ? 'big' : 'main', `-${r.mine}`, sc.x + m, sc.y + m, INK.red, 0);
    say(big ? 'big' : 'main', `-${r.theirs}`, sc.x + sc.w - m, sc.y + m, INK.blue, 1);
    let y = sc.y + m + (big ? 28 : 17);
    for (const s of [r.ropes, r.more]) {
      if (!s) continue;
      say('small', s, sc.x + m, y, INK.panel, 0);
      y += line;
    }
  }

  /** The small buttons in the corner of the scene (a computer), or MENU (a phone). */
  private drawCorner(): void {
    const l = this.lay;
    const u = this.ui;
    if (this.phase === 'end') return;
    if (!l.big) {
      if (this.edge !== 'none' || !l.menu) return;
      u.plate(l.menu, INK.panel, INK.edge, 0.8);
      if (this.touch) u.icon('lines', l.menu.x + l.menu.w / 2, l.menu.y + l.menu.h / 2, 2);
      else if (labelMode() === 'icons') u.icon('menu', l.menu.x + l.menu.w / 2, l.menu.y + l.menu.h / 2, 1);
      else u.text('main', 'MENU', l.menu.x + l.menu.w / 2, l.menu.y + 6);
      return;
    }
    for (const r of [l.log, l.sound, l.labels, l.letters]) u.plate(r, INK.panel, INK.edge, 0.85);
    u.icon('lines', l.log.x + 11, l.log.y + 9);
    u.icon('speaker', l.sound.x + 11, l.sound.y + 9, 1, this.host.soundOn() ? 0xffffff : 0x66727e);
    if (!this.host.soundOn()) u.icon('cross', l.sound.x + 11, l.sound.y + 9, 1, 0xff6a58);
    u.text('small', this.labelsWord(), l.labels.x + 11, l.labels.y + 4, '#ffe066');
    u.text('main', TEXT_SIZE_LABELS[letters()], l.letters.x + 23, l.letters.y + 5, '#ffe066');
  }

  private labelsWord(): string {
    const m = labelMode();
    return m === 'both' ? 'I+A' : m === 'icons' ? 'I' : 'A';
  }

  /** A phone: the buttons at the edges of the scene, a little see-through. */
  private drawEdges(): void {
    const l = this.lay;
    const u = this.ui;
    const button = (r: Rect, icon: IconKey, words: string[], on = false, dim = false, tint = '#ffffff'): void => {
      u.plate(r, on ? INK.deep : INK.panel, on ? 0xffffff : INK.edge, on ? 0.9 : 0.72);
      u.labelUnder(r, icon, words, dim ? '#7a8a9a' : tint, 2, dim);
    };
    if (this.edge === 'men') {
      const now = this.postNow();
      postsOf(this.mode).forEach((p, i) => button(l.posts[i]!, POST_ICONS[p], postWords(p).slice(-1), now === p && !this.custom));
      if (now === 'masts') aimsOf(this.mode).forEach((a, i) => button(l.aims[i]!, a === 'officer' ? 'veteran' : a === 'cutters' ? 'axe' : 'man', [a.toUpperCase()], this.aim === i));
      return;
    }
    const plan = this.phase === 'plan';
    button(l.auto, 'auto', ['AUTO'], this.auto);
    const armed = this.strikeArmed > 0;
    button(l.strike, this.mode === 'attack' ? 'exit' : 'flag', [this.mode === 'attack' ? 'LEAVE' : armed ? 'SURE?' : 'STRIKE'], false, !plan, armed ? '#ffb0a0' : '#ffffff');
    button(l.log, 'lines', ['LOG']);
    button(l.gold, 'coin', [this.mode === 'attack' ? 'RANSOM' : 'GOLD'], false, !plan || !this.canBargain());
    button(l.details, 'sliders', ['DETAILS'], false, !plan);
    button(l.sound, 'speaker', [this.host.soundOn() ? 'SOUND' : 'SOUND OFF'], false, !this.host.soundOn());
    u.plate(l.labels, INK.panel, INK.edge, 0.72);
    u.text('main', this.labelsWord(), l.labels.x + l.labels.w / 2, l.labels.y + 4, '#ffe066');
    u.plate(l.letters, INK.panel, INK.edge, 0.72);
    u.text('main', TEXT_SIZE_LABELS[letters()], l.letters.x + l.letters.w / 2, l.letters.y + 4, '#ffe066');
  }

  /** The three styles, the men, READY. */
  private drawStyles(): void {
    const l = this.lay;
    const u = this.ui;
    const big = l.big;
    const off = this.phase !== 'plan' || this.waitingStep;
    STYLES.forEach((s, i) => {
      const r = l.cards[i]!;
      const on = this.count.style === s;
      if (this.touch && labelMode() === 'both') return drawOrderCard(u, r, s, on, off); // MOB-3b
      u.plate(r, off ? (on ? 0x8a94a0 : INK.dim) : on ? 0xffffff : INK.gold, on ? INK.green : off ? INK.edge : 0xffffff, 1, on ? (big ? 3 : 2) : big ? 2 : 1);
      const ink = off && !on ? '#8a99a8' : INK.dark;
      const beats = [`BEATS ${styleWord(BEATS[s])}`];
      const icons = labelMode() === 'icons';
      if (icons) {
        // Pictograms only: the style, an arrow, the style it beats (smaller).
        const mid = r.y + r.h / 2;
        u.icon(STYLE_ICONS[s], r.x + r.w * 0.36, mid, big ? 3 : 2, off && !on ? 0x7a8a9a : 0xffffff);
        u.text('main', '>', r.x + r.w * 0.62, mid - 4, ink);
        u.icon(STYLE_ICONS[BEATS[s]], r.x + r.w * 0.78, mid, big ? 2 : 1, 0x8a94a0);
        return;
      }
      const top = { x: r.x + 3, y: r.y + (big ? 12 : 4), w: r.w - 6, h: big ? 26 : 20 };
      u.label(top, STYLE_ICONS[s], [styleWord(s)], ink, big ? 'big' : 'main', big ? 2 : r.w > 78 ? 2 : 1, off && !on);
      u.text(big ? 'main' : 'small', beats, r.x + r.w / 2, r.y + r.h - (big ? 20 : 13), ink, 0.5, r.w - 8);
    });
    this.drawReady(off);
    if (!big) return this.drawMen(off);
    u.text('main', 'MEN', l.menLabel!.x, l.menLabel!.y + 10, '#a8c4dc', 0);
    const now = this.postNow();
    postsOf(this.mode).forEach((p, i) => {
      const r = l.posts[i]!;
      const on = now === p && !this.custom;
      u.plate(r, off ? INK.dim : on ? INK.deep : INK.post, on ? 0xffffff : INK.edge);
      const who = p === 'masts' && (on || this.post === 'masts') ? `AT ${aimsOf(this.mode)[this.aim]!.toUpperCase()}` : '';
      const sub = on ? [who, this.post === null ? 'BOSUN' : 'YOU'].filter((x) => x !== '').join(' - ') : '';
      u.label({ ...r, h: sub ? r.h - 8 : r.h }, POST_ICONS[p], postWords(p), off ? '#8a99a8' : '#ffffff', 'main', 1, off);
      if (sub) u.text('small', sub, r.x + r.w / 2, r.y + r.h - 11, '#ffe066', 0.5, r.w - 6);
    });
    const small = (r: Rect, key: IconKey, words: string[], on: boolean, dim: boolean, ink = '#ffffff'): void => {
      u.plate(r, on ? INK.deep : INK.plate, on ? 0xffffff : INK.edge);
      u.label(r, key, words, dim ? '#7a8a9a' : ink, 'small', 1, dim);
    };
    const armed = this.strikeArmed > 0;
    small(l.auto, 'auto', ['AUTO'], this.auto, false);
    small(l.gold, 'coin', [this.mode === 'attack' ? 'RANSOM' : 'GOLD'], false, off || !this.canBargain());
    small(l.strike, this.mode === 'attack' ? 'exit' : 'flag', [this.mode === 'attack' ? 'LEAVE' : armed ? 'SURE?' : 'STRIKE'], false, off, armed ? '#ffb0a0' : '#ffffff');
    small(l.details, 'sliders', ['DETAILS'], this.custom, off);
  }

  private drawReady(off: boolean): void {
    const l = this.lay;
    const u = this.ui;
    const r = l.ready;
    const go = !off && this.count.style !== null;
    u.plate(r, go ? INK.green : INK.dim, go ? 0xffffff : INK.edge, 1, l.big && go ? 2 : 1);
    const lan = this.netLeft >= 0 && !go && !off ? `AUTO IN ${this.netLeft}` : '';
    const sub = off ? '' : this.auto ? 'AUTO' : go ? `${Math.ceil(this.count.left)} S` : lan;
    const h = l.big || this.touch ? 16 : 8;
    const y = r.y + Math.round((r.h - h - (sub ? (l.big ? 14 : 11) : 0)) / 2);
    u.text(l.big ? 'big' : this.touch ? 'wide' : 'main', off ? '...' : this.touch ? ['READY?', 'READY'] : 'READY?', r.x + r.w / 2, y, go ? '#ffffff' : '#9fb0c0', 0.5, r.w - 3);
    if (sub) u.text('main', sub, r.x + r.w / 2, y + h + (l.big ? 6 : 4), go ? '#ffffff' : '#ffe066', 0.5, r.w - 6);
  }

  /** A phone: one button tells where the men are; it opens the three places. */
  private drawMen(off: boolean): void {
    const r = this.lay.men!;
    const u = this.ui;
    const now = this.postNow();
    u.plate(r, off ? INK.dim : INK.deep, off ? INK.edge : 0xffffff);
    u.labelUnder(r, this.custom ? 'sliders' : POST_ICONS[now], this.custom ? ['DETAILS'] : postWords(now), off ? '#8a99a8' : '#ffffff', 2, off);
  }

  private drawDetails(): void {
    const l = this.lay;
    const u = this.ui;
    const big = l.big;
    const att = this.mode === 'attack';
    const plan = att ? this.plan : this.dplan;
    if (!plan) return;
    const names = att ? ['ROPES', 'BOARDERS', 'SNIPERS', 'HOLDERS'] : ['LINE 1', 'LINE 2', 'SNIPERS', 'CUTTERS'];
    const values = att ? SLIDERS.map((k) => this.plan![k]) : DEF_SLIDERS.map((k) => this.dplan![k]);
    names.forEach((name, i) => {
      const r = l.sliders[i]!;
      const fixed = att && i === 0 && this.info.thrown;
      u.plate(r, INK.plate, fixed ? INK.dim : INK.edge);
      const n = u.text('main', `${values[i]!}`, r.x + r.w - 6, r.y + (big ? 6 : 3), fixed ? '#8a99a8' : '#ffe066', 1);
      u.text(big ? 'main' : 'small', name, r.x + 6, r.y + (big ? 6 : 3), fixed ? '#8a99a8' : '#ffffff', 0, r.w - n.width - 16);
      const y = r.y + r.h - (big ? 14 : 8);
      const knob = Math.round(sliderKnobX(r, values[i]!, this.sliderScale(i)));
      u.g.fillStyle(0x2a3a4e, 1).fillRect(r.x + 4, y, r.w - 8, big ? 6 : 4);
      u.g.fillStyle(fixed ? INK.dim : INK.mine, 1).fillRect(r.x + 4, y, Math.max(0, knob - r.x - 4), big ? 6 : 4);
      u.g.fillStyle(fixed ? 0x7a8a9a : INK.gold, 1).fillRect(knob - 3, y - (big ? 4 : 2), 6, big ? 14 : 8);
    });
    const on = att ? ITEMS.map((k) => this.plan![k]) : DEF_ITEMS.map((k) => this.dplan![k]);
    const keys: readonly string[] = att ? ITEMS : DEF_ITEMS;
    keys.forEach((k, i) => {
      const r = l.items[i]!;
      u.plate(r, on[i] ? INK.deep : INK.plate, on[i] ? 0xffffff : INK.edge);
      u.label(r, ITEM_ICONS[k]!, k === 'grenades' ? ['GRENADES', 'BOMBS'] : [k.toUpperCase()], '#ffffff', big ? 'main' : 'small', big ? 2 : 1);
    });
    this.backButton(l.back);
    if (big) u.text('small', `ITEMS ABOARD ${this.info.items}`, l.items[0]!.x, l.items[0]!.y - 10, '#a8c4dc', 0);
  }

  private backButton(r: Rect): void {
    this.ui.plate(r, INK.gold, 0xffffff, 1, this.lay.big ? 2 : 1);
    this.ui.text(this.lay.big ? 'big' : 'main', 'BACK', r.x + r.w / 2, r.y + Math.round((r.h - (this.lay.big ? 16 : 8)) / 2), INK.dark, 0.5, r.w - 6);
  }

  /** GOLD: three shares; an attacker does not know the purse, so he sees only the share. */
  private drawOffer(): void {
    const l = this.lay;
    const u = this.ui;
    const big = l.big;
    const att = this.mode === 'attack';
    const left = talksLeft(this.info.parleys);
    const y = l.panel.y + (big ? 9 : 3);
    u.text(big ? 'main' : 'small', att ? 'DEMAND THEIR GOLD' : 'OFFER THEM GOLD', l.sums[0]!.x, y, '#ffe066', 0);
    const last = l.sums[2]!;
    u.text(big ? 'main' : 'small', `${left} TALK${left === 1 ? '' : 'S'} LEFT`, last.x + last.w, y, '#e8f2fa', 1);
    OFFER_SHARES.forEach((share, i) => {
      const r = l.sums[i]!;
      const on = this.share === i;
      u.plate(r, on ? 0xffffff : INK.gold, on ? INK.green : 0xffffff, 1, on ? (big ? 3 : 2) : big ? 2 : 1);
      const pct = `${Math.round(share * 100)}%`;
      const h = big ? 16 : 8;
      const top = r.y + Math.round((r.h - h - (big ? 14 : 10)) / 2);
      u.text(big ? 'big' : 'main', pct, r.x + r.w / 2, top, INK.dark, 0.5, r.w - 8);
      const sum = att ? ['OF THEIR GOLD', 'OF THEIRS'] : [`${ransomGold(Math.floor(this.me?.gold ?? 0), share)} GOLD`];
      u.text(big ? 'main' : 'small', sum, r.x + r.w / 2, top + h + (big ? 6 : 3), INK.dark, 0.5, r.w - 8);
    });
    u.plate(l.offer, INK.green, 0xffffff, 1, big ? 2 : 1);
    u.text(big ? 'big' : 'main', att ? 'DEMAND' : 'OFFER', l.offer.x + l.offer.w / 2, l.offer.y + Math.round((l.offer.h - (big ? 16 : 8)) / 2), '#ffffff', 0.5, l.offer.w - 6);
    const b = offerBack(l);
    u.plate(b, INK.plate, INK.edge);
    u.text('main', 'BACK', b.x + b.w / 2, b.y + Math.round((b.h - 8) / 2));
  }

  private twoButtons(a: Rect, first: string[], b: Rect, second: string[], head: string): void {
    const u = this.ui;
    const big = this.lay.big;
    u.plate(a, INK.gold, 0xffffff, 1, big ? 2 : 1);
    u.text(big ? 'big' : 'main', first, a.x + a.w / 2, a.y + Math.round((a.h - (big ? 16 : 8)) / 2), INK.dark, 0.5, a.w - 10);
    u.plate(b, INK.plate, INK.edge);
    u.text('main', second, b.x + b.w / 2, b.y + Math.round((b.h - 8) / 2), '#ffffff', 0.5, b.w - 8);
    if (big && head) u.text('main', head, this.lay.panel.x + this.lay.panel.w / 2, this.lay.panel.y + 12, '#e8f2fa', 0.5, this.lay.panel.w - 20);
  }

  private drawDemand(): void {
    const d = this.demand!;
    const l = this.lay;
    const time = this.netLeft >= 0 ? `  ${this.netLeft} S` : this.auto ? '  AUTO...' : '';
    const head = d.offer ? `THEY OFFER ${Math.round(d.share * 100)}% OF THEIR GOLD` : `THEY WANT ${Math.round(d.share * 100)}% OF YOUR GOLD`;
    this.twoButtons(l.pay, d.offer ? [`TAKE ${d.gold} GOLD`] : d.gold >= 1 ? [`PAY ${d.gold} GOLD`] : ['NO GOLD'], l.fight, ['FIGHT ON'], head + time);
  }

  private drawEnd(): void {
    const e = this.end!;
    const l = this.lay;
    const u = this.ui;
    const big = l.big;
    const tally = styleTally(this.reports, this.mode);
    this.twoButtons(l.go, [this.free ? 'SAIL ON' : 'CONTINUE'], l.story, ['BATTLE LOG', 'LOG'], tally.line);
    if (this.logOpen) return;
    const sc = l.scene;
    const kind: TextKind = big ? 'big' : 'main';
    const lh = big ? 19 : 11;
    const w = big ? 158 : 124;
    const x = sc.x + (big ? 10 : 5);
    const y = sc.y + (big ? 26 : 10);
    const h = e.title.length * lh + (big ? 11 : 7);
    u.plate({ x, y, w, h }, e.good ? INK.deep : INK.red, 0xffffff, 1, big ? 2 : 1);
    e.title.forEach((s, i) => u.text(kind, s, x + (big ? 9 : 5), y + (big ? 8 : 5) + i * lh, '#ffffff', 0, w - 12));
    const lines = big ? e.lines : [...e.lines, tally.line].filter((s) => s !== '');
    if (lines.length === 0) return;
    const step = big ? 13 : 10;
    const box = { x, y: y + h + 5, w, h: lines.length * step + (big ? 11 : 6) };
    u.plate(box, INK.panel, INK.edge, 0.94);
    lines.forEach((s, i) => u.text(big ? 'main' : 'small', s, x + (big ? 7 : 4), box.y + (big ? 7 : 3) + i * step, '#ffffff', 0, w - (big ? 12 : 6)));
  }

  private drawLog(): void {
    const l = this.lay;
    const sc = l.scene;
    const u = this.ui;
    u.g.fillStyle(INK.panel, 0.96).fillRect(sc.x, sc.y, sc.w, sc.h);
    const step = l.big ? 13 : 12;
    const rows = Math.floor((sc.h - 22) / step);
    const lines = this.log.slice(-rows);
    lines.forEach((s, i) => u.text('main', s, sc.x + 10, sc.y + 6 + i * step, '#e8f2fa', 0, sc.w - 20));
    u.text('small', 'PRESS TO CLOSE', sc.x + sc.w / 2, sc.y + sc.h - 12, '#a8c4dc');
  }

  private drawTip(): void {
    const u = this.tips;
    u.begin();
    if (this.tip) {
      const big = this.lay.big;
      const clear = big || letters() > 0;
      const px = clear ? 8 : 6;
      const kind: TextKind = clear ? 'main' : 'small';
      const lh = big ? 12 : 9;
      const lines = wrapWords(shown(tipText(this.tip.key)), Math.min(big ? 330 : 220, this.width - 28), (s) => s.length * px);
      const w = Math.max(...lines.map((s) => s.length)) * px + 14;
      const b = tipBox(this.tip.rect, w, lines.length * lh + 9, { w: this.width, h: this.height });
      u.plate(b, 0x1a1408, INK.gold, 0.97);
      lines.forEach((s, i) => u.text(kind, s, b.x + 7, b.y + 5 + i * lh, '#ffe8b0', 0, b.w - 8));
    }
    u.end();
  }
}
