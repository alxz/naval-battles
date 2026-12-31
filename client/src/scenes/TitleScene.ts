import Phaser from 'phaser';
import { loadSettings, USUAL_VOLUME } from '../view/settings';
import { assetUrl } from '../assets';
import { codeMatches, dayKey } from '../view/arenaCode';
import { devUnlocked, takeHandOff, unlockDev } from '../view/devUnlock';
import { lastBattleWords, loadLast } from '../view/sessionSave';
import sidesJson from '../data/sides.json';
import viewJson from '../data/view.json';
import { howto } from '../view/howto';
import { LANGS, lang, tr } from '../view/lang';
import { LANG_BUTTON } from '../view/languageLayout';
import { KIDS_LABEL, openGuide } from '../view/kidsGuide';
import { kidsUrl } from '../kids';
import { latinKey } from '../view/latinKey';
import { MOTION, SPLASH_LABELS, TITLE_LINES, artSize, patrol, randomSide, scrollWords, splashLayout } from '../view/splash';
import type { SplashLayout } from '../view/splash';
import { howLayout, inside, sideLayout, wrapText } from '../view/titleLayout';
import type { PlayerSide } from '../sim/sides';
import { RULES_HEAD, RULES_LABELS, RULES_ROWS, keepRules, lastRules } from '../view/easyMode';
import type { Rules } from '../view/easyMode';
import { CAREER_INTRO, CAREER_LABELS, careerFileName, CAREER_NOTES, careerPanel, careerStore, careerUnread, careerWords, loadCareer, readCareerFile } from '../view/careerView';
import type { CareerPanel } from '../view/careerView';
import { battleText, keepLasting } from '../view/sessionSave';
import type { SessionSnapshot } from '../view/sessionSave';
import { FilePick } from './FilePick';
import type { Rect } from '../view/titleLayout';
import { VERSION } from '../view/version';
import { CodeBox } from './CodeBox';
import { LanguageWindow, drawLangButton } from './LanguageWindow';
import { ScreenFit } from './ScreenFit';
import { TurnDevice } from './TurnDevice';
import { isPhoneScreen, isPortraitTouch } from '../view/pixelLayout';
import { paint, snap, textStyle } from './text';

/**
 * M4e-1 (D103, D104, D105), new look TS-1: the splash screen of "Cane, Salt & Gunpowder". A sunset sea; on the left a WANTED scroll
 * with the pirate captain, on the right a royal PATENT scroll with the naval officer; a three-quarter black ship in the waves;
 * the black-neon Flying Dutchman patrolling the horizon (she turns round at the scrolls); the big name; at the bottom the buttons
 * SOLO / LAN / ARENA / HOW. SOLO opens the side pop-up (PIRATE / NAVY / RENEGADE / RANDOM).
 * On a touch screen the first thing is TAP TO SET SAIL: that tap also unlocks the sound on an iPhone.
 * ARENA asks for the code of the day (view/arenaCode.ts) in every build; the right code also opens the gear until the page is reloaded.
 * The pictures are made by tools/make_title.py (public/assets/title/); the words are live pixel-font text; the layout is view/splash.ts.
 */
type State = 'career' | 'rules' | 'tap' | 'menu' | 'how' | 'code' | 'side' | 'lan' | 'lang';

const BTN_FILL = 0x10243c;
const BTN_EDGE = 0xcfe6f7;
const BAND = 0x0b1c2a;
const GOLD = '#ffe066';
const INK = { pirate: '#2a1a10', officer: '#1e2e6a' } as const;
const SIDE_KEYS = sidesJson.sides.filter((x) => x.side !== 'random').map((x) => x.side as PlayerSide);
/** The four sides in the language of the player. */
const SIDES = sidesJson.sides.map((x) => ({ ...x, label: tr(x.label), text: tr(x.text) }));

const TITLE_SOUNDS = ['title-wave', 'wave-back', 'wave-splash', 'wave-lap', 'wave-surf', 'ship-bell'] as const;
type TitleSound = (typeof TITLE_SOUNDS)[number];
// your wish 22 Dec: half as loud as before
const WAVE_VOLUME = 0.25;
const BELL_VOLUME = 0.175;
const LAN_BELL_MS = 900; // JOB-1: LAN opens a new page: wait for the bell

export class TitleScene extends Phaser.Scene {
  private fit!: ScreenFit;
  private state: State = 'menu';
  private bg!: Phaser.GameObjects.Graphics; // the colour above and below the picture
  private ui!: Phaser.GameObjects.Graphics;
  private bgImage!: Phaser.GameObjects.Image;
  private ship!: Phaser.GameObjects.Sprite;
  private ghost!: Phaser.GameObjects.Sprite;
  private scrolls: Phaser.GameObjects.Image[] = [];
  private scrollTexts: { text: Phaser.GameObjects.Text; kind: 'pirate' | 'officer'; index: number }[] = [];
  private spl!: SplashLayout;
  private phone = false;
  private t0 = 0;
  private titleTexts: Phaser.GameObjects.Text[] = [];
  private labels = new Map<string, Phaser.GameObjects.Text>();
  private tapText!: Phaser.GameObjects.Text;
  private footer!: Phaser.GameObjects.Text; // a hint line (NO LAN HOST HERE)
  private version!: Phaser.GameObjects.Text;
  private howText!: Phaser.GameObjects.Text;
  private sideHead!: Phaser.GameObjects.Text; // M4c-1: the side pop-up
  private sideTexts: Phaser.GameObjects.Text[] = [];
  private codeHead!: Phaser.GameObjects.Text;
  private codeNote!: Phaser.GameObjects.Text;
  private codeBox!: CodeBox;
  private langText!: Phaser.GameObjects.Text; // L10N-1
  private langWindow!: LanguageWindow;
  private touch = false;
  private turn!: TurnDevice; // M4e-5c (your test 6 Dec): the splash also asks to turn an upright phone, over everything
  private turnKey = '';
  private howTouch = false;
  private howPage = 0; // E1-4b: the help has pages
  private lastWords = ''; // VB-1f: what CONTINUE goes on with ('' = nothing kept)
  private contTitle!: Phaser.GameObjects.Text;
  private contLine!: Phaser.GameObjects.Text;
  private careerHead!: Phaser.GameObjects.Text; // CR-0: the panel of the career
  private careerText!: Phaser.GameObjects.Text;
  private careerSure = false; // NEW CAREER pressed once while an old one is kept
  private careerNote = '';
  private rulesHead!: Phaser.GameObjects.Text; // EASY-1: cabin boy or captain, asked before a new game
  private rulesTexts: Phaser.GameObjects.Text[] = [];
  private pending: { side?: PlayerSide; career?: 'new' } = {}; // the game that begins with the answer
  private kept: SessionSnapshot | null = null; // the career in this browser
  private filePick!: FilePick;
  private wrong = 0; // seconds a WRONG CODE note stays
  private width = 640;
  private height = 400;

  private lanBackdrop = false; // MP-7: the LAN lobby's backdrop: the sunset sea and the ships, no title lines, no buttons, no input

  constructor() {
    super('Title');
  }

  init(data?: { lan?: boolean }): void {
    this.lanBackdrop = data?.lan === true;
  }

  preload(): void {
    // TS-1: the pictures of this screen (a phone or a computer set). A thin bar shows the loading.
    const touch = this.sys.game.device.input.touch;
    this.phone = isPhoneScreen(window.innerWidth, window.innerHeight, touch, viewJson.phoneMaxShortSide);
    const key = this.phone ? 'phone' : 'pc';
    const a = artSize(this.phone);
    const url = (name: string): string => assetUrl(`assets/title/${name}-${key}.png`);
    const bar = this.add.graphics().setDepth(100);
    const w = this.scale.width;
    const h = this.scale.height;
    const bw = Math.min(200, w - 40);
    this.load.on('progress', (v: number) => {
      bar.clear();
      bar.fillStyle(BAND, 1).fillRect(Math.round((w - bw) / 2) - 3, Math.round(h / 2) - 5, bw + 6, 10);
      bar.fillStyle(0xffe066, 1).fillRect(Math.round((w - bw) / 2), Math.round(h / 2) - 2, Math.round(bw * v), 4);
    });
    this.load.once('complete', () => bar.destroy());
    for (const name of TITLE_SOUNDS) if (!this.cache.audio.exists(name)) this.load.audio(name, assetUrl(`assets/sounds/${name}.wav`)); // JOB-1
    const need = (k: string): boolean => !this.textures.exists(k);
    if (need(`tsBg-${key}`)) this.load.image(`tsBg-${key}`, url('bg'));
    if (need(`tsShip-${key}`)) this.load.spritesheet(`tsShip-${key}`, url('ship'), { frameWidth: a.ship.frameW, frameHeight: a.ship.frameH });
    if (need(`tsGhostL-${key}`)) this.load.spritesheet(`tsGhostL-${key}`, url('ghost-left'), { frameWidth: a.ghost.frameW, frameHeight: a.ghost.frameH });
    if (need(`tsGhostR-${key}`)) this.load.spritesheet(`tsGhostR-${key}`, url('ghost-right'), { frameWidth: a.ghost.frameW, frameHeight: a.ghost.frameH });
    if (need(`tsScrollP-${key}`)) this.load.image(`tsScrollP-${key}`, url('scroll-pirate'));
    if (need(`tsScrollO-${key}`)) this.load.image(`tsScrollO-${key}`, url('scroll-officer'));
  }

  create(): void {
    this.titleTexts = [];
    this.sideTexts = [];
    this.rulesTexts = [];
    this.scrolls = [];
    this.scrollTexts = [];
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
    const key = this.phone ? 'phone' : 'pc';
    this.bg = this.add.graphics().setDepth(0);
    this.bgImage = this.add.image(0, 0, `tsBg-${key}`).setOrigin(0, 0).setDepth(0.5);
    this.ghost = this.add.sprite(0, 0, `tsGhostL-${key}`, 0).setOrigin(0.5, 0).setDepth(1);
    this.ship = this.add.sprite(0, 0, `tsShip-${key}`, 0).setOrigin(0.5, 0).setDepth(3);
    this.scrolls.push(this.add.image(0, 0, `tsScrollP-${key}`).setOrigin(0, 0).setDepth(5), this.add.image(0, 0, `tsScrollO-${key}`).setOrigin(0, 0).setDepth(5));
    for (const kind of ['pirate', 'officer'] as const) {
      scrollWords(kind, this.phone).forEach((w, index) => {
        const t = this.add.text(0, 0, w.text, textStyle(w.size === 16 ? 'big' : w.narrow ? 'small' : 'main', INK[kind])).setOrigin(0.5, 0).setDepth(6);
        this.scrollTexts.push({ text: t, kind, index });
      });
    }
    this.ui = this.add.graphics().setDepth(10);
    const text = (kind: 'main' | 'big' | 'huge', colour: string, depth = 12): Phaser.GameObjects.Text => this.add.text(0, 0, '', textStyle(kind, colour)).setDepth(depth);
    // Two title lines, each with a dark copy below it (the shadow).
    for (let i = 0; i < 4; i++) this.titleTexts.push(text('huge', i < 2 ? '#2a1008' : GOLD, i < 2 ? 11 : 12).setOrigin(0.5, 0));
    for (const k of [...Object.values(SPLASH_LABELS), 'BACK', 'NEXT', 'TOUCH|controls', 'KEYS|controls', 'OK|button', 'CANCEL', ...Object.values(CAREER_LABELS), ...RULES_LABELS, ...sidesJson.sides.map((x) => x.label)]) this.labels.set(k, text('main', '#ffffff').setOrigin(0.5, 0.5).setText(tr(k)).setVisible(false));
    this.langText = text('main', GOLD).setOrigin(0.5, 0.5).setText(lang().toUpperCase()).setVisible(false);
    this.langWindow = new LanguageWindow(this, '', () => true, () => this.setState('menu'));
    this.tapText = text('big', GOLD).setOrigin(0.5, 0.5).setText(tr('TAP TO SET SAIL'));
    this.footer = text('main', GOLD).setOrigin(0.5, 0);
    this.version = text('main', '#8fb0cc').setOrigin(1, 0).setText(`V ${VERSION}`);
    this.howText = text('main', '#ffffff');
    const last = this.lanBackdrop ? null : loadLast();
    this.lastWords = last ? lastBattleWords(last) : '';
    this.contTitle = text('main', '#ffffff').setOrigin(0.5, 0).setText(tr('CONTINUE YOUR BATTLE')).setVisible(false);
    this.contLine = this.add.text(0, 0, this.lastWords, textStyle('small', '#d8ffd8')).setDepth(12).setOrigin(0.5, 0).setVisible(false);
    this.sideHead = text('big', GOLD).setOrigin(0.5, 0).setText(tr(sidesJson.header)).setVisible(false);
    for (let i = 0; i < sidesJson.sides.length; i++) this.sideTexts.push(text('main', '#cfe6f7').setVisible(false));
    this.rulesHead = text('big', GOLD).setOrigin(0.5, 0).setText(tr(RULES_HEAD)).setVisible(false);
    for (let i = 0; i < RULES_ROWS.length; i++) this.rulesTexts.push(text('main', '#cfe6f7').setVisible(false));
    this.careerHead = text('big', GOLD).setOrigin(0.5, 0).setText(tr('CAREER')).setVisible(false);
    this.careerText = text('main', '#cfe6f7').setOrigin(0.5, 0).setAlign('center').setLineSpacing(3).setVisible(false);
    this.careerSure = false;
    this.careerNote = '';
    this.filePick = new FilePick((t) => this.careerFile(t));
    this.codeHead = text('big', GOLD).setOrigin(0.5, 0).setText(tr('ARENA CODE'));
    this.codeNote = text('main', '#cfe6f7').setOrigin(0.5, 0);
    this.codeBox = new CodeBox();
    this.turn = new TurnDevice(this);
    this.t0 = this.time.now / 1000;

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.tap(p.x, p.y));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.release(p));
    const kb = this.input.keyboard;
    kb?.on('keydown', (e: KeyboardEvent) => this.key(e));
    this.events.once('shutdown', () => {
      this.codeBox.destroy();
      this.filePick.destroy();
      this.fit.dispose();
    });
    this.fit = new ScreenFit(this, (l) => this.layoutAll(l.width, l.height));
    this.fit.apply();
    if (wantArena) this.openArena(); // MP-12b: straight to the arena (the code box if this tab is not unlocked)
  }

  // ---------------------------------------------------------------- layout

  private layoutAll(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.spl = splashLayout(width, height, this.fit.isPhone);
    const l = this.spl;
    // The colour above and below the picture (a tall window), and the picture itself.
    const g = this.bg.clear();
    g.fillStyle(Phaser.Display.Color.HexStringToColor(l.art.top).color, 1).fillRect(0, 0, width, Math.max(0, l.bg.y) + 1);
    g.fillStyle(Phaser.Display.Color.HexStringToColor(l.art.bottom).color, 1).fillRect(0, l.bg.y + l.art.bgH - 1, width, Math.max(0, height - (l.bg.y + l.art.bgH)) + 2);
    this.bgImage.setPosition(l.bg.x, l.bg.y);
    this.ship.setPosition(l.shipX, l.shipY);
    this.scrolls[0]!.setPosition(l.scrollL.x, l.scrollL.y);
    this.scrolls[1]!.setPosition(l.scrollR.x, l.scrollR.y);
    this.layoutTexts();
    this.redraw();
    this.langWindow.layout();
  }

  /** The two questions of a new game: whose side, and (EASY-1) by whose rules. */
  private questions(): { state: State; head: Phaser.GameObjects.Text; texts: Phaser.GameObjects.Text[]; items: { side: string; label: string; text: string }[]; labels: readonly string[]; gold: string }[] {
    return [
      { state: 'side', head: this.sideHead, texts: this.sideTexts, items: SIDES, labels: sidesJson.sides.map((x) => x.label), gold: 'pirate' },
      { state: 'rules', head: this.rulesHead, texts: this.rulesTexts, items: RULES_ROWS, labels: RULES_LABELS, gold: lastRules() },
    ];
  }

  private layoutTexts(): void {
    const l = this.spl;
    const c = Math.round(this.width / 2);
    const shadow = l.titleSize >= 32 ? 3 : 2;
    for (let i = 0; i < 4; i++) {
      const t = this.titleTexts[i]!;
      t.setStyle({ ...textStyle('huge', i < 2 ? '#2a1008' : GOLD), fontSize: `${l.titleSize}px` });
      paint(t, TITLE_LINES[i % 2]!).setPosition(c, l.titleY + (i % 2) * l.titlePitch + (i < 2 ? shadow : 0));
    }
    for (const st of this.scrollTexts) {
      const rect = st.kind === 'pirate' ? l.scrollL : l.scrollR;
      const w = scrollWords(st.kind, this.fit.isPhone)[st.index]!;
      st.text.setPosition(rect.x + w.x, rect.y + w.y);
    }
    this.tapText.setPosition(c, l.tapY);
    if (this.lanBackdrop) this.game.events.emit('lan-title-bottom', Math.min(0.5, (l.titleBottom + 6) / this.height)); // the lobby panel stands below the name
    snap(this.footer, c, l.band.y - 14);
    this.version.setPosition(this.width - 6, l.versionY);
    const how = howLayout(this.width, this.height);
    const pages = this.howTouch ? howto().touch : howto().pc;
    this.howPage = Math.min(this.howPage, pages.length - 1);
    const lines = pages[this.howPage]!.concat([''], wrapText(howto().goal, how.maxChars));
    this.howText.setText(lines.join('\n')).setLineSpacing(2).setPosition(how.textX, how.textY);
    for (const q of this.questions()) {
      const sl = sideLayout(this.width, this.height, q.items);
      const roomy = c + q.head.text.length * 8 + 4 <= sl.back.x || sl.back.y > sl.headY + 16; // a small phone: BACK stands beside a long header
      q.head.setFontSize(roomy ? 16 : 8).setPosition(roomy ? c : Math.round(sl.back.x / 2), sl.headY + (roomy ? 0 : 4));
      sl.rows.forEach((r, i) => q.texts[i]!.setText(r.lines.join('\n')).setLineSpacing(2).setPosition(r.textX, r.textY));
    }
    this.codeHead.setPosition(c, Math.round(this.height / 2) - 44);
    this.codeNote.setPosition(c, Math.round(this.height / 2) + 20);
  }

  /** E1-4b: the next page of the help (after the last, the first). */
  private nextHowPage(): void {
    const pages = this.howTouch ? howto().touch : howto().pc;
    this.sfx('wave-lap');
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
    const l = this.spl;
    const show = (k: string, rect: Rect, on: boolean, gold = false): void => {
      const t = this.labels.get(k)!;
      t.setVisible(on);
      if (!on) return;
      g.fillStyle(BTN_FILL, 1).fillRect(rect.x, rect.y, rect.w, rect.h);
      g.lineStyle(2, gold ? 0xffe066 : BTN_EDGE, 1).strokeRect(rect.x + 1, rect.y + 1, rect.w - 2, rect.h - 2);
      t.setPosition(rect.x + Math.round(rect.w / 2), rect.y + Math.round(rect.h / 2) + 1);
      paint(t, t.text, gold ? GOLD : '#ffffff');
    };
    const front = this.state === 'tap' || this.state === 'menu';
    const named = front || this.state === 'lan' || this.state === 'lang'; // MP-8: the LAN lobby shows the name of the game too, as on the Solo splash
    for (const t of this.titleTexts) t.setVisible(named);
    const over = named || this.state === 'side' || this.state === 'rules';
    for (const sc of this.scrolls) sc.setVisible(over);
    for (const st of this.scrollTexts) st.text.setVisible(over);
    this.footer.setVisible(front && this.footer.text !== '');
    this.version.setVisible(front || this.state === 'lan');
    this.tapText.setVisible(this.state === 'tap');
    this.howText.setVisible(this.state === 'how');
    this.codeHead.setVisible(this.state === 'code');
    this.codeNote.setVisible(this.state === 'code');
    if (front) {
      g.fillStyle(BAND, 1).fillRect(l.band.x, l.band.y, l.band.w, l.band.h);
      g.fillStyle(BTN_EDGE, 0.6).fillRect(l.band.x, l.band.y, l.band.w, 1);
    }
    show('SOLO', l.buttons.solo, this.state === 'menu', this.lastWords === '');
    const cont = this.state === 'menu' && this.lastWords !== '';
    this.contTitle.setVisible(cont);
    this.contLine.setVisible(cont);
    if (cont) {
      const r = this.continueRect();
      g.fillStyle(0x2f8a45, 1).fillRect(r.x, r.y, r.w, r.h);
      g.lineStyle(2, 0xffe066, 1).strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
      this.contTitle.setPosition(Math.round(r.x + r.w / 2), r.y + 6);
      this.contLine.setPosition(Math.round(r.x + r.w / 2), r.y + 20);
    }
    show('CAREER', l.buttons.career, this.state === 'menu', true);
    show('HOW', l.buttons.how, this.state === 'menu');
    show(KIDS_LABEL, l.buttons.kids, this.state === 'menu');
    show('ARENA', l.buttons.arena, this.state === 'menu');
    show('LAN', l.buttons.lan, this.state === 'menu');
    this.langText.setVisible(this.state === 'menu').setPosition(l.lang.x + LANG_BUTTON.w / 2, l.lang.y + LANG_BUTTON.h / 2 + 1);
    if (this.state === 'menu') drawLangButton(g, l.lang);
    const how = howLayout(this.width, this.height);
    if (this.state === 'how') {
      g.fillStyle(0x08162a, 0.85).fillRect(how.panel.x, how.panel.y, how.panel.w, how.panel.h);
      g.lineStyle(1, BTN_EDGE, 0.8).strokeRect(how.panel.x + 0.5, how.panel.y + 0.5, how.panel.w - 1, how.panel.h - 1);
    }
    this.drawCareer(g, show);
    const asked = this.questions().find((q) => q.state === this.state);
    const sl = sideLayout(this.width, this.height, asked?.items ?? SIDES);
    if (asked) {
      // TS-1: SOLO opens a pop-up over the scene: the picture dims, a dark panel holds the four sides.
      g.fillStyle(0x000000, 0.45).fillRect(0, 0, this.width, this.height);
      const left = sl.rows[0]!.button.x - 12;
      const right = Math.max(...sl.rows.map((r) => r.textX + Math.max(...r.lines.map((x) => x.length)) * 8)) + 12;
      const top = Math.max(0, sl.headY - 10);
      const bottom = Math.max(sl.back.y + sl.back.h, ...sl.rows.map((r) => Math.max(r.button.y + r.button.h, r.textY + r.lines.length * 11))) + 10;
      g.fillStyle(0x08162a, 0.94).fillRect(left, top, right - left, bottom - top);
      g.lineStyle(1, BTN_EDGE, 0.8).strokeRect(left + 0.5, top + 0.5, right - left - 1, bottom - top - 1);
    }
    show('BACK', asked ? sl.back : how.back, this.state === 'how' || !!asked);
    show('NEXT', how.next, this.state === 'how');
    show('TOUCH|controls', how.toggle, this.state === 'how' && !this.howTouch);
    show('KEYS|controls', how.toggle, this.state === 'how' && this.howTouch);
    for (const q of this.questions()) {
      const on = q === asked || q.state === this.state;
      q.head.setVisible(on);
      q.items.forEach((it, i) => {
        q.texts[i]!.setVisible(on);
        show(q.labels[i]!, on ? sl.rows[i]!.button : how.back, on, it.side === q.gold);
      });
    }
    if (this.state === 'code') {
      const c = this.codeButtons();
      g.fillStyle(0x08162a, 0.9).fillRect(c.field.x - 12, c.field.y - 54, c.field.w + 24, 150);
      g.lineStyle(1, BTN_EDGE, 0.8).strokeRect(c.field.x - 11.5, c.field.y - 53.5, c.field.w + 23, 149);
      show('OK|button', c.ok, true, true);
      show('CANCEL', c.cancel, true);
    } else {
      this.labels.get('OK|button')!.setVisible(false);
      if (this.state !== 'how') this.labels.get('CANCEL')!.setVisible(false);
    }
  }

  // ---------------------------------------------------------------- the career (CR-0)

  private careerLines(): string[] {
    const kept = this.kept;
    const room = Math.floor((Math.min(this.width - 12, 500) - 8) / 8); // the plate of careerPanel()
    return [...(kept ? careerWords(kept) : CAREER_INTRO.map((l) => tr(l))), ...(this.careerNote ? [this.careerNote] : [])].flatMap((l) => wrapText(l, room));
  }

  private careerRects(): CareerPanel {
    return careerPanel(this.width, this.height, this.careerLines().length, this.kept !== null, this.careerSure);
  }

  private drawCareer(g: Phaser.GameObjects.Graphics, show: (k: string, rect: Rect, on: boolean, gold?: boolean) => void): void {
    const on = this.state === 'career';
    this.careerHead.setVisible(on);
    this.careerText.setVisible(on);
    if (!on) {
      for (const k of Object.values(CAREER_LABELS)) this.labels.get(k)!.setVisible(false);
      this.filePick.hide();
      return;
    }
    const p = this.careerRects();
    const kept = this.kept !== null;
    g.fillStyle(0x000000, 0.45).fillRect(0, 0, this.width, this.height);
    g.fillStyle(0x08162a, 0.94).fillRect(p.plate.x, p.plate.y, p.plate.w, p.plate.h);
    g.lineStyle(1, 0xffe066, 0.9).strokeRect(p.plate.x + 0.5, p.plate.y + 0.5, p.plate.w - 1, p.plate.h - 1);
    const c = Math.round(this.width / 2);
    this.careerHead.setPosition(c, p.headY);
    this.careerText.setText(this.careerLines().join('\n')).setPosition(c, p.textY);
    show(CAREER_LABELS.go, p.go, kept, true);
    show(CAREER_LABELS.fresh, p.fresh, !this.careerSure, !kept);
    show(CAREER_LABELS.sure, p.fresh, this.careerSure, true);
    show(CAREER_LABELS.save, p.save, kept);
    show(CAREER_LABELS.load, p.load, true);
    show(CAREER_LABELS.back, p.back, true);
    const z = this.fit.layout.cssZoom;
    const r = this.game.canvas.getBoundingClientRect();
    this.filePick.show(r.left + p.load.x * z, r.top + p.load.y * z, p.load.w * z, p.load.h * z);
  }

  private tapCareer(x: number, y: number): void {
    const p = this.careerRects();
    if (inside(p.go, x, y)) this.sailCareer('go');
    else if (inside(p.fresh, x, y)) this.newCareer();
    else if (inside(p.save, x, y)) this.saveCareerFile();
    else if (inside(p.back, x, y)) this.closeCareer();
  }

  private closeCareer(): void {
    this.careerSure = false;
    this.careerNote = '';
    this.setState('menu');
  }

  /** NEW CAREER; an old one is lost only after a second press. */
  private newCareer(): void {
    if ((this.kept || careerUnread()) && !this.careerSure) {
      this.careerSure = true;
      this.redraw();
      return;
    }
    this.ask({ career: 'new' });
  }

  private sailCareer(career: 'new' | 'go', easy = false): void {
    this.sfx('ship-bell');
    this.scene.start('Sea', { career, easy });
  }

  /** EASY-1: the last question of a new game. */
  private ask(game: { side?: PlayerSide; career?: 'new' }): void {
    this.pending = game;
    this.setState('rules');
  }

  private begin(rules: Rules): void {
    keepRules(rules);
    if (this.pending.career) this.sailCareer('new', rules === 'easy');
    else this.startGame(false, this.pending.side, false, rules === 'easy');
  }

  private unask(): void {
    this.careerSure = false;
    this.setState(this.pending.career ? 'career' : 'side');
  }

  private saveCareerFile(): void {
    const text = careerStore()?.getItem('');
    if (!text) return;
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = careerFileName();
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    this.careerNote = tr('SAVED: {0}', careerFileName().toUpperCase());
    this.redraw();
  }

  private careerFile(text: string): void {
    const s = readCareerFile(text);
    const ok = s !== null && keepLasting(battleText(s), careerStore);
    if (ok) this.kept = s;
    this.careerNote = tr(ok ? CAREER_NOTES.loaded : s ? CAREER_NOTES.noRoom : CAREER_NOTES.noCareer);
    this.careerSure = false;
    this.redraw();
  }

  // ---------------------------------------------------------------- input

  /** JOB-1 (your wish 22 Dec): a wave at every choice (each button its own), the ship's bell at the last one. Before the first tap the browser keeps sound off: nothing is played then. */
  private sfx(name: TitleSound): void {
    if (this.lanBackdrop || this.sound.locked || !this.cache.audio.exists(name)) return;
    const kept = loadSettings().panel; // SET-1: silence stays silence, and your volume counts here too
    if (kept.sound === false) return;
    this.sound.play(name, { volume: Math.min(1, ((name === 'ship-bell' ? BELL_VOLUME : WAVE_VOLUME) * (kept.volume ?? USUAL_VOLUME)) / USUAL_VOLUME) });
  }

  private tap(x: number, y: number): void {
    if (this.state === 'lan' || this.state === 'lang') return; // the window of the languages has zones of its own; the LAN lobby's HTML panel takes the taps
    if (this.turn.isShown()) return; // upright: nothing to press until the phone lies sideways
    const l = this.spl;
    if (this.state === 'tap') {
      this.setState('menu');
      return;
    }
    if (this.state === 'menu') {
      if (this.lastWords !== '' && inside(this.continueRect(), x, y)) this.startGame(false, undefined, true);
      else if (inside(l.lang, x, y)) this.setState('lang');
      else if (inside(l.buttons.career, x, y)) this.setState('career');
      else if (inside(l.buttons.solo, x, y)) this.setState('side');
      else if (inside(l.buttons.how, x, y)) this.setState('how');
      else if (inside(l.buttons.arena, x, y)) this.openArena();
      else if (inside(l.buttons.lan, x, y)) this.openLan();
    } else if (this.state === 'career') this.tapCareer(x, y);
    else if (this.state === 'side') {
      const sl = sideLayout(this.width, this.height, SIDES);
      const row = sl.rows.find((r) => inside(r.button, x, y));
      if (row) this.ask({ side: row.side === 'random' ? randomSide(SIDE_KEYS, Math.random()) : (row.side as PlayerSide) });
      else if (inside(sl.back, x, y)) this.setState('menu');
    } else if (this.state === 'rules') {
      const sl = sideLayout(this.width, this.height, RULES_ROWS);
      const row = sl.rows.find((r) => inside(r.button, x, y));
      if (row) this.begin(row.side as Rules);
      else if (inside(sl.back, x, y)) this.unask();
    } else if (this.state === 'how') {
      const how = howLayout(this.width, this.height);
      if (inside(how.back, x, y)) this.setState('menu');
      else if (inside(how.next, x, y)) this.nextHowPage();
      else if (inside(how.toggle, x, y)) {
        this.sfx('wave-lap');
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

  /**
   * KID-1: the guide opens when the finger or the button goes UP: a phone lets a page open a new tab only then, not at the touch.
   * The press must have begun on the button too.
   */
  private release(p: Phaser.Input.Pointer): void {
    if (this.state !== 'menu' || this.turn.isShown()) return;
    const r = this.spl.buttons.kids;
    if (!inside(r, p.x, p.y) || !inside(r, p.downX, p.downY)) return;
    if (this.lastWords !== '' && inside(this.continueRect(), p.x, p.y)) return;
    this.sfx('wave-splash');
    openGuide(window, kidsUrl());
  }

  private key(e: KeyboardEvent): void {
    if (this.state === 'code' || this.state === 'lan') return; // the code field (or the LAN lobby's name box) takes the keys
    const k = latinKey(e);
    if (this.state === 'tap') {
      if (k === 'enter' || k === ' ') this.setState('menu');
    } else if (this.state === 'menu') {
      if (this.lastWords !== '' && (k === 'enter' || k === 'c')) this.startGame(false, undefined, true);
      else if (k === 'enter' || k === 'b' || k === 's') this.setState('side');
      else if (k === 'r') this.setState('career');
      else if (k === 'h') this.setState('how');
      else if (k === 'a') {
        e.preventDefault(); // the letter must not land in the code field that opens
        this.openArena();
      } else if (k === 'l') this.openLan();
    } else if (this.state === 'career') {
      if (k === 'escape' || k === 'backspace') this.closeCareer();
      else if (k === 'enter' && this.kept) this.sailCareer('go');
      else if (k === 'enter' || k === 'n') this.newCareer();
    } else if (this.state === 'side') {
      // RANDOM is the 4th row: key 4 or X (R stays RENEGADE).
      const hit = sidesJson.sides.find((x, i) => k === String(i + 1) || (x.side === 'random' ? k === 'x' : k === x.label[0]!.toLowerCase()));
      if (hit) this.ask({ side: hit.side === 'random' ? randomSide(SIDE_KEYS, Math.random()) : (hit.side as PlayerSide) });
      else if (k === 'escape' || k === 'backspace') this.setState('menu');
    } else if (this.state === 'rules') {
      if (k === '1' || k === '2') this.begin(RULES_ROWS[Number(k) - 1]!.side);
      else if (k === 'enter') this.begin(lastRules());
      else if (k === 'escape' || k === 'backspace') this.unask();
    } else if (this.state === 'lang') {
      const l = LANGS[Number(k) - 1];
      if (l) this.langWindow.choose(l);
      if (k === 'escape' || k === 'backspace' || !this.langWindow.isOpen()) this.setState('menu');
    } else if (this.state === 'how') {
      if (k === 'escape' || k === 'enter' || k === 'backspace') this.setState('menu');
      else if (k === 'n' || k === 'arrowright' || k === ' ') this.nextHowPage();
      else if (k === 't') {
        this.sfx('wave-lap');
        this.howTouch = !this.howTouch;
        this.howPage = 0;
        this.layoutTexts();
        this.redraw();
      }
    }
  }

  private setState(s: State): void {
    // the way back draws the water back; HOW TO PLAY splashes; the arena's code rolls in like surf
    this.sfx(s === 'how' ? 'wave-splash' : s === 'code' ? 'wave-surf' : s === 'menu' && this.state !== 'tap' ? 'wave-back' : 'title-wave');
    this.state = s;
    if (s === 'lang') this.langWindow.show();
    else this.langWindow.hide();
    if (s === 'career') {
      this.kept = loadCareer();
      if (!this.kept && careerUnread()) this.careerNote = tr(CAREER_NOTES.unread);
    }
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
        this.sfx('ship-bell');
        this.time.delayedCall(this.sound.locked ? 0 : LAN_BELL_MS, () => (window.location.search = '?join')); // the page loads anew: the bell rings first
      })
      .catch(() => {
        this.footer.setText(tr('NO LAN HOST HERE: RUN {0}', 'npm run serve')).setVisible(true);
        this.time.delayedCall(5000, () => this.footer.setText('').setVisible(false));
      });
  }

  private openArena(): void {
    if (devUnlocked()) {
      this.startGame(true);
      return;
    }
    this.setState('code');
    this.wrong = 0;
    this.codeNote.setText(tr("ASK AZAP FOR TODAY'S CODE"));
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
    this.codeNote.setText(tr('WRONG CODE')).setColor('#ff8a7a');
  }

  private closeCode(): void {
    this.codeBox.hide();
    this.setState('menu');
  }

  private startGame(arena: boolean, side?: PlayerSide, resume = false, easy = false): void {
    this.codeBox.hide();
    this.sfx('ship-bell');
    this.scene.start('Sea', { arena, side, resume, easy });
  }

  /** VB-1f: the plate CONTINUE over the buttons, when a Solo battle is kept in this browser. */
  private continueRect(): Rect {
    const l = this.spl;
    const w = Math.max(170, Math.min(250, l.scrollR.x - (l.scrollL.x + l.scrollL.w) - 12));
    return { x: Math.round((this.width - w) / 2), y: l.band.y - 40, w, h: 34 };
  }

  // ---------------------------------------------------------------- the moving sea

  update(time: number, delta: number): void {
    const t = time / 1000;
    if (this.spl) {
      const l = this.spl;
      const frame = Math.floor(t * MOTION.fps) % l.art.ship.frames;
      this.ship.setFrame(frame);
      // The Flying Dutchman patrols between the two scrolls, slowly; at each end she turns round.
      const p = patrol(t - this.t0, l.ghostLane.min, l.ghostLane.max, MOTION.ghostSpeed, MOTION.ghostTurnS);
      const key = `${p.facing === 'left' ? 'tsGhostL' : 'tsGhostR'}-${l.key}`;
      if (this.ghost.texture.key !== key) this.ghost.setTexture(key);
      this.ghost.setFrame((frame + 3) % l.art.ghost.frames).setPosition(p.x, l.ghostY).setScale(Math.max(0.04, p.squash), 1);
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
      if (this.wrong <= 0 && this.state === 'code') this.codeNote.setText(tr("ASK AZAP FOR TODAY'S CODE")).setColor('#cfe6f7');
    }
  }
}
