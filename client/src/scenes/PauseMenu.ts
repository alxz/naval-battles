import Phaser from 'phaser';
import { onTap } from './tapZone';
import { pauseLayout, pauseThumb } from '../view/pauseLayout';
import { drawLangButton } from './LanguageWindow';
import { lang, tr } from '../view/lang';
import { LANG_BUTTON } from '../view/languageLayout';
import { textStyle } from './text';

/** What the window shows: `head` lines stay, `rows` scroll. Labels: '' hides that button. */
export interface PauseContent {
  head: readonly string[];
  rows: readonly string[];
  touch: boolean;
  textLabel?: string; // the text size (a phone)
  fireLabel?: string; // FIRE: AIMED / SIDE
  clickLabel?: string; // CLICK: CTRL / FIRE
  settingsLabel?: string; // MOB-1: the settings panel (a touch screen; a computer has its own tab)
  captainLabel?: string; // CR-2: the captain's skills (a career)
  rulesLabel?: string; // EASY-1: from the captain's rules to the cabin boy's
  diceLabel?: string; // FUN-1: the dice game of the crew
  language?: boolean; // L10N-1: the button with the two letters of the language, over the column
  endLabel?: string; // CR-0: END GAME, or SAVE + QUIT in a career
}

const DEPTH = 140;
const RAISED_DEPTH = 240;
const COLOURS = [0xffe066, 0xcfe6f7, 0xff9d8a, 0xb8e0b0, 0xe8d5a8, 0xbfe8ff, 0xffd08a, 0xd8c8ff, 0xf0dca0, 0xa8e0c8] as const;

/**
 * The pause window (M3 step 7c): ESC on a computer, the "II" button on a touch screen. LIFE-1 (your note 22 Dec): the statistics on the
 * left scroll (the wheel, a finger, the bar), the buttons stand in a column on the right (view/pauseLayout.ts).
 * The scene stops the simulation while it is open and decides what the buttons do.
 */
export class PauseMenu {
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly blocker: Phaser.GameObjects.Zone; // eats taps on the sea behind the window
  private readonly title: Phaser.GameObjects.Text;
  private readonly head: Phaser.GameObjects.Text;
  private readonly body: Phaser.GameObjects.Text;
  private readonly langText: Phaser.GameObjects.Text;
  private readonly langHit: Phaser.GameObjects.Zone;
  private readonly buttons: { text: Phaser.GameObjects.Text; hit: Phaser.GameObjects.Zone }[] = [];
  private shown = false;
  private raised = false;
  private panelRect: { x: number; y: number; w: number; h: number } | null = null;
  private width = 640;
  private height = 360;
  private content: PauseContent = { head: [], rows: [], touch: false };
  private first = 0; // the first shown row
  private fit = 1;
  private rowH = 12;
  private dragY: number | null = null;

  constructor(scene: Phaser.Scene, onResume: () => void, onSave: () => void, onEnd: () => void, onTextSize: () => void = () => undefined, onFireMode: () => void = () => undefined, onClickMode: () => void = () => undefined, onCaptain: () => void = () => undefined, onSettings: () => void = () => undefined, onDice: () => void = () => undefined, onLanguage: () => void = () => undefined, onRules: () => void = () => undefined) {
    // Above the HUD and the banner; the texts after the plate (see the note about Text after Graphics in RangeRings.ts).
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH);
    this.blocker = scene.add.zone(0, 0, 10, 10).setOrigin(0).setScrollFactor(0).setDepth(DEPTH);
    this.blocker.on('pointerdown', (p: Phaser.Input.Pointer) => (this.dragY = p.y));
    this.title = scene.add.text(0, 0, tr('PAUSED'), textStyle('big', '#ffe066')).setScrollFactor(0).setDepth(DEPTH + 1);
    const lines = (colour: string): Phaser.GameObjects.Text => scene.add.text(0, 0, '', { ...textStyle('main', colour), lineSpacing: 3 }).setScrollFactor(0).setDepth(DEPTH + 1);
    this.head = lines('#ffe9a8');
    this.body = lines('#cfe6f7');
    for (const [label, action] of [
      ['RESUME', onResume],
      ['SAVE LOG', onSave],
      ['END GAME', onEnd],
      ['TEXT: BIG', onTextSize],
      ['FIRE: AIMED', onFireMode],
      ['CLICK: COURSE', onClickMode],
      ['CAPTAIN', onCaptain],
      ['SETTINGS', onSettings],
      ['DICE', onDice],
      ['RULES: CAPTAIN', onRules],
    ] as const) {
      const text = scene.add.text(0, 0, tr(label), textStyle('main', '#1b1b1b')).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH + 2);
      const hit = scene.add.zone(0, 0, 10, 10).setScrollFactor(0).setDepth(DEPTH + 2);
      onTap(scene, hit, () => {
        if (this.shown) action();
      });
      this.buttons.push({ text, hit });
    }
    this.langText = scene.add.text(0, 0, lang().toUpperCase(), textStyle('main', '#ffe066')).setOrigin(0.5).setScrollFactor(0).setDepth(DEPTH + 2);
    this.langHit = scene.add.zone(0, 0, 10, 10).setOrigin(0).setScrollFactor(0).setDepth(DEPTH + 2);
    onTap(scene, this.langHit, () => {
      if (this.shown) onLanguage();
    });
    scene.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (!this.shown || this.dragY === null || !p.isDown) return;
      const steps = Math.trunc((p.y - this.dragY) / this.rowH);
      if (steps === 0) return;
      this.dragY += steps * this.rowH;
      this.scroll(-steps);
    });
    scene.input.on('pointerup', () => (this.dragY = null));
    scene.input.on('wheel', (_p: unknown, _o: unknown, _dx: number, dy: number) => {
      if (this.shown) this.scroll(Math.sign(dy) * 2);
    });
    this.hide();
  }

  /** The window's plate (for the Christmas garland), null while closed. */
  bounds(): { x: number; y: number; w: number; h: number } | null {
    return this.panelRect;
  }

  /** AU2-1a: over a fight's own window (a boarding, a village: depth 200 and more) the pause must still be seen. */
  raise(over: boolean): void {
    if (over === this.raised) return;
    this.raised = over;
    const d = over ? RAISED_DEPTH : DEPTH;
    for (const o of [this.g, this.blocker]) o.setDepth(d);
    for (const o of [this.title, this.head, this.body]) o.setDepth(d + 1);
    for (const b of this.buttons) for (const o of [b.text, b.hit]) o.setDepth(d + 2);
    for (const o of [this.langText, this.langHit]) o.setDepth(d + 2);
  }

  isShown(): boolean {
    return this.shown;
  }

  layout(width: number, height: number): void {
    this.width = width;
    this.height = height;
    if (this.shown) this.draw();
  }

  /** Move the statistics by some rows (down: positive). */
  scroll(rows: number): void {
    const next = Math.max(0, Math.min(this.content.rows.length - this.fit, this.first + rows));
    if (next === this.first) return;
    this.first = next;
    this.draw();
  }

  /** Open the window (or refresh its lines while it is open). */
  show(content: PauseContent): void {
    if (!this.shown) this.first = 0;
    this.content = content;
    this.shown = true;
    this.buttons[0]?.text.setText(tr(content.touch ? 'RESUME' : 'RESUME (ESC)'));
    this.draw();
  }

  hide(): void {
    this.shown = false;
    this.dragY = null;
    this.panelRect = null;
    this.g.clear().setVisible(false);
    this.blocker.disableInteractive();
    for (const o of [this.title, this.head, this.body, this.langText]) o.setVisible(false);
    this.langHit.disableInteractive();
    for (const b of this.buttons) {
      b.text.setVisible(false);
      b.hit.disableInteractive();
    }
  }

  private draw(): void {
    const c = this.content;
    const labels = [undefined, undefined, c.endLabel ?? tr('END GAME'), c.textLabel ?? '', c.fireLabel ?? '', c.clickLabel ?? '', c.captainLabel ?? '', c.settingsLabel ?? '', c.diceLabel ?? '', c.rulesLabel ?? ''];
    const active = this.buttons.filter((b, i) => {
      const label = labels[i];
      if (label) b.text.setText(label);
      const on = label !== '';
      if (!on) {
        b.text.setVisible(false);
        b.hit.disableInteractive();
      }
      return on;
    });
    const longest = Math.max(0, ...c.head.map((t) => t.length), ...c.rows.map((t) => t.length));
    const l = pauseLayout(this.width, this.height, longest * 8, c.head.length, c.rows.length, Math.max(...active.map((b) => Math.round(b.text.width))), active.length, c.touch);
    this.fit = l.rows;
    this.rowH = l.rowH;
    this.first = Math.max(0, Math.min(this.first, c.rows.length - l.rows));
    this.panelRect = l.panel;
    const { x, y, w, h } = l.panel;
    const g = this.g.clear().setVisible(true);
    g.fillStyle(0x000000, 0.45);
    g.fillRect(0, 0, this.width, this.height);
    g.fillStyle(0x0d2233, 0.92);
    g.fillRoundedRect(x, y, w, h, 8);
    g.lineStyle(1, 0xffe066, 0.8);
    g.strokeRoundedRect(x + 0.5, y + 0.5, w - 1, h - 1, 8);
    this.blocker.setPosition(0, 0).setSize(this.width, this.height);
    if (!this.blocker.input?.enabled) this.blocker.setInteractive();
    this.blocker.input?.hitArea.setTo(0, 0, this.width, this.height);
    this.title.setPosition(l.title.x, l.title.y).setVisible(true);
    this.langText.setVisible(!!c.language);
    if (c.language) {
      const r = { x: x + w - 12 - LANG_BUTTON.w, y: y + 6, ...LANG_BUTTON };
      drawLangButton(g, r);
      this.langText.setPosition(r.x + r.w / 2, r.y + r.h / 2 + 1);
      this.langHit.setPosition(r.x, r.y).setSize(r.w, r.h);
      if (!this.langHit.input?.enabled) this.langHit.setInteractive();
      this.langHit.input?.hitArea.setTo(0, 0, r.w, r.h);
    } else this.langHit.disableInteractive();
    // Capitals: the canvas joins a lower-case "fl" into one letter (fluyt), which breaks the columns. A line too long for a small screen is cut.
    const room = Math.floor(l.body.w / 8);
    const text = (lines: readonly string[]): string => lines.map((t) => t.slice(0, room)).join('\n').toUpperCase();
    this.head.setPosition(l.body.x, l.body.y).setText(text(c.head)).setVisible(true);
    this.body.setPosition(l.body.x, l.body.y + c.head.length * l.rowH).setText(text(c.rows.slice(this.first, this.first + l.rows))).setVisible(true);
    if (l.track) {
      const t = pauseThumb(l.track, this.first, l.rows, c.rows.length);
      g.fillStyle(0xffffff, 0.15);
      g.fillRect(l.track.x, l.track.y, l.track.w, l.track.h);
      g.fillStyle(0xffe066, 0.9);
      g.fillRect(t.x, t.y, t.w, t.h);
    }
    active.forEach((b, i) => {
      const r = l.buttons[i]!;
      g.fillStyle(COLOURS[this.buttons.indexOf(b)] ?? 0xffffff, 1);
      g.fillRoundedRect(r.x, r.y, r.w, r.h, 6);
      b.text.setPosition(Math.round(r.x + r.w / 2), Math.round(r.y + r.h / 2) + 1).setVisible(true);
      b.hit.setPosition(r.x + r.w / 2, r.y + r.h / 2).setSize(r.w, r.h);
      if (!b.hit.input?.enabled) b.hit.setInteractive();
      b.hit.input?.hitArea.setTo(0, 0, r.w, r.h);
    });
  }
}
