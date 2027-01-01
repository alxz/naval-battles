import type { FlagKey } from '../view/flags';
import { roughHull } from '../sim/perception';
import { gunsOn, reloadLeft, reloadSecondsOf } from '../sim/guns';
import { crewOf, menPerGun } from '../sim/condition';
import { gunReloadLeft } from '../sim/aim';
import { brokenOn, gunBroken } from '../sim/parts';
import { GUN_DOT_R, SHOT_W, batteryDots, gunPanelHint, gunPanelPartAt, gunPanelParts, shotSpots } from '../view/gunDots';
import { chaserBars, type ChaserGun } from '../view/chaserBar';
import Phaser from 'phaser';
import { compassPoint, headingRadToBearingDeg } from '../sim/angles';
import { GUNS, SHIP_CLASSES } from '../sim/data';
import type { SailingInfo } from '../sim/step';
import type { ShipState, Wind } from '../sim/types';
import { HUD_MARGIN, TARGET_CARD_RANGE_TOUCH, barColour, hudLayout, panelCovers } from '../view/hudLayout';
import type { HudLayout, Rect } from '../view/hudLayout';
import { Compass } from './Compass';
import { clockKey, clockWidth, ICON_SIZE } from './icons';
import { BAR_ICONS, barIconHeight, barIconPixels, barIconWidth } from '../view/barIcons';
import type { BarIconName } from '../view/barIcons';
import { ammoIconPixels, ammoIconSize } from '../view/ammoIcons';
import { INFINITY_SIZE, ammoBadge, infinityPixels } from '../view/ammoBadge';
import { restMix } from '../view/gunHud';
import viewJson from '../data/view.json';
import type { AmmoSlot } from '../view/ammoIcons';
import { VERSION } from '../view/version';
import { paint, paintRaw, textStyle } from './text';
import { shown, tr } from '../view/lang';
import type { TextKind } from './text';

const SAIL_PIPS = 4; // the sails go 0, 25, 50, 75, 100 %
const PANEL_ALPHA = 0.55; // dark plates on a computer
const PANEL_ALPHA_TOUCH = 0.34;
const TARGET_ALPHA = 0.32; // JOB-1: the target card is light, the sea shows through
const GUNS_ALPHA = 0.44; // HC-6b: the gun strip is 20% more see-through than the other plates
const COVERED_ALPHA = 0.25; // a panel with a ship under it becomes this see-through
const FADE_PER_SECOND = 6; // how fast it fades in and out
const READY = 0xffe066;
const SAILS_COLOUR = 0xf2e8c9; // canvas
const CREW_COLOUR = 0x8fd3ff;

/** What the HUD shows about the target (null = no target). */
export interface TargetInfo {
  shipClass: string;
  distance: number; // metres
  hull: number;
  hullMax: number;
  sunk: boolean;
  repairing: boolean;
  sailShare: number; // 0..1 (M3 step 4)
  crewShare: number; // 0..1
  /** M4b step 3: how much of it can be seen from here: 0 = class and distance only, 1 = also the hull bar, 2 = also sails and crew. */
  detail?: 0 | 1 | 2;
  /** M4d-2: the target's speed (m/s), set only while the speed option (Y) is on and the ship is seen. */
  speedMs?: number;
  /** M4c-2: the flag the player can see on the target (the same rule as the flag over the ship: 400 m or the spyglass), or null. */
  flag?: FlagKey | null;
  /** LIFE-1: the ship's own name, readable from where the flag is. */
  name?: string;
  /** JOB-1: her class as far as it is known (view/targetInfo.ts), a friend of yours, the ship you chase, a ship you chose (chased or aimed at). */
  words: string;
  friend: boolean;
  chased: boolean;
  chosen: boolean;
}

/** Everything the HUD needs in one frame. */
export interface HudData {
  turnRad?: number; // M4f-1: the camera's turn (world-turns mode); the compass rose turns with it
  ship: ShipState;
  autoElevation?: boolean; // GN-1b: AIMED fire sets the elevation itself: the angle reads AUTO
  hullMax: number;
  sailShare: number; // my sails 0..1 (M3 step 4)
  crewShare: number; // my crew 0..1
  gunHudAlpha: number; // GH-1: 0..1, how much the gun readiness shows now (arcs, strip dots, shot frames)
  ammoSlots: AmmoSlot[]; // computer: the three kinds of shot as icons with counts above the guns panel (M3 step 4c)
  coveredRightPx: number; // computer: the open tuning panel covers this much of the right edge (the target card moves left)
  sailing: SailingInfo;
  wind: Wind;
  rangeM: number; // where the guns land now (lying still), metres from the ship
  target: TargetInfo | null;
  debug: boolean; // show the debug text
  debugLines: string[];
  debugMarks?: { fromEnd: number; colour: number }[]; // Squadrons 3: a coloured stripe beside a line (counted from the last line), the bots of one caravan share a colour
  soundOn: boolean;
  autoZoomOn: boolean; // the automatic combat zoom (its button shows on / off)
  /** LAN-3: the flag by my compass when it is not the plain flag of my nation (a renegade's). */
  myFlag?: FlagKey;
  spyglassOn: boolean; // looking through the spyglass (its icon is lit)
  minimapOn: boolean; // on touch screens the minimap sits where the chart button is
  covered: boolean; // a window or the chart lies over the panels: no hint under the mouse
  ordersOpen: boolean; // the orders window takes every press: no chart button over it
  repairSeaShare: number; // repair at sea mends up to this share of the hull (a tick on the bar)
  repairPortShare: number; // a port mends up to this share (a second tick); 0 = the sea has no port
  repairNote: string; // CR-4b2: why his crew does not mend ('' = nothing to say)
  safeWater: boolean; // my ship is in the safe water of a port
  /** Port law: 'inside' = I am an offender within reach of the shore guns; 'outside' = out of reach, waiting for the pardon. */
  offender: 'no' | 'inside' | 'outside';
  pardonSeconds: number; // seconds until the pardon (when 'outside')
  ships: { x: number; y: number }[]; // ship centres on the screen (logical px): panels over them fade
  seconds: number; // since the last frame
}

type PanelName = 'ship' | 'target' | 'guns';

/**
 * The HUD (heads-up display): three small panels on dark plates, so they can be read
 * over the moving sea. Places come from `hudLayout` (view/hudLayout.ts).
 *   my ship:  compass, speed, sail pips, hull bar (and IN IRONS / AGROUND when it happens)
 *   target:   class, distance, hull bar
 *   guns:     computer: port and starboard (yellow = loaded; a grey pie fills while reloading),
 *             an elevation gauge with the angle and the range, and the gun up / down icons with
 *             their keys (+ and -), which can be clicked;
 *             touch: only the angle and the range, next to the gun buttons (the fire buttons show the reload)
 * On touch screens the target card shows only in a fight (enemy within TARGET_CARD_RANGE_TOUCH).
 * The debug text (all the numbers, keys) shows with H on a computer or the panel switch.
 * A sound button (speaker icon) shows whether the sound is on; click or tap it to switch.
 * A chart button (map icon) opens and closes the sea chart (scenes/Chart.ts).
 * When a ship passes under a panel, the panel fades to see-through, so it never hides a ship.
 * Text uses the pixel fonts of text.ts, on whole pixels.
 */
export class Hud {
  /** True while the mouse holds a gun icon (computer). */
  raise = false;
  lower = false;
  private readonly touch: boolean;
  /** One Graphics per panel, so a whole panel can fade. */
  private readonly gfx: Record<PanelName | 'debug' | 'sound', Phaser.GameObjects.Graphics>;
  /** The plates drawn in the last frame, for the Christmas skin. */
  plateRects(): readonly Rect[] {
    return this.plates;
  }

  private plates: Rect[] = []; // the plates drawn this frame (the Christmas skin sits on them)
  private readonly fade: Record<PanelName, number> = { ship: 1, target: 1, guns: 1 };
  private readonly compass: Compass;
  private readonly speed: Phaser.GameObjects.Text;
  private readonly unit: Phaser.GameObjects.Text;
  private readonly status: Phaser.GameObjects.Text;
  private readonly targetText: Phaser.GameObjects.Text;
  private readonly targetFlag: Phaser.GameObjects.Image; // M4c-2: the target's flag on its card
  private readonly targetName: Phaser.GameObjects.Text; // LIFE-1: the ship's name under her class
  private readonly targetZone: Phaser.GameObjects.Zone; // JOB-1: a click on the card opens her window
  private nameCut = { key: '', words: '' }; // UI-12: a phone: the name as far as the metres leave room
  private readonly targetSpeed: Phaser.GameObjects.Text; // M4d-2: the target's speed at the right of its card (Y)
  private readonly elevation: Phaser.GameObjects.Text;
  private readonly range: Phaser.GameObjects.Text;
  private readonly cannons: Partial<Record<'port' | 'starboard', Phaser.GameObjects.Image>> = {}; // HC-6b: the cannon over each battery
  private readonly gunKeys: { text: Phaser.GameObjects.Text; dir: 'raise' | 'lower' }[] = []; // HC-6b: + and - beside the angle (only when you lay the guns by hand)
  private readonly gunHint: Phaser.GameObjects.Text;
  private readonly scene: Phaser.Scene;
  private readonly soundIcon: Phaser.GameObjects.Image;
  private readonly chartIcon: Phaser.GameObjects.Image;
  private readonly spyglassIcon: Phaser.GameObjects.Image;
  private readonly autoZoomIcon: Phaser.GameObjects.Image;
  private readonly clockIcon: Phaser.GameObjects.Image;
  private readonly lanternIcon: Phaser.GameObjects.Image; // LS-3b: the lantern button of the top row (a computer)
  private readonly shipCardIcon: Phaser.GameObjects.Image; // 13c: the ship card on the top row of a computer
  private readonly debugText: Phaser.GameObjects.Text;
  private layoutNow: { debugX: number; debugY: number; clock?: Rect; chart?: Rect } = { debugX: 0, debugY: 0 };
  private debugBeside: { x: number; y: number } | null = null;
  private debugScroll = 0;
  private debugScrollable = false;
  private debugLineH = 10;
  private debugBox: { x: number; y: number; w: number; h: number } | null = null;
  private readonly hint: Phaser.GameObjects.Text;
  private readonly versionText: Phaser.GameObjects.Text;
  private readonly ammoCounts: Phaser.GameObjects.Text[] = [];
  private readonly ammoKeys: Phaser.GameObjects.Text[] = [];
  private base: HudLayout = hudLayout(640, 360, false);
  private l: HudLayout = this.base;
  private targetShown = false; // M4b step 4: the target card is drawn this frame (Hud.targetRect)
  private covered = 0;
  /** ST-2: the phone's ship panel is open (what stands under it moves down). */
  isShipOpen(): boolean {
    return this.shipOpen;
  }
  private shipOpen = false; // phone: the full ship panel (compass, sails, bars) is open; closed = a mini panel (M3 step 7e)
  private lastSize = { w: 640, h: 360 };
  private shipZone?: Phaser.GameObjects.Zone;
  private topDy = -999; // M4d-2: phone: the sound and auto zoom buttons slide with the top panel (view/topPanel.ts)
  private topVisible = false;

  constructor(
    scene: Phaser.Scene,
    touch: boolean,
    onToggleSound: () => void,
    onToggleChart: () => void,
    onToggleSpyglass: () => void,
    onToggleAutoZoom: () => void,
    onShipConsole: () => void,
    onSpeed: () => void = () => undefined,
    onLantern: () => void = () => undefined,
    onTarget: () => void = () => undefined,
  ) {
    this.touch = touch;
    this.scene = scene;
    // Order matters (see the note about Text after Graphics in RangeRings.ts): the plates
    // and bars first, then the compass, then all text and icons on top.
    const graphics = (): Phaser.GameObjects.Graphics => scene.add.graphics().setScrollFactor(0).setDepth(100);
    this.gfx = { ship: graphics(), target: graphics(), guns: graphics(), debug: graphics(), sound: graphics() };
    this.compass = new Compass(scene);
    const text = (kind: TextKind, colour = '#ffffff'): Phaser.GameObjects.Text =>
      scene.add.text(0, 0, '', textStyle(kind, colour)).setScrollFactor(0).setDepth(104);
    this.speed = text('big');
    this.unit = text('small', '#cfe6f7').setText(tr('m/s'));
    this.status = text('main', '#ff8070');
    this.status.setShadow(1, 1, '#000000', 0, false, true); // MOB-1: read on snow and sand too
    this.targetText = text('small');
    this.targetZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(105);
    this.targetZone.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      onTarget();
    });
    this.targetFlag = scene.add.image(0, 0, 'flag-pirates').setOrigin(0, 0).setScrollFactor(0).setDepth(104).setVisible(false);
    this.targetName = text('small', '#ffe9b0');
    this.targetSpeed = text(this.touch ? 'main' : 'small', '#cfe6f7').setOrigin(1, 0);
    this.elevation = text('main').setOrigin(0.5, 0);
    this.range = text('main', '#cfe6f7').setOrigin(0.5, 0);
    this.gunHint = text('small', '#fff2c8').setDepth(127).setVisible(false);
    this.debugText = text('small');
    if (!touch) {
      for (let i = 0; i < 3; i++) {
        this.ammoCounts.push(text('small', '#ffffff').setOrigin(0.5, 1).setStroke('#000000', 3).setDepth(106));
        this.ammoKeys.push(text('small', '#cfe6f7').setOrigin(0.5, 1).setAlpha(0.8));
      }
    }
    this.hint = text('small', '#cfe6f7').setAlpha(0.75);
    this.versionText = text('small', '#cfe6f7').setOrigin(0.5, 1).setText(VERSION).setAlpha(0.5);

    if (!touch) {
      // HC-6b: a cannon over each battery (no zone on it: a click there still belongs to the sea behind), + and - to lay the guns by hand.
      this.cannons.port = scene.add.image(0, 0, 'icon-gun-left').setOrigin(0, 0).setScrollFactor(0).setDepth(104);
      this.cannons.starboard = scene.add.image(0, 0, 'icon-gun-right').setOrigin(0, 0).setScrollFactor(0).setDepth(104);
      for (const [label, dir] of [['-', 'lower'], ['+', 'raise']] as const) {
        const key = text('main', '#cfe6f7').setText(label).setOrigin(0.5);
        key.setInteractive(new Phaser.Geom.Rectangle(-5, -8, 18, 24), Phaser.Geom.Rectangle.Contains);
        const hold = (down: boolean): void => void (this[dir] = down);
        key.on('pointerdown', () => hold(true));
        for (const ev of ['pointerup', 'pointerout', 'pointerupoutside']) key.on(ev, () => hold(false));
        this.gunKeys.push({ text: key, dir });
      }
    }
    this.soundIcon = scene.add.image(0, 0, 'icon-sound-on').setScrollFactor(0).setDepth(104).setInteractive();
    this.soundIcon.on('pointerdown', () => onToggleSound());
    // Depth 126: above the open chart (120-122), so the same button closes it.
    this.chartIcon = scene.add.image(0, 0, 'icon-chart').setScrollFactor(0).setDepth(126).setInteractive();
    this.chartIcon.on('pointerdown', () => onToggleChart());
    // The spyglass: an icon on a computer (touch screens have their own button for it).
    this.spyglassIcon = scene.add.image(0, 0, 'icon-spyglass').setScrollFactor(0).setDepth(104).setInteractive().setVisible(!touch);
    this.spyglassIcon.on('pointerdown', () => onToggleSpyglass());
    this.lanternIcon = scene.add.image(0, 0, 'icon-lantern-on').setScrollFactor(0).setDepth(104).setInteractive().setVisible(false);
    this.lanternIcon.on('pointerdown', () => onLantern());
    this.autoZoomIcon = scene.add.image(0, 0, 'icon-autozoom-on').setScrollFactor(0).setDepth(104).setInteractive();
    this.autoZoomIcon.on('pointerdown', () => onToggleAutoZoom());
    // Squadrons 3 (your idea 9 Dec): the time-speed clock, the next icon of the top row (a computer; a phone has it above the binoculars).
    this.shipCardIcon = scene.add.image(0, 0, 'icon-ship').setScrollFactor(0).setDepth(104).setInteractive().setVisible(!touch);
    this.shipCardIcon.on('pointerdown', () => onShipConsole());
    this.clockIcon = scene.add.image(0, 0, clockKey(1)).setScrollFactor(0).setDepth(104).setInteractive().setVisible(false);
    this.clockIcon.on('pointerdown', () => onSpeed());
    // M4f-2: the ship panel opens the ship console: a click on a computer; on a phone a long press (a short tap still opens /
    // closes the full panel: the compass in its usual size).
    this.shipZone = scene.add.zone(0, 0, 10, 10).setOrigin(0, 0).setScrollFactor(0).setDepth(104).setInteractive();
    if (!touch) {
      this.shipZone.on('pointerdown', () => onShipConsole());
    } else {
      let timer: Phaser.Time.TimerEvent | null = null;
      let longDone = false;
      this.shipZone.on('pointerdown', () => {
        longDone = false;
        timer = scene.time.delayedCall(450, () => {
          longDone = true;
          onShipConsole();
        });
      });
      const release = (): void => {
        timer?.remove();
        timer = null;
      };
      this.shipZone.on('pointerout', release);
      this.shipZone.on('pointerupoutside', release);
      this.shipZone.on('pointerup', () => {
        if (!timer) return;
        release();
        if (longDone) return;
        this.shipOpen = !this.shipOpen;
        this.layout(this.lastSize.w, this.lastSize.h);
      });
    }
  }

  /** M4d-2 (phone): the sound and auto zoom buttons move up by `dy` and show or hide with the top panel. */
  slideTop(dy: number, visible: boolean): void {
    this.topDy = dy;
    this.topVisible = visible;
    this.placeTop();
  }

  private menuMode = false; // MOB-1: a touch screen at sea: the version is in the menu

  setMenuMode(on: boolean): void {
    if (on === this.menuMode) return;
    this.menuMode = on;
    this.placeTop();
  }

  private placeTop(): void {
    if (!this.touch) return;
    this.versionText.setVisible(!this.topVisible && !this.menuMode); // M4d-8 (B5): under the chevron; the open panel covers that place
    const l = this.base;
    const dy = this.topDy;
    for (const [icon, r] of [[this.soundIcon, l.sound], [this.autoZoomIcon, l.autoZoom]] as const) {
      icon.setPosition(r.x + r.w / 2, r.y + r.h / 2 + dy).setVisible(this.topVisible);
      if (this.topVisible) icon.setInteractive();
      else icon.disableInteractive();
    }
  }

  /** The screen got a new logical size: move the panels. */
  /** GN-2b: the rectangles of the panels on the screen now: a click inside one is the panel's, not the sea's. */
  panelRects(): Rect[] {
    const l = this.base === this.layoutNow ? this.base : (this.layoutNow as unknown as HudLayout);
    const list: (Rect | undefined)[] = [l.ship, this.touch ? undefined : l.guns, l.minimap, l.sound, l.chart, l.clock, l.shipCard, l.lantern, l.spyglass, l.autoZoom];
    return list.filter((r): r is Rect => !!r && r.w > 0 && r.h > 0);
  }

  layout(width: number, height: number): void {
    this.lastSize = { w: width, h: height };
    const l = hudLayout(width, height, this.touch, this.shipOpen);
    this.base = l;
    this.l = l;
    this.covered = 0;
    const s = l.ship;
    this.shipZone?.setPosition(s.x, s.y).setSize(s.w, s.h);
    if (l.compact && !this.shipOpen) {
      // Phone, panel closed: a small compass, the speed and the hull bar.
      this.compass.place(s.x + 15, s.y + s.h / 2, 10);
      this.speed.setStyle(textStyle('main')).setPosition(s.x + 31, s.y + 4);
    } else if (l.shipSmall) {
      // Phone (and, since M4b 5d, computer): a small compass and the speed in the 8 px font.
      this.compass.place(s.x + 22, s.y + s.h / 2, 18);
      this.speed.setStyle(textStyle('main')).setPosition(s.x + 46, s.y + 5);
    } else {
      this.compass.place(s.x + 32, s.y + s.h / 2, 26);
      this.speed.setStyle(textStyle('big')).setPosition(s.x + 64, s.y + 7);
    }
    // Status: just outside the panels (above my ship on a computer, below the target card on touch).
    this.status.setPosition(l.status.x, l.status.y);
    const gn = l.guns;
    const parts = gunPanelParts(gn);
    // M4e-5c (your test 6 Dec): no angle and range panel on a touch screen: the gun strip shows the range.
    this.elevation.setVisible(!this.touch).setPosition(Math.round(gn.x + gn.w / 2), gn.y + 7);
    this.range.setVisible(!this.touch).setPosition(Math.round(gn.x + gn.w / 2), gn.y + 16);
    this.cannons.port?.setPosition(Math.round(parts.port.x + parts.port.w / 2) - 12, gn.y + 1);
    this.cannons.starboard?.setPosition(Math.round(parts.starboard.x + parts.starboard.w / 2) - 12, gn.y + 1);
    this.gunKeys.forEach((k, i) => k.text.setPosition(i === 0 ? parts.middle.x + 7 : parts.middle.x + parts.middle.w - 7, gn.y + 12));
    // The version: under the gun strip on a computer (HC-6b: the strip has no room for it), under the chevron on a phone (M4d-4).
    this.versionText.setOrigin(0.5, 0).setPosition(Math.round(this.touch ? width / 2 : gn.x + gn.w / 2), this.touch ? 22 : gn.y + gn.h - 1);
    const so = l.sound;
    this.soundIcon.setPosition(so.x + so.w / 2, so.y + so.h / 2).setScale(Math.max(1, Math.floor((so.w * 0.8) / ICON_SIZE)));
    this.debugText.setPosition(l.debugX, l.debugY);
    this.layoutNow = l;
    const ch = l.chart;
    this.chartIcon.setPosition(ch.x + ch.w / 2, ch.y + ch.h / 2).setScale(Math.max(1, Math.floor((ch.w * 0.8) / ICON_SIZE)));
    const place = (icon: Phaser.GameObjects.Image, r: { x: number; y: number; w: number; h: number }): void => {
      icon.setPosition(r.x + r.w / 2, r.y + r.h / 2).setScale(Math.max(1, Math.floor((r.w * 0.8) / ICON_SIZE)));
    };
    place(this.spyglassIcon, l.spyglass);
    place(this.lanternIcon, l.lantern);
    place(this.autoZoomIcon, l.autoZoom);
    place(this.shipCardIcon, l.shipCard);
    this.placeClock();
    this.placeTop();
  }

  private clockSpeed = 1;

  /** UI 2: the clock is a row of watches growing to the right from its place in the top row; the key hints follow it. */
  private placeClock(): void {
    const l = this.layoutNow;
    const r = l.clock;
    if (!r || !l.chart) return;
    const k = Math.max(1, Math.floor((r.w * 0.8) / ICON_SIZE));
    const pad = Math.round((r.w - ICON_SIZE * k) / 2);
    this.clockIcon.setOrigin(0, 0.5).setScale(k).setPosition(r.x + pad, r.y + r.h / 2);
    this.clockIcon.input?.hitArea.setTo(0, 0, clockWidth(this.clockSpeed), ICON_SIZE);
    this.hint.setPosition(r.x + pad + clockWidth(this.clockSpeed) * k + pad + 6, l.chart.y + 4);
  }

  update(d: HudData): void {
    const { ship, sailing } = d;
    // Computer: the open tuning panel covers the right edge; the target card steps left of it.
    if (!this.touch && Math.round(d.coveredRightPx) !== this.covered) {
      this.covered = Math.round(d.coveredRightPx);
      const bt = this.base.target;
      this.l = { ...this.base, target: { ...bt, x: Math.max(HUD_MARGIN, bt.x - this.covered) } };
    }
    const l = this.l;
    // Touch: far enemies get no card (the red arrows at the screen edge tell the distance).
    const target = d.target && this.touch && !d.target.sunk && d.target.distance > TARGET_CARD_RANGE_TOUCH && !d.target.chosen ? null : d.target;
    this.targetShown = !!target;
    for (const g of Object.values(this.gfx)) g.clear();
    const plate = this.touch ? PANEL_ALPHA_TOUCH : PANEL_ALPHA;

    // --- See-through panels: fade a panel smoothly while a ship is under it. ---
    const step = Math.min(1, d.seconds * FADE_PER_SECOND);
    for (const name of ['ship', 'target', 'guns'] as PanelName[]) {
      const goal = panelCovers(l[name], d.ships) ? COVERED_ALPHA : 1;
      this.fade[name] += (goal - this.fade[name]) * step;
      this.gfx[name].setAlpha(this.fade[name]);
    }
    this.compass.setAlpha(this.fade.ship);
    for (const t of [this.speed, this.unit]) t.setAlpha(this.fade.ship);
    this.targetText.setAlpha(this.fade.target);
    if (!this.touch) this.versionText.setAlpha(0.5 * this.fade.guns);
    for (const t of [this.elevation, this.range, ...this.gunKeys.map((k) => k.text)]) t.setAlpha(this.fade.guns);
    // GH-1: the cannons over the strip dots dim with the dots
    const stripK = restMix(viewJson.gunHud.restStripAlpha, d.gunHudAlpha);
    for (const c of Object.values(this.cannons)) c.setAlpha(this.fade.guns * stripK);

    // --- Plates ---
    const panels: PanelName[] = (target ? ['ship', 'guns', 'target'] : ['ship', 'guns']).filter((n) => !(this.touch && n === 'guns')) as PanelName[];
    this.plates = panels.filter((n) => n !== 'target').map((n) => l[n]); // (JOB-1: no garland on the small target card)
    for (const name of panels) {
      const r = l[name];
      if (name === 'target') {
        this.gfx.target.fillStyle(0x04121c, TARGET_ALPHA).fillRoundedRect(r.x, r.y, r.w, r.h, 3).lineStyle(1, 0xcfe6f7, 0.3).strokeRoundedRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 3);
        continue;
      }
      this.gfx[name].fillStyle(0x000000, name === 'guns' ? GUNS_ALPHA : plate);
      this.gfx[name].fillRoundedRect(r.x, r.y, r.w, r.h, 6);
    }

    // --- My ship ---
    const s = l.ship;
    const gs = this.gfx.ship;
    this.compass.update({
      headingRad: ship.headingRad,
      windFromRad: d.wind.fromRad,
      windStrength: d.wind.strength,
      noGoDeg: sailing.noGoDeg,
      twaDeg: sailing.twaDeg,
      turnRad: d.turnRad,
    });
    this.compass.setFlag(d.myFlag ?? (ship.nation ? (ship.nation as FlagKey) : null)); // M4c-2: my own flag by the compass
    this.speed.setText(ship.speed.toFixed(1));
    const c = l.shipSmall;
    const mini = this.touch && c && !this.shipOpen;
    this.unit.setVisible(!mini).setPosition(this.speed.x + this.speed.width + 4, s.y + (c ? 6 : 15));
    if (mini) {
      // Closed phone panel: only the hull bar under the speed (tap the panel for the rest).
      const bar = { x: s.x + 31, y: s.y + s.h - 9, w: s.w - 31 - 6, h: 4 };
      this.bar(gs, bar, ship.hull / Math.max(1, d.hullMax));
      gs.fillStyle(0xffffff, 0.9);
      gs.fillRect(bar.x + Math.round(bar.w * d.repairSeaShare), bar.y - 2, 1, bar.h + 4);
      // HC-8: the sails set, four small pips right of the speed (the sail strip went, so they must be in sight).
      const set = Math.round(ship.sailLevel * SAIL_PIPS);
      for (let i = 0; i < SAIL_PIPS; i++) gs.fillStyle(0xf2e8c9, i < set ? 1 : 0.25).fillRect(s.x + s.w - 6 - (SAIL_PIPS - i) * 5 + 1, s.y + 5, 4, 8);
    }
    if (!mini) {
      // Sail icon and pips: filled = sails set. (Phone: smaller.)
      const px = s.x + (c ? 46 : 64);
      const py = s.y + (c ? 17 : 30);
      const pip = c ? 7 : 10;
      gs.fillStyle(0xf2e8c9, 1);
      gs.fillRect(px, py, 1, pip + 2);
      gs.fillTriangle(px + 2, py, px + 2, py + pip + 1, px + pip, py + pip + 1);
      const set = Math.round(ship.sailLevel * SAIL_PIPS);
      for (let i = 0; i < SAIL_PIPS; i++) {
        const x = px + pip + 6 + i * (pip + 4);
        if (i < set) {
          gs.fillStyle(0xffffff, 1);
          gs.fillRect(x, py + 1, pip, pip);
        } else {
          gs.lineStyle(1, 0xffffff, 0.5);
          gs.strokeRect(x + 0.5, py + 1.5, pip - 1, pip - 1);
        }
      }
      // A small hull icon in front of the hull bar (M3 step 4b), so each bar says what it is.
      const hullRow = { x: px, y: s.y + s.h - (c ? 10 : 12), w: s.w - (c ? 46 : 64) - 8, h: c ? 4 : 5 };
      const hullBar = this.withIcon(gs, 'hull', hullRow);
      this.bar(gs, hullBar, ship.hull / Math.max(1, d.hullMax));
      // A tick at the share that repair at sea can reach.
      gs.fillStyle(0xffffff, 0.9);
      gs.fillRect(hullBar.x + Math.round(hullBar.w * d.repairSeaShare), hullBar.y - 2, 1, hullBar.h + 4);
      if (d.repairPortShare > 0) gs.fillRect(hullBar.x + Math.round(hullBar.w * d.repairPortShare), hullBar.y - 2, 1, hullBar.h + 4);
      // Above the hull bar, two short bars side by side: sails (canvas) and crew (blue) (M3 step 4).
      this.conditionBars(gs, { x: hullRow.x, y: hullRow.y - (c ? 5 : 7), w: hullRow.w, h: c ? 2 : 3 }, d.sailShare, d.crewShare);
    }
    const inIrons = sailing.twaDeg < sailing.noGoDeg;
    const law = d.offender === 'inside' ? 'OFFENDER!' : d.offender === 'outside' ? `PARDON ${Math.ceil(d.pardonSeconds)}s` : '';
    const status = ship.sunk ? 'SUNK!' : ship.aground ? 'AGROUND!' : law !== '' ? law : ship.repairing ? 'REPAIRING' : d.safeWater ? 'SAFE WATER' : d.repairNote !== '' ? d.repairNote : inIrons ? (this.touch ? 'HEADWIND' : 'HEADWIND - SLOW') : '';
    const colour = status === 'REPAIRING' || status === 'SAFE WATER' ? '#7be07a' : d.offender === 'outside' && status === law ? '#ffd24a' : '#ff8070';
    paint(this.status, status, colour);

    // --- Target ---
    this.targetText.setVisible(target !== null);
    this.targetSpeed.setVisible(false);
    this.targetName.setVisible(false);
    this.targetFlag.setVisible(false);
    if (target) {
      // JOB-1 (your wish 22 Dec): small and light: the class (with "?" while it is a guess), her flag, her name, thin bars; a click opens the window.
      const t = l.target;
      const tg = target;
      const a = this.fade.target;
      paint(this.targetText, `${tg.words}${tg.sunk ? ' SUNK' : ''}`, tg.friend ? '#a8f0a0' : '#ffffff').setPosition(t.x + 6, t.y + 3);
      const tgFlag = tg.flag && !tg.sunk && this.scene.textures.exists(`flag-${tg.flag}`) ? tg.flag : null;
      if (tgFlag) this.targetFlag.setTexture(`flag-${tgFlag}`).setPosition(Math.round(this.targetText.x + this.targetText.width + 5), t.y + 4).setAlpha(a).setVisible(true);
      const words = tg.chased ? 'CHASING HER' : tg.name?.toUpperCase() ?? '';
      (this.touch ? this.targetName : paint(this.targetName, words)).setPosition(t.x + 6, t.y + 12).setAlpha(a).setVisible(true);
      // a computer: the distance only with the speed option (Y, your note 4 Dec); a phone always has it
      const side = this.touch || tg.speedMs !== undefined ? `${Math.round(tg.distance)} m${tg.repairing ? ' +' : ''}` : tg.repairing ? '+' : '';
      const line = tg.speedMs !== undefined && !tg.sunk ? `${side} ${tg.speedMs.toFixed(1)}m/s` : side;
      paint(this.targetSpeed, line).setPosition(t.x + t.w - 6, t.y + (line.length > 7 ? 12 : 3)).setAlpha(a).setVisible(line !== '');
      if (this.touch) {
        // UI-12: the metres in clear letters on a phone, under the flag; a long name makes way for them
        this.targetSpeed.setY(t.y + 12);
        const room = t.w - 14 - Math.ceil(this.targetSpeed.width);
        const key = `${words}|${room}`;
        if (key !== this.nameCut.key) {
          paint(this.targetName, words);
          for (let n = this.targetName.text.length - 1; this.targetName.width > room && n > 0; n--) this.targetName.setText(this.targetName.text.slice(0, n));
          this.nameCut = { key, words: this.targetName.text };
        } else paintRaw(this.targetName, this.nameCut.words);
      }
      const detail = tg.sunk ? 1 : tg.detail ?? 2;
      const row = { x: t.x + 6, y: t.y + t.h - 5, w: t.w - 12, h: 2 };
      if (detail >= 1) {
        const share = tg.hull / Math.max(1, tg.hullMax);
        this.bar(this.gfx.target, row, tg.sunk ? 0 : detail === 1 ? roughHull(share) : share); // M4b step 5a: 200-450 m = the rough look
      }
      if (!tg.sunk && detail >= 2) {
        const half = Math.floor((row.w - 3) / 2);
        for (const [x, share, colour] of [[row.x, tg.sailShare, SAILS_COLOUR], [row.x + half + 3, tg.crewShare, CREW_COLOUR]] as const) this.gfx.target.fillStyle(0xffffff, 0.18).fillRect(x, row.y + 3, half, 1).fillStyle(share > 0.25 ? colour : 0xe0533d, 1).fillRect(x, row.y + 3, Math.round(half * Math.max(0, Math.min(1, share))), 1);
      }
      this.targetZone.setPosition(t.x, t.y).setSize(t.w, t.h);
      // MOB-3: a ship lies under the card of a touch screen (it is see-through now): a tap there is a tap on the ship
      if (this.touch && this.fade.target < 0.6) this.targetZone.disableInteractive();
      else if (!this.targetZone.input?.enabled) this.targetZone.setInteractive({ useHandCursor: true });
    } else this.targetZone.disableInteractive();

    // --- Guns ---
    const gn = l.guns;
    const gg = this.gfx.guns;
    if (!this.touch) {
      this.gunDots(gg, ship, gn, restMix(viewJson.gunHud.restStripAlpha, d.gunHudAlpha));
      // The chasers' reload bars at the top of the panel (no gun, no bar).
      const cls = SHIP_CLASSES[ship.shipClass];
      const total = reloadSecondsOf(ship);
      const gun = (side: 'bow' | 'stern'): ChaserGun => ({ guns: cls ? gunsOn(cls, side) : 0, left: reloadLeft(ship, side), total });
      for (const bar of chaserBars(gn, gun('bow'), gun('stern'))) {
        gg.fillStyle(0x000000, 0.6);
        gg.fillRect(bar.track.x, bar.track.y, bar.track.w, bar.track.h);
        gg.fillStyle(bar.ready ? READY : 0x9aa5ad, bar.ready ? 1 : 0.85);
        gg.fillRect(bar.fill.x, bar.fill.y, bar.fill.w, bar.fill.h);
      }
    }
    if (!this.touch) this.gunPanelKeys(d, gn);
    this.elevation.setText(d.autoElevation ? tr('AUTO') : `${ship.elevationDeg.toFixed(1)}°`);
    if (!this.touch) {
      // NAV-2: on a quiet sea no frame stands over the panel: a small sign of the shot beside each battery (by hand + and - stand there: then the frame)
      const small = d.ammoSlots.length === 1 && d.autoElevation === true;
      this.ammoRow(gg, gn, small ? [] : d.ammoSlots, restMix(viewJson.gunHud.restAmmoAlpha, d.gunHudAlpha));
      if (small) this.shotSigns(gg, gn, d.ammoSlots[0]!);
    }
    this.range.setText(shown(`${Math.round(d.rangeM)} m`));

    // --- Sound button: a plate on touch screens (like the other buttons), the icon shows on / off. ---
    this.soundIcon.setTexture(d.soundOn ? 'icon-sound-on' : 'icon-sound-off');
    this.autoZoomIcon.setTexture(d.autoZoomOn ? 'icon-autozoom-on' : 'icon-autozoom-off');
    this.spyglassIcon.setAlpha(d.spyglassOn ? 1 : 0.85).setTint(d.spyglassOn ? 0xffe066 : 0xffffff);
    const mapOnButton = this.touch && d.minimapOn; // the minimap takes the chart button's place
    this.chartIcon.setVisible(!mapOnButton && !d.ordersOpen);
    if (this.touch) {
      for (const [b, top] of (mapOnButton ? [[l.sound, true], [l.autoZoom, true]] : [[l.sound, true], [l.autoZoom, true], [l.chart, false]]) as [Rect, boolean][]) {
        // (the chart button is in the minimap's place, bottom right; the sound and auto zoom plates slide with the top panel)
        if (top && !this.topVisible) continue;
        const y = b.y + (top ? this.topDy : 0);
        this.gfx.sound.fillStyle(0xffffff, 0.22);
        this.gfx.sound.fillRect(b.x, y, b.w, b.h);
        this.gfx.sound.lineStyle(1, 0xffffff, 0.6);
        this.gfx.sound.strokeRect(b.x + 0.5, y + 0.5, b.w - 1, b.h - 1);
      }
    }

    // --- Debug text (H) ---
    // Squadrons 3 (your note 9 Dec): the list (all bots of an arena) is taller than the screen: it shows as many lines as fit
    // and scrolls with the mouse wheel (or PageUp / PageDown); a line at the bottom says which lines are shown.
    const dx = this.debugBeside ? this.debugBeside.x : this.layoutNow.debugX;
    const dy = this.debugBeside ? this.debugBeside.y : this.layoutNow.debugY;
    let lines = d.debug ? d.debugLines.map((line) => shown(line)) : d.debugLines;
    let first = 0; // index of the first shown line
    this.debugScrollable = false;
    if (d.debug) {
      const room = Math.max(6, Math.floor((this.lastSize.h - dy - 92) / this.debugLineH)); // (the dashboard and the guns panel stand along the bottom edge)
      if (lines.length > room) {
        const inner = room - 1;
        const maxScroll = lines.length - inner;
        this.debugScroll = Math.min(maxScroll, Math.max(0, this.debugScroll));
        first = this.debugScroll;
        const part = lines.slice(first, first + inner);
        part.push(`-- lines ${first + 1}-${first + inner} of ${lines.length}: wheel / PgUp / PgDn --`);
        lines = part;
        this.debugScrollable = true;
      } else this.debugScroll = 0;
    }
    this.debugText.setVisible(d.debug).setText(d.debug ? lines.join('\n') : '');
    if (d.debug) {
      // A line longer than the screen is cut (the bot lines carry a lot): by the measured width of the widest line.
      const availW = this.lastSize.w - dx - 14;
      const w = this.debugText.width;
      if (w > availW && availW > 40) {
        const longest = lines.reduce((m, l) => Math.max(m, l.length), 1);
        const cut = Math.max(20, Math.floor((longest * availW) / w) - 1);
        this.debugText.setText(lines.map((l) => (l.length > cut ? `${l.slice(0, cut - 1)}~` : l)).join('\n'));
      }
      this.debugText.setPosition(dx, dy);
    }
    this.hint.setVisible(!d.debug && !this.touch && !l.narrow).setText(tr('M map (click: route)   V spyglass   H help'));
    this.debugBox = null;
    if (d.debug) {
      const b = this.debugText.getBounds();
      if (lines.length > 0 && b.height > 0) this.debugLineH = b.height / lines.length;
      this.gfx.debug.fillStyle(0x000000, DEBUG_PLATE_ALPHA); // M3 step 7c: lighter, the sea shows through
      this.gfx.debug.fillRoundedRect(b.x - 4, b.y - 3, b.width + 8, b.height + 6, 6);
      this.debugBox = { x: b.x - 4, y: b.y - 3, w: b.width + 8, h: b.height + 6 };
      for (const m of d.debugMarks ?? []) {
        const idx = d.debugLines.length - m.fromEnd - first; // the line's place among the shown ones
        if (idx < 0 || idx >= lines.length - (this.debugScrollable ? 1 : 0)) continue;
        this.gfx.debug.fillStyle(m.colour, 1).fillRect(b.x - 4, Math.round(b.y + idx * this.debugLineH), 3, Math.round(this.debugLineH));
      }
    }
  }

  /** Squadrons 3: the help text's plate (screen px), or null when it is not shown: the wheel over it scrolls the list. */
  debugBounds(): { x: number; y: number; w: number; h: number } | null {
    return this.debugBox;
  }

  /** Squadrons 3: scroll the help text by `lines` (negative: up). Returns false when the text does not scroll. */
  scrollDebug(lines: number): boolean {
    if (!this.debugScrollable) return false;
    this.debugScroll = Math.max(0, this.debugScroll + lines);
    return true;
  }

  /** How many lines a page of the help text moves. */
  debugPage(): number {
    return Math.max(3, Math.floor((this.lastSize.h - 130) / this.debugLineH) - 2);
  }

  /** LS-3b: the lantern icon of the top row (a computer): shown in a world with night and your ship afloat; lit or dark. */
  setLantern(show: boolean, lit: boolean): void {
    if (this.touch) return;
    this.lanternIcon.setVisible(show).setTexture(lit ? 'icon-lantern-on' : 'icon-lantern-off').setAlpha(lit ? 1 : 0.85);
    if (show) this.lanternIcon.setInteractive();
    else this.lanternIcon.disableInteractive();
  }

  /** Squadrons 3: the clock of the top row (a computer, Solo): the chosen time speed; gold while it runs faster, orange when held at x1. */
  setClock(show: boolean, speed: number, held: boolean): void {
    if (this.touch) return;
    this.clockIcon.setVisible(show);
    if (show) {
      this.clockIcon.setTexture(clockKey(speed, speed > 1 ? (held ? 'h' : 'r') : ''));
      if (this.clockSpeed !== speed) {
        this.clockSpeed = speed;
        this.placeClock();
      }
    }
    if (show) this.clockIcon.setInteractive();
    else this.clockIcon.disableInteractive();
  }

  /** My ship panel as it is now (a phone: mini or open), so the arena buttons can go under it. */
  shipRect(): { x: number; y: number; w: number; h: number } {
    return { ...this.base.ship };
  }

  /** The target card's place whether it is shown or not (M4b 5d: the foes list goes under it). */
  targetBox(): { x: number; y: number; w: number; h: number } {
    return { ...this.l.target };
  }

  /** M4b step 4: the target card as it is now, or null when it is not shown (the arena buttons go below it on touch screens). */
  targetRect(): { x: number; y: number; w: number; h: number } | null {
    return this.targetShown ? { ...this.l.target } : null;
  }

  /** Put the help text (H) at this screen place (right of the arena table), or null for its usual place. */
  setDebugBeside(at: { x: number; y: number } | null): void {
    this.debugBeside = at;
  }

  /** Sails (canvas colour) and crew (blue): two half-width bars on one line, each with its icon in front. */
  private conditionBars(g: Phaser.GameObjects.Graphics, r: Rect, sails: number, crew: number): void {
    const half = Math.floor((r.w - 3) / 2);
    for (const [x, share, colour, icon] of [
      [r.x, sails, SAILS_COLOUR, 'sails'],
      [r.x + half + 3, crew, CREW_COLOUR, 'crew'],
    ] as const) {
      const b = this.withIcon(g, icon, { x, y: r.y, w: half, h: r.h });
      const f = Math.max(0, Math.min(1, share));
      g.fillStyle(0xffffff, 0.18);
      g.fillRect(b.x, b.y, b.w, b.h);
      g.fillStyle(f > 0.25 ? colour : 0xe0533d, 1);
      g.fillRect(b.x, b.y, Math.round(b.w * f), b.h);
    }
  }

  /**
   * Computer (M3 step 4c): the three kinds of shot as small pixel icons above the guns panel,
   * how many broadsides are left above each (round shot is not counted yet), the key in front,
   * a yellow frame round the kind the guns load now; a kind that ran out is dimmed.
   */
  private ammoRow(g: Phaser.GameObjects.Graphics, gn: Rect, slots: readonly AmmoSlot[], k: number): void {
    // GH-1 (your design 25 Dec): a 28 x 28 frame per kind of shot: the key on a small plate above it, the icon in the frame, the number
    // inside at the bottom (white, black outline; 0 when none are left; the infinity sign for round shot). Quiet at rest, brighter while the guns work.
    const SCALE = 3;
    const FRAME = 28;
    const SLOT_W = 34;
    const x0 = Math.round(gn.x + gn.w / 2 - (slots.length * SLOT_W) / 2);
    const frameTop = gn.y - 4 - FRAME;
    slots.forEach((slot, i) => {
      const cx = x0 + i * SLOT_W + SLOT_W / 2;
      const fx = Math.round(cx - FRAME / 2);
      const badge = ammoBadge(slot);
      const size = ammoIconSize(slot.type);
      const ix = Math.round(cx - (size.w * SCALE) / 2);
      const iy = frameTop + 2 + Math.round((17 - size.h * SCALE) / 2);
      g.fillStyle(0x000000, 0.35 * k);
      g.fillRect(fx, frameTop, FRAME, FRAME);
      for (const p of ammoIconPixels(slot.type)) {
        g.fillStyle(p.colour, (badge.empty ? 0.35 : 1) * k);
        g.fillRect(ix + p.x * SCALE, iy + p.y * SCALE, SCALE, SCALE);
      }
      if (slot.loaded) g.lineStyle(2, READY, k);
      else g.lineStyle(1, 0x9aa5ad, 0.6 * k);
      g.strokeRect(fx + 0.5, frameTop + 0.5, FRAME - 1, FRAME - 1);
      // the key on a small plate above the frame
      g.fillStyle(0x000000, 0.35 * k);
      g.fillRect(Math.round(cx) - 6, frameTop - 12, 12, 11);
      this.ammoKeys[i]?.setText(slot.key).setPosition(Math.round(cx) + 1, frameTop - 2).setAlpha(this.fade.guns * k);
      const count = this.ammoCounts[i];
      if (badge.infinite) {
        if (count) paint(count, '').setAlpha(0);
        const px = Math.round(cx - INFINITY_SIZE.w / 2);
        const py = frameTop + FRAME - 3 - INFINITY_SIZE.h;
        const pixels = infinityPixels();
        g.fillStyle(0x000000, k);
        for (const p of pixels) for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) g.fillRect(px + p.x + dx, py + p.y + dy, 1, 1);
        g.fillStyle(0xffffff, k);
        for (const p of pixels) g.fillRect(px + p.x, py + p.y, 1, 1);
      } else if (count) {
        paint(count, badge.text, badge.empty ? '#ff8070' : '#ffffff').setPosition(Math.round(cx) + 1, frameTop + FRAME - 1).setAlpha(this.fade.guns * k);
      }
    });
    for (let i = slots.length; i < this.ammoKeys.length; i++) for (const t of [this.ammoKeys[i], this.ammoCounts[i]]) t?.setAlpha(0); // UI-12
  }

  /** NAV-2: the kind in the guns, small, beside each battery; under it how many broadsides are left (round shot: nothing). */
  private shotSigns(g: Phaser.GameObjects.Graphics, gn: Rect, slot: AmmoSlot): void {
    const size = ammoIconSize(slot.type);
    shotSpots(gn).forEach((at, i) => {
      g.fillStyle(0xcfd8dc, 0.3).fillRect(at.x - SHOT_W / 2, at.y - 7, SHOT_W, 14);
      const x = Math.round(at.x - size.w);
      const y = Math.round(at.y - size.h);
      for (const p of ammoIconPixels(slot.type)) g.fillStyle(p.colour, 1).fillRect(x + p.x * 2, y + p.y * 2, 2, 2);
      const count = this.ammoCounts[i];
      if (count) paint(count, slot.count, '#ffffff').setPosition(Math.round(at.x) + 1, gn.y + gn.h - 1).setAlpha(this.fade.guns);
    });
  }

  /**
   * Draw a tiny icon (view/barIcons.ts) at the left end of a bar's row, centred on the bar's height,
   * and return the room left for the bar itself (M3 step 4b).
   */
  private withIcon(g: Phaser.GameObjects.Graphics, name: BarIconName, r: Rect): Rect {
    const top = Math.round(r.y + r.h / 2 - barIconHeight(name) / 2);
    g.fillStyle(BAR_ICONS[name].colour, 1);
    for (const p of barIconPixels(name)) g.fillRect(r.x + p.x, top + p.y, 1, 1);
    const room = barIconWidth(name) + 2;
    return { x: r.x + room, y: r.y, w: Math.max(1, r.w - room), h: r.h };
  }

  /** A hull bar: dark track, coloured fill. */
  private bar(g: Phaser.GameObjects.Graphics, r: Rect, share: number): void {
    const f = Math.max(0, Math.min(1, share));
    g.fillStyle(0xffffff, 0.18);
    g.fillRect(r.x, r.y, r.w, r.h);
    g.fillStyle(barColour(f), 1);
    g.fillRect(r.x, r.y, Math.round(r.w * f), r.h);
  }

  /**
   * HC-6b (your design 21 Dec): a circle for every gun under the cannon of its side, in two rows when there are many. A circle fills as its
   * gun reloads: yellow = loaded, white = reloading (it grows), dark grey = no gunner for that gun. The cannon turns yellow when the whole
   * side is loaded.
   */
  private gunDots(g: Phaser.GameObjects.Graphics, ship: ShipState, gn: Rect, k: number): void {
    const cls = SHIP_CLASSES[ship.shipClass];
    if (!cls) return;
    const manned = Math.floor(crewOf(ship) / menPerGun(ship));
    const total = reloadSecondsOf(ship);
    const parts = gunPanelParts(gn);
    for (const side of ['port', 'starboard'] as const) {
      const n = gunsOn(cls, side);
      let loaded = 0;
      batteryDots(parts[side], n).forEach((d, i) => {
        const left = gunReloadLeft(ship, side, i);
        if (gunBroken(ship, side, i)) { // BT-1: a red cross in the place of the circle
          g.lineStyle(1.5, 0xe0533d, Math.max(k, 0.9));
          g.lineBetween(d.x - 2.5, d.y - 2.5, d.x + 2.5, d.y + 2.5).lineBetween(d.x - 2.5, d.y + 2.5, d.x + 2.5, d.y - 2.5);
          return;
        }
        const crewless = i >= manned;
        if (left <= 0 && !crewless) loaded++;
        g.fillStyle(0x000000, 0.7 * k);
        g.fillCircle(d.x, d.y, GUN_DOT_R + 0.5);
        g.fillStyle(crewless ? 0x4a5258 : left <= 0 ? READY : 0xcfd8dc, k);
        const f = crewless || left <= 0 ? 1 : Math.max(0.2, 1 - left / Math.max(total, left));
        g.fillCircle(d.x, d.y, GUN_DOT_R * Math.sqrt(f));
      });
      this.loaded[side] = loaded;
      this.cannons[side]?.setTint(loaded > 0 && loaded === n - brokenOn(ship, side) ? READY : loaded > 0 ? 0xffffff : 0x8a96a0);
    }
  }

  private readonly loaded = { port: 0, starboard: 0 };

  /** HC-6b: + and - while you lay the guns by hand; the keys of the part under the mouse in a small plate over the strip. */
  private gunPanelKeys(d: HudData, gn: Rect): void {
    for (const k of this.gunKeys) {
      if (k.text.visible === !d.autoElevation) continue;
      k.text.setVisible(!d.autoElevation);
      if (d.autoElevation) {
        k.text.disableInteractive();
        this[k.dir] = false;
      } else k.text.setInteractive();
    }
    const p = this.scene.input.activePointer;
    const part = d.covered ? null : gunPanelPartAt(gn, p.x, p.y);
    const cls = SHIP_CLASSES[d.ship.shipClass];
    this.gunHint.setVisible(part !== null && !!cls);
    if (!part || !cls) return;
    const side = part === 'middle' ? 'port' : part;
    const lines = gunPanelHint(part, this.loaded[side], gunsOn(cls, side), d.autoElevation === true, gunsOn(cls, 'bow'), gunsOn(cls, 'stern'));
    paint(this.gunHint, lines.join('\n'));
    const x = Math.round(Math.max(4, Math.min(this.lastSize.w - this.gunHint.width - 4, gn.x + gn.w / 2 - this.gunHint.width / 2)));
    const y = Math.round(gn.y - 52 - this.gunHint.height); // above the row of shot
    this.gunHint.setPosition(x, y);
    this.gfx.debug.fillStyle(0x000000, 0.7).fillRoundedRect(x - 5, y - 3, this.gunHint.width + 10, this.gunHint.height + 6, 4);
  }
}

/** The plate under the debug text (H): see-through, so the battle shows behind it (M3 step 7c). */
const DEBUG_PLATE_ALPHA = 0.3;

/** The debug lines: keys and every number we used while tuning. */
export function debugLines(info: {
  ship: ShipState;
  sailing: SailingInfo;
  wind: Wind;
  tick: number;
  rangeM: number;
  ballsFired: number;
  hullHits: number;
  gunsPerSide: number;
  viewWidthM: number;
  viewHeightM: number;
  zoom: number;
  logicalWidth: number;
  logicalHeight: number;
  pixelScale: number;
}): string[] {
  const deg = (n: number): string => String(Math.round(n) % 360).padStart(3, '0');
  const bearing = headingRadToBearingDeg(info.ship.headingRad);
  const windFrom = headingRadToBearingDeg(info.wind.fromRad);
  const salvos = info.ballsFired / Math.max(1, info.gunsPerSide);
  // Short lines (at most 38 characters), so the box stays left of the target card.
  return [
    `version ${VERSION}`,
    'A / D rudder     W / S sails',
    'CLICK the sea: aimed fire, 2x = volley',
    'B aimed / whole side',
    'TAB goals, SHIFT+TAB messages',
    '1 2 3 ammo   + / - guns up / down',
    'G board (close, slow)  window: 1-4',
    'Shift + / - or wheel: zoom',
    'O sound  M map + route  Y speeds  U ports  ESC',
    '',
    `heading ${deg(bearing)} ${compassPoint(bearing)}   sails ${Math.round(info.ship.sailLevel * 100)}%`,
    `speed ${info.ship.speed.toFixed(1)} m/s`,
    `wind from ${deg(windFrom)} ${compassPoint(windFrom)}, strength ${info.wind.strength.toFixed(2)}`,
    `wind angle ${Math.round(info.sailing.twaDeg)}, sail power ${Math.round(info.sailing.share * 100)}%`,
    `guns ${info.ship.elevationDeg.toFixed(1)}/${GUNS.maxElevationDeg} deg -> ${Math.round(info.rangeM)} m`,
    info.ballsFired === 0 ? 'hits: no shots yet' : `hits ${info.hullHits} / ${info.ballsFired} balls`,
    info.ballsFired === 0 ? '' : `   = ${(info.hullHits / salvos).toFixed(2)} per salvo of ${info.gunsPerSide}`,
    `view ${Math.round(info.viewWidthM)} x ${Math.round(info.viewHeightM)} m, zoom x${info.zoom}`,
    `screen ${info.logicalWidth} x ${info.logicalHeight}, pixel x${info.pixelScale}`,
    `tick ${info.tick}`,
  ];
}
