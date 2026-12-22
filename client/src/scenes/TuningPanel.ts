import { devUnlocked } from '../view/devUnlock';
import { CodeDialog } from './CodeDialog';
import GUI from 'lil-gui';
import { TEST_BUILD } from '../assets';
import { GUNS, SHIP_CLASSES } from '../sim/data';

/** What the second ship does: lie still, sail round a circle, or fight you (the bot, M2 step 4). */
export type TargetBehaviour = 'moored' | 'circle' | 'bot';

/** Everything the sliders change. The scene reads these values every frame. */
export interface TuningValues {
  pixelsPerMetre: number;
  zoom: number;
  logicalHeight: number;
  speedScale: number;
  combatCamera: boolean;
  autoZoom: boolean;
  closeFightRange: number; // metres
  shipArt: 0 | 16 | 32; // 0 = plain boxes, else pictures in that many directions
  detailAtZoom: boolean; // use the double-detail pictures at zoom x2
  rangeRings: boolean;
  targetClass: string;
  targetBehaviour: TargetBehaviour; // what ship 2 does
  targetSailsPercent: number; // its sail setting while moving
  targetCircleRadius: number; // metres
  windFromBearingDeg: number; // compass degrees, where the wind comes from
  windStrength: number; // 0..1
  windDrift: boolean;
  debugText: boolean; // the debug text with keys and numbers (H on a computer)
  minimap: boolean; // the small map on the screen
  worldTurns: boolean; // M4f-1: the world turns around your ship (its bow to the north-east); off = the ship turns (the old look)
  fog: boolean; // drifting fog banks
  daylight: boolean; // LS-2: night and day (a new sea)
  weather: boolean; // LS-3: rain, squalls, waterspouts, snow (a new sea)
  shipBars: boolean; // a small hull bar over every ship
  shipSpeeds: boolean; // M4-6: the speed of every ship in view beside its name (Y on a computer; off by default)
  christmas: boolean; // 3l: the Christmas skin (snow, baubles, garland, wreaths); it only shows from 1 Dec to 7 Jan
  huntPlayer: boolean; // TEST (M4b 5b-2): warships and pirates are told where you are every 20 s
  lanRules: boolean; // TEST (MP-2): LAN rules in Solo: the sea never stops, windows close by timers, x1 only, a new sloop 30 s after a loss
  hidePirates: boolean; // TEST (M4b 5b-2b3): every bot pirate sails under a false flag (shown beyond 300 m)
  enemyCount: number; // how many bots fight you (1-40; 0 = random, data/fleet.json); used when a battle starts
  botClasses: string; // M3 step 7d: the classes of the next battle's bots: 'mix' or one class for all
  sound: boolean; // sound effects on / off (M on a computer)
  volume: number; // 0..1
  screenShake: boolean; // shake the view when your ship is hit or fires
  arenaSpeed: number; // the auto-bot arena runs this many times faster than real time
  arenaBots: number; // bots in the next arena (4-10, at least 30% traders; M3 step 7f)
  economyWindow: boolean; // E1-4: a button in the gears: shows the economy window for 30 s (key P)
  portStats: boolean; // MP 19: the port counters under the port names on the field (debug; the card has them now)
  portFinance: boolean; // UI-6: the money of a port in its card (the arena shows it always; here for Solo and LAN, debug)
  botEyes: boolean; // M4b step 4: the arena screen shows only what the watched bot sees (B, the EYES button)
}

/** Read-only numbers shown in the panel. The scene fills them in. */
export interface TuningInfo {
  pixelScale: string;
  view: string;
  zoomNow: string;
}

export interface TuningCallbacks {
  /** M4f-1: the view mode changed (world turns / ship turns): the scene keeps the choice. */
  onWorldTurns: (on: boolean) => void;
  onLogicalHeight: (height: number) => void;
  onSpeedScale: (scale: number) => void;
  /** Put the target on your starboard beam at this distance (metres). */
  onPlaceTarget: (distance: number) => void;
  /** The target class was changed: swap the ship, keep its place. */
  onTargetClass: () => void;
  /** The wind sliders moved. */
  onWind: (fromBearingDeg: number, strength: number) => void;
  onWindDrift: (on: boolean) => void;
  /** TEST: bots are told where you are (M4b step 5b-2). */
  onHuntPlayer: (on: boolean) => void;
  onHidePirates: (on: boolean) => void;
  /** TEST (MP-2): LAN rules on / off. */
  onLanRules: (on: boolean) => void;
  /** The circle radius changed: start a new circle from where the target is now. */
  onTargetCircle: () => void;
  /** The target behaviour changed (moored / circle / bot). */
  onTargetBehaviour: () => void;
  /** Start the duel again: a new world, both ships repaired. */
  onRestart: () => void;
  /** Put the target `distance` metres to windward of you (the bot comes down on you at once). */
  onPlaceUpwind: (distance: number) => void;
  /** Start counting your hits again. */
  onResetHits: () => void;
  /** The auto-bot arena (M3 step 2). */
  onArena: () => void;
  onLeaveArena: () => void;
  onArenaSpeed: (x: number) => void;
  onDownloadLog: () => void;
  /** E1-4: ask the LAN host that served this page to start again (a new world, the lobby; `npm run serve` brings it back). */
  onRestartServer: () => void;
}

/**
 * The lil-gui panel for the scale test (top right). Drag a slider, see the result at once.
 * It is a tool for us, not part of the game; it will be hidden in the release build later.
 */
export class TuningPanel {
  readonly values: TuningValues;
  readonly info: TuningInfo = { pixelScale: '', view: '', zoomNow: '' };
  private readonly gui: GUI;
  private readonly zoomController;
  private readonly debugController;
  private readonly soundController;
  private readonly arenaSpeedController;
  private gearFit: (() => void) | null = null;
  private readonly dialog = new CodeDialog();
  private gearPos: { topCss: number; rightCss: number } | null = null;

  constructor(start: TuningValues, callbacks: TuningCallbacks, startClosed: boolean) {
    this.values = { ...start };
    const v = this.values;
    this.gui = new GUI({ title: 'Tuning' });
    // The single-file test build for testers (npm run build:test): no tuning panel.
    if (TEST_BUILD) this.gui.hide();
    // Audit of 5 Dec (D105): the gear is locked until the code of the day is given (view/devUnlock.ts). While locked the panel
    // starts closed on every device, and a click on the gear asks for the code instead of opening it.
    const locked = !devUnlocked();
    this.gui.domElement.addEventListener(
      'click',
      (e) => {
        if (devUnlocked() || !this.gui._closed) return;
        const title = this.gui.domElement.querySelector(':scope > .lil-title');
        if (!title || !(e.target instanceof Node) || !title.contains(e.target)) return;
        e.stopPropagation();
        e.preventDefault();
        this.dialog.show(() => this.gui.open());
      },
      true,
    );
    if (startClosed || locked) {
      // Touch screens: when closed, the panel is a small gear button in the corner, so it covers
      // nothing; opened, it is the full panel (it scrolls when it is taller than the screen).
      const root = this.gui;
      const fit = (): void => {
        const closed = root._closed;
        root.title(closed ? '\u2699' : 'Tuning');
        root.domElement.style.setProperty('--width', closed ? '44px' : '245px');
        this.fitGear();
      };
      this.gearFit = fit;
      root.onOpenClose((changed) => {
        if (changed === root) fit();
      });
      root.close();
      fit();
    }

    const view = this.gui.addFolder('View');
    view.add(v, 'pixelsPerMetre', 0.5, 3, 0.5).name('pixels / metre');
    this.zoomController = view.add(v, 'zoom', 1, 3, 0.5).name('zoom (sailing)');
    view
      .add(v, 'logicalHeight', 160, 480, 20)
      .name('logical height')
      .onFinishChange((h: number) => callbacks.onLogicalHeight(h));
    view.add(v, 'combatCamera').name('camera looks ahead');
    view.add(v, 'autoZoom').name('auto combat zoom');
    view.add(v, 'closeFightRange', 60, 250, 10).name('close fight (m)');
    view.add(v, 'rangeRings').name('range rings');
    this.debugController = view.add(v, 'debugText').name('debug text (H)');
    view.add(v, 'minimap').name('minimap');
    view.add(v, 'worldTurns').name('world turns (not the ship)').onChange((on: boolean) => callbacks.onWorldTurns(on));
    view.add(v, 'fog').name('fog');
    view.add(v, 'daylight').name('night and day (next sea)'); // LS-2
    view.add(v, 'weather').name('weather (next sea)'); // LS-3
    view.add(v, 'shipBars').name('ship bars');
    view.add(v, 'shipSpeeds').name('ship speeds (Y)');
    view.add(v, 'christmas').name('Christmas look (1 Dec - 7 Jan)');

    // The auto-bot arena (M3 step 2): bots fight each other, you watch; a test tool.
    const arena = this.gui.addFolder('Auto-bot (test)');
    arena.add(v, 'arenaBots', 4, 30, 1).name('bots (next arena)');
    arena.add(v, 'botEyes').name("bot's eyes (B)").listen();
    view.add(v, 'economyWindow').name('economy window, 30 s (P)').listen();
    view.add(v, 'portStats').name('port counters on the field').listen();
    view.add(v, 'portFinance').name('port money in the card').listen();
    arena.add({ start: () => callbacks.onArena() }, 'start').name('start auto-bot');
    arena.add({ leave: () => callbacks.onLeaveArena() }, 'leave').name('leave auto-bot');
    this.arenaSpeedController = arena.add(v, 'arenaSpeed', [1, 2, 4, 8]).name('time speed').onChange((x: number) => callbacks.onArenaSpeed(Number(x)));
    arena.add({ log: () => callbacks.onDownloadLog() }, 'log').name('download log');
    arena.add({ restart: () => callbacks.onRestartServer() }, 'restart').name('restart server (LAN host)');
    arena.close();
    // Solo test aids (M4b step 5b-2): off by default, the battle log marks it.
    const solo = this.gui.addFolder('Solo (test)');
    solo.add(v, 'huntPlayer').name('bots hunt me').onChange((on: boolean) => callbacks.onHuntPlayer(on));
    solo.add(v, 'lanRules').name('LAN rules (MP test)').onChange((on: boolean) => callbacks.onLanRules(on));
    solo.add(v, 'hidePirates').name('pirates hide (false flag)').onChange((on: boolean) => callbacks.onHidePirates(on));
    solo.close();

    const fx = this.gui.addFolder('Sound & effects');
    this.soundController = fx.add(v, 'sound').name('sound (M)');
    fx.add(v, 'volume', 0, 1, 0.05).name('volume');
    fx.add(v, 'screenShake').name('screen shake');
    view.add(this.info, 'pixelScale').name('pixel scale').listen().disable();
    view.add(this.info, 'view').name('view (m)').listen().disable();
    view.add(this.info, 'zoomNow').name('zoom now').listen().disable();

    const art = this.gui.addFolder('Art (test)');
    art.add(v, 'shipArt', { boxes: 0, '16 directions': 16, '32 directions': 32 }).name('ships');
    art.add(v, 'detailAtZoom').name('detail at zoom x2');

    const wind = this.gui.addFolder('Wind');
    const windChanged = (): void => callbacks.onWind(v.windFromBearingDeg, v.windStrength);
    wind.add(v, 'windFromBearingDeg', 0, 359, 1).name('from (base, deg)').onChange(windChanged);
    wind.add(v, 'windStrength', 0, 1, 0.05).name('strength').onChange(windChanged);
    wind.add(v, 'windDrift').name('drift').onChange((on: boolean) => callbacks.onWindDrift(on));

    const sailing = this.gui.addFolder('Sailing');
    sailing
      .add(v, 'speedScale', 0.5, 2, 0.1)
      .name('speed scale')
      .onChange((s: number) => callbacks.onSpeedScale(s));

    const target = this.gui.addFolder('Target');
    target
      .add(v, 'targetBehaviour', { 'bot (fights you)': 'bot', 'circle (slow)': 'circle', moored: 'moored' })
      .name('behaviour')
      .onChange(() => callbacks.onTargetBehaviour());
    target.add(v, 'enemyCount', 0, 40, 1).name('bots (0 = 24-28 random)');
    target.add(v, 'botClasses', ['mix', ...Object.keys(SHIP_CLASSES)]).name('bot classes (next battle)');
    target.add({ restart: () => callbacks.onRestart() }, 'restart').name('restart battle');
    target
      .add(v, 'targetClass', Object.keys(SHIP_CLASSES))
      .name('class of ship 2 (now)')
      .onChange(() => callbacks.onTargetClass());
    const place = {
      at100: () => callbacks.onPlaceTarget(100),
      at150: () => callbacks.onPlaceTarget(150),
      at200: () => callbacks.onPlaceTarget(200),
      at400: () => callbacks.onPlaceTarget(400),
      upwind: () => callbacks.onPlaceUpwind(400),
    };
    target.add(place, 'at100').name('put at 100 m');
    target.add(place, 'at150').name('put at 150 m');
    target.add(place, 'at200').name('put at 200 m');
    target.add(place, 'at400').name('put at 400 m');
    target.add(place, 'upwind').name('put 400 m upwind');
    target.add(v, 'targetSailsPercent', 0, 100, 5).name('circle sails %');
    target
      .add(v, 'targetCircleRadius', 60, 400, 10)
      .name('circle radius (m)')
      .onFinishChange(() => callbacks.onTargetCircle());

    // Accuracy (plan 4.4): these change the numbers from guns.json while the game runs.
    // Write the values you like back into guns.json; tools/hit_table.py shows what they mean.
    const accuracy = this.gui.addFolder('Accuracy');
    accuracy.add(GUNS, 'gunSigmaDeg', 0, 4, 0.1).name('gun sigma (deg)');
    accuracy.add(GUNS, 'salvoSigmaDeg', 0, 3, 0.1).name('salvo sigma (deg)');
    accuracy.add({ reset: () => callbacks.onResetHits() }, 'reset').name('reset hit count');

    // After any change, give the keyboard back to the game. Otherwise a focused
    // drop-down list or number box keeps the keys, and W A S D stop steering the ship.
    this.gui.onFinishChange(() => releaseFocus());
    // Buttons and check boxes report no "finished change", so also release after a click on them.
    // Boxes you type in (numbers) and drop-down lists keep the focus while you use them.
    this.gui.domElement.addEventListener('click', (event) => {
      const el = event.target;
      const typing = el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && el.type !== 'checkbox');
      if (!typing) releaseFocus();
    });

    if (startClosed) this.gui.close();
  }

  /**
   * Phone, panel closed (M3 step 7e): the gear is see-through and sits near the right edge, a little under the
   * top of the minimap (topCss / rightCss in CSS pixels); opened, the panel goes back to the corner.
   */
  /** M4e-3: hide the gear (and the panel) while a full screen such as the boarding screen is up. */
  setShown(on: boolean): void {
    const want = on && !TEST_BUILD ? '' : 'none';
    if (this.gui.domElement.style.display !== want) this.gui.domElement.style.display = want;
  }

  /** The code dialog is open (Solo stands still meanwhile). */
  askingCode(): boolean {
    return this.dialog.isOpen();
  }

  /** M4e-5c: on a touch screen the gear is a button of the top panel; the panel's own closed title (the page gear) hides. */
  useGearButton(): void {
    this.gearButton = true;
    this.gearFit?.();
    this.fitGear();
  }

  /** M4e-5c: the gear button was tapped: open the panel (after the code of the day when locked, D105). */
  openFromButton(): void {
    if (TEST_BUILD) return;
    if (devUnlocked()) this.gui.open();
    else this.dialog.show(() => this.gui.open());
  }

  private gearButton = false;

  placeGear(topCss: number, rightCss: number): void {
    this.gearPos = { topCss, rightCss };
    this.gearFit?.();
  }

  private fitGear(): void {
    const style = this.gui.domElement.style;
    style.setProperty('visibility', this.gearButton && this.gui._closed ? 'hidden' : 'visible');
    if (this.gui._closed && this.gearPos) {
      style.setProperty('top', `${Math.round(this.gearPos.topCss)}px`);
      style.setProperty('right', `${Math.round(this.gearPos.rightCss)}px`);
      style.setProperty('opacity', '0.4');
    } else {
      style.removeProperty('top');
      style.removeProperty('right');
      style.removeProperty('opacity');
    }
  }

  /** Width of the open panel in CSS pixels (0 when closed), so the minimap can step aside. */
  openWidthCss(): number {
    // M3 step 6e (speed): reading offsetWidth makes the browser lay the page out again; it was read
    // twice a frame. Now a ResizeObserver tells us when the width changes, and we keep the number.
    if (this.gui._closed) return 0;
    if (this.widthCss < 0) {
      this.widthCss = this.gui.domElement.offsetWidth;
      if (typeof ResizeObserver !== 'undefined') {
        new ResizeObserver(() => {
          this.widthCss = this.gui.domElement.offsetWidth;
        }).observe(this.gui.domElement);
      }
    }
    return this.widthCss;
  }

  /** The open panel's width in CSS pixels, kept up to date by a ResizeObserver (-1: not measured yet). */
  private widthCss = -1;

  /** The M key switches the sound; keep the check box in step. */
  toggleSound(): void {
    this.values.sound = !this.values.sound;
    this.soundController.updateDisplay();
  }

  /** The H key switches the debug text; keep the check box in step. */
  toggleDebugText(): void {
    this.values.debugText = !this.values.debugText;
    this.debugController.updateDisplay();
  }

  /** The arena's speed changed by the key T or the button; keep the list in step. */
  setArenaSpeed(x: number): void {
    this.values.arenaSpeed = x;
    this.arenaSpeedController.updateDisplay();
  }

  /** The auto-zoom button and the mouse wheel switch the combat zoom; keep the check box in step. */
  setAutoZoom(on: boolean): void {
    this.values.autoZoom = on;
    this.gui.controllersRecursive().forEach((c) => c.updateDisplay());
  }

  /** The keys and the zoom button change the zoom too; keep the slider in step. */
  setZoom(zoom: number): void {
    this.values.zoom = zoom;
    this.zoomController.updateDisplay();
  }
}

/** Take the keyboard focus away from any panel control (input, select, button). */
export function releaseFocus(): void {
  const el = document.activeElement;
  if (el instanceof HTMLElement && el !== document.body) el.blur();
}
