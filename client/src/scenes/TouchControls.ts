import Phaser from 'phaser';
import { touchButtonRects } from '../view/hudLayout';
import type { ButtonName, Rect } from '../view/hudLayout';
import { LONG_PRESS_SECONDS } from '../view/ammoMenu';
import { clockKey, clockWidth, ICON_SIZE } from './icons';
import { paint, textStyle } from './text';

interface Button {
  name: ButtonName;
  box: Phaser.GameObjects.Rectangle;
  label: Phaser.GameObjects.Text | Phaser.GameObjects.Image;
  small: boolean;
  icon?: Phaser.GameObjects.Image; // M4e-5c: a fire button's gun picture (the label then counts the reload down)
  noFrame?: boolean; // M4e-5c: the binoculars have no frame
}

/** M4e-5c: the gun picture of each fire button; the bow chaser's is drawn a step smaller. */
const CANNON: Partial<Record<ButtonName, string>> = { firePort: 'icon-cannon-left', fireStarboard: 'icon-cannon-right', fireBow: 'icon-cannon-fwd', fireStern: 'icon-cannon-back' };

/**
 * On-screen buttons for phones and tablets (places: `touchButtonRects` in view/hudLayout.ts):
 *   bottom row: "<" "L" at the left edge, "R" ">" at the right edge (rudder held; one tap on L / R = one salvo, they show the reload)
 *   second row: "-" and the shot kind at the left; "B" (the bow chaser, M3 step 7c) and gun down at the right
 *   third row:  "+" at the left (sails: one step per tap); gun up at the right (held)
 *   top:   a small spyglass button (look far for a while) and a pause button "II" (M3 step 7c)
 * They only report what the finger does; SeaScene turns it into commands.
 */
/** Alpha of the words and icons on the touch buttons. */
const LABEL_ALPHA = 0.55;
const SPYGLASS_ALPHA = 0.9; // UI-7 (your wish 17 Dec): the binoculars are easier to see than the other icons
/** The small buttons in the top panel. */
const TOP_BUTTONS: readonly ButtonName[] = ['gear', 'pause', 'ship', 'call'];

export class TouchControls {
  /** True while the finger is on the button. */
  left = false;
  right = false;
  raise = false;
  lower = false;
  sailsMoreHeld = false; // held: the sails go on changing (gas pedal)
  sailsLessHeld = false;
  private readonly buttons: Button[] = [];
  private spyglass: Button | null = null;
  private lantern: Button | null = null; // LS-3b
  private topDy = -999; // M4d-2: the top buttons slide with the panel (view/topPanel.ts); hidden at first
  private topVisible = false;
  private shipButtonsOn = true;
  private readonly ammoButton: Button | null = null; // UI 4: no button any more (setAmmoText does nothing)
  private fireShown = false; // M4d-7: the fire buttons are only on the screen in contact with an enemy
  private hasStern = false;
  private fireKey = '';
  private lastSize = { w: 520, h: 240 };

  constructor(
    scene: Phaser.Scene,
    onZoom: () => void,
    onFire: (side: 'port' | 'starboard' | 'bow' | 'stern') => void,
    onShotMenu: (anchor: Rect) => void,
    onPause: () => void,
    onSpeed: () => void,
    onGear: () => void = () => undefined,
    onShip: () => void = () => undefined,
    onCall: () => void = () => undefined,
    onLantern: () => void = () => undefined,
  ) {
    scene.input.addPointer(2); // allow up to 3 fingers at once (rudder + sails + guns)

    this.add(scene, 'rudderLeft', '<', (down) => (this.left = down));
    this.add(scene, 'rudderRight', '>', (down) => (this.right = down));
    // M4d-3: a short press fires (when the finger lifts); a long press opens the shot menu next to the button.
    const fire = (name: ButtonName, letter: string, side: 'port' | 'starboard' | 'bow' | 'stern'): void => this.addFire(scene, name, letter, side, onFire, onShotMenu);
    fire('firePort', 'L', 'port');
    fire('fireBow', 'B', 'bow'); // M3 step 7c: the bow chaser, between L and R
    fire('fireStern', 'S', 'stern'); // M4-6: the stern chasers, left of B
    fire('fireStarboard', 'R', 'starboard');
    // (The sails and the gun elevation are strips now: scenes/Strips.ts.)
    // UI 4: the separate shot-kind button is gone: a long press on a fire button opens the shot menu (the kind shows in the guns panel).
    // M4e-5c (your wish 6 Dec): the spyglass ("zoom" in the layout) is binoculars at the right edge above the gun strip,
    // always on the screen, with no frame (a tap: look far for a while).
    this.spyglass = this.add(scene, 'zoom', 'icon-spyglass', undefined, onZoom, true);
    this.spyglass.noFrame = true;
    this.spyglass.box.setStrokeStyle().setFillStyle(0xffffff, 0);
    this.spyglass.label.setAlpha(SPYGLASS_ALPHA);
    // LS-3b (your wish 18 Dec): the lantern button beside the binoculars (a lit or a dark old lantern); shown only in a world with night.
    this.lantern = this.add(scene, 'lantern', 'icon-lantern-on', undefined, onLantern, true);
    this.lantern.noFrame = true;
    this.lantern.box.setStrokeStyle().setFillStyle(0xffffff, 0);
    this.lantern.label.setAlpha(SPYGLASS_ALPHA).setVisible(false);
    this.lantern.box.setVisible(false).disableInteractive();
    // M4e-5c: the tuning gear is a button of the top panel.
    this.add(scene, 'gear', 'icon-gear', undefined, onGear, true);
    // M3 step 7c: pause (the ESC key on a computer); also in the arena.
    this.add(scene, 'pause', 'II', undefined, onPause, true);
    // M4b step 5b-2: the time speed in Solo (T on a computer); hidden in the arena, which has its own.
    // Squadrons 3 (your idea 9 Dec): a wristwatch icon with the multiplier on the dial, at the right edge above the binoculars.
    const clock = this.add(scene, 'speed', clockKey(1), undefined, onSpeed, true);
    clock.noFrame = true;
    clock.box.setStrokeStyle().setFillStyle(0xffffff, 0);
    // M4c-5b (your iPhone test): the ship card (what is aboard) has a button of its own in the top panel.
    this.add(scene, 'ship', 'icon-ship', undefined, onShip, true);
    // 13c (your wish 12 Dec): call the friends you see to your fight.
    this.add(scene, 'call', 'icon-call', undefined, onCall, true);
  }

  /** Show or hide the ship buttons (the auto-bot arena has no ship of yours; the spyglass stays). */
  setShipButtonsVisible(on: boolean): void {
    this.shipButtonsOn = on;
    for (const b of this.buttons) {
      if (TOP_BUTTONS.includes(b.name) || b.name === 'zoom' || b.name === 'speed' || b.name === 'lantern') continue; // (the lantern button: setLantern) the top buttons follow the panel (slideTop); the binoculars and the clock stay (UI 2: the arena has the clock too)
      b.box.setVisible(on);
      b.label.setVisible(on);
      if (on) b.box.setInteractive();
      else b.box.disableInteractive();
    }
    this.fireKey = '';
    this.applyFire();
    this.slideTop(this.topDy, this.topVisible);
    if (!on) {
      this.left = this.right = this.raise = this.lower = this.sailsMoreHeld = this.sailsLessHeld = false;
    }
  }

  /** Put the buttons in place for a screen of this logical size. */
  layout(width: number, height: number): void {
    this.lastSize = { w: width, h: height };
    const rects = touchButtonRects(width, height);
    for (const b of this.buttons) {
      const r = rects[b.name];
      const x = r.x + r.w / 2;
      const y = r.y + r.h / 2 + (TOP_BUTTONS.includes(b.name) ? this.topDy : 0);
      if (b.name === 'speed') {
        this.fitClock(b);
        continue;
      }
      b.box.setPosition(x, y).setSize(r.w, r.h);
      b.box.input?.hitArea.setTo(0, 0, r.w, r.h);
      if (b.name.startsWith('fire')) b.box.setRounded(Math.floor(Math.min(r.w, r.h) / 2)); // HC-2: round fire buttons
      b.label.setPosition(x, y);
      // Icons: as big as fits in whole steps (pixel art stays sharp), at least x1.
      if (b.label instanceof Phaser.GameObjects.Image) b.label.setScale(Math.max(1, Math.floor((r.w * 0.8) / ICON_SIZE)));
      if (b.icon) {
        const k = Math.max(1, Math.floor((r.w * 0.85) / ICON_SIZE) - (b.name === 'fireBow' ? 1 : 0));
        b.icon.setPosition(x, y).setScale(k);
      }
    }
  }

  /** M4d-2: the top buttons move up by `dy` (0 = out, negative = hidden) and show or hide with the panel. */
  slideTop(dy: number, visible: boolean): void {
    this.topDy = dy;
    this.topVisible = visible;
    const rects = touchButtonRects(this.lastSize.w, this.lastSize.h);
    for (const b of this.buttons) {
      if (!TOP_BUTTONS.includes(b.name)) continue;
      const r = rects[b.name];
      const on = visible && ((b.name !== 'ship' && b.name !== 'call') || this.shipButtonsOn);
      b.box.setPosition(r.x + r.w / 2, r.y + r.h / 2 + dy).setVisible(on);
      b.label.setPosition(r.x + r.w / 2, r.y + r.h / 2 + dy).setVisible(on);
      if (on) b.box.setInteractive();
      else b.box.disableInteractive();
    }
  }

  /**
   * The fire buttons show the guns of their side: a yellow letter when loaded; while reloading
   * the button is dark and counts the seconds down.
   */
  setReload(portSeconds: number, starboardSeconds: number, bowSeconds = 0, sternSeconds = 0, hasStern = false): void {
    this.hasStern = hasStern;
    this.applyFire();
    for (const [name, letter, left] of [
      ['firePort', 'L', portSeconds],
      ['fireBow', 'B', bowSeconds],
      ['fireStern', 'S', sternSeconds],
      ['fireStarboard', 'R', starboardSeconds],
    ] as const) {
      const b = this.buttons.find((x) => x.name === name);
      if (!b || !(b.label instanceof Phaser.GameObjects.Text)) continue;
      const ready = left <= 0;
      // M4e-5c: loaded = the gun picture in yellow; reloading = a faint gun with the seconds over it.
      const text = ready ? (b.icon ? '' : letter) : String(Math.ceil(left));
      if (b.label.text !== text) b.label.setText(text);
      paint(b.label, b.label.text, ready ? '#ffe066' : '#e8eef2');
      b.icon?.setTint(ready ? 0xffe066 : 0x9aa5ad).setAlpha(ready ? LABEL_ALPHA + 0.15 : 0.25);
      b.box.setStrokeStyle(1, ready ? 0xffe066 : 0xffffff, ready ? 0.9 : 0.35);
      if (!ready) b.box.setFillStyle(0x000000, 0.3);
      else if (b.box.fillColor === 0x000000) b.box.setFillStyle(0xffffff, 0.22);
    }
  }

  /** M4d-8 (A1): the text of the shot button ("CHN 5"). */
  setAmmoText(text: string): void {
    const label = this.ammoButton?.label;
    if (label instanceof Phaser.GameObjects.Text && label.text !== text) paint(label, text, '#ffe066');
  }

  /** M4d-7 (your idea 4 Dec): show the fire buttons only in contact with an enemy (a double tap fires too); then fainter than the others. */
  setFireShown(on: boolean): void {
    this.fireShown = on;
    this.applyFire();
  }

  private applyFire(): void {
    const key = `${this.shipButtonsOn}|${this.fireShown}|${this.hasStern}`;
    if (key === this.fireKey) return;
    this.fireKey = key;
    for (const b of this.buttons) {
      if (b.name !== 'firePort' && b.name !== 'fireBow' && b.name !== 'fireStern' && b.name !== 'fireStarboard') continue;
      const on = this.shipButtonsOn && this.fireShown && (b.name !== 'fireStern' || this.hasStern);
      b.box.setVisible(on).setAlpha(0.5); // HC-2: see-through, beside the rudder
      b.label.setVisible(on);
      b.icon?.setVisible(on);
      if (on) b.box.setInteractive();
      else b.box.disableInteractive();
    }
  }

  /** The clock shows the chosen time speed on its dial ("x2"); gold while it runs above x1, orange when held at x1 by a ship in view. */
  setSpeed(x: number, held = false): void {
    const b = this.buttons.find((k) => k.name === 'speed');
    if (!b || !(b.label instanceof Phaser.GameObjects.Image)) return;
    b.label.setTexture(clockKey(x, x > 1 ? (held ? 'h' : 'r') : '')).setAlpha(x > 1 ? 0.95 : LABEL_ALPHA);
    this.clockSpeed = x;
    this.fitClock(b);
  }

  private clockSpeed = 1;

  /** UI 2: the clock is a row of watches (one per x1, two at x2, four at x4) that grows to the left from the right edge. */
  private fitClock(b: Button): void {
    if (!(b.label instanceof Phaser.GameObjects.Image)) return;
    const r = touchButtonRects(this.lastSize.w, this.lastSize.h).speed;
    const k = Math.max(1, Math.floor((r.w * 0.8) / ICON_SIZE));
    const pad = Math.max(0, Math.round((r.w - ICON_SIZE * k) / 2));
    const w = clockWidth(this.clockSpeed) * k + 2 * pad;
    const cy = r.y + r.h / 2;
    b.label.setOrigin(1, 0.5).setScale(k).setPosition(r.x + r.w - pad, cy);
    b.box.setPosition(r.x + r.w - w / 2, cy).setSize(w, r.h);
    b.box.input?.hitArea.setTo(0, 0, w, r.h);
  }

  /** LS-3b: show the lantern button (a world with night, your ship afloat) lit or dark. */
  setLantern(show: boolean, lit: boolean): void {
    const b = this.lantern;
    if (!b || !(b.label instanceof Phaser.GameObjects.Image)) return;
    const on = show && this.shipButtonsOn;
    b.label.setVisible(on).setTexture(lit ? 'icon-lantern-on' : 'icon-lantern-off').setAlpha(lit ? 0.98 : SPYGLASS_ALPHA);
    b.box.setVisible(on);
    if (on) b.box.setInteractive();
    else b.box.disableInteractive();
  }

  /** The spyglass button is lit (yellow frame) while you look through it. */
  setSpyglass(on: boolean): void {
    // M4e-5c: no frame: the binoculars turn yellow while you look through them.
    const label = this.spyglass?.label;
    if (label instanceof Phaser.GameObjects.Image) label.setTint(on ? 0xffe066 : 0xffffff).setAlpha(on ? 0.98 : SPYGLASS_ALPHA);
  }

  private addFire(
    scene: Phaser.Scene,
    name: ButtonName,
    letter: string,
    side: 'port' | 'starboard' | 'bow' | 'stern',
    onFire: (side: 'port' | 'starboard' | 'bow' | 'stern') => void,
    onShotMenu: (anchor: Rect) => void,
  ): void {
    const button = this.add(scene, name, letter, undefined, undefined);
    const key = CANNON[name];
    if (key) button.icon = scene.add.image(0, 0, key).setScrollFactor(0).setDepth(111).setAlpha(LABEL_ALPHA);
    let timer: Phaser.Time.TimerEvent | null = null;
    const cancel = (): void => {
      timer?.remove(false);
      timer = null;
    };
    button.box.on('pointerdown', () => {
      cancel();
      timer = scene.time.delayedCall(LONG_PRESS_SECONDS * 1000, () => {
        timer = null;
        onShotMenu(touchButtonRects(this.lastSize.w, this.lastSize.h)[name]);
      });
    });
    button.box.on('pointerup', () => {
      if (!timer) return; // the long press already opened the menu
      cancel();
      onFire(side);
    });
    button.box.on('pointerout', cancel);
    button.box.on('pointerupoutside', cancel);
  }

  /** `text` is a label, or the key of an icon texture when it starts with "icon-". */
  private add(
    scene: Phaser.Scene,
    name: ButtonName,
    text: string,
    onHold: ((down: boolean) => void) | undefined,
    onTap?: () => void,
    small = false,
  ): Button {
    const box = scene.add
      .rectangle(0, 0, 40, 40, 0xffffff, 0.22)
      .setStrokeStyle(1, 0xffffff, 0.6)
      .setScrollFactor(0)
      .setDepth(110)
      .setInteractive();
    const label = text.startsWith('icon-')
      ? scene.add.image(0, 0, text).setScrollFactor(0).setDepth(111)
      : scene.add
          .text(0, 0, text, textStyle(small ? 'main' : 'huge'))
          .setOrigin(0.5)
          .setScrollFactor(0)
          .setDepth(111);

    const button: Button = { name, box, label, small };
    label.setAlpha(LABEL_ALPHA); // M3 step 7e: the labels are fainter, so they hide less of the sea
    box.on('pointerdown', () => {
      box.setFillStyle(0xffffff, 0.45);
      onHold?.(true);
      onTap?.();
    });
    const release = (): void => {
      if (box.fillColor !== 0x000000) box.setFillStyle(0xffffff, button.noFrame ? 0 : 0.22);
      onHold?.(false);
    };
    box.on('pointerup', release);
    box.on('pointerout', release);
    box.on('pointerupoutside', release);

    this.buttons.push(button);
    return button;
  }
}
