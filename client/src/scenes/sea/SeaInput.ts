import { PinchTracker, onSea, onAimSea } from '../../view/pinch';
import { tapDoes } from '../../view/touchHelm';
import { DoubleTap } from '../../view/doubleTap';
import { plunderWindow, choiceForKey } from '../../view/boardingUi';
import { stepMessageSize } from '../../view/messageSize';
import Phaser from 'phaser';
import viewJson from '../../data/view.json';
import { sailPedal } from '../../view/sailPedal';
import { AMMO } from '../../sim/data';
import { GUNS } from '../../sim/data';
import { wheelAction } from '../../view/wheelZoom';
import { makeHudIcons } from '../icons';
import type { KeyMap } from './frame';
import type { SeaScene } from '../SeaScene';

/**
 * Keys for the guns up / down: "+" and "-" on the main keyboard and on the number pad.
 * Browsers disagree on the codes of the main keys (Chrome/Safari 187/189, Firefox 61/173), so we take both.
 */
const RAISE_KEY_CODES = [187, 61, 107];
const LOWER_KEY_CODES = [189, 173, 109];

const ELEVATION_DEG_PER_SECOND = 4; // + / - held (the bot uses the same rate, data/bots.json)
const SAIL_STEP = 0.25; // W / S change the sails by 25% per key press

/** What this part takes from the scene. */
type Sea = Pick<
  SeaScene,
  'input' | 'cursors' | 'modHeld' | 'events' | 'keys' | 'enterKey' | 'escKey' | 'hud' | 'boardScreen' | 'paused' | 'ordersWindow' | 'targetWindow' |
  'boardingUi' | 'windows' | 'messages' | 'windowRects' | 'chart' | 'houses' | 'spyglassLeft' | 'panel' | 'scale' | 'setTextBig' | 'shipConsole' |
  'thumbs' | 'fightView' | 'fightZoom' | 'announce' | 'touch' | 'aim' | 'arena' | 'ended' | 'time' | 'course' | 'mapBigUntil' | 'screenMode' |
  'joystick' | 'squad' | 'toWorld' | 'shownZoom' | 'say' | 'villageScreen' | 'choiceNote' | 'sim' | 'counters' | 'myId' | 'fights' | 'ship' | 'plates' |
  'toggleLanterns' | 'economyWindow' | 'arenaMode' | 'signButton' | 'toggleConsole' | 'session' | 'lastRudder' | 'elevationDeg' | 'gunPokeUntil' |
  'touchMenu' | 'anyCardOpen' | 'uiLockUntil' | 'minimap'
> & Phaser.Scene;

/** AU2-9: the keyboard, the mouse and the fingers: what a key or a press means, and whether it is the sea's at all or a window's. The answers go to the parts (aim, course, joystick) or become commands. */
export class SeaInput {
  private readonly sea: Sea;

  constructor(sea: Sea) {
    this.sea = sea;
  }

  private sailHeld = 0; // seconds a sail key has been held (gas pedal)
  private sailHeldLevel: number | null = null;
  private ringDown: { x: number; y: number } | null = null; // UI-6: where a press began (a tap on a port's ring is a press and a release in one place)
  private readonly pinch = new PinchTracker();
  private readonly doubleTap = new DoubleTap(); // M4d-6
  private mendKey!: Phaser.Input.Keyboard.Key;
  private backspaceKey?: Phaser.Input.Keyboard.Key;
  private choiceKeys: Phaser.Input.Keyboard.Key[] = [];
  private raiseKeys: Phaser.Input.Keyboard.Key[] = [];
  private lowerKeys: Phaser.Input.Keyboard.Key[] = [];
  private ammoKeys: Phaser.Input.Keyboard.Key[] = [];

  /** The keyboard. */
  createKeys(): void {
    const keyboard = this.sea.input.keyboard;
    if (!keyboard) {
      throw new Error('Keyboard input is not available');
    }
    this.sea.cursors = keyboard.createCursorKeys();
    const modSync = (e: KeyboardEvent): void => void (this.sea.modHeld = e.ctrlKey || e.metaKey);
    window.addEventListener('keydown', modSync);
    window.addEventListener('keyup', modSync);
    window.addEventListener('blur', () => void (this.sea.modHeld = false));
    this.sea.events.once('shutdown', () => {
      window.removeEventListener('keydown', modSync);
      window.removeEventListener('keyup', modSync);
    });
    this.sea.keys = keyboard.addKeys('N,W,A,S,D,Z,X,SHIFT,CTRL,Q,E,R,F,G,H,I,J,M,O,Y,V,T,L,B,C,U,P,K,SPACE') as KeyMap;
    this.raiseKeys = RAISE_KEY_CODES.map((code) => keyboard.addKey(code));
    this.lowerKeys = LOWER_KEY_CODES.map((code) => keyboard.addKey(code));
    this.ammoKeys = [Phaser.Input.Keyboard.KeyCodes.ONE, Phaser.Input.Keyboard.KeyCodes.TWO, Phaser.Input.Keyboard.KeyCodes.THREE].map((code) => keyboard.addKey(code));
    this.choiceKeys = [Phaser.Input.Keyboard.KeyCodes.ONE, Phaser.Input.Keyboard.KeyCodes.TWO, Phaser.Input.Keyboard.KeyCodes.THREE, Phaser.Input.Keyboard.KeyCodes.FOUR, Phaser.Input.Keyboard.KeyCodes.FIVE].map((code) => keyboard.addKey(code)); // M4-4: the plunder window (5: CR-4a)
    this.mendKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.COMMA); // CR-4b2
    this.backspaceKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.BACKSPACE);
    keyboard.addCapture(Phaser.Input.Keyboard.KeyCodes.TAB); // the browser must not move the focus
    this.sea.enterKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER);
    this.sea.escKey = keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC);
    keyboard.on('keydown-PAGEUP', () => this.sea.hud.scrollDebug(-this.sea.hud.debugPage())); // Squadrons 3: the help list (H) scrolls by pages
    keyboard.on('keydown-PAGEDOWN', () => this.sea.hud.scrollDebug(this.sea.hud.debugPage()));
    makeHudIcons(this.sea);
  }

  /** The wheel and the pinch: the zoom, the letters of a parchment. */
  listenZoom(): void {
    // Mouse wheel: roll to zoom in and out (this turns the automatic combat zoom off: you took over; rolling out at
    // the lowest zoom opens the spyglass for a few seconds);
    // press the wheel to look through the spyglass.
    this.sea.input.on('wheel', (p: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
      if (this.sea.boardScreen.isOpen()) return; // BS-1b: there the wheel looks closer at the two ships
      if (this.sea.paused) return; // LIFE-1: the wheel scrolls the statistics of the pause window
      const over = (r: { x: number; y: number; w: number; h: number } | null): boolean => r !== null && p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
      if (this.sea.ordersWindow.isOpen() && over(this.sea.ordersWindow.bounds())) return stepMessageSize(-dy); // UI-10: the wheel over the orders: the letters
      if (over(this.sea.targetWindow.bounds())) return this.sea.targetWindow.setLarge(dy < 0);
      if (over(this.sea.boardingUi.toastBounds())) return; // (the message itself listens to the wheel)
      if (this.sea.windows.any('list')) return; // TAV-4 (your test 23 Dec): under MESSAGES or GOALS the wheel scrolls their list, never the sea
      if (this.sea.messages.over(p.x, p.y)) return; // the wheel over the messages list scrolls the list
      if (this.sea.windowRects().some((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) && !this.sea.chart.isOpen()) return; // HC-4: the wheel over a card or a window never zooms the sea
      if (this.sea.houses.portCard.isOpen()) return;
      const dbg = this.sea.hud.debugBounds(); // Squadrons 3: the wheel over the help list (H) scrolls it
      if (dbg && p.x >= dbg.x && p.x <= dbg.x + dbg.w && p.y >= dbg.y && p.y <= dbg.y + dbg.h && this.sea.hud.scrollDebug(Math.sign(dy) * 3)) return;
      if (this.sea.chart.isOpen()) return; // M4d-3: the wheel zooms the chart while it is open
      // Rolling out at the lowest zoom opens the spyglass look-out for a few seconds (view/wheelZoom.ts).
      const action = wheelAction(dy, this.sea.spyglassLeft > 0, this.sea.panel.values.zoom <= (viewJson.manualZoomSteps[0] ?? 1) + 1e-6);
      if (action === null) return;
      if (action === 'spyglassOn') this.sea.spyglassLeft = viewJson.spyglassSeconds;
      else if (action === 'spyglassOff') this.sea.spyglassLeft = 0;
      else {
        this.sea.panel.setAutoZoom(false);
        this.stepManualZoom(action === 'zoomIn' ? 1 : -1);
      }
    });
    this.sea.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.middleButtonDown()) this.toggleSpyglass();
    });
    // M4-6: two fingers on the sea pinch to zoom (a phone or an iPad); the automatic combat zoom steps aside, as for the wheel.
    this.sea.input.on('pointermove', () => {
      const a = this.sea.input.pointer1;
      const b = this.sea.input.pointer2;
      const w = this.sea.scale.width;
      const h = this.sea.scale.height;
      // UI-10: two fingers over a parchment change its letters, not the sea
      if (a.isDown && b.isDown && (!this.sea.chart.isOpen() || this.sea.ordersWindow.isOpen())) { // (MOB-2: the orders lie over the chart)
        const r = this.readingAt((a.downX + b.downX) / 2, (a.downY + b.downY) / 2);
        if (r) {
          const by = this.pinch.move(Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y));
          if (by !== 0 && r === 'target') this.sea.targetWindow.setLarge(by > 0);
          else if (r === 'log') this.sea.messages.stepLetters(by);
          else if (r === 'screen') this.sea.setTextBig(by);
          else if (by !== 0) {
            stepMessageSize(by);
            if (this.sea.shipConsole.isShown()) this.sea.shipConsole.layout(this.sea.scale.width, this.sea.scale.height);
          }
          return;
        }
      }
      if (this.sea.windows.any('chart', 'list', 'menu') || !a.isDown || !b.isDown || !onSea(a.downX, a.downY, w, h) || !onSea(b.downX, b.downY, w, h)) return; // (an open chart pinches itself, M4d-3)
      if (this.sea.thumbs.onControls(a.downX, a.downY) || this.sea.thumbs.onControls(b.downX, b.downY)) return; // MOB-3: two thumbs at work (the pad and the joystick) are no pinch
      const step = this.pinch.move(Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y));
      if (step === 0) return;
      this.doubleTap.reset();
      // M4e-5c (your test 6 Dec): the pinch works like the mouse wheel: step by step, and spreading out past the widest
      // zoom opens the spyglass (fingers together again put it away).
      if (this.sea.fightView()) { // MOB-2: a fight has its own zoom, until it is over
        const steps = viewJson.fightZoomSteps;
        const at = steps.reduce((best, z, i) => (Math.abs(z - (this.sea.fightZoom ?? viewJson.fightCamera.zoom)) < Math.abs((steps[best] ?? 1) - (this.sea.fightZoom ?? viewJson.fightCamera.zoom)) ? i : best), 0);
        const act = wheelAction(-step, this.sea.spyglassLeft > 0, at === 0);
        if (act === 'spyglassOn') this.sea.spyglassLeft = viewJson.spyglassSeconds;
        else if (act === 'spyglassOff') this.sea.spyglassLeft = 0;
        else if (act !== null) this.sea.fightZoom = steps[Math.max(0, Math.min(steps.length - 1, at + (act === 'zoomIn' ? 1 : -1)))] ?? null;
        return;
      }
      const action = wheelAction(-step, this.sea.spyglassLeft > 0, this.sea.panel.values.zoom <= (viewJson.manualZoomSteps[0] ?? 1) + 1e-6);
      if (action === 'spyglassOn') this.sea.spyglassLeft = viewJson.spyglassSeconds;
      else if (action === 'spyglassOff') this.sea.spyglassLeft = 0;
      else if (action !== null) {
        this.sea.panel.setAutoZoom(false);
        this.stepManualZoom(action === 'zoomIn' ? 1 : -1);
      }
    });
  }

  /** A press on the sea: aim, fire, steer; a tap on the ring of a port. */
  listenSea(): void {
    this.sea.input.on('pointerup', () => this.pinch.end());
    this.sea.input.mouse?.disableContextMenu(); // GN-2d: the right button fires one gun, so no browser menu over the sea
    // M4d-6 (your idea 4 Dec): a double tap / double click on an enemy ship fires the side that points at it, at the right elevation.
    this.sea.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[] = []) => {
      if (this.sea.announce?.press(p.x, p.y)) return; // MP-13: the X of the goal message
      if (this.pressOnUi(p, over, this.sea.touch === null && !this.modClick(p))) return; // HC-4 (your test 21 Dec): a press that began on a window, a card or a button never reaches the sea
      const single = p.button === 2 && this.sea.aim.fireMode === 'aimed' && !this.sea.touch; // GN-2d: PC right click = one gun
      if ((p.button !== 0 && !single) || this.sea.arena || this.sea.windows.any('chart', 'banner', 'fight') || this.sea.paused || this.sea.ended) return;
      const sea = this.sea.aim.fireMode === 'aimed' ? onAimSea(p.x, p.y, this.sea.scale.width, this.sea.scale.height, [], !!this.sea.touch) && !this.minimapHit(p.x, p.y) && !this.uiUnder(p) : onSea(p.x, p.y, this.sea.scale.width, this.sea.scale.height);
      if (!sea) return;
      if (this.sea.input.pointer1.isDown && this.sea.input.pointer2.isDown) return void this.doubleTap.reset(); // M4e-5c: two fingers = a pinch, never a double tap
      const second = this.doubleTap.tap(this.sea.time.now / 1000, p.x, p.y);
      // GN-1: the default fire mode is AIMED: a click trains the guns of the side that faces it on the point; a second click calls the volley.
      // GN-2: PC: SHIFT held = a settled shot, no SHIFT = a hasty shot. Touch: tap = aim, tap on the aim = fire.
      if (this.sea.aim.fireMode === 'aimed') {
        if (second) this.doubleTap.reset();
        // GN-2d (your wish 20 Dec): on a phone the shot menu opens from your own ship: a double tap on her, or a long press (update)
        if (this.sea.touch && this.sea.course.onMyShip(p.x, p.y)) {
          if (second) this.sea.course.openShipAmmoMenu();
          else this.sea.course.shipPress = { x: p.x, y: p.y, at: this.sea.time.now };
          return;
        }
        if (this.sea.touch) {
          // HC-6 (your wish 21 Dec): on a phone a plain tap aims (a tap on a port opens its card on release); a LONG press on free sea sets the course
          if (this.sea.mapBigUntil > this.sea.time.now && !second) return void (this.sea.mapBigUntil = 0); // MOB-2: a tap beside the big map only closes it
          const onFoe = this.sea.course.clickTarget(p.x, p.y)?.kind === 'foe';
          const does = tapDoes(this.sea.screenMode.mode, onFoe);
          if (this.sea.joystick.helpOn() && does === 'aim') return this.sea.joystick.stickTap(p.x, p.y, second); // MOB-3: the joystick aims; a tap picks the target
          if (second && does === 'aim') return void this.sea.course.courseClick(p.x, p.y, true);
          const at = this.sea.toWorld(p.x, p.y, this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom);
          if (this.sea.houses.portAt(at.x, at.y, this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom) >= 0) return;
          // MOB-2 (your test 26 Dec): a tap never steers: it aims (an enemy, or the sea in a fight); a finger HELD on a quiet sea sets the course
          if (does === 'aim') this.sea.aim.touchAimTap(p.x, p.y, false);
          else {
            this.sea.course.seaPress = { x: p.x, y: p.y, at: this.sea.time.now };
            if (this.holdHints-- > 0) this.sea.say('HOLD THE SEA: COURSE', true, 1800);
          }
          return;
        }
        if (this.sea.course.clickMode === 'course' && !single && !(this.sea.touch === null && this.sea.keys.SHIFT.isDown && !this.modClick(p))) return void this.sea.course.courseClick(p.x, p.y, second, this.sea.touch === null && this.modClick(p));
        if (this.sea.touch) this.sea.aim.touchAimTap(p.x, p.y, second);
        else this.sea.aim.fireAimed(p.x, p.y, second && !single, this.sea.keys.SHIFT.isDown ? this.sea.aim.aimK : 0, this.sea.keys.SHIFT.isDown ? this.sea.aim.aimLockPc : null, { single, deliberate: this.sea.keys.SHIFT.isDown });
        return;
      }
      if (second) this.sea.aim.fireAt(p.x, p.y);
    });
    // UI-6: a tap (press and release in one place) on the inner ring of a port opens its card.
    this.sea.input.on('pointerdown', (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[] = []) => {
      this.ringDown = p.button === 0 && !this.pressOnUi(p, over) ? { x: p.x, y: p.y } : null;
    });
    this.sea.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      const down = this.ringDown;
      this.ringDown = null;
      if (down) this.sea.houses.tapPortRing(down, p);
    });
  }

  /** Keys -> commands. Rudder and elevation are held; sails change one step per key press. */
  readInput(seconds: number): void {
    // M4e-3: the boarding screen takes Enter / Space (READY), 1-3 (styles), Q W E (where the men go), 4 (AUTO); the ship takes no order meanwhile.
    if (this.sea.villageScreen.isOpen()) {
      // VIL-2: the village screen takes Enter / Esc and the arrows; the ship takes no order meanwhile.
      const KD = Phaser.Input.Keyboard;
      const shift = this.sea.keys.SHIFT.isDown;
      if (this.sea.enterKey && KD.JustDown(this.sea.enterKey)) this.sea.villageScreen.key('enter');
      if (KD.JustDown(this.sea.cursors.left)) this.sea.villageScreen.key(shift ? 'left10' : 'left');
      if (KD.JustDown(this.sea.cursors.right)) this.sea.villageScreen.key(shift ? 'right10' : 'right');
      if (KD.JustDown(this.sea.keys.R)) this.sea.villageScreen.key('rush'); // VIL-4: the style of the next wave
      if (KD.JustDown(this.sea.keys.V)) this.sea.villageScreen.key('volley');
      if (KD.JustDown(this.sea.keys.H)) this.sea.villageScreen.key('hold');
      if (KD.JustDown(this.sea.keys.Q)) this.sea.villageScreen.key('quick'); // VB-2a: the bosun leads, or you again
      [...this.ammoKeys, this.sea.keys.E, this.sea.keys.Z, this.sea.keys.W, this.sea.keys.S, this.sea.keys.G, this.sea.keys.SPACE, this.sea.cursors.up, this.sea.cursors.down].forEach((k) => k && KD.JustDown(k));
      return;
    }
    if (this.sea.boardScreen.isOpen()) {
      const KD = Phaser.Input.Keyboard;
      if ((this.sea.enterKey && KD.JustDown(this.sea.enterKey)) || KD.JustDown(this.sea.keys.SPACE)) this.sea.boardScreen.key('ready');
      this.choiceKeys.forEach((k, i) => {
        if (!KD.JustDown(k)) return;
        if (i < 4) this.sea.boardScreen.key(i === 3 ? 'auto' : (i as 0 | 1 | 2));
      });
      // BS-1b: Q W E: where the men go
      ([['post0', this.sea.keys.Q], ['post1', this.sea.keys.W], ['post2', this.sea.keys.E]] as const).forEach(([k, key]) => key && KD.JustDown(key) && this.sea.boardScreen.key(k));
      [this.sea.keys.Z, this.sea.keys.S, this.sea.keys.G, this.sea.cursors.up, this.sea.cursors.down].forEach((k) => k && KD.JustDown(k));
      return;
    }
    // M4-4: the plunder window: keys 1..5 decide; the ship takes no other order meanwhile (the sea waits).
    if (this.sea.choiceNote) {
      // The detail message: Enter, Space or G (or a tap on OK) closes it.
      if ([this.sea.keys.SPACE, this.sea.keys.G, this.sea.enterKey].some((k) => k && Phaser.Input.Keyboard.JustDown(k))) this.sea.choiceNote = null;
      return;
    }
    const asking = plunderWindow(this.sea.sim.world, this.sea.counters.lastPlunder, this.sea.myId);
    if (asking) {
      this.choiceKeys.forEach((k, i) => {
        if (!Phaser.Input.Keyboard.JustDown(k)) return;
        const choice = choiceForKey(asking, String(i + 1));
        if (choice !== null) this.sea.fights.decide(choice);
      });
      [this.sea.keys.Q, this.sea.keys.E, this.sea.keys.Z, this.sea.keys.SPACE, this.sea.keys.W, this.sea.keys.S, this.sea.keys.G, this.sea.cursors.up, this.sea.cursors.down].forEach((k) => k && Phaser.Input.Keyboard.JustDown(k));
      return;
    }
    // A sunk ship takes no orders until "Sail again" (M3 step 4b); the view keys below still work.
    if (!this.sea.ship(this.sea.myId)?.sunk) this.readShipInput(seconds);
    else {
      // Read (and forget) the presses, so a key pressed while sunk does not act after "Sail again".
      const KD = Phaser.Input.Keyboard;
      [this.sea.keys.Q, this.sea.keys.E, this.sea.keys.Z, this.sea.keys.SPACE, this.sea.keys.W, this.sea.keys.S, this.sea.cursors.up, this.sea.cursors.down, ...this.ammoKeys].forEach((k) => k && KD.JustDown(k));
    }

    if (Phaser.Input.Keyboard.JustDown(this.sea.keys.G)) this.sea.fights.boardPlayer(); // M4-4: grapple and board
    const pressedY = Phaser.Input.Keyboard.JustDown(this.sea.keys.Y);
    if (pressedY && this.sea.targetWindow.isOpen()) this.sea.plates.answerTarget(true); // JOB-1: CHASE HER? [Y]
    else if (pressedY) this.sea.panel.values.shipSpeeds = !this.sea.panel.values.shipSpeeds; // M4-6: ship speeds on / off
    if (Phaser.Input.Keyboard.JustDown(this.sea.keys.U)) this.sea.houses.toggleNearestPortCard(); // UI-6: the card of the nearest port, 30 s
    if (Phaser.Input.Keyboard.JustDown(this.sea.keys.K)) this.sea.toggleLanterns(); // LS-2: lanterns lit / dark
    if (Phaser.Input.Keyboard.JustDown(this.sea.keys.P) && this.sea.sim.world.economy?.hidden !== true) this.sea.economyWindow.toggle(this.sea.time.now); // E1-4: the economy window, 30 s
    if (Phaser.Input.Keyboard.JustDown(this.sea.keys.O)) this.sea.panel.toggleSound(); // M4-6: O = sound off / on (M is the map now)
    if (Phaser.Input.Keyboard.JustDown(this.sea.keys.T)) this.sea.arenaMode.cycleSoloSpeed();
    if (this.sea.thumbs.hasMates() && Phaser.Input.Keyboard.JustDown(this.sea.keys.N)) this.sea.signButton?.toggle(); // MOB-5
    for (const [key, order] of [[this.sea.keys.X, 'close'], [this.sea.keys.C, 'attack'], [this.sea.keys.N, 'away'], [this.mendKey, 'mend']] as const) {
      if (Phaser.Input.Keyboard.JustDown(key) && !this.sea.squad.order(order) && order === 'attack') this.sea.thumbs.callHelp(); // CR-4b: orders to the companion; without one C calls the friends you see (13c)
    }
    if (Phaser.Input.Keyboard.JustDown(this.sea.keys.M)) this.sea.chart.setOpen(!this.sea.chart.isOpen());
    // M4-10 (your wish 4 Dec): no N any more: M opens and closes the chart, a click on it sets the route (D73).

    // H shows or hides the debug text (keys and all the numbers).
    if (Phaser.Input.Keyboard.JustDown(this.sea.keys.H)) this.sea.panel.toggleDebugText();
    if (Phaser.Input.Keyboard.JustDown(this.sea.keys.B)) this.sea.aim.toggleFireMode(); // your wish 22 Dec: B (TAB is for GOALS and MESSAGES)
    if (Phaser.Input.Keyboard.JustDown(this.sea.keys.I)) this.sea.toggleConsole();
    if (Phaser.Input.Keyboard.JustDown(this.sea.keys.J) && this.sea.sim.world.career) this.sea.houses.openCaptain(); // CR-2
    // L saves the battle log (M3 step 7d), as in the arena.
    if (Phaser.Input.Keyboard.JustDown(this.sea.keys.L)) this.sea.session.downloadLog();

    // Zoom is only about the picture, so it does not go through the simulation.
    // M3 step 7c: Shift + / Shift - (Z now fires the bow chaser); + / - alone raise and lower the guns.
    if (this.sea.keys.SHIFT.isDown) this.readZoomKeys();
    if (Phaser.Input.Keyboard.JustDown(this.sea.keys.V)) this.toggleSpyglass();
  }

  /** Rudder, sails, guns, elevation and ammunition: only for a ship afloat. */
  private readShipInput(seconds: number): void {
    const left = this.sea.keys.A.isDown || this.sea.cursors.left.isDown || this.sea.touch?.held === 'left';
    const right = this.sea.keys.D.isDown || this.sea.cursors.right.isDown || this.sea.touch?.held === 'right';
    const rudder = left === right ? 0 : right ? 1 : 0 - 1;
    if (rudder !== this.sea.lastRudder) {
      this.sea.lastRudder = rudder;
      this.sea.sim.queueCommand({ type: 'setRudder', shipId: this.sea.myId, value: rudder });
    }

    const more = Phaser.Input.Keyboard.JustDown(this.sea.keys.W) || Phaser.Input.Keyboard.JustDown(this.sea.cursors.up);
    const less = Phaser.Input.Keyboard.JustDown(this.sea.keys.S) || Phaser.Input.Keyboard.JustDown(this.sea.cursors.down);
    if (more) this.changeSails(1);
    if (less) this.changeSails(-1);
    // Gas pedal: held longer than a tap, the sails go on changing (keys W / S / arrows and the + / - buttons).
    const moreDown = this.sea.keys.W.isDown || this.sea.cursors.up.isDown || this.sea.touch?.held === 'up';
    const lessDown = this.sea.keys.S.isDown || this.sea.cursors.down.isDown || this.sea.touch?.held === 'down';
    const pedalDir = moreDown === lessDown ? 0 : moreDown ? 1 : -1;
    const me = this.sea.ship(this.sea.myId);
    if (me && !me.sunk) {
      const level = this.sailHeldLevel ?? me.sailLevel;
      const r = sailPedal(this.sailHeld, pedalDir, level, seconds, viewJson.sailHoldDelaySeconds, viewJson.sailHoldPerSecond);
      this.sailHeld = r.held;
      this.sailHeldLevel = r.level; // ramping: our own level (the ship answers a step later); else read it from the ship
      if (r.level !== null) this.sea.sim.queueCommand({ type: 'setSails', shipId: this.sea.myId, value: r.level });
    }

    // Guns: Q fires the port (left) broadside, E the starboard (right) one;
    // + / - (or R / F, or the gun icons) raise and lower the guns.
    // Ammunition (M3 step 4): 1 round shot, 2 chain shot, 3 grape shot.
    AMMO.order.forEach((type, i) => {
      const key = this.ammoKeys[i];
      if (key && Phaser.Input.Keyboard.JustDown(key)) this.sea.sim.queueCommand({ type: 'setAmmo', shipId: this.sea.myId, ammo: type });
    });
    if (Phaser.Input.Keyboard.JustDown(this.sea.keys.Q)) this.sea.aim.firePlayer('port');
    if (Phaser.Input.Keyboard.JustDown(this.sea.keys.E)) this.sea.aim.firePlayer('starboard');
    // M4-6: the stern chasers (a trader you took): Backspace, or Shift + Space.
    const spaceDown = Phaser.Input.Keyboard.JustDown(this.sea.keys.SPACE);
    if (spaceDown) this.sea.aim.firePlayer(this.sea.keys.SHIFT.isDown ? 'stern' : 'bow');
    if (this.backspaceKey && Phaser.Input.Keyboard.JustDown(this.backspaceKey)) this.sea.aim.firePlayer('stern');
    const shift = this.sea.keys.SHIFT.isDown; // Shift + / Shift - zoom (M3 step 7c)
    const up = this.sea.keys.R.isDown || (!shift && this.raiseKeys.some((k) => k.isDown)) || this.sea.hud.raise;
    const down = this.sea.keys.F.isDown || (!shift && this.lowerKeys.some((k) => k.isDown)) || this.sea.hud.lower;
    const raise = (up ? 1 : 0) - (down ? 1 : 0);
    if (raise !== 0) {
      const next = Math.max(0, Math.min(GUNS.maxElevationDeg, this.sea.elevationDeg + raise * ELEVATION_DEG_PER_SECOND * seconds));
      if (next !== this.sea.elevationDeg) {
        this.sea.elevationDeg = next;
        this.sea.gunPokeUntil = this.sea.time.now + 1000; // GH-1: the arcs show while the guns move
        this.sea.sim.queueCommand({ type: 'setElevation', shipId: this.sea.myId, valueDeg: next });
      }
    }
  }

  /** + / - pressed now: one zoom step in or out (M3 step 7c: with Shift in a battle, alone in the arena). */
  readZoomKeys(): void {
    const KD = Phaser.Input.Keyboard;
    let raise = false;
    let lower = false;
    for (const k of this.raiseKeys) if (KD.JustDown(k)) raise = true;
    for (const k of this.lowerKeys) if (KD.JustDown(k)) lower = true;
    if (raise) this.stepManualZoom(1);
    if (lower) this.stepManualZoom(-1);
  }

  /** One step in or out through view.json manualZoomSteps (keys Shift + / Shift -, the mouse wheel). */
  private stepManualZoom(direction: 1 | -1): void {
    const steps = viewJson.manualZoomSteps;
    const now = this.sea.panel.values.zoom;
    let i = steps.findIndex((z) => z >= now - 1e-6);
    if (i < 0) i = steps.length - 1;
    const next = steps[Math.max(0, Math.min(steps.length - 1, i + direction))] ?? 1;
    this.sea.panel.setZoom(next);
  }

  /**
   * The spyglass (V, or the button at the top on touch screens): the view zooms out
   * for spyglassSeconds, so you see far. Again to put it away sooner.
   */
  toggleSpyglass(): void {
    this.sea.spyglassLeft = this.sea.spyglassLeft > 0 ? 0 : viewJson.spyglassSeconds;
  }

  /** One step more or less sail. Used by the keys and by the touch buttons. */
  changeSails(direction: 1 | -1): void {
    const me = this.sea.ship(this.sea.myId);
    if (!me || me.sunk) return;
    const sails = me.sailLevel;
    this.sea.sim.queueCommand({ type: 'setSails', shipId: this.sea.myId, value: sails + direction * SAIL_STEP });
  }

  /**
   * GN-2b: is a real button / zone of the interface under the pointer? Only THEN is the click not the sea's. The gun panel, for instance, is mostly
   * empty plate: a target 150 m below the ship stands behind it, and the click must reach the guns (your test 19 Dec).
   */
  private uiUnder(p: Phaser.Input.Pointer): boolean {
    return this.sea.input.hitTestPointer(p).length > 0;
  }

  /** UI-10: the parchment to read at this place of the screen, if any. */
  private readingAt(x: number, y: number): 'paper' | 'target' | 'log' | 'screen' | null {
    const over = (r: { x: number; y: number; w: number; h: number } | null): boolean => r !== null && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    if (this.sea.touch && this.sea.messages.windowOpen()) return 'log';
    if (this.sea.windows.any('list', 'orders') || (this.sea.touch && this.sea.shipConsole.isShown())) return 'paper';
    if (this.sea.touch && (this.sea.touchMenu?.isOpen() || (this.sea.paused && !this.sea.anyCardOpen()))) return 'screen';
    if (over(this.sea.targetWindow.bounds())) return 'target';
    return [this.sea.boardingUi.toastBounds(), ...this.sea.windows.bounds('card')].some(over) ? 'paper' : null;
  }

  /** HC-4: did this press begin on the interface? `over` = what Phaser found under the pointer BEFORE any handler ran (a window that closes on this very press still counts). */
  private pressOnUi(p: Phaser.Input.Pointer, over: readonly unknown[] = [], toastsPass = false): boolean {
    const hits = toastsPass ? over.filter((o) => !this.sea.boardingUi.isToast(o)) : over; // a plain click that only fires goes through a game message (your wish 21 Dec: a message must not hide the enemy)
    if (hits.length > 0 || this.sea.time.now < this.sea.uiLockUntil || this.sea.windows.any('port', 'house')) return true;
    const rects = this.sea.windowRects();
    const toast = this.sea.boardingUi.toastBounds();
    if (toast && !toastsPass) rects.push(toast);
    return rects.some((r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
  }

  /** HC-4 (Mac): CTRL or Command held at the click. */
  private modClick(p: Phaser.Input.Pointer): boolean {
    const e = p.event as MouseEvent | undefined;
    return !!e && (e.ctrlKey || e.metaKey);
  }

  private holdHints = 2; // MOB-2: the first taps on a quiet sea tell what to do

  private minimapHit(x: number, y: number): boolean {
    const b = this.sea.minimap.bounds();
    return !!b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
  }
}
