import Phaser from 'phaser';
import howto from '../data/howto.json';
import { ABOUT } from '../view/about';
import { codeMatches, dayKey } from '../view/arenaCode';
import { devUnlocked, takeHandOff, unlockDev } from '../view/devUnlock';
import sidesJson from '../data/sides.json';
import { howLayout, inside, sideLayout, titleLayout, wrapText } from '../view/titleLayout';
import type { PlayerSide } from '../sim/sides';
import type { Rect, TitleLayout } from '../view/titleLayout';
import { VERSION } from '../view/version';
import { CodeBox } from './CodeBox';
import { ScreenFit } from './ScreenFit';
import { TurnDevice } from './TurnDevice';
import { isPortraitTouch } from '../view/pixelLayout';
import { paint, textStyle } from './text';

/**
 * M4e-1 (D103, D104, D105): the splash screen of "Cane, Salt & Gunpowder". A sunset sea with a pirate sloop, a trader far away and
 * gulls; the title, a short plate (what you are, the goal), the buttons TO BATTLE! / HOW / ARENA and "A GAME BY AZAP".
 * On a touch screen the first thing is TAP TO SET SAIL: that tap also unlocks the sound on an iPhone.
 * ARENA asks for the code of the day (view/arenaCode.ts) in every build; the right code also opens the gear until the page is reloaded.
 * The look is made by code (no pictures): a few bands, a sun, two ships drawn once into textures.
 */
type State = 'tap' | 'menu' | 'how' | 'code' | 'side' | 'lan';

const SKY = [0x1b2a5c, 0x34346e, 0x6a4a88, 0xb85a80, 0xe8826c, 0xf6b06a, 0xffd48a];
const SEA = [0x7a3a5c, 0x3a3f72, 0x24457a, 0x1b3a6b, 0x132f58, 0x0e2547];
const BTN_FILL = 0x10243c;
const BTN_EDGE = 0xcfe6f7;
const GOLD = '#ffe066';

/** A ship in side view, bow to the right, drawn once; `k` makes it smaller (the distant trader). */
function drawShip(g: Phaser.GameObjects.Graphics, k: number, pirate: boolean): void {
  const px = (x: number, y: number, w: number, h: number, c: number): void => {
    g.fillStyle(c, 1);
    g.fillRect(Math.round(x * k), Math.round(y * k), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k)));
  };
  // Hull: a trapezoid built from rows, the bow rising to the right.
  for (let i = 0; i < 12; i++) px(10 + i * 0.7, 46 + i, 84 - i * 1.3 - i * 0.7, 1, i < 2 ? 0x8a5a32 : i < 4 ? 0x5a3a22 : 0x3a2616);
  px(8, 44, 90, 2, 0xb98a4a); // the rail
  for (let i = 0; i < 5; i++) px(26 + i * 10, 49, 3, 2, 0x140c06); // gun ports
  px(94, 40, 10, 2, 0x5a3a22); // the bowsprit
  // Masts and yards.
  px(43, 10, 2, 36, 0x2a1c10);
  px(67, 18, 2, 28, 0x2a1c10);
  px(31, 14, 26, 1, 0x2a1c10);
  px(56, 22, 22, 1, 0x2a1c10);
  // Sails: cream cloth with a darker lee edge.
  for (let c = 0; c < 24; c++) px(32 + c, 15 + Math.round(Math.sin((c / 24) * Math.PI) * -1), 1, 24 + Math.round(Math.sin((c / 24) * Math.PI) * 3), c % 6 === 0 ? 0xc9b68a : 0xf3e6c0);
  for (let c = 0; c < 20; c++) px(57 + c, 23, 1, 18 + Math.round(Math.sin((c / 20) * Math.PI) * 3), c % 5 === 0 ? 0xc9b68a : 0xece0b8);
  g.fillStyle(0xe6dab0, 1);
  g.fillTriangle(Math.round(70 * k), Math.round(22 * k), Math.round(70 * k), Math.round(42 * k), Math.round(100 * k), Math.round(40 * k)); // the jib
  // The flag.
  px(45, 4, 10, 7, pirate ? 0x111111 : 0xd8d8d8);
  if (pirate) px(49, 6, 2, 2, 0xffffff);
}

export class TitleScene extends Phaser.Scene {
  private fit!: ScreenFit;
  private state: State = 'menu';
  private lay!: TitleLayout;
  private bg!: Phaser.GameObjects.Graphics;
  private ui!: Phaser.GameObjects.Graphics;
  private waves!: Phaser.GameObjects.TileSprite;
  private sloop!: Phaser.GameObjects.Image;
  private trader!: Phaser.GameObjects.Image;
  private gulls: Phaser.GameObjects.Image[] = [];
  private titleTexts: Phaser.GameObjects.Text[] = [];
  private subtitle!: Phaser.GameObjects.Text;
  private plateText!: Phaser.GameObjects.Text;
  private labels = new Map<string, Phaser.GameObjects.Text>();
  private tapText!: Phaser.GameObjects.Text;
  private footer!: Phaser.GameObjects.Text;
  private version!: Phaser.GameObjects.Text;
  private howText!: Phaser.GameObjects.Text;
  private sideHead!: Phaser.GameObjects.Text; // M4c-1: the side screen
  private sideTexts: Phaser.GameObjects.Text[] = [];
  private codeHead!: Phaser.GameObjects.Text;
  private codeNote!: Phaser.GameObjects.Text;
  private codeBox!: CodeBox;
  private touch = false;
  private turn!: TurnDevice; // M4e-5c (your test 6 Dec): the splash also asks to turn an upright phone, over everything
  private turnKey = '';
  private howTouch = false;
  private howPage = 0; // E1-4b: the help has pages
  private wrong = 0; // seconds a WRONG CODE note stays
  private width = 640;
  private height = 400;
  private flap = 0;

  private lanBackdrop = false; // MP-7: the LAN lobby's backdrop: the sunset sea and the ships, no title lines, no buttons, no input

  constructor() {
    super('Title');
  }

  init(data?: { lan?: boolean }): void {
    this.lanBackdrop = data?.lan === true;
  }

  create(): void {
    this.gulls = [];
    this.titleTexts = [];
    this.sideTexts = [];
    this.labels.clear();
    this.touch = this.sys.game.device.input.touch;
    this.howTouch = this.touch;
    this.howPage = 0;
    this.state = this.lanBackdrop ? 'lan' : this.touch ? 'tap' : 'menu';
    // MP-12b: a LAN page opened this tab for the arena (?arena) or Solo: its unlock comes along (one use, 30 s).
    const query = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    try {
      if (query) takeHandOff(window.localStorage, dayKey(new Date()), Date.now());
    } catch {
      // no storage: asks for the code as usual
    }
    const wantArena = !this.lanBackdrop && !!query?.has('arena');
    this.makeTextures();
    this.bg = this.add.graphics().setDepth(0);
    this.waves = this.add.tileSprite(0, 0, 64, 8, 'titleWave').setOrigin(0, 0).setDepth(2);
    this.trader = this.add.image(0, 0, 'titleTrader').setOrigin(0.5, 1).setDepth(1);
    this.sloop = this.add.image(0, 0, 'titleSloop').setOrigin(0.5, 1).setDepth(3);
    for (let i = 0; i < 3; i++) this.gulls.push(this.add.image(0, 0, 'titleGull0').setDepth(4));
    this.ui = this.add.graphics().setDepth(10);
    const text = (kind: 'main' | 'big' | 'huge', colour: string, depth = 12): Phaser.GameObjects.Text => this.add.text(0, 0, '', textStyle(kind, colour)).setDepth(depth);
    // Two title lines, each with a dark copy one pixel below it (the shadow).
    for (let i = 0; i < 4; i++) this.titleTexts.push(text('huge', i < 2 ? '#2a1008' : GOLD, i < 2 ? 11 : 12).setOrigin(0.5, 0));
    this.subtitle = text('main', '#cfe6f7').setOrigin(0.5, 0);
    this.plateText = text('main', '#ffffff');
    for (const k of ['TO BATTLE!', 'HOW', 'ARENA', 'LAN', 'BACK', 'NEXT', 'TOUCH', 'KEYS', 'OK', 'CANCEL', ...sidesJson.sides.map((x) => x.label)]) this.labels.set(k, text('main', '#ffffff').setOrigin(0.5, 0.5).setText(k).setVisible(false));
    this.tapText = text('big', GOLD).setOrigin(0.5, 0.5).setText('TAP TO SET SAIL');
    this.footer = text('main', '#cfe6f7').setOrigin(0.5, 0).setText(`A GAME BY ${ABOUT.author.toUpperCase()}`);
    this.version = text('main', '#8fb0cc').setOrigin(1, 0).setText(`V ${VERSION}`);
    this.howText = text('main', '#ffffff');
    this.sideHead = text('big', GOLD).setOrigin(0.5, 0).setText(sidesJson.header).setVisible(false);
    for (let i = 0; i < sidesJson.sides.length; i++) this.sideTexts.push(text('main', '#cfe6f7').setVisible(false));
    this.codeHead = text('big', GOLD).setOrigin(0.5, 0).setText('ARENA CODE');
    this.codeNote = text('main', '#cfe6f7').setOrigin(0.5, 0);
    this.codeBox = new CodeBox();
    this.turn = new TurnDevice(this);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.tap(p.x, p.y));
    const kb = this.input.keyboard;
    kb?.on('keydown', (e: KeyboardEvent) => this.key(e));
    this.events.once('shutdown', () => {
      this.codeBox.destroy();
      this.fit.dispose();
    });
    this.fit = new ScreenFit(this, (l) => this.layoutAll(l.width, l.height));
    this.fit.apply();
    if (wantArena) this.openArena(); // MP-12b: straight to the arena (the code box if this tab is not unlocked)
  }

  // ---------------------------------------------------------------- pictures

  private makeTextures(): void {
    if (this.textures.exists('titleSloop')) return;
    const make = (key: string, w: number, h: number, draw: (g: Phaser.GameObjects.Graphics) => void): void => {
      const g = this.add.graphics();
      draw(g);
      g.generateTexture(key, w, h);
      g.destroy();
    };
    make('titleSloop', 106, 56, (g) => drawShip(g, 1, true));
    make('titleTrader', 36, 20, (g) => drawShip(g, 0.35, false));
    make('titleWave', 64, 8, (g) => {
      g.fillStyle(0xffffff, 0.22);
      for (const [x, y, w] of [[2, 1, 10], [26, 3, 8], [44, 0, 12], [14, 5, 6], [50, 6, 8]] as const) g.fillRect(x, y, w, 1);
    });
    for (let f = 0; f < 2; f++) {
      make(`titleGull${f}`, 9, 5, (g) => {
        g.fillStyle(0xffffff, 1);
        const up = f === 0;
        for (const [x, y] of up ? ([[0, 1], [1, 0], [2, 1], [3, 2], [4, 1], [5, 0], [6, 1]] as const) : ([[0, 2], [1, 3], [2, 2], [3, 2], [4, 2], [5, 3], [6, 2]] as const)) g.fillRect(x, y, 1, 1);
      });
    }
  }

  // ---------------------------------------------------------------- layout

  private layoutAll(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.lay = titleLayout(width, height, ABOUT.title, ABOUT.tagline, ABOUT.goal, true);
    const l = this.lay;
    // The sky bands, the sun, the sea: drawn once for this size.
    const g = this.bg.clear();
    const bandH = Math.ceil(l.horizonY / SKY.length);
    SKY.forEach((c, i) => g.fillStyle(c, 1).fillRect(0, i * bandH, width, bandH + 1));
    const sunX = Math.round(width * 0.72);
    g.fillStyle(0xfff0b0, 1).fillCircle(sunX, l.horizonY - 6, 20);
    g.fillStyle(0xffe08a, 1).fillCircle(sunX, l.horizonY - 6, 14);
    const seaH = Math.ceil((height - l.horizonY) / SEA.length);
    SEA.forEach((c, i) => g.fillStyle(c, 1).fillRect(0, l.horizonY + i * seaH, width, seaH + 1));
    for (let i = 0; i < 6; i++) g.fillStyle(0xffe08a, 0.5 - i * 0.07).fillRect(sunX - 14 + i * 2, l.horizonY + 2 + i * 6, 28 - i * 4, 2); // the glitter
    this.waves.setPosition(0, l.horizonY + 4).setSize(width, height - l.horizonY - 4);
    this.sloop.setPosition(Math.round(width * 0.3), l.horizonY + 26);
    this.trader.setPosition(Math.round(width * 0.8), l.horizonY + 2);
    this.layoutTexts();
    this.redraw();
  }

  private layoutTexts(): void {
    const l = this.lay;
    const c = Math.round(this.width / 2);
    const kind = l.titleSize === 24 ? 'huge' : 'big';
    for (let i = 0; i < 4; i++) {
      const line = l.titleLines[i % 2];
      const t = this.titleTexts[i]!;
      if (line === undefined) {
        // M4e-5c (your test 6 Dec): turned from upright to sideways, the second title line of the narrow screen stayed:
        // an unused line is emptied, so redraw() keeps it hidden.
        paint(t, '').setVisible(false);
        continue;
      }
      t.setStyle(textStyle(kind, i < 2 ? '#2a1008' : GOLD));
      paint(t, line).setVisible(true).setPosition(c, l.titleY + (i % 2) * (l.titleSize + 4) + (i < 2 ? 2 : 0));
    }
    this.subtitle.setText(ABOUT.subtitle.toUpperCase()).setPosition(c, l.subtitleY);
    this.plateText.setText(l.plateLines.join('\n')).setLineSpacing(2).setPosition(l.plate.x + 8, l.plate.y + 6);
    this.tapText.setPosition(c, l.tapY + 4);
    if (this.lanBackdrop) this.game.events.emit('lan-title-bottom', Math.min(0.5, (l.subtitleY + 18) / this.height)); // the lobby panel stands below the name
    this.footer.setPosition(c, l.footerY);
    this.version.setPosition(this.width - 6, l.footerY);
    const how = howLayout(this.width, this.height);
    const pages = this.howTouch ? howto.touch : howto.pc;
    this.howPage = Math.min(this.howPage, pages.length - 1);
    const lines = pages[this.howPage]!.concat([''], wrapText(howto.goal, how.maxChars));
    this.howText.setText(lines.join('\n')).setLineSpacing(2).setPosition(how.textX, how.textY);
    const sl = sideLayout(this.width, this.height, sidesJson.sides);
    this.sideHead.setPosition(c, sl.headY);
    sl.rows.forEach((r, i) => this.sideTexts[i]!.setText(r.lines.join('\n')).setLineSpacing(2).setPosition(r.textX, r.textY));
    this.codeHead.setPosition(c, Math.round(this.height / 2) - 44);
    this.codeNote.setPosition(c, Math.round(this.height / 2) + 20);
  }

  /** E1-4b: the next page of the help (after the last, the first). */
  private nextHowPage(): void {
    const pages = this.howTouch ? howto.touch : howto.pc;
    this.howPage = (this.howPage + 1) % pages.length;
    this.layoutTexts();
    this.redraw();
  }

  private codeButtons(): { field: Rect; ok: Rect; cancel: Rect } {
    const w = Math.min(this.width - 20, 320);
    const x = Math.round((this.width - w) / 2);
    const y = Math.round(this.height / 2) - 16;
    return { field: { x, y, w, h: 28 }, ok: { x: x + w - 72, y: y + 60, w: 72, h: 24 }, cancel: { x, y: y + 60, w: 88, h: 24 } };
  }

  /** Draw the plates and buttons of the current state (only when something changes). */
  private redraw(): void {
    const g = this.ui.clear();
    const l = this.lay;
    const show = (k: string, rect: Rect, on: boolean, gold = false): void => {
      const t = this.labels.get(k)!;
      t.setVisible(on);
      if (!on) return;
      g.fillStyle(BTN_FILL, 1).fillRect(rect.x, rect.y, rect.w, rect.h);
      g.lineStyle(2, gold ? 0xffe066 : BTN_EDGE, 1).strokeRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
      t.setPosition(rect.x + Math.round(rect.w / 2), rect.y + Math.round(rect.h / 2) + 1);
      paint(t, k === 'KEYS' || k === 'TOUCH' ? k : t.text, gold ? GOLD : '#ffffff');
    };
    const front = this.state === 'tap' || this.state === 'menu';
    const named = front || this.state === 'lan'; // MP-8: the LAN lobby shows the name of the game too, as on the Solo splash
    for (const t of this.titleTexts) t.setVisible(named && t.text !== '');
    this.subtitle.setVisible(named);
    this.plateText.setVisible(front);
    this.footer.setVisible(front || this.state === 'lan');
    this.version.setVisible(front || this.state === 'lan');
    this.tapText.setVisible(this.state === 'tap');
    this.howText.setVisible(this.state === 'how');
    this.codeHead.setVisible(this.state === 'code');
    this.codeNote.setVisible(this.state === 'code');
    if (front) {
      g.fillStyle(0x08162a, 0.62).fillRect(l.plate.x, l.plate.y, l.plate.w, l.plate.h);
      g.lineStyle(1, BTN_EDGE, 0.7).strokeRect(l.plate.x + 0.5, l.plate.y + 0.5, l.plate.w - 1, l.plate.h - 1);
    }
    show('TO BATTLE!', l.buttons.battle, this.state === 'menu', true);
    show('HOW', l.buttons.how, this.state === 'menu');
    show('ARENA', l.buttons.arena, this.state === 'menu');
    show('LAN', l.buttons.lan, this.state === 'menu');
    const how = howLayout(this.width, this.height);
    if (this.state === 'how') {
      g.fillStyle(0x08162a, 0.85).fillRect(how.panel.x, how.panel.y, how.panel.w, how.panel.h);
      g.lineStyle(1, BTN_EDGE, 0.8).strokeRect(how.panel.x + 0.5, how.panel.y + 0.5, how.panel.w - 1, how.panel.h - 1);
    }
    const sideOn = this.state === 'side';
    const sl = sideLayout(this.width, this.height, sidesJson.sides);
    show('BACK', sideOn ? sl.back : how.back, this.state === 'how' || sideOn);
    show('NEXT', how.next, this.state === 'how');
    show('TOUCH', how.toggle, this.state === 'how' && !this.howTouch);
    show('KEYS', how.toggle, this.state === 'how' && this.howTouch);
    this.sideHead.setVisible(sideOn);
    sl.rows.forEach((r, i) => {
      this.sideTexts[i]!.setVisible(sideOn);
      show(sidesJson.sides[i]!.label, r.button, sideOn, r.side === 'pirate');
    });
    if (this.state === 'code') {
      const c = this.codeButtons();
      g.fillStyle(0x08162a, 0.9).fillRect(c.field.x - 12, c.field.y - 54, c.field.w + 24, 150);
      g.lineStyle(1, BTN_EDGE, 0.8).strokeRect(c.field.x - 11.5, c.field.y - 53.5, c.field.w + 23, 149);
      show('OK', c.ok, true, true);
      show('CANCEL', c.cancel, true);
    } else {
      this.labels.get('OK')!.setVisible(false);
      if (this.state !== 'how') this.labels.get('CANCEL')!.setVisible(false);
    }
  }

  // ---------------------------------------------------------------- input

  private tap(x: number, y: number): void {
    if (this.state === 'lan') return; // the LAN lobby's HTML panel takes the taps
    if (this.turn.isShown()) return; // upright: nothing to press until the phone lies sideways
    const l = this.lay;
    if (this.state === 'tap') {
      this.setState('menu');
      return;
    }
    if (this.state === 'menu') {
      if (inside(l.buttons.battle, x, y)) this.setState('side');
      else if (inside(l.buttons.how, x, y)) this.setState('how');
      else if (inside(l.buttons.arena, x, y)) this.openArena();
      else if (inside(l.buttons.lan, x, y)) this.openLan();
    } else if (this.state === 'side') {
      const sl = sideLayout(this.width, this.height, sidesJson.sides);
      const row = sl.rows.find((r) => inside(r.button, x, y));
      if (row) this.startGame(false, row.side as PlayerSide);
      else if (inside(sl.back, x, y)) this.setState('menu');
    } else if (this.state === 'how') {
      const how = howLayout(this.width, this.height);
      if (inside(how.back, x, y)) this.setState('menu');
      else if (inside(how.next, x, y)) this.nextHowPage();
      else if (inside(how.toggle, x, y)) {
        this.howTouch = !this.howTouch;
        this.howPage = 0;
        this.layoutTexts();
        this.redraw();
      }
    } else if (this.state === 'code') {
      const c = this.codeButtons();
      if (inside(c.ok, x, y)) this.submitCode(this.codeBox.value());
      else if (inside(c.cancel, x, y)) this.closeCode();
    }
  }

  private key(e: KeyboardEvent): void {
    if (this.state === 'code' || this.state === 'lan') return; // the code field (or the LAN lobby's name box) takes the keys
    const k = e.key.toLowerCase();
    if (this.state === 'tap') {
      if (k === 'enter' || k === ' ') this.setState('menu');
    } else if (this.state === 'menu') {
      if (k === 'enter' || k === 'b') this.setState('side');
      else if (k === 'h') this.setState('how');
      else if (k === 'a') {
        e.preventDefault(); // the letter must not land in the code field that opens
        this.openArena();
      } else if (k === 'l') this.openLan();
    } else if (this.state === 'side') {
      const hit = sidesJson.sides.find((x, i) => k === String(i + 1) || k === x.label[0]!.toLowerCase());
      if (hit) this.startGame(false, hit.side as PlayerSide);
      else if (k === 'escape' || k === 'backspace') this.setState('menu');
    } else if (this.state === 'how') {
      if (k === 'escape' || k === 'enter' || k === 'backspace') this.setState('menu');
      else if (k === 'n' || k === 'arrowright' || k === ' ') this.nextHowPage();
      else if (k === 't') {
        this.howTouch = !this.howTouch;
        this.howPage = 0;
        this.layoutTexts();
        this.redraw();
      }
    }
  }

  private setState(s: State): void {
    this.state = s;
    this.layoutTexts();
    this.redraw();
  }

  /**
   * E1-4 (your wish 15 Dec): LAN joins the host that served this page (`npm run serve`): it answers /status, then the page
   * opens again as a LAN captain (?join). From the dev server there is no host: a note under the buttons says what to do.
   */
  private openLan(): void {
    fetch('/status', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('no host'))))
      .then(() => {
        window.location.search = '?join';
      })
      .catch(() => {
        this.footer.setText('NO LAN HOST HERE: RUN npm run serve');
        this.time.delayedCall(5000, () => this.footer.setText(`A GAME BY ${ABOUT.author.toUpperCase()}`));
      });
  }

  private openArena(): void {
    if (devUnlocked()) {
      this.startGame(true);
      return;
    }
    this.setState('code');
    this.wrong = 0;
    this.codeNote.setText("ASK AZAP FOR TODAY'S CODE");
    const c = this.codeButtons();
    const z = this.fit.layout.cssZoom;
    const r = this.game.canvas.getBoundingClientRect();
    this.codeBox.show(r.left + c.field.x * z, r.top + c.field.y * z, c.field.w * z, c.field.h * z, (text) => this.submitCode(text), () => this.closeCode());
  }

  private submitCode(text: string): void {
    if (codeMatches(text, dayKey(new Date()))) {
      unlockDev();
      this.codeBox.hide();
      this.startGame(true);
      return;
    }
    this.wrong = 2.5;
    this.codeNote.setText('WRONG CODE').setColor('#ff8a7a');
  }

  private closeCode(): void {
    this.codeBox.hide();
    this.setState('menu');
  }

  private startGame(arena: boolean, side?: PlayerSide): void {
    this.codeBox.hide();
    this.scene.start('Sea', { arena, side });
  }

  // ---------------------------------------------------------------- the moving sea

  update(time: number, delta: number): void {
    const t = time / 1000;
    this.waves.tilePositionX = Math.round(t * 6);
    if (this.lay) {
      const baseY = this.lay.horizonY + 26;
      this.sloop.y = baseY + Math.round(Math.sin(t * 1.3) * 2);
      this.trader.x = Math.round(this.width * 0.8 - (t * 1.5) % 40);
      this.flap += delta / 1000;
      this.gulls.forEach((gl, i) => {
        gl.x = Math.round((((t * (14 + i * 5) + i * 190) % (this.width + 40)) as number) - 20);
        gl.y = Math.round(this.lay.horizonY - 90 + i * 14 + Math.sin(t * 2 + i) * 6);
        gl.setTexture(`titleGull${Math.floor((this.flap * 4 + i) % 2)}`);
      });
    }
    this.tapText.setAlpha(Math.sin(t * 4) > -0.3 ? 1 : 0.25);
    const upright = isPortraitTouch(window.innerWidth, window.innerHeight, this.touch);
    const key = `${upright}|${this.width}|${this.height}`;
    if (key !== this.turnKey) {
      this.turnKey = key;
      this.turn.update(upright, this.width, this.height);
    }
    if (this.wrong > 0) {
      this.wrong -= delta / 1000;
      if (this.wrong <= 0 && this.state === 'code') this.codeNote.setText("ASK AZAP FOR TODAY'S CODE").setColor('#cfe6f7');
    }
  }
}
