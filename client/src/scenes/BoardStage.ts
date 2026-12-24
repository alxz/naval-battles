import Phaser from 'phaser';
import { assetUrl } from '../assets';
import artJson from '../data/boardingArt.json';
import tune from '../data/boardScreen.json';
import {
  WHOLE_VIEW, clampView, deckAt, hurtPlaces, lineRange, menPerMan, officerPlaces, onDeck, placeShips, pointOf, shapeOf, shareOut, spread, standing,
} from '../view/boardStage';
import type { CrewPost, Pose, ShipPlace, Side, StageSize, StageView, Standing } from '../view/boardStage';
import type { Rect } from '../view/boardingLayout';
import type { WaveStyle } from '../sim/types';
import { WAVE_T as T, screams } from '../view/boardFx';
import { BoardEffects } from './BoardEffects';
import type { SoundKey } from './Sounds';

/** What stands on the stage between two waves. */
export interface StageCrew extends CrewPost {
  officers: number;
  hurt: number; // figures lying on the deck
  nets: boolean;
}

export interface StageState {
  a: StageCrew;
  d: StageCrew;
  ropes: number;
  /** Who was grappled: his men hold the nets and cut the ropes. */
  attacker: Side;
  /** The ships drift apart, all ropes cut (the end of a boarding). */
  free: boolean;
  /** One side has won the other's deck: its men stand there. */
  taken: Side | null;
}

/** One wave to play, in figures. */
export interface StageWave {
  throws: boolean; // the first wave throws the grapples
  ropes: number; // at its start
  cut: number;
  cross: number; // figures that jump over
  lostA: number; // figures that fall
  lostD: number;
  hurtA: number; // of them: lie on the deck (the others go into the sea)
  hurtD: number;
  styleA: WaveStyle;
  styleD: WaveStyle;
  grenades: boolean; // yours: they land on their deck
  officerA: boolean; // an officer falls in this wave
  officerD: boolean;
  seed: number;
}

export interface StageSounds {
  sfx(key: SoundKey, loudness: number, pan: number): void;
}

interface Puff {
  x: number;
  y: number;
  age: number;
  life: number;
  r: number;
}

interface Drawn {
  x: number;
  y: number; // the feet: men are drawn from the far ones to the near ones by this
  key: string;
  frame: number | null;
  flip: boolean;
  angle: number;
  alpha: number;
}

const POOL = 72;
const PEOPLE = artJson.people;
const ease = (u: number): number => {
  const k = Math.min(1, Math.max(0, u));
  return k * k * (3 - 2 * k);
};

/** A small fixed random sequence, for the look only. */
function dice(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Call from preload(): the wide ships and the people of the boarding screen. */
export function loadBoardArt(scene: Phaser.Scene): void {
  for (const size of ['big', 'small'] as const) {
    scene.load.image(`bs-ships-${size}`, assetUrl(`assets/boarding/ships_${size}.png`));
    const p = PEOPLE.sizes[size];
    scene.load.spritesheet(`bs-people-${size}`, assetUrl(`assets/boarding/people_${size}.png`), { frameWidth: p.w, frameHeight: p.h });
  }
}

/** Cuts the ship pictures out of the sheets and draws the masts and tops once. */
function makeTextures(scene: Phaser.Scene): void {
  if (scene.textures.exists('bs-mast-big')) return;
  for (const size of ['big', 'small'] as const) {
    const sheet = scene.textures.get(`bs-ships-${size}`);
    for (const [key, f] of Object.entries(artJson.sizes[size].frames)) sheet.add(key, 0, f.x, f.y, f.w, f.h);
    const k = size === 'big' ? 1.5 : 1;
    const make = (key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void): void => {
      const g = scene.make.graphics(new Phaser.Math.Vector2(0, 0), false);
      draw(g);
      g.generateTexture(`${key}-${size}`, w, h);
      g.destroy();
    };
    const mw = Math.round(7 * k);
    const mh = Math.round(92 * k);
    make('bs-mast', mw, mh, (g) => {
      g.fillStyle(0x2a190e, 1).fillRect(0, 0, mw, mh);
      g.fillStyle(0x4b2f18, 1).fillRect(1, 1, mw - 2, mh - 2);
      g.fillStyle(0x6a4423, 1).fillRect(1, 1, Math.max(1, Math.round(2 * k)), mh - 2);
    });
    const nw = Math.round(32 * k);
    const nh = Math.round(8 * k);
    make('bs-top', nw, nh, (g) => {
      g.fillStyle(0x160e0a, 1).fillRect(0, 0, nw, nh);
      g.fillStyle(0xa56b38, 1).fillRect(1, 1, nw - 2, nh - 2);
      g.fillStyle(0xe0a35c, 1).fillRect(1, 1, nw - 2, 1);
      g.fillStyle(0x6d4322, 1);
      for (let x = Math.round(5 * k); x < nw - 2; x += Math.round(5 * k)) g.fillRect(x, 2, 1, nh - 3);
    });
    make('bs-topback', nw, nh, (g) => {
      g.fillStyle(0x160e0a, 1).fillEllipse(nw / 2, nh / 2, nw, nh);
      g.fillStyle(0x4a2c17, 1).fillEllipse(nw / 2, nh / 2, nw - 2, nh - 2);
    });
  }
}

/**
 * BS-1b: the ships of a boarding seen from above and a little from the south, rail to rail, with their crews. Everything lies in
 * one Container (a box of pictures that moves and grows as one), so a closer look is only its scale and place.
 */
export class BoardStage {
  private readonly sounds: StageSounds;
  private readonly box: Phaser.GameObjects.Container;
  private readonly sea: Phaser.GameObjects.Graphics;
  private readonly hullA: Phaser.GameObjects.Image;
  private readonly hullD: Phaser.GameObjects.Image;
  private readonly low: Phaser.GameObjects.Graphics; // ropes, shadows: under the men
  private readonly pool: Phaser.GameObjects.Image[] = [];
  private readonly high: Phaser.GameObjects.Graphics; // nets, flashes, smoke: over the men
  private rect: Rect = { x: 0, y: 0, w: 640, h: 200 };
  private size: StageSize = 'big';
  private classes = { a: 'sloop', d: 'sloop' };
  private nations = { a: 'pirates', d: 'england' };
  private state: StageState | null = null;
  private wave: StageWave | null = null;
  private t = 0;
  private fired = new Set<string>();
  private puffs: Puff[] = [];
  private wind = { x: 8, y: 0 };
  private view: StageView = { ...WHOLE_VIEW };
  private gap = tune.gapOpenM;
  private dirty = true;
  private readonly fx = new BoardEffects();
  private shake = 0;
  private smokeClock = 0;

  constructor(scene: Phaser.Scene, depth: number, sounds: StageSounds) {
    this.sounds = sounds;
    makeTextures(scene);
    const g = (): Phaser.GameObjects.Graphics => scene.add.graphics().setScrollFactor(0);
    const img = (): Phaser.GameObjects.Image => scene.add.image(0, 0, 'bs-ships-big').setScrollFactor(0).setOrigin(0, 0).setVisible(false);
    this.sea = g();
    this.hullA = img();
    this.hullD = img();
    this.low = g();
    for (let i = 0; i < POOL; i++) this.pool.push(img());
    this.high = g();
    this.box = scene.add.container(0, 0, [this.sea, this.hullA, this.hullD, this.low, ...this.pool, this.high]).setScrollFactor(0).setDepth(depth).setVisible(false);
  }

  setFrame(rect: Rect, size: StageSize): void {
    this.rect = rect;
    this.size = size;
    this.view = { ...WHOLE_VIEW };
    this.place();
    this.drawSea();
    this.dirty = true;
  }

  open(classA: string, classD: string, nations: { a: string; d: string }, wind: { x: number; y: number }): void {
    const known = (n: string): string => (PEOPLE.nations.includes(n) ? n : n === 'renegade' ? 'pirates' : 'england');
    this.classes = { a: classA, d: classD };
    this.nations = { a: known(nations.a), d: known(nations.d) };
    this.wind = wind;
    this.wave = null;
    this.puffs = [];
    this.fx.reset();
    this.gap = tune.gapOpenM;
    this.view = { ...WHOLE_VIEW };
    this.place();
    this.drawSea();
    this.box.setVisible(true);
    this.dirty = true;
  }

  hide(): void {
    this.box.setVisible(false);
    this.wave = null;
    this.state = null;
    this.puffs = [];
    this.fx.reset();
  }

  setState(s: StageState): void {
    this.state = s;
    this.dirty = true;
  }

  play(w: StageWave): void {
    this.wave = w;
    this.t = 0;
    this.fired.clear();
    this.dirty = true;
  }

  // --- a closer look ------------------------------------------------------------------------------------------------

  get look(): StageView {
    return this.view;
  }

  set look(v: StageView) {
    this.view = clampView(v, this.rect.w, this.rect.h);
    this.place();
  }

  private place(): void {
    this.box.setScale(this.view.zoom).setPosition(Math.round(this.rect.x + this.view.x + this.shake), Math.round(this.rect.y + this.view.y));
  }

  // --- drawing --------------------------------------------------------------------------------------------------------

  update(dt: number): void {
    if (!this.state || !this.box.visible) return;
    if (this.wave) {
      this.t += dt;
      this.dirty = true;
      if (this.t >= tune.waveSeconds) this.wave = null;
    }
    if (this.fx.update(dt)) this.dirty = true;
    this.smoulder(dt);
    const want = this.state.free ? tune.gapFreeM : tune.gapOpenM;
    if (!this.wave && Math.abs(this.gap - want) > 0.01) {
      this.gap += Math.sign(want - this.gap) * Math.min(Math.abs(want - this.gap), 7 * dt);
      this.dirty = true;
    }
    if (this.puffs.length > 0) {
      for (const p of this.puffs) p.age += dt;
      this.puffs = this.puffs.filter((p) => p.age < p.life);
      this.dirty = true;
    }
    if (!this.dirty) return;
    this.dirty = false;
    this.draw(this.state);
  }

  private drawSea(): void {
    const { w, h } = this.rect;
    const shades = [0x2a6190, 0x285d8a, 0x265984, 0x24547d, 0x225077, 0x204b70];
    this.sea.clear();
    shades.forEach((c, i) => {
      const y = Math.floor((h * i) / shades.length);
      this.sea.fillStyle(c, 1).fillRect(0, y, w, Math.ceil(h / shades.length) + 1);
    });
    const r = dice(41);
    for (let i = 0; i < (w * h) / 700; i++) this.sea.fillStyle(r() < 0.5 ? 0x3f79a8 : 0x1d466a, 1).fillRect(Math.floor(r() * w), Math.floor(r() * h), 4 + Math.floor(r() * 7), 1);
  }

  private once(key: string, act: () => void): void {
    if (this.fired.has(key)) return;
    this.fired.add(key);
    act();
  }

  private pan(x: number): number {
    return Math.max(-1, Math.min(1, (x / this.rect.w) * 2 - 1)) * 0.8;
  }

  private puff(x: number, y: number, r: number, life = 2): void {
    if (this.puffs.length < (this.size === 'big' ? 64 : 32)) this.puffs.push({ x, y, age: 0, life, r });
  }

  private draw(s: StageState): void {
    const w = this.wave;
    const t = this.t;
    const h = this.rect.h;
    if (w) {
      const near = t < T.close ? 0 : t < T.jump ? ease((t - T.close) / (T.jump - T.close)) : t < T.back ? 1 : 1 - ease((t - T.back) / (T.open - T.back));
      this.gap = tune.gapOpenM + (tune.gapClosedM - tune.gapOpenM) * near;
    }
    const middle = (tune.gapOpenM + tune.gapClosedM) / 2;
    const turned = this.gap > middle;
    const ships = placeShips(this.classes.a, this.classes.d, this.size, this.rect.w, h, this.gap, turned);
    this.hull(this.hullA, ships.a, 'player', turned);
    this.hull(this.hullD, ships.d, 'enemy', turned);
    this.low.clear();
    this.high.clear();
    const men: Drawn[] = [];
    const tops: Drawn[] = [];
    this.fx.drawWater(this.low, this.size === 'big' ? 1.5 : 1);
    this.ropes(ships, s, w, t);
    for (const side of ['a', 'd'] as const) this.crew(ships, side, s, w, t, men, tops);
    if (w) this.battle(ships, s, w, t);
    men.sort((a, b) => a.y - b.y);
    this.show([...men, ...tops]);
    for (const side of ['a', 'd'] as const) if (s[side].nets && s.attacker !== side) this.net(ships[side], w ? Math.min(1, t / 0.5) : 1);
    this.fx.drawOver(this.high, this.size === 'big' ? 1.5 : 1);
    this.smoke();
    const shake = w && w.grenades && t >= T.grenade && t < T.grenade + 0.3 ? (Math.floor(t * 40) % 2 === 0 ? 3 : -3) : 0;
    if (shake !== this.shake) {
      this.shake = shake;
      this.place();
    }
  }

  private hull(im: Phaser.GameObjects.Image, s: ShipPlace, owner: 'player' | 'enemy', turned: boolean): void {
    const frames = artJson.sizes[this.size].frames as Record<string, { ax: number; ay: number }>;
    const known = s.shipClass in artJson.classes ? s.shipClass : 'sloop';
    const key = `${known}-${owner}-${turned ? artJson.turn : 0}`;
    const f = frames[key]!;
    im.setTexture(`bs-ships-${this.size}`, key).setPosition(Math.round(s.x - f.ax), Math.round(s.y - f.ay)).setVisible(true);
  }

  private show(list: Drawn[]): void {
    this.pool.forEach((im, i) => {
      const d = list[i];
      if (!d) return void im.setVisible(false);
      if (d.frame === null) im.setTexture(d.key);
      else im.setTexture(d.key, d.frame);
      const p = PEOPLE.sizes[this.size];
      if (d.frame === null) im.setOrigin(0, 0).setDisplayOrigin(Math.round(im.width / 2), im.height);
      else im.setDisplayOrigin(d.flip ? p.w - p.x : p.x, d.angle === 0 ? p.y : p.y - Math.round(p.y * 0.35));
      im.setFlipX(d.flip).setAngle(d.angle).setAlpha(d.alpha).setPosition(Math.round(d.x), Math.round(d.y)).setVisible(true);
    });
  }

  private man(side: Side, x: number, y: number, pose: Pose, kind: number, angle = 0, alpha = 1): Drawn {
    const n = PEOPLE.nations.indexOf(this.nations[side]);
    const frame = (n * PEOPLE.poses.length + PEOPLE.poses.indexOf(pose)) * PEOPLE.kinds + kind;
    return { x, y, key: `bs-people-${this.size}`, frame, flip: side === 'd', angle, alpha };
  }

  /** A crew: the officers, the lines, the hurt, the mast and the men in its tops. */
  private crew(ships: { a: ShipPlace; d: ShipPlace }, side: Side, s: StageState, w: StageWave | null, t: number, men: Drawn[], tops: Drawn[]): void {
    const ship = ships[side];
    const other = ships[side === 'a' ? 'd' : 'a'];
    const c = s[side];
    const shape = shapeOf(ship.shipClass);
    const k = this.size === 'big' ? 1.5 : 1;
    const per = menPerMan(s.a.men, s.d.men, this.size);
    const share = shareOut(c, per, shape.masts.length);
    const places = standing(ship, c, share, this.rect.h);
    const beaten = s.taken !== null && s.taken !== side;
    const attacker = s.attacker === side;
    const lost = w ? (side === 'a' ? w.lostA : w.lostD) : 0;
    const hurt = w ? (side === 'a' ? w.hurtA : w.hurtD) : 0;
    const lying = hurtPlaces(ship.shipClass, c.hurt + hurt);
    // Those who fall in this wave: the front line first, one after another through the fight.
    const front = places.filter((p) => p.front);
    const falls = new Map<Standing, number>();
    front.slice(0, lost).forEach((p, i) => falls.set(p, i));
    places.filter((p) => !p.front).slice(0, Math.max(0, lost - front.length)).forEach((p, i) => falls.set(p, front.length + i));
    const jumpers = new Set(attacker && w ? [...front].reverse().slice(0, w.cross) : []);
    places.forEach((p, i) => {
      let pose: Pose = p.pose;
      let at = onDeck(ship, p.x, p.inner);
      const style = w ? (side === 'a' ? w.styleA : w.styleD) : null;
      if (beaten) at = onDeck(ship, p.x, -Math.abs(p.inner) * 0.85); // the losers stand back at the far rail, without arms
      if (w && style === 'volley' && p.front && pose !== 'axe' && t < T.jump) pose = 'musket';
      if (w && pose === 'axe' && t > 0.7 && t < T.fightEnd && Math.floor(t * 7 + i) % 3 === 0) pose = 'chop';
      let lift = 0;
      if (w && jumpers.has(p)) {
        const x = Math.max(lineRange(other, this.rect.h).from, Math.min(lineRange(other, this.rect.h).to, p.x * (shapeOf(other.shipClass).length / shape.length)));
        const goal = onDeck(other, x, deckAt(other.shipClass, x).half - (30 * k) / other.p / 1.5);
        const start = T.jump + 0.05 * (i % 5);
        const u = t < T.fightEnd ? ease((t - start) / (T.over - T.jump)) : 1 - ease((t - T.fightEnd) / (T.back - T.fightEnd));
        at = { x: at.x + (goal.x - at.x) * u, y: at.y + (goal.y - at.y) * u };
        lift = Math.sin(Math.PI * u) * 13 * k;
        if (u > 0) pose = 'sabre';
      }
      if (w && p.front && t > T.over && t < T.fightEnd) at.x += Math.floor(t * 11 + i) % 2; // the fight
      const n = falls.get(p);
      if (n !== undefined) {
        const start = T.over + 0.1 + (n / Math.max(1, lost)) * (T.fightEnd - T.over - 0.5);
        const u = (t - start) / 0.6;
        if (u > 0) {
          if (n < hurt) {
            const bed = lying[c.hurt + n];
            if (!bed) return;
            const to = onDeck(ship, bed.x, bed.inner);
            const v = ease(u);
            men.push(this.man(side, at.x + (to.x - at.x) * v, at.y + (to.y - at.y) * v, 'lie', p.kind));
            return;
          }
          // Over the rail into the water between the ships, turning as he falls.
          const rail = pointOf(ship, p.x, deckAt(ship.shipClass, p.x).half + 1.2, 0);
          if (u < 1) men.push(this.man(side, at.x + (rail.x - at.x) * u, at.y + (rail.y - at.y) * u - Math.sin(Math.PI * u) * 12 * k, pose, p.kind, (side === 'a' ? 200 : -200) * u));
          else {
            this.once(`sea-${side}-${n}`, () => {
              const nth = [...this.fired].filter((f) => f.startsWith('sea-')).length;
              if (nth <= 3) this.sounds.sfx('splash', 0.45, this.pan(rail.x));
              this.once(`shark-${side}`, () => this.fx.shark(this.rect.w / 2 + (side === 'a' ? -5 : 5), Math.min(this.rect.h - 14, rail.y + 6), side === 'a' ? 1 : 4));
            });
            if (u < 1.8) this.splash(rail.x, rail.y, (u - 1) / 0.8);
          }
          return;
        }
      }
      men.push(this.man(side, at.x, at.y - lift, beaten ? 'sabre' : pose, p.kind));
    });
    for (let i = 0; i < c.hurt; i++) {
      const bed = lying[i];
      if (!bed) break;
      const p = onDeck(ship, bed.x, bed.inner);
      men.push(this.man(side, p.x, p.y, 'lie', i % 3));
    }
    // Whoever has taken the other deck stands on it.
    if (s.taken === side) {
      const r = lineRange(other, this.rect.h);
      spread(Math.min(5, Math.max(2, Math.round(share.front * 0.6))), r.from, r.to).forEach((x, i) => {
        const p = onDeck(other, x, deckAt(other.shipClass, x).half * 0.45);
        men.push(this.man(side, p.x, p.y, 'sabre', i % 3));
      });
    }
    // An officer shot in this wave is the last of the row: he reels, then lies where he stood.
    const shot = w !== null && (side === 'a' ? w.officerA : w.officerD);
    officerPlaces(ship.shipClass, c.officers).forEach((o, i, all) => {
      const p = onDeck(ship, o.x, o.inner);
      const u = shot && i === all.length - 1 ? (t - T.over - 0.4) / 0.6 : 0;
      if (u >= 1) men.push(this.man(side, p.x, p.y, 'lie', PEOPLE.kinds - 1));
      else men.push(this.man(side, p.x, p.y, 'sabre', PEOPLE.kinds - 1, u > 0 ? (side === 'a' ? -80 : 80) * u : 0));
    });
    this.masts(ship, side, share.tops, shape, k, w, t, men, tops);
  }

  private masts(ship: ShipPlace, side: Side, inTops: number, shape: { masts: number[]; bare: number[] }, k: number, w: StageWave | null, t: number, men: Drawn[], tops: Drawn[]): void {
    const up = artJson.nestM * artJson.heightScale * artJson.sizes[this.size].scale;
    const mast = (x: number): { x: number; y: number } => {
      const foot = onDeck(ship, x, 0);
      men.push({ x: foot.x, y: foot.y, key: `bs-mast-${this.size}`, frame: null, flip: false, angle: 0, alpha: 1 });
      return foot;
    };
    for (const x of shape.bare) mast(x);
    let left = inTops;
    [...shape.masts].forEach((x, m) => {
      const foot = mast(x);
      const y = foot.y - up;
      // Its shadow on the deck tells that the top is high above.
      const sh = onDeck(ship, x + 2.2 * (8 / ship.p) * (artJson.sizes[this.size].scale / 8), side === 'a' ? -2 : 2);
      this.low.fillStyle(0x1e120a, 0.35).fillEllipse(Math.round(sh.x), Math.round(sh.y), Math.round(26 * k), Math.round(8 * k));
      tops.push({ x: foot.x, y: y + 4 * k, key: `bs-topback-${this.size}`, frame: null, flip: false, angle: 0, alpha: 1 });
      const here = m === shape.masts.length - 1 ? Math.min(3, left) : Math.min(3, Math.ceil(left / (shape.masts.length - m)));
      left -= here;
      const q = side === 'a' ? 1 : -1;
      const at = here === 1 ? [-2] : here === 2 ? [-9, 4] : [-12, -3, 6];
      for (let i = 0; i < here; i++) {
        const mx = foot.x + at[i]! * k * q;
        tops.push(this.man(side, mx, y + 3 * k, 'musket', (i + m) % 3));
        const shot = 0.75 + 0.37 * i + 0.21 * m + (side === 'a' ? 0 : 0.13);
        if (w && t >= shot) this.once(`top-${side}-${m}-${i}`, () => this.shot(mx + 14 * k * q, y - 7 * k));
        if (w && t >= shot && t < shot + 0.12) this.flash(mx + 13 * k * q, y - 7 * k, 5 * k);
      }
      tops.push({ x: foot.x, y: y + 9 * k, key: `bs-top-${this.size}`, frame: null, flip: false, angle: 0, alpha: 1 });
    });
  }

  private shot(x: number, y: number): void {
    this.puff(x, y, this.size === 'big' ? 7 : 5);
    this.sounds.sfx('musket', 0.4, this.pan(x));
  }

  // --- ropes, nets, fire ----------------------------------------------------------------------------------------------

  private ropes(ships: { a: ShipPlace; d: ShipPlace }, s: StageState, w: StageWave | null, t: number): void {
    const n = w ? (w.throws && w.ropes === 0 ? 0 : w.ropes) : s.ropes;
    const drawn = Math.min(n, tune.ropesDrawn[this.size]);
    if (drawn <= 0) return;
    const cut = w ? Math.min(drawn, Math.round((w.cut * drawn) / Math.max(1, n))) : 0;
    const ra = lineRange(ships.a, this.rect.h);
    const rd = lineRange(ships.d, this.rect.h);
    const xa = spread(drawn, ra.from - 0.6, ra.to);
    const xd = spread(drawn, rd.from - 0.6, rd.to);
    const k = this.size === 'big' ? 1.5 : 1;
    const g = this.low;
    for (let i = 0; i < drawn; i++) {
      const a = pointOf(ships.a, xa[i]!, deckAt(ships.a.shipClass, xa[i]!).half - 0.2, deckAt(ships.a.shipClass, xa[i]!).z + 0.9);
      const d = pointOf(ships.d, xd[i]!, deckAt(ships.d.shipClass, xd[i]!).half - 0.2, deckAt(ships.d.shipClass, xd[i]!).z + 0.9);
      const [from, to] = s.attacker === 'a' ? [a, d] : [d, a];
      // Which ropes are cut: spread over the row, each at its own moment.
      const isCut = w !== null && Math.floor(((i + 1) * cut) / drawn) > Math.floor((i * cut) / drawn);
      const cutAt = 1.4 + 0.25 * i;
      if (isCut && t > cutAt) {
        this.once(`cut-${i}`, () => {
          const hold = from === a ? d : a; // the axe falls at the rail that is grappled
          this.fx.splinters(hold.x, hold.y);
          if (i < 5) this.sounds.sfx(i % 2 === 0 ? 'bs-snap' : 'bs-chop', 0.45, this.pan(hold.x));
        });
        for (const [p, q] of [[a, 1], [d, -1]] as const) {
          g.fillStyle(0xff7a5c, 1);
          for (let j = 0; j < 6 * k; j++) g.fillRect(Math.round(p.x + q * j * 0.7), Math.round(p.y + (j * j * 0.24) / k), 1, 1);
        }
        continue;
      }
      const u = w?.throws ? Math.min(1, Math.max(0, (t - 0.04 * i) / T.throwEnd)) : 1;
      if (u <= 0) continue;
      const hook = { x: from.x + (to.x - from.x) * u, y: from.y + (to.y - from.y) * u - Math.sin(Math.PI * u) * 17 * k };
      const sag = Math.min(5 * k, Math.abs(to.x - from.x) * 0.12);
      const steps = 10;
      const line = Array.from({ length: steps + 1 }, (_, j) => {
        const v = j / steps;
        return new Phaser.Math.Vector2(Math.round(from.x + (hook.x - from.x) * v), Math.round(from.y + (hook.y - from.y) * v + Math.sin(Math.PI * v) * (u >= 1 ? sag : -6)));
      });
      g.lineStyle(1, 0x1b2c3c, 0.9).strokePoints(line.map((p) => new Phaser.Math.Vector2(p.x, p.y + 1)));
      g.lineStyle(1, 0xf7e6b6, 1).strokePoints(line);
      const q = to.x > from.x ? 1 : -1;
      const hx = Math.round(hook.x);
      const hy = Math.round(hook.y);
      g.fillStyle(0xffffff, 1);
      for (let j = 0; j < 4 * k; j++) g.fillRect(hx + q * (2 - j), hy - j, 1, 1).fillRect(hx + q * (2 - j), hy + j, 1, 1);
      g.fillRect(q > 0 ? hx - 4 : hx - 2, hy, 6, 1);
    }
  }

  /** The boarding net over the rail of whoever is attacked. */
  private net(s: ShipPlace, grown: number): void {
    const r = lineRange(s, this.rect.h);
    const k = this.size === 'big' ? 1.5 : 1;
    const q = s.side === 'a' ? 1 : -1;
    const n = 12;
    const foot = spread(n, r.from - 1, r.to + 1).map((x) => pointOf(s, x, deckAt(s.shipClass, x).half - 0.2, deckAt(s.shipClass, x).z + 1));
    const top = foot.map((p) => ({ x: p.x + q * 7 * k, y: p.y - 9 * k * grown }));
    const g = this.high;
    const line = (a: { x: number; y: number }, b: { x: number; y: number }): void => void g.lineBetween(Math.round(a.x), Math.round(a.y), Math.round(b.x), Math.round(b.y));
    g.lineStyle(1, 0xefe0b0, 0.9);
    foot.forEach((p, i) => {
      line(p, top[i]!);
      if (i === 0) return;
      line(top[i - 1]!, top[i]!);
      line({ x: (foot[i - 1]!.x + top[i - 1]!.x) / 2, y: (foot[i - 1]!.y + top[i - 1]!.y) / 2 }, { x: (p.x + top[i]!.x) / 2, y: (p.y + top[i]!.y) / 2 });
    });
  }

  private flash(x: number, y: number, r: number): void {
    const g = this.high;
    g.fillStyle(0xff9a2e, 1).fillCircle(x, y, r * 0.7);
    g.fillStyle(0xffd65a, 1).fillRect(Math.round(x - r), Math.round(y), Math.round(2 * r), 1).fillRect(Math.round(x), Math.round(y - r), 1, Math.round(2 * r));
    g.fillStyle(0xfffbe0, 1).fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
  }

  private splash(x: number, y: number, u: number): void {
    const r = 3 + u * 9;
    this.low.lineStyle(1, 0xcfe6f7, 1 - u).strokeEllipse(x, y, 2 * r, r);
    if (u < 0.5) this.low.fillStyle(0xffffff, 1).fillRect(Math.round(x), Math.round(y) - 6, 1, 6).fillRect(Math.round(x) - 3, Math.round(y) - 4, 1, 3).fillRect(Math.round(x) + 3, Math.round(y) - 4, 1, 3);
  }

  /** The noise and the fire of a wave. BS-1c makes more of it. */
  private battle(ships: { a: ShipPlace; d: ShipPlace }, s: StageState, w: StageWave, t: number): void {
    const k = this.size === 'big' ? 1.5 : 1;
    const r = dice(w.seed);
    for (const side of ['a', 'd'] as const) {
      if ((side === 'a' ? w.styleA : w.styleD) !== 'volley') continue;
      const ship = ships[side];
      const range = lineRange(ship, this.rect.h);
      const q = side === 'a' ? 1 : -1;
      spread(this.size === 'big' ? 7 : 5, range.from, range.to).forEach((x, i) => {
        const at = T.fire + r() * 0.5;
        const p = onDeck(ship, x, deckAt(ship.shipClass, x).half - 1.2);
        const mx = p.x + 13 * k * q;
        const my = p.y - 7 * k;
        if (t >= at) this.once(`volley-${side}-${i}`, () => {
          this.puff(mx, my, 7 * k, 2.4);
          if (this.size === 'big') this.puff(mx + 9 * k * q, my - 3, 5 * k, 3);
          if (i % 2 === 0) this.sounds.sfx('musket', 0.5, this.pan(mx));
        });
        if (t >= at && t < at + 0.12) this.flash(mx, my, 5 * k);
      });
    }
    const toDefender = s.attacker === 'a' ? 'd' : 'a';
    if (w.grenades) {
      const foe = ships.d;
      const range = lineRange(foe, this.rect.h);
      const p = onDeck(foe, (range.from + range.to) / 2, 0.5);
      const mine = lineRange(ships.a, this.rect.h);
      const hand = onDeck(ships.a, (mine.from + mine.to) / 2, deckAt(ships.a.shipClass, (mine.from + mine.to) / 2).half - 1);
      this.fx.drawGrenade(this.high, t, { x: hand.x, y: hand.y - 10 * k }, p, k);
      if (t >= T.grenade) this.once('grenade', () => {
        this.puff(p.x, p.y - 5, 12 * k, 2.8);
        this.puff(p.x - 10 * k, p.y - 2, 8 * k, 2.4);
        if (this.size === 'big') this.puff(p.x + 9 * k, p.y - 10, 8 * k, 3);
        this.sounds.sfx('bs-grenade', 0.6, this.pan(p.x));
        this.sounds.sfx('bs-fire', 0.45, this.pan(p.x));
        this.fx.burn(Math.round(p.x), Math.round(p.y), Math.max(0, tune.waveSeconds - this.t));
      });
      if (t >= T.grenade && t < T.grenade + 0.2) this.flash(p.x, p.y - 5, 14 * k);
    }
    if (w.throws && w.ropes > 0) [0.04, 0.24, 0.46].forEach((at, i) => t >= at && this.once(`hook-${i}`, () => this.sounds.sfx('bs-hook', 0.5, i === 1 ? 0.2 : -0.2)));
    if (w.cut > 0) [0.85, 1.12].forEach((at, i) => t >= at && this.once(`chop-${i}`, () => this.sounds.sfx('bs-chop', 0.45, toDefender === 'a' ? -0.4 : 0.4)));
    for (const [i, c] of screams(w.lostA, w.lostD, w.seed).entries()) if (t >= c.at) this.once(`scream-${i}`, () => this.sounds.sfx(c.key, 0.55, c.side === 'a' ? -0.45 : 0.45));
    if (t >= T.close) this.once('roar', () => this.sounds.sfx('roar', 0.6, 0));
    if (t >= T.over && w.cross > 0) this.once('steel1', () => this.sounds.sfx('steel', 0.55, toDefender === 'a' ? -0.3 : 0.3));
    if (t >= T.over + 0.7 && w.cross > 0) this.once('steel2', () => this.sounds.sfx('steel', 0.45, toDefender === 'a' ? -0.4 : 0.4));
    if (w.cross > 0 && t > T.over && t < T.fightEnd) {
      // Sparks of steel along the rail of the ship that is boarded.
      const f = dice(w.seed + Math.floor(t * 9));
      const foe = ships[toDefender];
      const range = lineRange(foe, this.rect.h);
      for (let i = 0; i < 3; i++) {
        const x = range.from + f() * (range.to - range.from);
        const p = onDeck(foe, x, deckAt(foe.shipClass, x).half - 2.2);
        this.flash(p.x, p.y - 9 * k, 3 * k);
      }
    }
  }

  /** The fire of a grenade sends up smoke as long as it burns. */
  private smoulder(dt: number): void {
    const f = this.fx.burning;
    if (!f) return;
    this.smokeClock -= dt;
    if (this.smokeClock > 0) return;
    this.smokeClock = this.size === 'big' ? 0.4 : 0.7;
    this.puff(f.x, f.y - 10, this.size === 'big' ? 6 : 4, 1.8);
  }

  private smoke(): void {
    const g = this.high;
    const blobs = [[-1.1, 0.25, 0.8], [0, 0, 1.15], [1.2, 0.2, 0.9], [0.5, -0.7, 0.8], [-0.6, -0.55, 0.7]] as const;
    for (const p of this.puffs) {
      const u = p.age / p.life;
      const a = (1 - u) ** 0.8;
      const r = p.r * (0.8 + p.age * 0.6);
      const x = p.x + this.wind.x * p.age;
      const y = p.y + this.wind.y * p.age - 4 * p.age;
      g.fillStyle(0xb4b8bc, 0.5 * a);
      for (const [bx, by, br] of blobs) g.fillCircle(Math.round(x + bx * r), Math.round(y + by * r + 2), Math.round(br * r * 0.75));
      g.fillStyle(0xf4f4f0, 0.6 * a);
      for (const [bx, by, br] of blobs) g.fillCircle(Math.round(x + bx * r), Math.round(y + by * r), Math.round(br * r * 0.65));
    }
  }
}
