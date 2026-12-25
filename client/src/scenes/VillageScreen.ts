import Phaser from 'phaser';
import type { AssaultMeans, CitadelChoice, SimEvent, VillageDeed, WaveStyle } from '../sim/types';
import { VILLAGES } from '../sim/villages';
import type { AssaultView } from '../view/assaultView';
import { AssaultScreen } from './AssaultScreen';
import type { SoundKey } from './Sounds';
import { inside, sliderKnobX, sliderValueAt } from '../view/boardingLayout';
import type { Rect } from '../view/boardingLayout';
import { ownerWords } from '../view/villageUi';
import type { VillageView } from '../view/villageUi';
import { paint, textStyle } from './text';
import { BATTLE_H, BATTLE_W, STAFF, VillageBattle } from './VillageBattle';
import type { TextKind } from './text';

/**
 * VIL-2: the village screens, after your boats reach a village. Solo stands still while they are open; in a LAN game the sea goes
 * on and the time runs (then it decides itself: withdraw, or at your own village just leave).
 *   a village not yours: the battle for three roads (VB-1b, scenes/AssaultScreen.ts); this class hands everything to it
 *   your village: a picture of it, icons and numbers (men in the village, men aboard, gold taken, what the village earns), the
 *   slider GARRISON (men sent back to the ship, or more men ashore, after APPLY), APPLY and DONE
 * Keys at your village: Enter or Esc = DONE, left / right = men -+1 (Shift: 10).
 */
export interface VillageScreenHost {
  onAttack(men: number[], means: AssaultMeans[]): void;
  onRound(style: WaveStyle, help: boolean[], citadel?: CitadelChoice): void;
  onDeed(deed: VillageDeed, road?: number): void;
  onWithdraw(): void;
  sfx(key: SoundKey, loudness: number, pan: number): void;
  onCrew(ashore: number): void; // + men ashore, - men aboard
  onDone(): void;
}

type Slider = 'ashore';

const DEPTH = 205;
const PANEL = 0x2a1d12;
const EDGE = 0xc9a35a;
const GOLD = '#ffe066';
const PALE = '#e8f2fa';
const ROW = 13; // height of an icon row
const PIC_W = BATTLE_W;
const PIC_H = BATTLE_H;

export class VillageScreen {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly pic: Phaser.GameObjects.Image;
  private readonly flag: Phaser.GameObjects.Image;
  private readonly battle: VillageBattle; // VIL-5: boats, men, barricades, guns, smoke over the picture
  private lastSeconds = 0;
  private readonly title: Phaser.GameObjects.Text;
  private readonly lines: Phaser.GameObjects.Text[] = [];
  private readonly sliderTexts: Phaser.GameObjects.Text[] = [];
  private readonly buttonTexts: Phaser.GameObjects.Text[] = [];
  private readonly icons: Phaser.GameObjects.Image[] = []; // VIL-3: little men, coins, flags beside the rows
  private goldAboard = 0; // gold that came aboard at this landing (the treasury of your village, or the plunder)
  private shown = false;
  private view: VillageView | null = null;
  private ashore = 0; // the garrison you want (your village)
  private width = 640;
  private height = 400;
  private sliders: { key: Slider; r: Rect }[] = [];
  private buttons: { key: 'set' | 'done'; r: Rect }[] = [];
  private dragging: Slider | null = null;
  private note: { text: string; left: number } | null = null; // VIL-4b: what APPLY did, for a few seconds

  private readonly scene: Phaser.Scene;
  private readonly host: VillageScreenHost;
  private readonly assault: AssaultScreen; // VB-1b: a village that is not yours

  constructor(scene: Phaser.Scene, host: VillageScreenHost) {
    this.scene = scene;
    this.host = host;
    this.assault = new AssaultScreen(scene, host);
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH).setVisible(false);
    makeVillagePictures(scene);
    makeVillageIcons(scene);
    this.pic = scene.add.image(0, 0, 'village-pic-none').setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 0.1).setVisible(false);
    this.battle = new VillageBattle(scene, DEPTH);
    this.flag = scene.add.image(0, 0, 'flag-pirates').setOrigin(0, 1).setScrollFactor(0).setDepth(DEPTH + 0.2).setVisible(false);
    const text = (kind: TextKind, colour: string): Phaser.GameObjects.Text => scene.add.text(0, 0, '', textStyle(kind, colour)).setScrollFactor(0).setDepth(DEPTH + 0.3).setVisible(false);
    this.title = text('main', GOLD);
    for (let i = 0; i < 8; i++) this.lines.push(text('small', PALE));
    for (let i = 0; i < 8; i++) this.icons.push(scene.add.image(0, 0, 'vil-man').setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 0.2).setVisible(false));
    for (let i = 0; i < 3; i++) this.sliderTexts.push(text('small', PALE));
    for (let i = 0; i < 2; i++) this.buttonTexts.push(text('main', '#1b1b1b').setOrigin(0.5, 0));
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.press(p.x, p.y));
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.dragging && p.isDown) this.drag(this.dragging, p.x);
    });
    scene.input.on('pointerup', () => (this.dragging = null));
  }

  isOpen(): boolean {
    return this.shown || this.assault.isOpen();
  }

  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.assault.layout(width, height);
  }

  /** Opens for your own village (the slider starts at the garrison it has). */
  private open(view: VillageView): void {
    this.shown = true;
    this.view = view;
    this.note = null;
    this.ashore = view.garrison;
    this.battle.reset(true, 0, view.estimate);
  }

  close(): void {
    this.battle.setVisible(false);
    this.shown = false;
    this.view = null;
    this.dragging = null;
    this.goldAboard = 0;
    this.hideAll();
  }

  /** The landing's events: the treasury that came aboard; the men moved; the battle's rounds go to its screen. */
  onEvent(e: SimEvent, myId: number): void {
    this.assault.onEvent(e, myId);
    if (!('shipId' in e) || e.shipId !== myId) return;
    if (e.type === 'villageLanded') this.goldAboard = e.relation === 'own' ? e.gold : 0; // before the screen opens: kept for it
    if (e.type === 'villageStormed' && e.won) this.goldAboard = e.gold;
    if (this.shown && e.type === 'villageCrew') {
      this.ashore = e.garrison; // the slider is back at NO CHANGE
      this.note = { text: `${e.ashore > 0 ? e.ashore + ' MEN TO THE VILLAGE' : -e.ashore + ' MEN BACK TO THE SHIP'}: GARRISON ${e.garrison}`, left: 5 };
    }
  }

  /** Every frame: the newest numbers (both null = the landing is over). */
  update(view: VillageView | null, battle: AssaultView | null, seconds: number, lan: boolean): void {
    this.lastSeconds = seconds;
    this.assault.update(battle, seconds, lan);
    if (this.note && (this.note.left -= seconds) <= 0) this.note = null;
    if (!view || !view.own || this.assault.isOpen()) {
      if (this.shown) this.close();
      return;
    }
    if (!this.shown) this.open(view);
    this.view = view;
    this.ashore = Math.max(0, Math.min(this.ashore, view.garrison + view.canLand, view.room));
    if (this.ashore < view.garrison - view.takeRoom) this.ashore = view.garrison - view.takeRoom;
    this.draw(lan);
  }

  /** Keys from the scene. */
  key(k: 'enter' | 'esc' | 'left' | 'right' | 'left10' | 'right10' | 'rush' | 'volley' | 'hold'): void {
    if (this.assault.isOpen()) return this.assault.key(k);
    const v = this.view;
    if (!this.shown || !v || k === 'rush' || k === 'volley' || k === 'hold') return;
    const step = k === 'left10' || k === 'right10' ? 10 : 1;
    const sign = k === 'left' || k === 'left10' ? -1 : 1;
    if (k === 'enter' || k === 'esc') this.act('done');
    else this.ashore = Math.max(0, Math.min(this.ashore + sign * step, v.garrison + v.canLand, v.room));
  }

  private act(b: 'set' | 'done'): void {
    const v = this.view;
    if (!v) return;
    if (this.ashore !== v.garrison) this.host.onCrew(this.ashore - v.garrison);
    if (b === 'done') this.host.onDone();
  }

  private press(x: number, y: number): void {
    if (!this.shown) return;
    for (const s of this.sliders) {
      if (inside({ x: s.r.x - 4, y: s.r.y - 6, w: s.r.w + 8, h: s.r.h + 12 }, x, y)) {
        this.dragging = s.key;
        this.drag(s.key, x);
        return;
      }
    }
    for (const b of this.buttons) if (inside(b.r, x, y)) this.act(b.key);
  }

  private drag(key: Slider, x: number): void {
    const v = this.view;
    const s = this.sliders.find((q) => q.key === key);
    if (!v || !s) return;
    this.ashore = Math.max(v.garrison - v.takeRoom, sliderValueAt(s.r, x, Math.min(v.room, v.garrison + v.canLand)));
  }

  private hideAll(): void {
    this.g.clear().setVisible(false);
    this.battle.setVisible(false);
    for (const o of [this.pic, this.flag, this.title, ...this.icons, ...this.lines, ...this.sliderTexts, ...this.buttonTexts]) o.setVisible(false);
  }

  /** One row of the right column: an icon (or none) and a text; returns the y of the next row. */
  private row(i: number, x: number, y: number, icon: string | null, text: string, colour = PALE): number {
    const t = this.lines[i];
    const im = this.icons[i];
    if (!t || !im) return y;
    if (icon) im.setTexture(icon).setPosition(x, y + 1).setVisible(true);
    else im.setVisible(false);
    paint(t, text, colour).setPosition(icon ? x + 12 : x, y).setVisible(true);
    return y + ROW;
  }

  private draw(lan: boolean): void {
    const v = this.view;
    if (!v) return;
    const g = this.g.clear().setVisible(true);
    const w = Math.min(this.width - 8, 400);
    const h = Math.min(this.height - 8, 214);
    const p: Rect = { x: Math.round((this.width - w) / 2), y: Math.round((this.height - h) / 2), w, h };
    g.fillStyle(0x000000, 0.55).fillRect(0, 0, this.width, this.height);
    g.fillStyle(PANEL, 0.97).fillRoundedRect(p.x, p.y, p.w, p.h, 5);
    g.lineStyle(2, EDGE, 1).strokeRoundedRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2, 5);
    // Header.
    const clock = lan ? `   ${v.secondsLeft} S` : '';
    paint(this.title, `${v.name}  -  ${ownerWords(v.shown, v.own)}${clock}`).setPosition(p.x + 8, p.y + 6).setVisible(true);
    // The picture: the village seen from above, alive (VIL-5); the flag on the staff.
    const scale = p.w >= 380 && p.h >= 200 ? 1.5 : 1;
    this.pic.setTexture('village-pic-fort').setScale(scale).setPosition(p.x + 8, p.y + 20).setVisible(true);
    g.lineStyle(1, EDGE, 0.8).strokeRect(p.x + 7, p.y + 19, PIC_W * scale + 2, PIC_H * scale + 2);
    this.battle.place(p.x + 8, p.y + 20, scale);
    this.battle.setVisible(true);
    this.battle.sync(this.lastSeconds, 0, v.garrison, true);
    const tex = v.flag ? `flag-${v.flag}` : null;
    const lift = this.battle.flagLift;
    if (tex && this.scene.textures.exists(tex)) this.flag.setTexture(tex).setScale(1).setPosition(Math.round(p.x + 8 + STAFF.x * scale), Math.round(p.y + 20 + (STAFF.topY + 8 + (1 - lift) * (STAFF.bottomY - STAFF.topY - 8)) * scale)).setVisible(true);
    else this.flag.setVisible(false);
    // Beside the picture: what the village does for you.
    const cx = Math.round(p.x + 16 + PIC_W * scale);
    const cw = p.x + p.w - 8 - cx;
    this.icons.forEach((im) => im.setVisible(false));
    this.lines.forEach((t) => t.setVisible(false));
    let y = p.y + 22;
    y = this.row(0, cx, y, 'vil-man', `IN THE VILLAGE ${v.garrison} / ${v.room}`);
    y = this.row(1, cx, y, 'vil-ship', `ABOARD ${v.aboard}  (ROOM FOR ${v.takeRoom} MORE)`);
    y = this.row(2, cx, y, 'vil-coin', this.goldAboard > 0 ? `+${this.goldAboard} GOLD CAME ABOARD` : v.treasury > 0 ? `TREASURY ${v.treasury} GOLD` : 'TREASURY EMPTY NOW', this.goldAboard > 0 ? GOLD : PALE);
    y = this.row(3, cx, y, 'vil-coin', `IT EARNS ${VILLAGES.incomePerMinute} GOLD A MINUTE, UP TO ${VILLAGES.treasuryCap}`, '#c9bfa3');
    this.row(4, cx, y, 'vil-man', this.note ? this.note.text : `ONE NEW MAN EVERY ${Math.round(VILLAGES.growSeconds / 60)} MINUTES`, this.note ? '#9be89a' : '#c9bfa3');
    // The slider.
    const r = { x: cx, y: p.y + p.h - 52, w: Math.max(60, cw), h: 6 };
    this.sliders = [{ key: 'ashore', r }];
    const max = Math.min(v.room, v.garrison + v.canLand);
    g.fillStyle(0x5a4630, 1).fillRect(r.x, r.y, r.w, r.h);
    const kx = sliderKnobX(r, this.ashore, max);
    g.fillStyle(0xe0b860, 1).fillRect(r.x, r.y, Math.max(0, kx - r.x), r.h);
    g.fillStyle(0xffffff, 1).fillRect(kx - 2, r.y - 3, 5, r.h + 6);
    const back = Math.max(0, v.garrison - this.ashore);
    const more = Math.max(0, this.ashore - v.garrison);
    const what = back > 0 ? `${back} BACK TO THE SHIP` : more > 0 ? `${more} MORE ASHORE` : 'NO CHANGE';
    paint(this.sliderTexts[0]!, `GARRISON ${this.ashore}:  ${what}`).setPosition(r.x, r.y - 11).setVisible(true);
    paint(this.sliderTexts[1]!, '< TO THE SHIP', '#c9bfa3').setPosition(cx, r.y + 8).setVisible(true);
    const right = paint(this.sliderTexts[2]!, 'TO THE VILLAGE >', '#c9bfa3').setVisible(true);
    right.setPosition(cx + r.w - right.width, r.y + 8);
    // Buttons.
    const bw = Math.floor((p.w - 24) / 2);
    const by = p.y + p.h - 26;
    this.buttons = (['set', 'done'] as const).map((key, i) => ({ key, r: { x: p.x + 8 + i * (bw + 8), y: by, w: bw, h: 18 } }));
    this.buttons.forEach((b, i) => {
      g.fillStyle(i === 0 ? 0xe0b860 : 0xcfc4a8, 1).fillRoundedRect(b.r.x, b.r.y, b.r.w, b.r.h, 3);
      paint(this.buttonTexts[i]!, i === 0 ? 'APPLY' : 'DONE: SAIL ON').setPosition(Math.round(b.r.x + b.r.w / 2), b.r.y + 5).setVisible(true);
    });
  }
}

/** Little icons for the rows (9 x 11 pixels, drawn by code once): a man, a man in red (an enemy), a coin, a ship. */
export function makeVillageIcons(scene: Phaser.Scene): void {
  const make = (key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void): void => {
    if (scene.textures.exists(key)) return;
    const g = scene.add.graphics();
    draw(g);
    g.generateTexture(key, w, h);
    g.destroy();
  };
  const man = (coat: number, hat: number) => (g: Phaser.GameObjects.Graphics): void => {
    g.fillStyle(0x1b1b1b, 1).fillRect(2, 0, 5, 1).fillRect(1, 1, 1, 3).fillRect(7, 1, 1, 3).fillRect(2, 4, 5, 1).fillRect(0, 5, 1, 4).fillRect(8, 5, 1, 4).fillRect(1, 9, 3, 2).fillRect(5, 9, 3, 2); // outline
    g.fillStyle(hat, 1).fillRect(2, 1, 5, 1); // hat
    g.fillStyle(0xf2c89b, 1).fillRect(2, 2, 5, 2); // face
    g.fillStyle(coat, 1).fillRect(1, 5, 7, 4); // coat
    g.fillStyle(0x4a3826, 1).fillRect(2, 9, 2, 2).fillRect(5, 9, 2, 2); // legs
  };
  make('vil-man', 9, 11, man(0xe8e2d0, 0x8a5a2a));
  make('vil-man-red', 9, 11, man(0xc8453a, 0x3a2a2a));
  make('vil-coin', 9, 11, (g) => {
    g.fillStyle(0x5a3c10, 1).fillRect(2, 1, 5, 1).fillRect(1, 2, 7, 6).fillRect(2, 8, 5, 1);
    g.fillStyle(0xf0c030, 1).fillRect(2, 2, 5, 6).fillRect(3, 1, 3, 1).fillRect(3, 8, 3, 1);
    g.fillStyle(0xfff0a0, 1).fillRect(3, 3, 1, 2);
    g.fillStyle(0xb88a10, 1).fillRect(4, 3, 2, 4);
  });
  make('vil-ship', 9, 11, (g) => {
    g.fillStyle(0xeeeeee, 1).fillTriangle(4, 0, 4, 6, 0, 6).fillTriangle(5, 1, 5, 6, 8, 6);
    g.fillStyle(0x5a3c22, 1).fillRect(4, 0, 1, 8).fillRect(0, 7, 9, 2).fillRect(1, 9, 7, 1);
  });
}

/**
 * The two village pictures (VIL-5: 132 x 90, seen more from above), pixel art drawn by code once: grass, a sandy shore, palms, huts with thatch roofs; 'fort' adds a little log blockhouse with a flag staff (the flag is a separate image on it).
 */
export function makeVillagePictures(scene: Phaser.Scene): void {
  const V = (x: number, y: number): Phaser.Math.Vector2 => new Phaser.Math.Vector2(x, y);
  for (const kind of ['none', 'fort'] as const) {
    const key = `village-pic-${kind}`;
    if (scene.textures.exists(key)) continue;
    const g = scene.add.graphics();
    // Sky, far hills, grass (seen more from above, so the land takes most of the picture), sand, shallows, sea.
    [0x8fc8ea, 0xa9d8f0].forEach((c, i) => g.fillStyle(c, 1).fillRect(0, i * 5, PIC_W, 5));
    g.fillStyle(0x7eaa5a, 1).fillRect(0, 8, PIC_W, 4);
    g.fillStyle(0x5f8f46, 1).fillTriangle(0, 12, 26, 4, 56, 12).fillTriangle(46, 12, 82, 5, 124, 12);
    g.fillStyle(0x6aa24c, 1).fillRect(0, 12, PIC_W, 38);
    g.fillStyle(0x5f9644, 1);
    for (let i = 0; i < 26; i++) g.fillRect((i * 29 + 7) % PIC_W, 14 + ((i * 13) % 34), 3, 1); // grass tufts
    g.fillStyle(0xe8d49a, 1).fillRect(0, 50, PIC_W, 12); // sand
    g.fillStyle(0xd8c084, 1).fillRect(0, 58, PIC_W, 4); // wet sand
    g.fillStyle(0x66b4d6, 1).fillRect(0, 62, PIC_W, 5); // shallows
    g.fillStyle(0x2f7fb5, 1).fillRect(0, 67, PIC_W, 23); // sea
    g.fillStyle(0x4a98c9, 1);
    for (let i = 0; i < 14; i++) g.fillRect((i * 19 + 5) % PIC_W, 70 + (i % 4) * 5, 6, 1);
    g.fillStyle(0xf2fbff, 0.7);
    for (let x = 0; x < PIC_W; x += 9) g.fillRect(x + ((x / 9) % 2) * 4, 62, 4, 1); // surf line
    // A path from the village to the shore.
    g.fillStyle(0xc9b078, 1).fillRect(60, 30, 6, 22);
    // The pier (left): planks into the sea.
    g.fillStyle(0x7a5532, 1).fillRect(6, 56, 6, 26);
    g.fillStyle(0x5a3c22, 1);
    for (let y = 58; y < 82; y += 3) g.fillRect(6, y, 6, 1);
    // Huts seen from above: a lit roof top (a parallelogram), a front wall, a dark side.
    const hut = (x: number, y: number, w: number, h: number): void => {
      g.fillStyle(0xc89a62, 1).fillRect(x, y + 4, w, h); // front wall
      g.fillStyle(0x3b2a18, 1).fillRect(x + Math.floor(w / 2) - 1, y + 4 + h - 4, 3, 4); // door
      g.fillStyle(0x8f7230, 1);
      g.fillPoints([V(x - 2, y + 4), V(x + 2, y - 1), V(x + w + 4, y - 1), V(x + w + 2, y + 4)], true); // roof back slope (lit)
      g.fillStyle(0xb8963c, 1).fillRect(x - 2, y + 4, w + 4, 3); // roof front edge
      g.fillStyle(0xcfae52, 1).fillRect(x + 2, y, w, 1); // thatch highlight
    };
    hut(12, 18, 12, 8);
    hut(30, 26, 10, 7);
    hut(42, 16, 12, 8);
    hut(70, 28, 12, 8);
    hut(108, 20, 12, 8);
    hut(112, 33, 10, 7);
    const palm = (x: number, y: number): void => {
      g.fillStyle(0x7a5a32, 1);
      for (let i = 0; i < 9; i++) g.fillRect(x + Math.round(i / 5), y - i, 2, 1);
      g.fillStyle(0x2f7a3a, 1);
      g.fillTriangle(x + 2, y - 9, x - 7, y - 7, x - 1, y - 11);
      g.fillTriangle(x + 2, y - 9, x + 11, y - 7, x + 5, y - 12);
      g.fillTriangle(x + 2, y - 9, x - 3, y - 14, x + 4, y - 12);
      g.fillTriangle(x + 2, y - 9, x + 8, y - 14, x + 1, y - 12);
    };
    palm(6, 30);
    palm(56, 36);
    palm(100, 40);
    palm(126, 30);
    if (kind === 'fort') {
      // A log blockhouse with a lit roof top and the flag staff (x 99, from y 31 up to y 11).
      g.fillStyle(0x6b4a2a, 1).fillRect(82, 22, 18, 9);
      g.fillStyle(0x8a6238, 1);
      for (let x = 82; x < 100; x += 3) g.fillRect(x, 22, 1, 9);
      g.fillStyle(0x4f361e, 1).fillRect(82, 29, 18, 2);
      g.fillStyle(0x93673c, 1);
      g.fillPoints([V(80, 22), V(85, 17), V(102, 17), V(100, 22)], true); // roof top
      g.fillStyle(0x3b2a18, 1).fillRect(86, 25, 2, 2).fillRect(93, 25, 2, 2).fillRect(89, 27, 4, 4);
      g.fillStyle(0xdddddd, 1).fillRect(STAFF.x, STAFF.topY, 1, STAFF.bottomY - STAFF.topY);
    }
    g.generateTexture(key, PIC_W, PIC_H);
    g.destroy();
  }
}
