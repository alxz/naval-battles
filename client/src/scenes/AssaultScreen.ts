// VB-1b, VB-1c: the battle for a village on the screen. Four moments: the secret deeds, the plan (men and means for three roads), the
// rounds (hear their shout, choose RUSH / VOLLEY / HOLD, READY) with the square and the strong house, and the end.
// The pure part (numbers, places) is view/assaultView.ts; the field is scenes/AssaultField.ts. It only sends commands.
// Keys: Enter = the big button, Esc = back / leave, R V H = the style.
import { shown } from '../view/lang';
import Phaser from 'phaser';
import type { GunNews, AssaultMeans, CitadelChoice, Mind, SimEvent, TrailEnd, VillageDeed, WaveStyle } from '../sim/types';
import { letters, setLetters } from '../view/letters';
import { TEXT_SIZE_LABELS, nextTextSize } from '../view/textSize';
import {
  MEANS_WORDS, READY_SECONDS, ROAD_WORDS, assaultLayout, assaultResult, deedRow, defaultParty, defaultSplit, movedMen, nextMeans, stylesWithTerms, tagPlaces, trailOdds,
} from '../view/assaultView';
import { peopleNews, whisperWords } from '../view/spyView';
import type { AssaultLayout, AssaultResult, AssaultView, FieldShot } from '../view/assaultView';
import { FIGHT_T } from '../view/assaultFight';
import { asShares, rememberedPlan } from '../view/settings';
import type { PostingSettings } from '../view/settings';
import { crySound, soundFirst, soundSeconds, soundSlot } from '../view/boardFx';
import type { IconKey } from '../view/boardingIcons';
import { inside } from '../view/boardingLayout';
import type { Rect } from '../view/boardingLayout';
import boardingData from '../data/boarding.json';
import { styleVerdict } from '../view/villageUi';
import { ASSAULT } from '../sim/assault';
import { fitMen } from '../sim/villageLand';
import { bosunOdds, bosunOrder, bosunParty, bosunPlan, bosunSays } from '../view/bosun';
import type { AssaultField } from './AssaultField';
import { LIGHT_WORDS, SALVO_WORDS, SMOKE_WORDS, gunNews } from '../view/assaultView';
import { BoardPainter, INK } from './BoardPainter';
import { drawCliff, drawGateGun, drawLand, drawLandShort } from './landSigns';
import { LAND_HELP, LAND_WORDS } from '../view/villageScenery';
import { drawOrderCard } from './orderCard';
import { foodWords, reliefNews, reliefWords, siegeNews } from '../view/siegeView';
import { SiegeCard } from './SiegeCard';
import type { SoundKey } from './Sounds';

export interface AssaultScreenHost {
  onAttack(men: number[], means: AssaultMeans[], mind?: Mind, how?: { torches?: boolean; burn?: boolean; salvo?: boolean }): void;
  onRound(style: WaveStyle, help: boolean[], citadel?: CitadelChoice, mind?: Mind, block?: boolean): void;
  onSiege(on: boolean): void; // VB-2e
  onBlock(on: boolean): void;
  onDeed(deed: VillageDeed, road?: number): void;
  onWithdraw(mind?: Mind): void;
  /** SET-1: how the captain liked his men split the last time (the screen reads and writes it). */
  posting: PostingSettings;
  sfx(key: SoundKey, loudness: number, pan: number): void;
}

const DEPTH = 206;
const THINK_SECONDS = 2.5; // the defenders consider your terms
const NOTE_SECONDS = 6;
const MAX_SOUNDS = 5;
const CRIES = boardingData.cries as Record<WaveStyle, string[]>;
const STYLE_ICONS: Record<WaveStyle, IconKey> = { rush: 'swords', volley: 'volley', hold: 'shield' }; // the same signs as in a boarding
const DEED_SHORT: Record<VillageDeed, string> = { spy: 'SPY', bribe: 'BRIBE GUARD', gate: 'PAY PEASANT', buy: 'BUY THEM', revolt: 'REVOLT' };
const DEED_TINY: Record<VillageDeed, string> = { spy: 'SPY', bribe: 'BRIBE', gate: 'GUIDE', buy: 'BUY', revolt: 'REVOLT' }; // VB-2f: five cards on a phone
const DEED_ICONS: Record<VillageDeed, IconKey> = { spy: 'eye', bribe: 'coin', gate: 'man', buy: 'flag', revolt: 'axe' };
type RoundEvent = Extract<SimEvent, { type: 'villageRound' }>;
const WHY_SHORT: Record<string, string> = { 'NO MORE TONIGHT': 'NO MORE', 'THE VILLAGE IS UP': 'ALL AWAKE', 'TOO LITTLE GOLD': 'NO GOLD', 'YOUR MAN IS IN': 'HE IS IN', 'ASK ITS CAPTAIN': 'NOT HERE', 'ONLY AT NIGHT': 'AT NIGHT', 'NO GATE HERE': 'NO GATE' };
const SHORT_TITLES: Record<string, string> = { 'BEFORE THE STORM': 'THE BEACH', 'THE NIGHT BEFORE': 'NIGHT', 'PLAN THE STORM': 'PLAN' }; // UI-11: LARGE letters
const HOLD_DELAY = 0.4;
const HOLD_EVERY = 0.1;
const STYLES: readonly WaveStyle[] = ['rush', 'volley', 'hold'];
const BEATS: Record<WaveStyle, string> = { rush: 'BEATS VOLLEY', volley: 'BEATS HOLD', hold: 'BEATS RUSH' };

interface Button {
  r: Rect;
  act: () => void;
  repeat?: boolean;
}

/** The bosun's reason for the report (LOG-1). */
const mindOf = (m: Omit<Mind, 'by'>): Mind => ({ by: 'bosun', why: m.why, ...(m.score !== undefined ? { score: m.score } : {}) });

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
  private tab: 'deeds' | 'plan' | 'siege' = 'deeds';
  private bribing = false;
  private tricks = false; // MOB-3b: a touch screen: the four secret deeds are behind one button
  private downAt: { x: number; y: number } | null = null;
  private split = [0, 0, 0];
  private means: AssaultMeans[] = ['axes', 'axes', 'axes'];
  private style: WaveStyle = 'hold';
  private trail: TrailEnd | null = null; // VB-2b: news of the forest party, told when the round is over
  private torches = false; // VB-2c: your two choices on the beach
  private burn = false;
  private salvo = false; // VB-2d: the ship fires first
  private block = false; // VB-2e: with this order a party goes to meet the relief
  private atSea = false; // VB-2e: a siege: the captain looks at the sea
  private card!: SiegeCard;
  private wary = false; // VB-2c: the first round goes through bushes: a word of warning
  private gunWord: readonly GunNews[] = []; // VB-2d
  private told: { text: string; good: boolean } | null = null; // VB-2e: the relief
  private news: string | null = null; // VB-2c: an ambush, told when the round is over
  private help = [true, true, true];
  private count = READY_SECONDS;
  private waiting = 0; // seconds: a command is on its way, no second press
  private note: { text: string; colour: string; left: number } | null = null;
  private fought: RoundEvent | null = null; // a round to be acted out, then the one being shown
  private showing: RoundEvent | null = null;
  private placed = ''; // the numbers the little men stand for
  private heardCry = '';
  private soundEnds: number[] = [];
  private think = 0;
  private result: AssaultResult | null = null;
  private ending: Extract<SimEvent, { type: 'villageStormed' }> | null = null;
  private terms = false;
  private asked = false; // terms were offered with this round
  private round = 0;
  private tried = 0; // seconds since an order that nothing has answered yet: then the screen says so
  private held: { b: Button; wait: number } | null = null;
  private bosun = false; // VB-2a: the bosun leads: he plans, answers the shouts and gives the orders
  private readonly host: AssaultScreenHost;

  private readonly touch: boolean;

  constructor(scene: Phaser.Scene, field: AssaultField, host: AssaultScreenHost, touch: boolean) {
    this.touch = touch;
    this.host = host;
    this.field = field;
    this.ui = new BoardPainter(scene, DEPTH + 1);
    this.card = new SiegeCard(scene, () => (this.atSea = false));
    // The whole screen takes the presses, so nothing under it (buttons of the sea) hears them.
    this.zone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 6);
    this.zone.on('pointerdown', (p: Phaser.Input.Pointer) => (touch ? this.fingerDown(p.x, p.y) : this.press(p.x, p.y, p.button === 2)));
    scene.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      this.held = null;
      if (touch) this.fingerUp(p.x, p.y);
    });
  }

  isOpen(): boolean {
    return this.shown;
  }

  /** VB-1f: another ship fights for this village: the sea must go on, or that battle never ends. */
  waits(): boolean {
    return this.shown && !this.result && ((this.view?.blockedBy ?? '') !== '' || (this.tab === 'siege' && !!this.view?.siege)); // VB-2e: hunger needs time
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
    this.tab = view.stage === 'fight' ? 'plan' : view.siege ? 'siege' : 'deeds';
    this.block = false;
    this.bribing = false;
    this.tricks = false;
    const party = defaultParty(view.them, view.canLand);
    const plan = rememberedPlan(this.host.posting.storm, party, view.items);
    this.split = plan ? fitMen(view.land.sides, plan.split) : defaultSplit(party, view.land.sides);
    this.means = plan?.means ?? ['axes', 'axes', 'axes'];
    this.style = 'hold';
    this.help = [true, true, true];
    this.count = READY_SECONDS;
    this.waiting = 0;
    this.note = view.insider === 'informer' && view.stage === 'landed' ? { text: 'YOUR MAN MEETS YOU: YOU SEE THEIR TRUE WATCH', colour: '#9be89a', left: NOTE_SECONDS + 3 } : null; // VB-2f
    this.fought = null;
    this.showing = null;
    this.placed = '';
    this.heardCry = '';
    this.field.fight.reset(view.kind, view.villageId);
    this.think = 0;
    this.trail = null;
    this.torches = view.alarmed; // (they are awake: nothing to hide)
    this.burn = false;
    this.salvo = false;
    this.news = null;
    this.result = null;
    this.ending = null;
    this.terms = false;
    this.round = view.round;
    this.tried = 0;
    this.held = null;
    this.bosun = false;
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
    if (e.type === 'villageStormed' && e.siege && e.shipId === myId) this.atSea = false;
    if (!this.shown || !('shipId' in e) || e.shipId !== myId) return;
    if (e.type === 'villageRound') {
      this.waiting = 0;
      this.count = this.ready;
      this.help = [true, true, true];
      this.terms = e.end === 'terms';
      this.fought = e;
      this.showEnd();
    } else if (e.type === 'villageDeed') {
      this.waiting = 0;
      this.tried = 0;
      this.bribing = false;
      const words: Record<VillageDeed, string> = { spy: 'YOU SEE THEIR WATCH. YOUR SPY STAYS INSIDE', revolt: 'THE VILLAGERS WILL RISE WITH YOUR FIRST SHOT', bribe: 'HALF THAT WATCH SLIPS AWAY', gate: 'THE GATE WILL STAND OPEN', buy: 'THEY TAKE YOUR GOLD AND LEAVE' };
      this.note = { text: e.ok ? words[e.deed] : 'CAUGHT! THE VILLAGE IS UP', colour: e.ok ? '#9be89a' : '#ff8a7a', left: NOTE_SECONDS };
    } else if (e.type === 'villageSiege') {
      this.waiting = 0;
      this.tried = 0;
      const n = siegeNews(e.news, true);
      if (n) this.note = { text: n.text, colour: n.good ? '#9be89a' : '#ff8a7a', left: NOTE_SECONDS };
      if (e.news.what === 'begun') this.tab = 'siege';
      else if (e.news.what === 'over') this.tab = 'deeds';
    } else if (e.type === 'villageStormed') {
      this.ending = e;
      this.showEnd();
    } else if (e.type === 'villageWithdraw') this.close();
  }

  /** The end card (the last round and the end arrive in either order). */
  private showEnd(): void {
    if (this.ending) this.result = assaultResult(this.view?.name ?? 'THE VILLAGE', this.ending, this.terms);
  }

  /** Seconds before the next round goes by itself. */
  private get ready(): number {
    return this.bosun ? ASSAULT.bosun.readySeconds : READY_SECONDS;
  }

  /** A round is being acted out: nothing to press, the old numbers stay till the men have fallen. */
  private get acting(): boolean {
    return this.fought !== null || this.field.fight.playing;
  }

  /** Every frame. `view` null: the landing is over, or the village is yours now (the end card stays until CONTINUE). */
  update(view: AssaultView | null, seconds: number, lan: boolean): void {
    if (!view?.siege) this.atSea = false;
    this.card.update(this.atSea && view?.siege ? { name: view.name, them: view.them, siege: view.siege, relief: view.relief } : null, this.width, this.height);
    if (this.atSea) {
      if (this.shown) this.close();
      return;
    }
    if (!view && !this.result) {
      if (this.shown) this.close();
      return;
    }
    if (view && !this.shown) this.open(view);
    this.think = Math.max(0, this.think - seconds);
    if (view?.thinking) this.waiting = Math.max(this.waiting, 0.3); // LAN-4: you are ready, their captain still chooses
    if (view?.asked) this.think = Math.max(this.think, 0.2); // VB-1d: a living holder thinks as long as he has time
    if (this.fought && this.think <= 0 && this.view) this.act(this.fought, this.view, view);
    if (view && !this.result && !this.acting) {
      if (view.round !== this.round || view.stage !== this.view?.stage) {
        this.round = view.round;
        this.waiting = 0;
        this.tried = 0;
      }
      this.view = view;
      this.tellTrail();
      this.fitPlan(view);
      this.stand(view);
      this.hearCry(view);
      if (this.wary && view.stage === 'fight') {
        this.wary = false;
        if (view.round === 1) this.note = { text: 'BUSHES! HOLD IS SAFEST IF AN AMBUSH WAITS', colour: '#ffe066', left: READY_SECONDS };
      }
    }
    if (!this.shown || !this.view) return;
    this.waiting = Math.max(0, this.waiting - seconds);
    if (this.tried > 0 && (this.tried -= seconds) <= 0) this.note = { text: 'NOT POSSIBLE NOW: TRY AGAIN OR LEAVE', colour: '#ffe066', left: NOTE_SECONDS };
    if (this.note && (this.note.left -= seconds) <= 0) this.note = null;
    if (this.held && (this.held.wait -= seconds) <= 0) {
      this.held.wait = HOLD_EVERY;
      this.held.b.act();
    }
    // READY? counts down in a fight (not in the strong house: there you choose in your own time).
    if (this.bosun && !this.result) this.bosunActs(this.view, seconds);
    else if (!this.result && this.view.stage === 'fight' && this.view.phase !== 'citadel' && this.waiting <= 0 && this.think <= 0 && !this.acting) {
      this.count -= seconds;
      if (this.count <= 0) this.go();
    }
    this.draw(this.bosun && this.acting ? seconds * ASSAULT.bosun.speed : seconds, lan); // (he does not dally)
    for (const x of this.field.takeSounds()) this.sound(x.key, x.loud, x.pan);
  }

  /** The little men take their places when the numbers change. Not known watches show two lookouts on a road. */
  private stand(v: AssaultView): void {
    const landed = v.stage === 'landed';
    const ring = landed && this.tab === 'siege' && !!v.siege; // VB-2e: they stand before every road
    const mine = ring ? [...defaultSplit(v.canLand - (v.relief?.block ?? 0), v.land.sides), 0] : landed ? [...this.split, 0] : v.yours;
    const theirs = v.theirs.map((n, i) => n ?? (i < 3 && ((v.land.sides[i] !== 'bush' && v.fireAt !== i) || !landed) ? 2 : 0)); // (nobody shows himself in the bushes)
    const key = [landed, ring, v.phase, mine, theirs, v.fireAt, v.repelled, v.gateOpen, v.wood.walking, v.wood.bare, v.wood.behind?.road].join('|');
    if (key === this.placed) return;
    this.placed = key;
    this.field.fight.place(mine, theirs, landed && !ring ? 'beach' : v.phase, v.gateOpen, v.repelled, v.wood);
  }

  /** Acts the round out: `before` as shown till now, `after` as the world is (null: the battle is over). */
  private act(e: RoundEvent, before: AssaultView, after: AssaultView | null): void {
    this.fought = null;
    this.showing = e;
    this.note = null;
    const next = after && after.stage === 'fight' ? after : null;
    this.field.fight.play({
      round: e.round,
      phase: e.phase,
      next: next?.phase ?? e.phase,
      aStyle: e.aStyle,
      dStyle: e.dStyle,
      beforeA: before.stage === 'fight' ? before.yours : [...this.split, 0],
      beforeD: before.theirs.map((n) => n ?? 0),
      afterA: next?.yours ?? e.a,
      afterD: next ? next.theirs.map((n) => n ?? 0) : e.d,
      lostA: e.lostA,
      lostD: e.lostD,
      means: before.stage === 'fight' ? before.means : this.means,
      repelled: next?.repelled ?? [false, false, false],
      end: e.end,
      ...(next ? { wood: next.wood } : {}),
      ...(e.ambush ? { ambush: e.ambush.road } : {}),
      ...(e.guns ? { guns: e.guns } : {}),
      gun: before.stage === 'fight' ? before.gun : -1,
      grape: before.stage === 'fight' && before.grape && !e.guns?.some((g) => g.what === 'salvo') && (before.yours[1] ?? 0) > 0,
    });
    this.block = false;
    const people = next ? peopleNews(e, true) : null; // VB-2f
    if (people) this.told = people;
    if (e.relief && next) this.told = { text: reliefNews(e.relief, true), good: e.relief.what !== 'came' };
    this.news = e.ambush && next ? `AMBUSH IN THE BUSHES! ${e.ambush.lost} MEN FELL` : null;
    this.gunWord = next ? (e.guns ?? []) : [];
    this.trail = e.trail && next?.phase === 'roads' ? e.trail : null;
  }

  /** The horn and the words of their captain (as in a boarding). */
  private hearCry(v: AssaultView): void {
    const key = `${v.round}|${v.cry ?? ''}`;
    if (!v.cry || !v.cryStyle || v.phase === 'citadel' || key === this.heardCry) return;
    this.heardCry = key;
    const sound = crySound(v.cryStyle, CRIES[v.cryStyle].indexOf(v.cry));
    if (sound) this.sound(sound, 0.9, 0.2);
  }

  /** No more than a few sounds at once, or a volley becomes mere noise. */
  private sound(key: SoundKey, loudness: number, pan: number): void {
    const now = performance.now() / 1000;
    const ends = soundSlot(this.soundEnds, now, soundSeconds(key), MAX_SOUNDS, soundFirst(key));
    if (!ends) return;
    this.soundEnds = ends;
    this.host.sfx(key, loudness, pan);
  }

  /** VB-2b: word from the forest; VB-2d: or from the guns, when there is nothing worse to tell. */
  private tellTrail(): void {
    const guns = gunNews(this.gunWord, true);
    if (guns && !this.news && !this.trail) this.note = { text: guns, colour: this.gunWord.some((g) => g.what === 'lost' || g.what === 'silent') ? '#ff8a7a' : '#9be89a', left: NOTE_SECONDS + 3 };
    this.gunWord = [];
    if (this.told) {
      this.note = { text: this.told.text, colour: this.told.good ? '#9be89a' : '#ff8a7a', left: NOTE_SECONDS + 4 };
      this.told = null;
      this.news = null;
      this.trail = null;
      return;
    }
    if (this.news) {
      this.note = { text: this.news, colour: '#ff8a7a', left: NOTE_SECONDS + 3 };
      this.news = null;
      this.trail = null;
      return;
    }
    if (!this.trail) return;
    const words: Record<TrailEnd, [string, string]> = {
      passed: ['OUT OF THE FOREST: YOUR MEN ARE BEHIND THEM!', '#9be89a'],
      noticed: ['YOUR FOREST PARTY WAS SEEN: THEY WAIT FOR IT', '#ff8a7a'],
      late: ['FELLED TREES ON THE PATH: ONE ROUND MORE', '#ffe066'],
    };
    const [text, colour] = words[this.trail];
    this.note = { text, colour, left: NOTE_SECONDS + 4 };
    this.trail = null;
  }

  /** The plan must fit the men, the items and the land. */
  private fitPlan(view: AssaultView): void {
    let room = view.canLand;
    this.split = this.split.map((n) => {
      const k = Math.min(n, room);
      room -= k;
      return k;
    });
    if (view.stage === 'landed') this.split = fitMen(view.land.sides, this.split);
    if (!view.night) this.torches = false;
    if (!view.smoke) this.burn = false;
    if (!view.belief.broadside) this.salvo = false; // (she has sailed off, or has no men at her guns)
  }

  key(k: 'enter' | 'esc' | 'left' | 'right' | 'left10' | 'right10' | 'rush' | 'volley' | 'hold' | 'quick'): void {
    const v = this.view;
    if (!this.shown || !v) return;
    if (k === 'quick' && !this.result) return this.pressBosun(v);
    if (this.think > 0 || this.acting) return;
    if (this.result) {
      if (k === 'enter' || k === 'esc') this.close();
      return;
    }
    if (k === 'rush' || k === 'volley' || k === 'hold') this.pickStyle(k);
    else if (k === 'enter' && v.blockedBy !== '') return;
    else if (k === 'enter') {
      if (v.stage === 'fight') this.go(v.phase === 'citadel' ? 'storm' : undefined);
      else if (this.tab !== 'plan') this.tab = 'plan';
      else this.attack();
    } else if (k === 'esc') {
      if (this.bribing) this.bribing = false;
      else if (this.tricks && this.tab === 'deeds') this.tricks = false;
      else if (v.stage === 'landed' && this.tab === 'plan') this.tab = v.siege ? 'siege' : 'deeds';
      else if (v.siege) this.atSea = true;
      else this.host.onWithdraw();
    }
  }

  /** VB-2a: QUICK STORM, or in a battle: the bosun takes over, or you take the command back. At any moment. */
  private pressBosun(v: AssaultView): void {
    if (v.blockedBy !== '') return;
    this.lead(!this.bosun, v);
  }

  private lead(on: boolean, v: AssaultView): void {
    this.bosun = on;
    this.bribing = false;
    this.count = on ? ASSAULT.bosun.readySeconds : READY_SECONDS;
    if (on && v.stage === 'landed') {
      const plan = bosunPlan(v);
      this.split = [...plan.men];
      this.means = [...plan.means];
      this.torches = !!plan.torches;
      this.burn = !!plan.burn;
      this.salvo = !!plan.salvo;
      this.note = { text: bosunSays(v), colour: '#ffe066', left: NOTE_SECONDS };
      this.tab = 'plan'; // you see his plan on the beach
    }
    if (!on) this.note = { text: 'YOU COMMAND AGAIN', colour: '#ffe066', left: NOTE_SECONDS };
  }

  /** The captain chooses a style himself: then he leads. */
  private pickStyle(s: WaveStyle): void {
    if (this.bosun && this.view) this.lead(false, this.view);
    this.style = s;
  }

  /** The bosun at work: a moment for you to look, then his order. */
  private bosunActs(v: AssaultView, seconds: number): void {
    if (this.waiting > 0 || this.think > 0 || this.acting || v.blockedBy !== '' || v.asked > 0) return;
    if (v.stage === 'landed') {
      if (v.toArms > 0) return; // (LAN: their men still run to arms)
      this.count -= seconds;
      if (this.count <= 0) this.attack(false);
      return;
    }
    const order = bosunOrder(v);
    if (order.do === 'round') this.style = order.style;
    this.help = [true, true, true];
    this.block = order.do === 'round' && !!order.block;
    this.count -= seconds;
    if (this.count > 0) return;
    if (order.do === 'back') this.host.onWithdraw(mindOf(order.mind));
    else this.go(order.citadel, mindOf(order.mind));
    this.count = ASSAULT.bosun.readySeconds;
  }

  private attack(remember = true): void {
    if (this.waiting > 0 || this.split.every((n) => n <= 0) || (this.view?.toArms ?? 0) > 0) return;
    this.waiting = 1;
    this.tried = 1.5;
    this.count = this.ready;
    if (remember) this.host.posting.storm = { shares: asShares(this.split), means: [...this.means] };
    this.host.onAttack([...this.split], [...this.means], this.bosun && this.view ? mindOf({ why: bosunPlan(this.view).why, score: bosunPlan(this.view).win }) : undefined, { ...(this.torches ? { torches: true } : {}), ...(this.burn ? { burn: true } : {}), ...(this.salvo ? { salvo: true } : {}) });
    this.wary = this.split.some((n, i) => n > 0 && this.view?.land.sides[i] === 'bush') && !this.bosun;
  }

  private go(citadel?: CitadelChoice, mind?: Mind): void {
    if (this.waiting > 0) return;
    this.waiting = 1;
    this.asked = citadel === 'terms';
    if (this.asked) this.think = THINK_SECONDS;
    this.host.onRound(this.style, [...this.help], citadel, mind, this.block);
  }

  /** MOB-3b: a touch screen: + and - work while the finger lies on them; every other button when it goes up, or the first finger of a pinch would press one. */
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

  private press(x: number, y: number, right = false): void {
    if (!this.shown) return;
    for (const b of this.buttons) {
      if (!inside(b.r, x, y)) continue;
      for (let i = 0; i < (right && b.repeat ? 5 : 1); i++) b.act(); // VB-1e: the right button: five steps at once
      if (b.repeat && !right) this.held = { b, wait: HOLD_DELAY };
      return;
    }
  }

  // --- drawing ---

  private button(r: Rect, words: string, sub: string | string[], fill: number, act: (() => void) | null, colour = '#ffffff', picked = false): void {
    const u = this.ui;
    u.plate(r, act ? fill : INK.dim, picked ? INK.green : INK.light, 1, picked ? 3 : 1);
    const c = act ? colour : '#9fb0c0';
    const two = sub !== '';
    const low = r.h < 30 ? 2 : 0; // a low button: both lines a little up
    u.text('main', words, r.x + r.w / 2, r.y + r.h / 2 - (two ? 9 + low / 2 : 4), c, 0.5, r.w - 4);
    if (two) u.text('small', sub, r.x + r.w / 2, r.y + r.h / 2 + 3 - low, c, 0.5, r.w - 4);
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
    if (this.bosun && v.stage === 'landed') return 'QUICK STORM';
    if (v.stage === 'landed' && this.tab === 'siege') return 'SIEGE';
    if (v.stage === 'landed') return this.tab === 'deeds' ? (v.night ? 'THE NIGHT BEFORE' : 'BEFORE THE STORM') : 'PLAN THE STORM';
    return v.phase === 'citadel' ? 'LAST STAND' : v.phase === 'square' ? `THE SQUARE, ROUND ${v.round}` : `ROUND ${v.round}`;
  }

  private draw(seconds: number, lan: boolean): void {
    const v = this.view!;
    const l = this.lay;
    const u = this.ui;
    const shot = this.shot(v);
    this.field.closer = !this.result;
    this.field.draw(l.field, v.stage === 'landed' ? { ...v, torches: this.torches, gun: this.tab === 'plan' ? this.means.indexOf('gun') : -1, gunBeach: true } : v, shot, this.flagNow(v), seconds);
    this.buttons = [];
    u.begin();
    u.plate(l.header, INK.panel, INK.panel);
    u.plate(l.panel, INK.panel, INK.panel);
    // Header: you, the title, them.
    const hy = Math.round(l.header.h / 2) - 4;
    const barW = Math.round(l.header.w * 0.16);
    const you = v.stage === 'landed' && this.tab === 'siege' ? v.canLand : v.stage === 'landed' ? this.split.reduce((n, m) => n + m, 0) : v.you;
    const mine = u.text('main', `YOU ${you}`, 6, hy, '#ff9a8a', 0);
    this.bar(6 + mine.width + 6, hy, barW, v.youSpirit, INK.mine, false);
    const theirs = u.text('main', `${v.enemy} ${v.exact ? '' : '~'}${v.them}`, l.header.w - 6, hy, '#a9c0ff', 1);
    this.bar(l.header.w - 6 - theirs.width - 6 - barW, hy, barW, v.themSpirit, INK.theirs, true);
    u.text('main', [this.title(v), SHORT_TITLES[this.title(v)] ?? this.title(v)].map((t) => `${t}${lan ? `  ${v.secondsLeft} S` : ''}`), l.header.w / 2, hy, '#ffe066', 0.5, l.header.w - 2 * (barW + 110));
    if (this.acting && this.think <= 0) {
      if (!this.ending && v.stage === 'fight') this.bosunButton(v);
      return this.drawVerdict();
    }
    if (this.result && this.think <= 0) return this.drawResult();
    // Numbers on the field.
    const at = tagPlaces(shot, v.kind, v.phase === 'citadel');
    const fighting = v.stage === 'fight';
    const tag = (p: { x: number; y: number }, words: string, fill: number): void => {
      const c = this.field.toScreen(p);
      if (this.field.close.look.zoom > 1 && (c.x < 0 || c.x > l.field.w || c.y < l.field.y || c.y > l.field.y + l.field.h)) return; // (MOB-3b: out of the closer look)
      const over = c.y < l.salvo.y + l.salvo.h && c.y + 15 > l.salvo.y && this.tab === 'plan' && !fighting && !!v.belief.broadside; // (not under the button of the ship's guns)
      this.tag({ x: Math.max(over ? l.salvo.x + l.salvo.w + 16 : 16, Math.min(l.field.w - 16, c.x)), y: Math.max(l.field.y + 3, Math.min(l.field.y + l.field.h - 20, c.y)) }, words, fill, l.big);
    };
    (fighting ? v.yours : [...this.split, 0]).forEach((n, i) => {
      if (n > 0 && (fighting || this.tab === 'plan')) tag(at.yours[i]!, String(n), INK.red);
    });
    v.theirs.forEach((n, i) => {
      if (n === 0 || (i === 3 && (n === null || v.phase === 'roads')) || (this.touch && !fighting && i < 3)) return; // (MOB-3b: there the sign tells it)
      tag(at.theirs[i]!, n === null ? '?' : `${v.exact ? '' : '~'}${n}`, INK.blue);
    });
    // Their captain's shout with the sign of the style he shouts of.
    if (fighting && v.cry && v.phase !== 'citadel') {
      u.plate(l.cry, 0xffffff, 0x16202e, 1, 2);
      if (v.cryStyle) {
        u.plate({ x: l.cry.x + 4, y: l.cry.y + l.cry.h / 2 - 8, w: 17, h: 16 }, INK.post, INK.post);
        u.icon(STYLE_ICONS[v.cryStyle], l.cry.x + 12, l.cry.y + l.cry.h / 2, 1);
      }
      u.text('main', v.cry, l.cry.x + 24 + (l.cry.w - 28) / 2, l.cry.y + l.cry.h / 2 - 4, '#16202e', 0.5, l.cry.w - 32);
    }
    if (v.onWalls && v.phase !== 'citadel') {
      // LAN-4: no shout to hear: their captain is there himself and chooses in secret, as you do
      u.plate(l.cry, INK.blue, INK.gold, 1, 2);
      u.text('main', [`CAPTAIN ${v.captain} COMMANDS THEM`, `${v.captain} COMMANDS`], l.cry.x + l.cry.w / 2, l.cry.y + l.cry.h / 2 - 4, '#ffffff', 0.5, l.cry.w - 8);
    } else if (v.captain && !fighting) {
      u.plate(l.cry, INK.plate, INK.edge, 0.92);
      u.text('main', [`VILLAGE OF CAPTAIN ${v.captain}`, `OF ${v.captain}`], l.cry.x + l.cry.w / 2, l.cry.y + l.cry.h / 2 - 4, '#ffe066', 0.5, l.cry.w - 8);
    }
    if (fighting && v.insider !== '') {
      // VB-2f: the man inside: a small plate under the shout, with the sign of the style
      const w = l.whisper;
      u.plate(w, 0x2f2440, v.whisper ? INK.gold : INK.edge, 0.95);
      if (v.whisper) u.icon(STYLE_ICONS[v.whisper], w.x + 12, w.y + w.h / 2, 1);
      const x = v.whisper ? 22 : 4;
      u.text('main', whisperWords(v.whisper, v.onWalls, v.misheard), w.x + x + (w.w - x - 4) / 2, w.y + w.h / 2 - 4, v.whisper ? '#ffe066' : '#c5d2de', 0.5, w.w - x - 6);
    }
    if (this.note) {
      u.plate(l.line, INK.panel, INK.edge, 0.9);
      u.text('main', this.note.text, l.line.x + 6, l.line.y + l.line.h / 2 - 4, this.note.colour, 0, l.line.w - 10);
    }
    if (this.think > 0) {
      u.plate(l.panel, INK.panel, INK.gold);
      u.text('big', `THEY CONSIDER YOUR TERMS...${v.asked > 0 ? ` ${v.asked} S` : ''}`, l.panel.w / 2, l.panel.y + l.panel.h / 2 - 8, '#ffe066', 0.5, l.panel.w - 20);
      u.end();
      return;
    }
    if (v.stage === 'landed') {
      if (this.tab === 'siege') {
        // (the signs of the land wait for the plan)
      } else if (this.touch) {
        const watch = v.theirs.slice(0, 3).map((n) => (n === null ? '?' : n === 0 ? '' : `${v.exact ? '' : '~'}${n}`));
        drawLandShort(u, (p) => this.field.toScreen(p), l.field, v.land, watch, v.fireAt, this.field.close.look.zoom > 1).forEach((r, i) => r && this.buttons.push({ r, act: () => this.tellLand(v, i) }));
      } else drawLand(u, (p) => this.field.toScreen(p), l.field, v.land, undefined, v.fireAt);
      if (v.grape && this.tab === 'plan') drawGateGun(u, (p) => this.field.toScreen(p));
      if (this.touch && this.tab === 'plan' && !this.bosun && v.blockedBy === '') this.button(l.leave, '< BACK', '', INK.plate, () => (this.tab = v.siege ? 'siege' : 'deeds')); // (the way to the ship is on the first page)
      else if (this.tab === 'siege') this.button(l.siege.stop, 'BREAK OFF', '', INK.post, () => this.host.onSiege(false));
      else if (!this.touch || this.bosun || v.blockedBy !== '') this.button(l.leave, v.fee > 0 ? `LEAVE  -${v.fee} G` : 'LEAVE', '', INK.post, () => this.host.onWithdraw());
      if (v.blockedBy !== '') this.drawWait(v);
      else if (this.tab === 'siege' && v.siege) this.drawSiege(v);
      else if (this.tab !== 'plan') this.drawDeeds(v);
      else this.drawPlan(v);
    } else this.drawRound(v);
    this.button(l.letters, TEXT_SIZE_LABELS[letters()], '', INK.plate, () => setLetters(nextTextSize(letters()))); // UI-11
    u.end();
  }

  /** What the camera looks at. */
  private shot(v: AssaultView): FieldShot {
    if (v.stage === 'landed') return this.tab === 'plan' ? 'beach' : this.tab === 'siege' ? 'roads' : 'all';
    return this.field.fight.phase === 'square' || this.field.fight.phase === 'citadel' ? 'square' : 'roads';
  }

  /** The flag on the square: theirs till the village is taken. */
  private flagNow(v: AssaultView): string {
    if (this.result?.good && !this.acting && this.think <= 0) return v.mine;
    return v.enemy === 'LOCALS?' ? 'locals' : v.nation;
  }

  /** While the men fight: both styles side by side, then who had the better one and what it cost. */
  private drawVerdict(): void {
    const l = this.lay;
    const u = this.ui;
    const e = this.showing;
    if (!e) return u.end();
    if (e.end === 'terms') {
      u.text('big', 'THE DOOR OPENS: THEY LAY DOWN THE FLAG', l.panel.w / 2, l.panel.y + l.panel.h / 2 - 8, '#ffe066', 0.5, l.panel.w - 20);
      return u.end();
    }
    const t = this.field.fight.at;
    const gap = 4;
    const mid = Math.floor(l.panel.w * 0.3);
    const w = Math.floor((l.panel.w - mid - 4 * gap) / 2);
    const refused = this.asked && t < FIGHT_T.clash;
    const words = refused ? 'THEY REFUSE! STORM!' : styleVerdict(e.aStyle, e.dStyle);
    const yoursWon = words.startsWith('YOUR');
    const theirsWon = words.startsWith('THEIR');
    const side = (x: number, who: string, style: WaveStyle, fill: number, won: boolean): void => {
      const r = { x, y: l.panel.y + gap, w, h: l.panel.h - 2 * gap };
      u.plate(r, fill, won ? INK.gold : INK.light, 1, won ? 3 : 1);
      u.icon(STYLE_ICONS[style], r.x + 24, r.y + r.h / 2, 2);
      u.text('main', who, r.x + 44, r.y + 7, '#ffffff', 0, r.w - 48);
      u.text('big', style.toUpperCase(), r.x + 44, r.y + r.h - 24, '#ffffff', 0, r.w - 48);
    };
    side(gap, 'YOU', e.aStyle, INK.red, yoursWon);
    side(l.panel.w - gap - w, 'THEY', e.dStyle, INK.blue, theirsWon);
    const c = l.panel.w / 2;
    const y = l.panel.y + l.panel.h / 2;
    u.text('main', words, c, y - (t > FIGHT_T.over ? 18 : 4), yoursWon ? '#9be89a' : theirsWon ? '#ff8a7a' : '#ffe066', 0.5, mid - 4);
    if (t > FIGHT_T.over) {
      u.text('main', `YOU LOST ${e.lostA}`, c, y - 3, '#ff9a8a', 0.5, mid - 4);
      u.text('main', `THEY LOST ${e.lostD}`, c, y + 10, '#a9c0ff', 0.5, mid - 4);
    }
    u.end();
  }

  /** A style button: its sign, its name in big letters, and what it beats. */
  private styleButton(r: Rect, s: WaveStyle): void {
    const u = this.ui;
    const on = this.style === s;
    if (this.touch) {
      drawOrderCard(u, r, s, on);
      return void this.buttons.push({ r, act: () => this.pickStyle(s) });
    }
    u.plate(r, on ? 0xffffff : INK.gold, on ? INK.green : INK.light, 1, on ? 4 : 1);
    const tight = r.w < 120;
    const ix = r.x + (tight ? 16 : 24);
    u.plate({ x: ix - 15, y: r.y + r.h / 2 - 15, w: 30, h: 30 }, INK.post, INK.post);
    u.icon(STYLE_ICONS[s], ix, r.y + r.h / 2, 2);
    const x = ix + 19;
    const w = r.x + r.w - x - 5;
    u.text('big', s.toUpperCase(), x, r.y + r.h / 2 - 17, INK.dark, 0, w);
    u.text('main', [BEATS[s], BEATS[s].replace('BEATS ', '> ')], x, r.y + r.h / 2 + 6, INK.dark, 0, w);
    this.buttons.push({ r, act: () => this.pickStyle(s) });
  }

  /** A secret deed: its name, the price, the chance. */
  private deedCard(r: Rect, icon: IconKey, title: string[], left: string[], right: string, act: (() => void) | null): void {
    const u = this.ui;
    u.plate(r, act ? INK.plate : INK.dim, act ? INK.light : INK.edge);
    const strip = { x: r.x + 3, y: r.y + 3, w: r.w - 6, h: Math.floor(r.h * 0.5) };
    u.plate(strip, act ? INK.gold : INK.dim, act ? INK.gold : INK.dim);
    u.plate({ x: strip.x + 2, y: strip.y + strip.h / 2 - 8, w: 16, h: 16 }, INK.post, INK.post);
    u.icon(icon, strip.x + 10, strip.y + strip.h / 2, 1, act ? 0xffffff : 0x9fb0c0);
    u.text('main', title, strip.x + 20 + (strip.w - 22) / 2, strip.y + strip.h / 2 - 4, act ? INK.dark : '#c5d2de', 0.5, strip.w - 24);
    const y = strip.y + strip.h + Math.floor((r.y + r.h - strip.y - strip.h) / 2) - 4;
    // UI-11: a narrow card (LARGE letters): the price must never lose a figure, so the percent goes without its sign ~
    if (right === '') u.text('main', left, r.x + r.w / 2, y, '#c5d2de', 0.5, r.w - 8);
    else {
      const pct = u.text('main', r.w < 72 ? right.replace('~', '') : right, r.x + r.w - 5, y, '#ffffff', 1);
      u.text('main', left, r.x + 5, y, '#ffe066', 0, r.w - 14 - pct.width);
    }
    if (act) this.buttons.push({ r, act });
  }

  /** VB-1f: somebody else storms this village: his battle first. */
  private drawWait(v: AssaultView): void {
    const l = this.lay;
    const u = this.ui;
    u.text('big', [`${v.blockedBy} STORMS THIS VILLAGE`, `${v.blockedBy} STORMS IT`], l.panel.w / 2, l.panel.y + l.panel.h / 2 - 18, '#ffe066', 0.5, l.panel.w - 16);
    u.text('main', ['YOUR BOATS WAIT. YOUR TURN COMES WHEN HIS BATTLE ENDS', 'YOUR TURN COMES WHEN HIS BATTLE ENDS'], l.panel.w / 2, l.panel.y + l.panel.h / 2 + 6, '#ffffff', 0.5, l.panel.w - 16);
  }

  /** MOB-3b (your mock-up 26 Dec): four buttons in place of seven: QUICK, PLAN, TRICKS, and back to the ship. */
  private drawShort(v: AssaultView): void {
    const l = this.lay;
    const u = this.ui;
    const odds = bosunOdds(v);
    const lead = (): void => this.lead(true, v);
    const big = (i: number, icon: IconKey, word: string, fill: number, act: () => void): void => {
      const r = l.short[i]!;
      u.plate(r, fill, INK.light, 1, 2);
      u.icon(icon, r.x + 20, r.y + r.h / 2, 2);
      u.text('wide', word, r.x + 38 + (r.w - 42) / 2, r.y + r.h / 2 - 8, '#ffffff', 0.5, r.w - 44);
      this.buttons.push({ r, act });
    };
    big(0, 'swords', 'QUICK', odds === 'BAD' ? INK.post : INK.red, lead);
    big(1, 'sliders', 'PLAN', INK.green, () => (this.tab = 'plan'));
    big(2, 'coin', 'TRICKS', 0x9a6a10, () => (this.tricks = true));
    const back = l.short[3]!;
    u.plate(back, INK.post, INK.light, 1, 2);
    u.icon('exit', back.x + back.w / 2, back.y + back.h / 2 - (v.fee > 0 ? 5 : 0), 2);
    if (v.fee > 0) u.text('main', `-${v.fee} G`, back.x + back.w / 2, back.y + back.h - 12, '#ffe066', 0.5, back.w - 4);
    this.buttons.push({ r: back, act: () => this.host.onWithdraw() });
    u.plate(l.odds, INK.panel, odds === 'BAD' ? 0xff7a5a : odds === 'GOOD' ? 0x7ee06a : INK.gold, 0.92, 2);
    u.icon('swords', l.odds.x + 17, l.odds.y + l.odds.h / 2, 2);
    u.text('wide', `${bosunParty(v)} ${shown(odds)}`, l.odds.x + 34 + (l.odds.w - 38) / 2, l.odds.y + l.odds.h / 2 - 8, odds === 'BAD' ? '#ff9a7a' : odds === 'GOOD' ? '#9be89a' : '#ffe066', 0.5, l.odds.w - 40);
    this.buttons.push({ r: l.odds, act: lead });
  }

  private drawDeeds(v: AssaultView): void {
    const l = this.lay;
    if (v.offer !== null && !this.bribing) this.button(l.tricks[0]!, 'SIEGE', v.offer || ['HUNGER FIGHTS FOR YOU', 'STARVE THEM OUT', 'BY HUNGER'], INK.post, v.offer === '' ? () => this.command(() => this.host.onSiege(true)) : null);
    if (this.touch && !this.tricks && !this.bribing) return this.drawShort(v);
    if (this.bribing) {
      ROAD_WORDS.forEach((w, i) => this.button(l.cards[i]!, `BRIBE ${w}`, 'HALF LEAVE', INK.post, () => this.send('bribe', i)));
      if (!this.touch) this.button(l.cards[3]!, 'BACK', '', INK.plate, () => (this.bribing = false));
    } else {
      const row = deedRow(l, v.deeds.length);
      v.deeds.forEach((d, i) =>
        this.deedCard(row[i]!, DEED_ICONS[d.deed], [d.title, DEED_SHORT[d.deed], DEED_TINY[d.deed]], d.open ? [d.price, d.price.replace(' GOLD', ' G'), d.price.replace(' GOLD', '')] : [d.why, WHY_SHORT[d.why] ?? d.why], d.open ? d.chance : '', d.open ? () => (d.deed === 'bribe' ? (this.bribing = true) : this.send(d.deed)) : null),
      );
    }
    if (this.touch) return this.button(l.onward, '< BACK', '', INK.plate, () => {
      if (this.bribing) this.bribing = false;
      else this.tricks = false;
    });
    this.button(l.onward, 'PLAN >', 'YOU LEAD', INK.green, () => (this.tab = 'plan'));
    if (this.bribing) return;
    const odds = bosunOdds(v);
    this.button(l.quick, 'QUICK STORM', `BOSUN, ${bosunParty(v)} MEN. ODDS: ${odds}`, odds === 'BAD' ? INK.post : INK.red, () => this.lead(true, v));
  }

  /** VB-2e: an order that is on its way: no second press. */
  private command(send: () => void): void {
    if (this.waiting > 0) return;
    this.waiting = 0.5;
    this.tried = 1.5;
    send();
  }

  /** VB-2e: the help that comes: a plate; in a fight or a siege a press sends a party to its road. */
  private drawRelief(v: AssaultView, press: (() => void) | null, ordered: boolean): void {
    if (!v.relief) return;
    const [head, sub] = reliefWords(v.relief, true, v.siege !== null, ordered);
    const r = { ...this.lay.relief, y: this.note ? this.lay.relief.y : this.lay.line.y }; // (under the news, when there is any)
    this.button(r, head, sub, ordered || v.relief.block > 0 ? INK.deep : press ? INK.red : INK.plate, press ?? ((): void => undefined), '#ffffff', ordered);
  }

  /** VB-2e: the ring stands: their food and courage, the relief, and your orders. */
  private drawSiege(v: AssaultView): void {
    const l = this.lay;
    const u = this.ui;
    const g = v.siege!;
    const row = (r: Rect, words: string, share: number, fill: number): void => {
      u.plate(r, INK.plate, INK.edge);
      const t = u.text('main', words, r.x + 6, r.y + r.h / 2 - 4, '#ffffff', 0, r.w * 0.62);
      const x = r.x + Math.max(t.width + 14, Math.round(r.w * 0.5));
      this.bar(x, r.y + r.h / 2 - 4, r.x + r.w - 6 - x, share, fill, false);
    };
    row(l.siege.food, foodWords(g), g.foodShare, 0xd9a441);
    row(l.siege.spirit, 'THEIR COURAGE', v.themSpirit, INK.theirs);
    const r = v.relief;
    if (r) this.button(l.siege.block, r.block > 0 ? 'ROAD BLOCKED' : 'BLOCK ROAD', r.block > 0 ? `${r.block} MEN WAIT` : r.may > 0 ? `${r.may} MEN GO` : 'NO MEN TO SPARE', r.block > 0 ? INK.deep : INK.red, r.block > 0 || r.may > 0 ? () => this.command(() => this.host.onBlock(r.block <= 0)) : null);
    else this.button(l.siege.block, `CHEST ${g.gold}%`, 'THEY HIDE GOLD', INK.plate, () => (this.note = { text: 'THE LONGER IT LASTS, THE LESS GOLD YOU FIND', colour: '#ffe066', left: NOTE_SECONDS }));
    this.button(l.siege.sea, 'TO THE SHIP', g.sail > 0 ? `SAIL ${g.sail} M!` : 'THE SIEGE GOES ON', g.sail > 0 ? INK.red : INK.post, () => (this.atSea = true));
    this.button(l.onward, 'STORM >', 'MAKE A PLAN', INK.green, () => (this.tab = 'plan'));
    this.drawRelief(v, null, false);
    const at = { ...l.tricks[0]!, h: 14, y: l.tricks[0]!.y + l.tricks[0]!.h - 14 };
    u.plate(at, INK.panel, INK.gold, 0.92);
    u.text('small', `WATCH ${g.watches + 1}, ${g.next} S${r ? `, CHEST ${g.gold}%` : ''}`, at.x + at.w / 2, at.y + 3, '#ffe066', 0.5, at.w - 6);
  }

  /** MOB-3b: a tap on a sign: the same in words. */
  private tellLand(v: AssaultView, i: number): void {
    const kind = v.land.sides[i]!;
    const n = v.theirs[i];
    this.note = { text: `${ROAD_WORDS[i]}: ${LAND_WORDS[kind]}, ${i === v.fireAt && kind === 'bush' ? 'LIT BY A FIRE' : LAND_HELP[kind]}. ${n === null ? 'WATCH NOT KNOWN' : `WATCH ${v.exact ? '' : '~'}${n}`}`, colour: '#ffe066', left: NOTE_SECONDS };
  }

  private send(deed: VillageDeed, road?: number): void {
    if (this.waiting > 0) return;
    this.waiting = 0.5;
    this.tried = 1.5;
    this.host.onDeed(deed, road);
  }

  /** VB-2a: before the battle the bosun shows whom he takes and where; one press stops him. */
  private drawBosunPlan(v: AssaultView): void {
    const l = this.lay;
    const men = this.split.reduce((n, m) => n + m, 0);
    const keg = this.means.includes('powder') ? ', A POWDER KEG FOR THE GATE' : this.means.includes('gun') ? ', A FIELD GUN' : '';
    const wide = l.ready.x - l.panel.x - 12;
    const how = [...(v.night ? [this.torches ? 'WITH TORCHES' : 'WITHOUT LIGHTS'] : []), ...(this.burn ? ['HE BURNS THE FIELD'] : []), ...(this.salvo ? ['THE SHIP FIRES FIRST'] : [])].join(', ');
    if (how) {
      const r = { ...l.tricks[0]!, h: 14, y: l.tricks[0]!.y + l.tricks[0]!.h - 14 };
      this.ui.plate(r, INK.panel, INK.gold, 0.92);
      this.ui.text('small', how, r.x + r.w / 2, r.y + 3, '#ffe066', 0.5, r.w - 6);
    }
    this.ui.text('big', v.toArms > 0 ? [`THEY RUN TO ARMS: ${v.toArms} S`, `TO ARMS: ${v.toArms} S`] : [`THE BOSUN LEADS ${men} MEN`, `BOSUN: ${men} MEN`], l.panel.x + 8, l.panel.y + l.panel.h / 2 - 18, '#ffe066', 0, wide);
    this.ui.text('main', [`${ROAD_WORDS.map((w, i) => `${w} ${this.split[i]}`).join(', ')}${keg}`, ROAD_WORDS.map((w, i) => `${w} ${this.split[i]}`).join(', ')], l.panel.x + 8, l.panel.y + l.panel.h / 2 + 5, '#ffffff', 0, wide);
    this.button(l.ready, 'STOP', 'I COMMAND', INK.red, () => this.lead(false, v));
  }

  private drawPlan(v: AssaultView): void {
    const l = this.lay;
    const u = this.ui;
    if (this.bosun) return this.drawBosunPlan(v);
    l.roads.forEach((r, i) => {
      const land = v.land.sides[i]!;
      if (land === 'rock') return drawCliff(u, { ...r.minus, w: r.means.x + r.means.w - r.minus.x }, `${ROAD_WORDS[i]}: CLIFFS`, 'NO WAY UP');
      const move = (sign: 1 | -1) => () => (this.split = movedMen(this.split, i, sign, v.canLand, v.land.sides[i]));
      this.button(r.minus, '-', '', INK.gold, move(-1), '#14202e');
      this.button(r.plus, '+', '', INK.gold, move(1), '#14202e');
      for (const b of this.buttons.slice(-2)) b.repeat = true;
      u.plate(r.count, INK.red, INK.light);
      u.text('small', [ROAD_WORDS[i]!, i === 1 ? 'MID' : ROAD_WORDS[i]!], r.count.x + r.count.w / 2, r.count.y + 5, '#ffffff', 0.5, r.count.w - 4);
      u.text('big', String(this.split[i]), r.count.x + r.count.w / 2, r.count.y + r.count.h / 2 - 4, '#ffffff', 0.5, r.count.w - 4);
      if (land === 'forest') {
        // The path: no pots, no powder; what counts is whether they are seen.
        u.plate(r.means, INK.post, INK.light);
        const cx = r.means.x + r.means.w / 2;
        u.text('main', this.split[i]! > 0 ? `~${trailOdds(v, this.split[i]!, this.torches, this.salvo)}%` : 'PATH', cx, r.means.y + r.means.h / 2 - 10, '#9be89a', 0.5, r.means.w - 4);
        u.text('small', ['PASS UNSEEN', 'UNSEEN', 'PASS'], cx, r.means.y + r.means.h / 2 + 3, '#ffffff', 0.5, r.means.w - 4);
        return;
      }
      const words = shown(MEANS_WORDS[this.means[i]!]).split(' ');
      this.button(r.means, words[0]!, words.slice(1).join(' '), INK.post, v.items > 0 ? () => (this.means = nextMeans(this.means, i, v.items)) : null);
    });
    this.drawRelief(v, null, false);
    const used = this.means.filter((m) => m !== 'axes').length;
    u.plate({ x: Math.round(l.panel.w / 2) - 100, y: l.panel.y - 14, w: 200, h: 13 }, INK.panel, INK.edge, 0.9);
    u.text('small', `ITEMS LEFT ${Math.max(0, v.items - used)}   MEN ${this.split.reduce((s, n) => s + n, 0)} OF ${v.canLand}`, l.panel.w / 2, l.panel.y - 11, '#ffffff', 0.5);
    // VB-2c: at night the lights, before a field the fire: only when there is something to choose.
    const at = [...l.tricks];
    if (v.night) {
      const [word, sub] = LIGHT_WORDS[this.torches ? 'torches' : 'dark'];
      this.button(at.shift()!, word, sub, this.torches ? 0xa85a16 : INK.deep, () => (this.torches = !this.torches));
    }
    if (v.smoke) this.button(at.shift()!, this.burn ? 'THE FIELD WILL BURN' : 'BURN THE FIELD', SMOKE_WORDS[v.smoke], this.burn ? INK.red : INK.post, () => (this.burn = !this.burn), '#ffffff', this.burn);
    if (v.belief.broadside) this.button(l.salvo, SALVO_WORDS[this.salvo ? 'on' : 'off'][0], SALVO_WORDS[this.salvo ? 'on' : 'off'][1], this.salvo ? INK.red : INK.post, () => (this.salvo = !this.salvo), '#ffffff', this.salvo);
    if (v.toArms > 0) this.button(l.onward, `${v.toArms} S`, 'THEY RUN TO ARMS', INK.green, null);
    else this.button(l.onward, 'START', v.onWalls ? 'HE WAITS FOR YOU' : '', INK.green, this.split.some((n) => n > 0) ? () => this.attack() : null);
  }

  private drawRound(v: AssaultView): void {
    const l = this.lay;
    const u = this.ui;
    const citadel = v.phase === 'citadel';
    const rects = citadel ? stylesWithTerms(l) : l.styles;
    STYLES.forEach((s, i) => this.styleButton(rects[i]!, s));
    if (citadel && this.bosun) {
      this.button(l.terms, v.offered ? 'THEY REFUSED' : 'HE OFFERS TERMS', '', INK.post, null);
    } else if (citadel) {
      this.button(l.terms, 'OFFER TERMS', v.offered ? 'REFUSED' : 'IF NOT, WE STORM', INK.post, v.offered ? null : () => this.go('terms'));
      this.button(l.ready, 'STORM', 'ONE LAST ROUND', INK.green, () => this.go('storm'));
    } else if (!this.bosun) {
      u.plate(l.ready, INK.green, INK.light);
      const cx = l.ready.x + l.ready.w / 2;
      const cy = l.ready.y + l.ready.h / 2;
      if (v.thinking) {
        u.text('main', 'YOU ARE READY', cx, cy - 12, '#ffffff', 0.5, l.ready.w - 6);
        u.text('small', [`${v.captain} CHOOSES`, 'HE CHOOSES'], cx, cy + 3, '#ffffff', 0.5, l.ready.w - 6);
      } else {
        u.text('big', 'READY?', cx, cy - 17, '#ffffff', 0.5, l.ready.w - 6);
        u.text('main', `${Math.max(0, Math.ceil(this.count))} S`, cx, cy + 6, '#ffffff');
      }
      if (this.waiting <= 0) this.buttons.push({ r: l.ready, act: () => this.go() });
    }
    if (v.relief && !citadel) this.drawRelief(v, v.relief.may > 0 && !this.bosun ? () => (this.block = !this.block) : null, this.block);
    if (v.phase === 'roads') {
      v.repelled.forEach((r, i) => {
        if (!r || this.bosun) return; // (he sends them to help himself)
        this.button(l.helps[i]!, this.help[i] ? 'GO HELP' : 'TO THE BOATS', `${ROAD_WORDS[i]} IS THROWN BACK`, this.help[i] ? INK.deep : INK.post, () => (this.help[i] = !this.help[i]));
      });
    }
    if (this.bosun) this.button(l.ready, 'STOP', 'I COMMAND', INK.red, () => this.pressBosun(v)); // the same place as on the beach
    else this.bosunButton(v);
    if (!v.repelled[0]) this.button(l.leave, v.fee > 0 ? `LEAVE  -${v.fee} G` : 'LEAVE', '', INK.post, () => this.host.onWithdraw());
  }

  /** VB-2a: in a battle: the bosun takes over, or STOP: you command again. */
  private bosunButton(v: AssaultView): void {
    this.button(this.lay.bosun, this.bosun ? 'STOP' : 'BOSUN', '', this.bosun ? INK.red : INK.post, () => this.pressBosun(v));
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
