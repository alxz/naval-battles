import Phaser from 'phaser';
import type { SimEvent, WaveStyle } from '../sim/types';
import { inside, sliderKnobX, sliderValueAt } from '../view/boardingLayout';
import type { Rect } from '../view/boardingLayout';
import { guessedChance, ownerWords, waveLine } from '../view/villageUi';
import type { VillageView } from '../view/villageUi';
import { paint, textStyle } from './text';
import { BATTLE_H, BATTLE_W, STAFF, VillageBattle } from './VillageBattle';
import type { TextKind } from './text';

/**
 * VIL-2: the village screen, after your boats reach a village (sim/villages.ts). Solo stands still while it is open; in a LAN
 * game the sea goes on and the time runs (then it decides itself: withdraw, or at your own village just leave).
 *
 *   header   the village's name, its flag as you see it (NO FLAG: locals, or pirates hiding), the time left
 *   picture  the village in 2.5D pixel art (made by code): beach, huts, palms, a blockhouse with a flag staff when a flag flies
 *   right    a village not yours: the defenders as a guess (+-25%), your men, the sliders MEN and ITEMS, the odds by the guess;
 *            your village: icons and numbers (men in the village, men aboard, gold taken, what the village earns), the slider
 *            GARRISON (men sent back to the ship, or more men ashore, after APPLY); right after a storm that took the village
 *            a green banner "TAKEN!" stays on top of it (VIL-3, your note of 11 Dec: the old window said "land" under the win)
 *   buttons  STORM! and WITHDRAW (pay n) / APPLY and DONE
 * VIL-4: a storm is fought in waves (up to 4): before each you choose a style, RUSH > VOLLEY > HOLD > RUSH (keys R / V / H), and may add men
 * and items; the garrison chooses too. The last wave's line stays under the rows. Withdraw takes the men ashore back.
 * Keys: Enter = STORM! / DONE, Esc = WITHDRAW / DONE, left / right = men -+1 (Shift: 10).
 */
export interface VillageScreenHost {
  onStorm(men: number, items: number, style: WaveStyle): void;
  onWithdraw(): void;
  onCrew(ashore: number): void; // + men ashore, - men aboard
  onDone(): void;
}

type Slider = 'men' | 'items' | 'ashore';

const DEPTH = 205;
const PANEL = 0x2a1d12;
const EDGE = 0xc9a35a;
const GOLD = '#ffe066';
const PALE = '#e8f2fa';
const RESULT_SECONDS = 4; // a lost storm's card (a won one stays as a banner)
const ROW = 13; // height of an icon row
const PIC_W = BATTLE_W;
const PIC_H = BATTLE_H;

export class VillageScreen {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly top: Phaser.GameObjects.Graphics; // the result card, over the texts of the panel
  private readonly pic: Phaser.GameObjects.Image;
  private readonly flag: Phaser.GameObjects.Image;
  private readonly battle: VillageBattle; // VIL-5: boats, men, barricades, guns, smoke over the picture
  private defLeft: number | null = null; // the defenders left after the last wave (the picture's figures)
  private lastSeconds = 0;
  private readonly title: Phaser.GameObjects.Text;
  private readonly lines: Phaser.GameObjects.Text[] = [];
  private readonly sliderTexts: Phaser.GameObjects.Text[] = [];
  private readonly buttonTexts: Phaser.GameObjects.Text[] = [];
  private readonly resultTitle: Phaser.GameObjects.Text;
  private readonly resultLine: Phaser.GameObjects.Text;
  private readonly icons: Phaser.GameObjects.Image[] = []; // VIL-3: little men, coins, flags beside the rows
  private readonly bannerTitle: Phaser.GameObjects.Text;
  private readonly bannerLine: Phaser.GameObjects.Text;
  private readonly bannerFlag: Phaser.GameObjects.Image;
  private captured: { lost: number; men: number; gold: number } | null = null; // the storm of this landing took the village
  private goldAboard = 0; // gold that came aboard at this landing (the treasury of your village, or the plunder)
  private shown = false;
  private view: VillageView | null = null;
  private men = 0;
  private items = 0;
  private ashore = 0; // the garrison you want (your village)
  private width = 640;
  private height = 400;
  private sliders: { key: Slider; r: Rect }[] = [];
  private buttons: { key: 'storm' | 'withdraw' | 'set' | 'done' | WaveStyle; r: Rect }[] = [];
  private styleButtons: { key: WaveStyle; r: Rect }[] = [];
  private dragging: Slider | null = null;
  private result: { title: string; line: string; good: boolean; left: number } | null = null;
  private lastVillage = -1;
  private style: WaveStyle = 'rush'; // VIL-4: your style for the next wave
  private note: { text: string; left: number } | null = null; // VIL-4b: what APPLY did, for a few seconds
  private waveText = ''; // the last wave's result line
  private waveGood = true;

  private readonly scene: Phaser.Scene;
  private readonly host: VillageScreenHost;

  constructor(scene: Phaser.Scene, host: VillageScreenHost) {
    this.scene = scene;
    this.host = host;
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH).setVisible(false);
    this.top = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH + 0.4).setVisible(false);
    makeVillagePictures(scene);
    makeVillageIcons(scene);
    this.pic = scene.add.image(0, 0, 'village-pic-none').setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 0.1).setVisible(false);
    this.battle = new VillageBattle(scene, DEPTH);
    this.flag = scene.add.image(0, 0, 'flag-pirates').setOrigin(0, 1).setScrollFactor(0).setDepth(DEPTH + 0.2).setVisible(false);
    const text = (kind: TextKind, colour: string): Phaser.GameObjects.Text => scene.add.text(0, 0, '', textStyle(kind, colour)).setScrollFactor(0).setDepth(DEPTH + 0.3).setVisible(false);
    this.title = text('main', GOLD);
    for (let i = 0; i < 8; i++) this.lines.push(text('small', PALE));
    for (let i = 0; i < 8; i++) this.icons.push(scene.add.image(0, 0, 'vil-man').setOrigin(0, 0).setScrollFactor(0).setDepth(DEPTH + 0.2).setVisible(false));
    this.bannerTitle = text('main', '#d8ffd8').setDepth(DEPTH + 0.5);
    this.bannerLine = text('small', '#d8ffd8').setDepth(DEPTH + 0.5);
    this.bannerFlag = scene.add.image(0, 0, 'flag-pirates').setOrigin(1, 0).setScrollFactor(0).setDepth(DEPTH + 0.5).setVisible(false);
    for (let i = 0; i < 3; i++) this.sliderTexts.push(text('small', PALE));
    for (let i = 0; i < 5; i++) this.buttonTexts.push(text('main', '#1b1b1b').setOrigin(0.5, 0));
    this.resultTitle = text('main', GOLD).setOrigin(0.5, 0).setDepth(DEPTH + 0.5);
    this.resultLine = text('small', PALE).setOrigin(0.5, 0).setDepth(DEPTH + 0.5);
    scene.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.press(p.x, p.y));
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (this.dragging && p.isDown) this.drag(this.dragging, p.x);
    });
    scene.input.on('pointerup', () => (this.dragging = null));
  }

  isOpen(): boolean {
    return this.shown;
  }

  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  /** Opens for a landing (once per landing: the sliders start at sensible values). */
  open(view: VillageView): void {
    this.shown = true;
    this.view = view;
    this.result = null;
    this.captured = null;
    this.note = null;
    this.waveText = '';
    this.style = 'rush';
    if (this.lastVillage !== view.villageId) this.lastVillage = view.villageId;
    this.men = Math.min(view.canLand, Math.max(1, Math.ceil(view.high * 1.6)));
    this.items = Math.min(view.items, view.maxItems);
    this.ashore = view.garrison;
    this.defLeft = null;
    this.battle.reset(view.own, this.men, view.estimate);
  }

  close(): void {
    this.battle.setVisible(false);
    this.shown = false;
    this.view = null;
    this.dragging = null;
    this.captured = null;
    this.goldAboard = 0;
    this.hideAll();
  }

  /** The landing's events: the treasury that came aboard; a lost storm's card; a won storm's banner (it stays until you leave). */
  onEvent(e: SimEvent, myId: number): void {
    if (!('shipId' in e) || e.shipId !== myId) return;
    if (e.type === 'villageLanded') this.goldAboard = e.relation === 'own' ? e.gold : 0; // before the screen opens: kept for it
    if (!this.shown) return;
    if (e.type === 'villageCrew') {
      this.ashore = e.garrison; // the slider is back at NO CHANGE
      this.note = { text: `${e.ashore > 0 ? e.ashore + ' MEN TO THE VILLAGE' : -e.ashore + ' MEN BACK TO THE SHIP'}: GARRISON ${e.garrison}`, left: 5 };
      return;
    }
    if (e.type === 'villageWave') {
      this.defLeft = e.defendersLeft;
      this.battle.wave(e, e.wave === 1);
      this.waveText = waveLine(e);
      this.waveGood = e.lostD >= e.lostA;
      return;
    }
    if (e.type === 'villageStormed') {
      this.battle.ended(e.won);
      if (e.won) {
        this.captured = { lost: e.lostAttackers, men: e.men, gold: e.gold };
        this.goldAboard = e.gold;
        this.result = null;
        this.ashore = e.men - e.lostAttackers;
      } else {
        this.result = { title: 'REPELLED', line: `lost ${e.lostAttackers} of ${e.men}, ${e.men - e.lostAttackers} rowed back`, good: false, left: RESULT_SECONDS };
      }
    }
  }

  /** Every frame: the newest numbers (null = the landing is over: close after a lost storm's card). */
  update(view: VillageView | null, seconds: number, lan: boolean): void {
    this.lastSeconds = seconds;
    if (this.result) this.result.left -= seconds;
    if (this.note && (this.note.left -= seconds) <= 0) this.note = null;
    if (!view) {
      if (this.shown && (!this.result || this.result.left <= 0)) this.close();
      else if (this.shown) this.draw(lan);
      return;
    }
    if (!this.shown) this.open(view);
    const wasOwn = this.view?.own;
    this.view = view;
    if (view.own && !wasOwn) this.ashore = view.garrison;
    this.men = Math.max(0, Math.min(this.men, view.canLand));
    this.items = Math.max(0, Math.min(this.items, view.items, view.maxItems));
    this.ashore = Math.max(0, Math.min(this.ashore, view.garrison + view.canLand, view.room));
    if (this.ashore < view.garrison - view.takeRoom) this.ashore = view.garrison - view.takeRoom;
    this.draw(lan);
  }

  /** Keys from the scene. */
  key(k: 'enter' | 'esc' | 'left' | 'right' | 'left10' | 'right10' | 'rush' | 'volley' | 'hold'): void {
    const v = this.view;
    if (!this.shown || !v) return;
    if (this.result && this.result.left > 0) {
      this.result.left = 0;
      return;
    }
    if (k === 'rush' || k === 'volley' || k === 'hold') {
      if (!v.own) this.style = k;
      return;
    }
    const step = k === 'left10' || k === 'right10' ? 10 : 1;
    const sign = k === 'left' || k === 'left10' ? -1 : 1;
    if (k === 'enter') this.act(v.own ? 'done' : 'storm');
    else if (k === 'esc') this.act(v.own ? 'done' : 'withdraw');
    else if (v.own) this.ashore = Math.max(0, Math.min(this.ashore + sign * step, v.garrison + v.canLand, v.room));
    else this.men = Math.max(0, Math.min(this.men + sign * step, v.canLand));
  }

  private act(b: 'storm' | 'withdraw' | 'set' | 'done' | WaveStyle): void {
    const v = this.view;
    if (!v) return;
    if (b === 'storm' && (this.men > 0 || v.storm)) this.host.onStorm(this.men, this.items, this.style);
    else if (b === 'rush' || b === 'volley' || b === 'hold') this.style = b;
    else if (b === 'withdraw') this.host.onWithdraw();
    else if (b === 'set' && this.ashore !== v.garrison) this.host.onCrew(this.ashore - v.garrison);
    else if (b === 'done') {
      if (this.ashore !== v.garrison) this.host.onCrew(this.ashore - v.garrison);
      this.host.onDone();
    }
  }

  private press(x: number, y: number): void {
    if (!this.shown) return;
    if (this.result && this.result.left > 0) {
      this.result.left = 0;
      return;
    }
    for (const s of this.sliders) {
      if (inside({ x: s.r.x - 4, y: s.r.y - 6, w: s.r.w + 8, h: s.r.h + 12 }, x, y)) {
        this.dragging = s.key;
        this.drag(s.key, x);
        return;
      }
    }
    for (const b of this.buttons) if (inside(b.r, x, y)) this.act(b.key);
    for (const b of this.styleButtons) if (inside(b.r, x, y)) this.style = b.key;
  }

  private drag(key: Slider, x: number): void {
    const v = this.view;
    const s = this.sliders.find((q) => q.key === key);
    if (!v || !s) return;
    if (key === 'men') this.men = sliderValueAt(s.r, x, v.canLand);
    else if (key === 'items') this.items = sliderValueAt(s.r, x, Math.min(v.items, v.maxItems));
    else this.ashore = Math.max(v.garrison - v.takeRoom, sliderValueAt(s.r, x, Math.min(v.room, v.garrison + v.canLand)));
  }

  private hideAll(): void {
    this.g.clear().setVisible(false);
    this.top.clear().setVisible(false);
    this.battle.setVisible(false);
    for (const o of [this.pic, this.flag, this.title, this.resultTitle, this.resultLine, this.bannerTitle, this.bannerLine, this.bannerFlag, ...this.icons, ...this.lines, ...this.sliderTexts, ...this.buttonTexts]) o.setVisible(false);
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
    // The picture: the village seen from above, alive (VIL-5): boats, men, barricades, guns, smoke; the flag on the staff.
    const scale = p.w >= 380 && p.h >= 200 ? 1.5 : 1;
    const picKey = v.own || v.shown !== 'none' ? 'village-pic-fort' : 'village-pic-none';
    this.pic.setTexture(picKey).setScale(scale).setPosition(p.x + 8, p.y + 20).setVisible(true);
    g.lineStyle(1, EDGE, 0.8).strokeRect(p.x + 7, p.y + 19, PIC_W * scale + 2, PIC_H * scale + 2);
    this.battle.place(p.x + 8, p.y + 20, scale);
    this.battle.setVisible(true);
    const partyMen = v.storm ? v.storm.men : v.own ? 0 : this.men;
    this.battle.sync(this.lastSeconds, partyMen, v.own ? v.garrison : (this.defLeft ?? v.estimate), v.own);
    const tex = v.flag ? `flag-${v.flag}` : null;
    const lift = this.battle.flagLift;
    if (tex && this.scene.textures.exists(tex)) this.flag.setTexture(tex).setScale(1).setPosition(Math.round(p.x + 8 + STAFF.x * scale), Math.round(p.y + 20 + (STAFF.topY + 8 + (1 - lift) * (STAFF.bottomY - STAFF.topY - 8)) * scale)).setVisible(true);
    else this.flag.setVisible(false);
    // Under the picture (your village): what the village does for you from now on.
    const cx = Math.round(p.x + 16 + PIC_W * scale);
    const cw = p.x + p.w - 8 - cx;
    const lostCard = !!this.result && this.result.left > 0 && !this.result.good;
    this.icons.forEach((im) => im.setVisible(false));
    this.lines.forEach((t) => t.setVisible(false));
    this.sliderTexts.forEach((t) => t.setVisible(false));
    this.buttonTexts.forEach((t) => t.setVisible(false)); // (the style buttons of a storm must not stay on your own village's window)
    this.bannerTitle.setVisible(false);
    this.bannerLine.setVisible(false);
    this.bannerFlag.setVisible(false);
    this.sliders = [];
    this.buttons = [];
    this.styleButtons = [];
    let y = p.y + 22;
    if (!lostCard) {
      if (v.own) {
        if (this.captured) {
          // The win stays on top of the window until you leave: the village is yours now.
          const bh = 26;
          g.fillStyle(0x1f4a26, 1).fillRoundedRect(cx, y - 2, cw, bh, 3);
          g.lineStyle(1, 0x7fd486, 1).strokeRoundedRect(cx, y - 2, cw, bh, 3);
          paint(this.bannerTitle, 'VILLAGE TAKEN!', '#d8ffd8').setPosition(cx + 5, y + 1).setVisible(true);
          paint(this.bannerLine, `lost ${this.captured.lost} of ${this.captured.men} men`, '#bfe9c4').setPosition(cx + 5, y + 13).setVisible(true);
          if (tex && this.scene.textures.exists(tex)) this.bannerFlag.setTexture(tex).setPosition(cx + cw - 4, y).setVisible(true);
          y += bh + 3;
        }
        y = this.row(0, cx, y, 'vil-man', `IN THE VILLAGE ${v.garrison} / ${v.room}`);
        y = this.row(1, cx, y, 'vil-ship', `ABOARD ${v.aboard}  (ROOM FOR ${v.takeRoom} MORE)`);
        y = this.row(2, cx, y, 'vil-coin', this.goldAboard > 0 ? `+${this.goldAboard} GOLD CAME ABOARD` : v.treasury > 0 ? `TREASURY ${v.treasury} GOLD` : 'TREASURY EMPTY NOW', this.goldAboard > 0 ? GOLD : PALE);
        y = this.row(3, cx, y, 'vil-coin', 'IT EARNS 20 GOLD A MINUTE, UP TO 600', '#c9bfa3');
        y = this.row(4, cx, y, 'vil-man', this.note ? this.note.text : 'ONE NEW MAN EVERY 3 MINUTES', this.note ? '#9be89a' : '#c9bfa3');
      } else {
        const st = v.storm;
        y = this.row(0, cx, y, 'vil-man-red', `DEFENDERS ABOUT ${v.estimate} (${v.low}-${v.high})`);
        y = this.row(1, cx, y, null, st ? `WAVE ${st.wave} OF ${v.maxWaves} DONE` : v.shown === 'none' ? 'No flag: locals ... or pirates' : `Garrison of ${ownerWords(v.shown, false)}`);
        y = this.row(2, cx, y, 'vil-man', st ? `ASHORE ${st.men} OF ${st.sent}, VETERANS ${st.vets}` : `ABOARD ${v.aboard}, VETERANS ~${v.vets}`);
        if (st && this.waveText) y = this.row(3, cx, y, null, this.waveText, this.waveGood ? '#9be89a' : '#ff8a7a');
        else y = this.row(3, cx, y, 'vil-ship', `ITEMS ABOARD ${v.items}`);
      }
      // Sliders.
      const sl = (key: Slider, label: string, value: number, max: number, row: number, base: number): void => {
        const r = { x: cx, y: base + row * 22, w: Math.max(60, cw), h: 6 };
        this.sliders.push({ key, r });
        g.fillStyle(0x5a4630, 1).fillRect(r.x, r.y, r.w, r.h);
        const kx = sliderKnobX(r, value, max);
        g.fillStyle(0xe0b860, 1).fillRect(r.x, r.y, Math.max(0, kx - r.x), r.h);
        g.fillStyle(0xffffff, 1).fillRect(kx - 2, r.y - 3, 5, r.h + 6);
        paint(this.sliderTexts[row]!, label).setPosition(r.x, r.y - 11).setVisible(true);
      };
      if (v.own) {
        const max = Math.min(v.room, v.garrison + v.canLand);
        const back = Math.max(0, v.garrison - this.ashore);
        const more = Math.max(0, this.ashore - v.garrison);
        const what = back > 0 ? `${back} BACK TO THE SHIP` : more > 0 ? `${more} MORE ASHORE` : 'NO CHANGE';
        sl('ashore', `GARRISON ${this.ashore}:  ${what}`, this.ashore, max, 0, p.y + p.h - 52);
        const ends = p.y + p.h - 52 + 8;
        paint(this.sliderTexts[1]!, '< TO THE SHIP', '#c9bfa3').setPosition(cx, ends).setVisible(true);
        const right = paint(this.sliderTexts[2]!, 'TO THE VILLAGE >', '#c9bfa3').setVisible(true);
        right.setPosition(cx + Math.max(60, cw) - right.width, ends);
      } else {
        const itemMax = Math.min(v.items, v.maxItems - (v.storm?.items ?? 0));
        this.items = Math.min(this.items, itemMax);
        sl('men', `${v.storm ? 'ADD MEN' : 'MEN'} ${this.men} / ${v.canLand}`, this.men, v.canLand, 0, p.y + 86);
        sl('items', `${v.storm ? 'ADD ITEMS' : 'ITEMS'} ${this.items} / ${itemMax}`, this.items, itemMax, 1, p.y + 86);
        const odds = Math.round(guessedChance(v, this.men, this.items) * 100);
        paint(this.sliderTexts[2]!, `FORCE BY YOUR GUESS ~${odds}%${v.gunsUp > 0 ? ` (${v.gunsUp} GUN${v.gunsUp > 1 ? 'S' : ''})` : ''}`, odds >= 60 ? '#9be89a' : odds >= 40 ? GOLD : '#ff8a7a').setPosition(cx, p.y + 86 + 2 * 22 - 4).setVisible(true);
        // The style of the next wave: RUSH > VOLLEY > HOLD > RUSH.
        const sw = Math.floor((cw - 8) / 3);
        const sy = p.y + 86 + 2 * 22 + 12;
        (['rush', 'volley', 'hold'] as const).forEach((k, i) => {
          const r = { x: cx + i * (sw + 4), y: sy, w: sw, h: 14 };
          this.styleButtons.push({ key: k, r });
          g.fillStyle(this.style === k ? 0xe0b860 : 0x5a4630, 1).fillRoundedRect(r.x, r.y, r.w, r.h, 3);
          paint(this.buttonTexts[2 + i]!, k.toUpperCase(), this.style === k ? '#1b1b1b' : PALE).setPosition(Math.round(r.x + r.w / 2), r.y + 3).setVisible(true);
        });
      }
      // Buttons.
      const bw = Math.floor((p.w - 24) / 2);
      const by = p.y + p.h - 26;
      const names: ['storm' | 'set', 'withdraw' | 'done'] = v.own ? ['set', 'done'] : ['storm', 'withdraw'];
      const labels = v.own ? ['APPLY', this.captured ? 'DONE: SAIL ON' : 'DONE'] : [v.storm ? 'NEXT WAVE!' : 'STORM!', v.fee > 0 ? `WITHDRAW (PAY ${v.fee})` : 'WITHDRAW'];
      this.buttons = names.map((key, i) => ({ key, r: { x: p.x + 8 + i * (bw + 8), y: by, w: bw, h: 18 } }));
      this.buttons.forEach((b, i) => {
        const live = b.key !== 'storm' || this.men > 0 || !!v.storm;
        g.fillStyle(i === 0 ? (live ? 0xe0b860 : 0x7a6a50) : 0xcfc4a8, 1).fillRoundedRect(b.r.x, b.r.y, b.r.w, b.r.h, 3);
        paint(this.buttonTexts[i]!, labels[i] ?? '').setPosition(Math.round(b.r.x + b.r.w / 2), b.r.y + 5).setVisible(true);
      });
    } else this.buttonTexts.forEach((t) => t.setVisible(false));
    // A lost storm's card on top: the rest of the window waits behind it, dimmed.
    if (this.result && this.result.left > 0) {
      const rw = Math.min(p.w - 20, 330);
      const rx = Math.round(p.x + (p.w - rw) / 2);
      const ry = Math.round(p.y + p.h / 2 - 22);
      const t = this.top.clear().setVisible(true);
      t.fillStyle(this.result.good ? 0x1f4a26 : 0x5a1f1a, 1).fillRoundedRect(rx, ry, rw, 40, 4);
      t.lineStyle(1, EDGE, 1).strokeRoundedRect(rx, ry, rw, 40, 4);
      paint(this.resultTitle, this.result.title).setPosition(Math.round(rx + rw / 2), ry + 7).setVisible(true);
      paint(this.resultLine, this.result.line).setPosition(Math.round(rx + rw / 2), ry + 22).setVisible(true);
    } else {
      this.top.clear().setVisible(false);
      this.resultTitle.setVisible(false);
      this.resultLine.setVisible(false);
    }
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
