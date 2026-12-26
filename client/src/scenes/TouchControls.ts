import { INFINITY_SIZE, ammoBadge, infinityPixels } from '../view/ammoBadge';
import Phaser from 'phaser';
import type { AmmoType } from '../sim/types';
import { ammoIconPixels, ammoIconSize } from '../view/ammoIcons';
import { cornerTools, crossRects, stickRects, touchButtonRects } from '../view/hudLayout';
import { touchSetup } from '../view/touchSetup';
import type { ButtonName, Rect } from '../view/hudLayout';
import { LONG_PRESS_SECONDS } from '../view/ammoMenu';
import type { PadDirection } from '../view/movePad';
import { MovePad } from './MovePad';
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

/** HC-8: the pictures of the fire cross: the side guns from the side (as on a computer's gun strip), the bow and stern guns from above. */
const CANNON: Partial<Record<ButtonName, string>> = { firePort: 'icon-gun-left', fireStarboard: 'icon-gun-right', fireBow: 'icon-cannon-fwd', fireStern: 'icon-cannon-back' };
const FIRE_BUTTONS: readonly ButtonName[] = ['firePort', 'fireStarboard', 'fireBow', 'fireStern', 'ammo'];

/**
 * On-screen buttons for phones and tablets (places: `touchButtonRects` in view/hudLayout.ts). HC-8 (your wish 22 Dec): two crosses:
 *   left bottom:  the movement pad (scenes/MovePad.ts): left / right = rudder while held, up / down = sails, a step a tap, held = on and on
 *   right bottom: port guns, shot kind, starboard guns in a row, bow guns over them, stern guns under them; round, with a picture; they show the reload
 *   top: gear, pause, ship card, call; right edge: clock, lantern, binoculars
 * They only report what the finger does; SeaScene turns it into commands.
 */
/** Alpha of the words and icons on the touch buttons. */
const LABEL_ALPHA = 0.55;
const SPYGLASS_ALPHA = 0.9; // UI-7 (your wish 17 Dec): the binoculars are easier to see than the other icons
/** The small buttons in the top panel. */
const TOP_BUTTONS: readonly ButtonName[] = ['gear', 'pause', 'ship', 'call'];

/** MOB-1: which buttons stand on the screen now (view/screenMode.ts decides). `corner`: your own ship at sea: the clock and the binoculars are round buttons in the corner, the lantern is in the menu. */
export interface TouchLook {
  guns: boolean;
  tools: boolean;
  corner: boolean;
  /** MOB-3: the fire joystick stands in the place of the cross (scenes/FireStick.ts); of the cross only the kind of shot is left. */
  stick: boolean;
  padAlpha: number;
}

export class TouchControls {
  private readonly buttons: Button[] = [];
  private spyglass: Button | null = null;
  private lantern: Button | null = null; // LS-3b
  private topDy = -999; // M4d-2: the top buttons slide with the panel (view/topPanel.ts); hidden at first
  private topVisible = false;
  private shipButtonsOn = true;
  private readonly pad: MovePad;
  private readonly backing: Phaser.GameObjects.Zone; // HC-8: a tap between the buttons of the cross is not a tap on the sea
  private readonly shot: Phaser.GameObjects.Graphics; // the kind of shot on the middle button
  private readonly shotCount: Phaser.GameObjects.Text;
  private shotKey = '';
  private fight = false; // an enemy is near: the cross is bright
  private hasBow = true;
  private hasStern = false;
  private fireKey = '';
  private lastSize = { w: 520, h: 240 };
  private look: TouchLook = { guns: true, tools: true, corner: false, stick: false, padAlpha: 1 }; // MOB-1
  private readonly speedText: Phaser.GameObjects.Text; // MOB-1: x2 beside the round clock

  constructor(
    scene: Phaser.Scene,
    onZoom: () => void,
    onFire: (side: 'port' | 'starboard' | 'bow' | 'stern') => void,
    onNextShot: () => void,
    onShotMenu: (anchor: Rect) => void,
    onSailStep: (direction: 1 | -1) => void,
    onPause: () => void,
    onSpeed: () => void,
    onGear: () => void = () => undefined,
    onShip: () => void = () => undefined,
    onCall: () => void = () => undefined,
    onLantern: () => void = () => undefined,
  ) {
    scene.input.addPointer(2); // allow up to 3 fingers at once (rudder + sails + guns)

    this.pad = new MovePad(scene, onSailStep);
    this.speedText = scene.add.text(0, 0, '', textStyle('main', '#ffe066')).setOrigin(1, 0.5).setStroke('#000000', 3).setScrollFactor(0).setDepth(111).setVisible(false);
    this.backing = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(109).setInteractive();
    // M4d-3: a short press fires (when the finger lifts); a long press opens the shot menu beside the cross.
    const fire = (name: ButtonName, letter: string, side: 'port' | 'starboard' | 'bow' | 'stern'): void => this.addHold(scene, name, letter, () => onFire(side), onShotMenu);
    fire('firePort', 'L', 'port');
    fire('fireBow', 'B', 'bow');
    fire('fireStern', 'S', 'stern');
    fire('fireStarboard', 'R', 'starboard');
    // HC-8: the middle: a tap loads the next kind of shot, a long press opens the menu with all three.
    this.addHold(scene, 'ammo', '', onNextShot, onShotMenu);
    this.shot = scene.add.graphics().setScrollFactor(0).setDepth(111);
    this.shotCount = scene.add.text(0, 0, '', textStyle('small', '#ffffff')).setOrigin(0.5, 1).setStroke('#000000', 3).setScrollFactor(0).setDepth(111);
    // M4e-5c (your wish 6 Dec): the spyglass ("zoom" in the layout) is binoculars at the right edge above the gun strip,
    // always on the screen, with no frame (a tap: look far for a while).
    this.spyglass = this.add(scene, 'zoom', 'icon-spyglass', onZoom, true);
    this.spyglass.noFrame = true;
    this.spyglass.box.setStrokeStyle().setFillStyle(0xffffff, 0);
    this.spyglass.label.setAlpha(SPYGLASS_ALPHA);
    // LS-3b (your wish 18 Dec): the lantern button beside the binoculars (a lit or a dark old lantern); shown only in a world with night.
    this.lantern = this.add(scene, 'lantern', 'icon-lantern-on', onLantern, true);
    this.lantern.noFrame = true;
    this.lantern.box.setStrokeStyle().setFillStyle(0xffffff, 0);
    this.lantern.label.setAlpha(SPYGLASS_ALPHA).setVisible(false);
    this.lantern.box.setVisible(false).disableInteractive();
    // M4e-5c: the tuning gear is a button of the top panel.
    this.add(scene, 'gear', 'icon-gear', onGear, true);
    // M3 step 7c: pause (the ESC key on a computer); also in the arena.
    this.add(scene, 'pause', 'II', onPause, true);
    // M4b step 5b-2: the time speed in Solo (T on a computer); hidden in the arena, which has its own.
    // Squadrons 3 (your idea 9 Dec): a wristwatch icon with the multiplier on the dial, at the right edge above the binoculars.
    const clock = this.add(scene, 'speed', clockKey(1), onSpeed, true);
    clock.noFrame = true;
    clock.box.setStrokeStyle().setFillStyle(0xffffff, 0);
    // M4c-5b (your iPhone test): the ship card (what is aboard) has a button of its own in the top panel.
    this.add(scene, 'ship', 'icon-ship', onShip, true);
    // 13c (your wish 12 Dec): call the friends you see to your fight.
    this.add(scene, 'call', 'icon-call', onCall, true);
  }

  /** Show or hide the ship buttons (the auto-bot arena has no ship of yours; the spyglass stays). */
  setShipButtonsVisible(on: boolean): void {
    this.shipButtonsOn = on;
    for (const b of this.buttons) {
      if (TOP_BUTTONS.includes(b.name) || FIRE_BUTTONS.includes(b.name) || b.name === 'zoom' || b.name === 'speed' || b.name === 'lantern') continue; // (the lantern button: setLantern) the top buttons follow the panel (slideTop); the binoculars and the clock stay (UI 2: the arena has the clock too)
      b.box.setVisible(on);
      b.label.setVisible(on);
      if (on) b.box.setInteractive();
      else b.box.disableInteractive();
    }
    this.fireKey = '';
    this.applyFire();
    this.slideTop(this.topDy, this.topVisible);
    this.pad.setVisible(on);
    if (on && this.look.guns && !this.look.stick) this.backing.setInteractive();
    else this.backing.disableInteractive();
  }

  /** MOB-1: a new look of the screen: the guns come and go, the tools stand where the thumb is. */
  setLook(look: TouchLook): void {
    const o = this.look;
    if (o.guns === look.guns && o.tools === look.tools && o.corner === look.corner && o.stick === look.stick && o.padAlpha === look.padAlpha) return;
    this.look = look;
    this.pad.setRest(look.padAlpha);
    if (look.guns && !look.stick && this.shipButtonsOn) this.backing.setInteractive();
    else this.backing.disableInteractive();
    this.fireKey = '';
    this.applyFire();
    this.layout(this.lastSize.w, this.lastSize.h);
    for (const name of ['zoom', 'speed'] as const) {
      const b = this.buttons.find((x) => x.name === name);
      if (!b) continue;
      const on = look.tools || !look.corner;
      b.box.setVisible(on);
      b.label.setVisible(on);
      if (on) b.box.setInteractive();
      else b.box.disableInteractive();
      this.rest(b);
    }
    this.placeSpeedText();
  }

  /** How a button looks when no finger is on it. */
  private rest(b: Button): void {
    const round = this.look.corner && (b.name === 'zoom' || b.name === 'speed');
    if (round) b.box.setFillStyle(0x0c243e, 0.6).setStrokeStyle(1, 0xc8d7e6, 0.7);
    else if (b.noFrame) b.box.setStrokeStyle().setFillStyle(0xffffff, 0);
    else if (b.box.fillColor !== 0x000000) b.box.setFillStyle(0xffffff, 0.22);
  }

  private placeSpeedText(): void {
    const r = cornerTools(this.lastSize.w, this.lastSize.h).clock;
    paint(this.speedText, `x${this.clockSpeed}`, this.clockHeld ? '#ff9a3c' : '#ffe066').setOrigin(touchSetup().hand === 'left' ? 0 : 1, 0.5).setPosition(touchSetup().hand === 'left' ? r.x + r.w + 5 : r.x - 5, Math.round(r.y + r.h / 2)).setVisible(this.look.corner && this.look.tools && this.clockSpeed > 1);
  }

  /** HC-8: what the thumb holds on the movement pad. */
  get held(): PadDirection | null {
    return this.pad.held;
  }

  /** Put the buttons in place for a screen of this logical size. */
  layout(width: number, height: number): void {
    this.lastSize = { w: width, h: height };
    const rects = touchButtonRects(width, height);
    const { move, fire } = crossRects(width, height);
    this.pad.layout(move);
    this.backing.setPosition(fire.x, fire.y).setSize(fire.w, fire.h);
    this.backing.input?.hitArea.setTo(0, 0, fire.w, fire.h);
    this.shotKey = '';
    const corner = this.look.corner ? cornerTools(width, height) : null;
    for (const b of this.buttons) {
      const r = corner && b.name === 'zoom' ? corner.spyglass : b.name === 'ammo' ? this.ammoRect() : rects[b.name];
      const x = r.x + r.w / 2;
      const y = r.y + r.h / 2 + (TOP_BUTTONS.includes(b.name) ? this.topDy : 0);
      if (b.name === 'speed') {
        this.fitClock(b);
        continue;
      }
      b.box.setPosition(x, y).setSize(r.w, r.h);
      b.box.input?.hitArea.setTo(0, 0, r.w, r.h);
      if (FIRE_BUTTONS.includes(b.name) || (corner && b.name === 'zoom')) b.box.setRounded(Math.floor(Math.min(r.w, r.h) / 2)); // HC-2: round fire buttons
      b.label.setPosition(x, y);
      if (FIRE_BUTTONS.includes(b.name) && b.label instanceof Phaser.GameObjects.Text) b.label.setStyle({ ...textStyle(r.w < 40 ? 'big' : 'huge'), color: b.label.style.color as string }).setOrigin(0.5); // the seconds fit the circle
      // Icons: as big as fits in whole steps (pixel art stays sharp), at least x1.
      if (b.label instanceof Phaser.GameObjects.Image) b.label.setScale(Math.max(1, Math.floor((r.w * (corner && b.name === 'zoom' ? 0.95 : 0.8)) / ICON_SIZE)));
      if (b.icon) b.icon.setPosition(x, y).setScale(Math.max(1, Math.floor((r.w * 0.95) / b.icon.width)));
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
  setReload(portSeconds: number, starboardSeconds: number, bowSeconds = 0, sternSeconds = 0, hasStern = false, hasBow = true): void {
    this.hasStern = hasStern;
    this.hasBow = hasBow;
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

  /** MOB-3: the kind of shot: in the middle of the cross, or over the joystick. */
  private ammoRect(): Rect {
    const { w, h } = this.lastSize;
    return this.look.stick ? stickRects(w, h).ammo : touchButtonRects(w, h).ammo;
  }

  /** HC-8: the kind of shot loaded now and how many broadsides are left ('' = not counted), on the middle button. */
  setShot(type: AmmoType, count: string): void {
    const shown = this.shipButtonsOn && this.look.guns;
    const key = `${type}|${count}|${shown}`;
    if (key === this.shotKey) return;
    this.shotKey = key;
    const r = this.ammoRect();
    const size = ammoIconSize(type);
    const k = r.w >= 40 ? 3 : 2;
    const x0 = Math.round(r.x + r.w / 2 - (size.w * k) / 2);
    // GH-1: the same badge as the computer: the icon above, the number (or the infinity sign) inside the button at the bottom.
    const badge = ammoBadge({ count, empty: count === '0' });
    const y0 = Math.round(r.y + r.h / 2 - (size.h * k) / 2 - 4);
    const g = this.shot.clear().setVisible(shown);
    g.fillStyle(0xf2e8c9, 0.55).fillCircle(r.x + r.w / 2, r.y + r.h / 2, r.w / 2 - 2);
    for (const p of ammoIconPixels(type)) g.fillStyle(p.colour, badge.empty ? 0.4 : 1).fillRect(x0 + p.x * k, y0 + p.y * k, k, k);
    const cx = Math.round(r.x + r.w / 2);
    const bottom = Math.round(r.y + r.h / 2 + 12);
    if (badge.infinite) {
      const px = Math.round(cx - INFINITY_SIZE.w / 2);
      const py = bottom - INFINITY_SIZE.h;
      const pixels = infinityPixels();
      g.fillStyle(0x000000, 1);
      for (const p of pixels) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) g.fillRect(px + p.x + dx, py + p.y + dy, 1, 1);
      g.fillStyle(0xffffff, 1);
      for (const p of pixels) g.fillRect(px + p.x, py + p.y, 1, 1);
      this.shotCount.setVisible(false);
    } else {
      paint(this.shotCount, badge.text, badge.empty ? '#ff8070' : '#ffffff').setPosition(cx, bottom).setVisible(shown);
    }
  }

  /** HC-8: the cross is always there; it is bright while an enemy is near and faint on a quiet sea. */
  setFight(on: boolean): void {
    this.fight = on;
    this.applyFire();
  }

  private applyFire(): void {
    const shown = this.shipButtonsOn && this.look.guns; // MOB-1: no guns on a quiet sea
    const key = `${shown}|${this.look.stick}|${this.fight}|${this.hasStern}|${this.hasBow}`;
    if (key === this.fireKey) return;
    this.fireKey = key;
    this.shotKey = '';
    const alpha = this.fight ? 1 : 0.55;
    this.shot.setAlpha(alpha);
    for (const b of this.buttons) {
      if (!FIRE_BUTTONS.includes(b.name)) continue;
      const gun = b.name === 'fireStern' ? this.hasStern : b.name === 'fireBow' ? this.hasBow : true; // a side with no guns: an empty faint ring, the cross keeps its shape
      const here = shown && (b.name === 'ammo' || !this.look.stick); // MOB-3
      b.box.setVisible(here).setAlpha(gun ? alpha * 0.8 : 0.25);
      b.label.setVisible(here && gun);
      b.icon?.setVisible(here && gun);
      if (here && gun) b.box.setInteractive();
      else b.box.disableInteractive();
    }
  }

  /** The clock shows the chosen time speed on its dial ("x2"); gold while it runs above x1, orange when held at x1 by a ship in view. */
  setSpeed(x: number, held = false): void {
    const b = this.buttons.find((k) => k.name === 'speed');
    if (!b || !(b.label instanceof Phaser.GameObjects.Image)) return;
    b.label.setTexture(clockKey(x, x > 1 ? (held ? 'h' : 'r') : '')).setAlpha(x > 1 ? 0.95 : LABEL_ALPHA);
    this.clockSpeed = x;
    this.clockHeld = held;
    this.fitClock(b);
    this.placeSpeedText();
  }

  private clockSpeed = 1;
  private clockHeld = false;

  /** UI 2: the clock is a row of watches (one per x1, two at x2, four at x4) that grows to the left from the right edge. */
  private fitClock(b: Button): void {
    if (!(b.label instanceof Phaser.GameObjects.Image)) return;
    if (this.look.corner) {
      // MOB-1: one watch in a round button; the number stands beside it
      const c = cornerTools(this.lastSize.w, this.lastSize.h).clock;
      const key = clockKey(1, this.clockSpeed > 1 ? (this.clockHeld ? 'h' : 'r') : '');
      b.label.setTexture(key).setAlpha(0.95).setOrigin(0.5).setScale(Math.max(1, Math.floor((c.w * 0.95) / ICON_SIZE))).setPosition(c.x + c.w / 2, c.y + c.h / 2);
      b.box.setPosition(c.x + c.w / 2, c.y + c.h / 2).setSize(c.w, c.h).setRounded(Math.floor(c.w / 2));
      b.box.input?.hitArea.setTo(0, 0, c.w, c.h);
      return;
    }
    b.box.setRounded(0);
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
    const on = show && this.shipButtonsOn && !this.look.corner; // MOB-1: at sea the lamps are in the menu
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

  /** A button of the cross: a short press acts when the finger lifts, a long one opens the shot menu. */
  private addHold(scene: Phaser.Scene, name: ButtonName, letter: string, onShort: () => void, onShotMenu: (anchor: Rect) => void): void {
    const button = this.add(scene, name, letter);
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
        onShotMenu(crossRects(this.lastSize.w, this.lastSize.h).fire); // beside the whole cross
      });
    });
    button.box.on('pointerup', () => {
      if (!timer) return; // the long press already opened the menu
      cancel();
      onShort();
    });
    button.box.on('pointerout', cancel);
    button.box.on('pointerupoutside', cancel);
  }

  /** `text` is a label, or the key of an icon texture when it starts with "icon-". */
  private add(
    scene: Phaser.Scene,
    name: ButtonName,
    text: string,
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
      onTap?.();
    });
    const release = (): void => {
      this.rest(button);
    };
    box.on('pointerup', release);
    box.on('pointerout', release);
    box.on('pointerupoutside', release);

    this.buttons.push(button);
    return button;
  }
}
