import type Phaser from 'phaser';
import { LANGS, LANG_NAMES, keepLang, lang, tr } from '../view/lang';
import type { Lang } from '../view/lang';
import { languageLayout } from '../view/languageLayout';
import { onTap } from './tapZone';
import { textStyle } from './text';

const DEPTH = 300; // over the pause window, also where that stands over a fight

/** The button with the two letters of the language: the same look on the title screen and in the pause window. */
export function drawLangButton(g: Phaser.GameObjects.Graphics, r: { x: number; y: number; w: number; h: number }): void {
  g.fillStyle(0x10243c, 1).fillRect(r.x, r.y, r.w, r.h);
  g.lineStyle(2, 0xffe066, 1).strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
}

/**
 * L10N-1: ENGLISH, РУССКИЙ, FRANÇAIS. Another language loads the page again (view/lang.ts says why); `ready` is asked just before it: false = the battle
 * could not be kept, so nothing is loaded and the window says so.
 */
export class LanguageWindow {
  private readonly scene: Phaser.Scene;
  private readonly ready: () => boolean;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly blocker: Phaser.GameObjects.Zone;
  private readonly head: Phaser.GameObjects.Text;
  private readonly note: Phaser.GameObjects.Text;
  private readonly words: Phaser.GameObjects.Text[];
  private readonly zones: Phaser.GameObjects.Zone[];
  private readonly usualNote: string;
  private shown = false;

  constructor(scene: Phaser.Scene, usualNote: string, ready: () => boolean, onClose: () => void = () => undefined) {
    this.scene = scene;
    this.ready = ready;
    this.usualNote = usualNote;
    this.g = scene.add.graphics().setScrollFactor(0).setDepth(DEPTH).setVisible(false);
    this.blocker = scene.add.zone(0, 0, 10, 10).setOrigin(0).setScrollFactor(0).setDepth(DEPTH);
    onTap(scene, this.blocker, () => {
      this.hide(); // beside the window: no change
      onClose();
    });
    const text = (kind: 'main' | 'small', words: string, colour: string): Phaser.GameObjects.Text => scene.add.text(0, 0, words, textStyle(kind, colour)).setOrigin(0.5, 0).setScrollFactor(0).setDepth(DEPTH + 1).setVisible(false);
    this.head = text('main', 'LANGUAGE / ЯЗЫК / LANGUE', '#ffe066');
    this.note = text('small', '', '#cfe6f7');
    this.words = LANGS.map((l) => text('main', LANG_NAMES[l], '#ffffff'));
    this.zones = LANGS.map((l) => {
      const z = scene.add.zone(0, 0, 10, 10).setOrigin(0).setScrollFactor(0).setDepth(DEPTH + 2);
      onTap(scene, z, () => {
        this.choose(l);
        if (!this.shown) onClose();
      });
      return z;
    });
  }

  isOpen(): boolean {
    return this.shown;
  }

  show(): void {
    this.shown = true;
    this.note.setText(this.usualNote).setColor('#cfe6f7');
    this.layout();
  }

  hide(): void {
    this.shown = false;
    this.g.clear().setVisible(false);
    for (const t of [this.head, this.note, ...this.words]) t.setVisible(false);
    for (const z of [this.blocker, ...this.zones]) z.disableInteractive();
  }

  choose(l: Lang): void {
    if (l === lang()) return this.hide();
    if (this.ready() && keepLang(l)) window.location.reload();
    else this.note.setText(tr('THIS BROWSER KEEPS NOTHING: NO CHANGE NOW')).setColor('#ff9a7a');
  }

  /** Draw it for the screen as it is now. */
  layout(): void {
    if (!this.shown) return;
    const { width, height } = this.scene.scale;
    const l = languageLayout(width, height, true);
    const g = this.g.clear().setVisible(true);
    g.fillStyle(0x000000, 0.55).fillRect(0, 0, width, height);
    g.fillStyle(0x0d2233, 1).fillRect(l.panel.x, l.panel.y, l.panel.w, l.panel.h);
    g.lineStyle(2, 0xffe066, 1).strokeRect(l.panel.x + 1, l.panel.y + 1, l.panel.w - 2, l.panel.h - 2);
    const press = (z: Phaser.GameObjects.Zone, x: number, y: number, w: number, h: number): void => {
      z.setPosition(x, y).setSize(w, h);
      if (!z.input?.enabled) z.setInteractive();
      z.input?.hitArea.setTo(0, 0, w, h);
    };
    press(this.blocker, 0, 0, width, height);
    const c = Math.round(width / 2);
    this.head.setPosition(c, l.headY).setVisible(true);
    this.note.setPosition(c, l.noteY).setVisible(true);
    l.rows.forEach((r, i) => {
      const on = LANGS[i] === lang();
      g.fillStyle(on ? 0xffe066 : 0x24435f, 1).fillRect(r.x, r.y, r.w, r.h);
      g.lineStyle(1, 0xffffff, on ? 0.9 : 0.4).strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      this.words[i]!.setColor(on ? '#191923' : '#ffffff').setPosition(c, r.y + r.h / 2 - 4).setVisible(true);
      press(this.zones[i]!, r.x, r.y, r.w, r.h);
    });
  }
}
