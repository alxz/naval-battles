import type Phaser from 'phaser';
import { worldSeconds } from '../../sim/time';
import { nextAmmo } from '../../view/ammoLabel';
import { inSafeWater } from '../../sim/port';
import { safePortIndex } from '../../sim/law';
import { framedFoe } from '../../view/fightCamera';
import { touchSetup } from '../../view/touchSetup';
import { FireStick } from '../FireStick';
import { ControlsWindow } from '../ControlsWindow';
import { gunsLoading } from '../../view/gunHud';
import type { BoardHint } from '../../view/boardingUi';
import type { ShipToast } from '../../view/boardingUi';
import { neutralTo } from '../../sim/career';
import viewJson from '../../data/view.json';
import { SHIP_CLASSES } from '../../sim/data';
import { LINE } from '../../net/lineWatch';
import { matesOf, SIGN_WORDS } from '../../net/signs';
import type { SeenSign } from '../../net/signs';
import { actionWord, PORT_ACTION } from '../../view/actionWord';
import type { ActionWord } from '../../view/actionWord';
import { stepScreenMode, screenLook } from '../../view/screenMode';
import { shownWhole, shownInFight } from '../../view/shortMessage';
import type { MenuId } from '../../view/touchMenu';
import type { ShipState } from '../../sim/types';
import { isCompact, actionButton, messageStrip, touchButtonRects, crossRects, cornerTools, menuButton, signRects, stickRects } from '../../view/hudLayout';
import type { Rect } from '../../view/hudLayout';
import { beastParts } from '../../view/hydraShape';
import { toastMs } from '../../view/toasts';
import { lanternsLit } from '../../sim/daylight';
import { TouchControls } from '../TouchControls';
import { freePoints } from '../../sim/captain';
import { letters } from '../../view/letters';
import { TEXT_SIZE_LABELS } from '../../view/textSize';
import type { SeaScene } from '../SeaScene';

/** What this part takes from the scene. */
type Sea = Pick<
  SeaScene,
  'sys' | 'touch' | 'seaInput' | 'aim' | 'sim' | 'myId' | 'ammoMenu' | 'onPauseKey' | 'arenaMode' | 'panel' | 'toggleConsole' | 'toggleLanterns' |
  'joystick' | 'controls' | 'arena' | 'knownIds' | 'ship' | 'dangerUntil' | 'time' | 'screenMode' | 'fightZoom' | 'noteTouch' | 'framed' |
  'screenTaken' | 'paused' | 'mapBigUntil' | 'look' | 'scale' | 'strips' | 'minimap' | 'touchMenu' | 'started' | 'ended' | 'lan' | 'messages' |
  'messageLog' | 'goals' | 'shortLine' | 'actionBtn' | 'toastFading' | 'hud' | 'boardToast' | 'signsNow' | 'say' | 'sounds' | 'fights' | 'houses' |
  'plates' | 'squad' | 'chart' | 'ordersWindow' | 'orders' | 'toggleTextSize' | 'setPaused' | 'session' | 'windows'
> & Phaser.Scene;

/** AU2-9: the screen of a phone or a tablet (MOB-1): a quiet sea or a fight, the menu, the round button, the short line, the signs to friends. */
export class ThumbScreen {
  private readonly sea: Sea;

  constructor(sea: Sea) {
    this.sea = sea;
  }

  private actionNow: ActionWord | null = null;

  /** On phones and tablets there is no keyboard, so show buttons. */
  createTouch(): void {
    if (!this.sea.sys.game.device.input.touch) return;
    this.sea.touch = new TouchControls(
      this.sea,
      () => this.sea.seaInput.toggleSpyglass(),
      (side) => this.sea.aim.fireTouchButton(side),
      () => {
        const next = nextAmmo(this.sea.sim.world.ships.find((x) => x.id === this.sea.myId)!);
        if (next) this.sea.sim.queueCommand({ type: 'setAmmo', shipId: this.sea.myId, ammo: next }); // HC-8: the middle of the fire cross
      },
      (anchor) => this.sea.ammoMenu?.open(anchor),
      (direction) => this.sea.seaInput.changeSails(direction), // HC-8: up / down on the movement pad
      () => this.sea.onPauseKey(),
      () => this.sea.arenaMode.cycleClock(),
      () => this.sea.panel.openFromButton(), // M4e-5c: the gear in the top panel
      () => this.sea.toggleConsole(), // M4c-5b: the ship card
      () => (this.sea.squad.has() ? this.sea.squad.openCard() : this.callHelp()), // 13c: call the friends
      () => this.sea.toggleLanterns(), // LS-3b: the lantern button beside the binoculars
    );
    this.sea.joystick.stick = new FireStick(this.sea, { px: viewJson.fireStick.tapPx, seconds: viewJson.fireStick.tapSeconds }, {
      onStart: () => (this.sea.joystick.shiftFrom = { ...this.sea.joystick.shift }),
      onDrag: (dx, dy) => this.sea.joystick.stickDrag(dx, dy),
      onTap: () => this.sea.joystick.fireStick(false),
      onNext: () => this.sea.joystick.stickNext(),
    });
    this.sea.controls = new ControlsWindow(this.sea, () => this.setupChanged());
  }

  /** MOB-1 (UI-12: a computer too): every frame: a fight or a quiet sea, and what stands on the screen for it. */
  stepScreen(me: ShipState): void {
    const world = this.sea.sim.world;
    if (this.sea.arena && !this.sea.touch) return void (this.sea.look = screenLook('fight', false, false));
    if (this.sea.arena) return this.sea.touch!.setLook({ guns: true, tools: true, corner: false, stick: false, padAlpha: 1 });
    const nowS = worldSeconds(world);
    let foeM = Infinity;
    const foes: { id: number; m: number }[] = [];
    for (const sh of world.ships) {
      if (sh.id === me.id || sh.sunk || sh.abandoned || sh.team === me.team || !(this.sea.knownIds.get(sh.id) ?? false) || neutralTo(world, me, sh)) continue;
      if (sh.nation === 'netherlands' && world.bots.find((x) => x.shipId === sh.id)?.enemyId !== me.id) continue; // the Dutch are at war with nobody
      const m = Math.hypot(sh.x - me.x, sh.y - me.y);
      foes.push({ id: sh.id, m });
      foeM = Math.min(foeM, m);
    }
    const chosen = this.sea.joystick.picked?.kind === 'ship' ? this.sea.ship(this.sea.joystick.picked.id) : undefined;
    if (chosen && !foes.some((f) => f.id === chosen.id)) {
      const m = Math.hypot(chosen.x - me.x, chosen.y - me.y);
      foes.push({ id: chosen.id, m }); // MOB-3: a neutral ship you chose yourself
      foeM = Math.min(foeM, m);
    }
    const params = SHIP_CLASSES[me.shipClass];
    const beasts = beastParts(world); // HYD-1
    for (const b of beasts) foeM = Math.min(foeM, Math.hypot(b.x - me.x, b.y - me.y));
    if (inSafeWater(me.x, me.y)) foeM = Infinity; // nobody fights in the safe water of a port
    const danger = nowS < this.sea.dangerUntil || me.offender !== undefined || (this.sea.aim.aimTouch !== null && this.sea.time.now < this.sea.aim.aimTouch.until) || this.sea.time.now < this.sea.aim.aimShowUntil || (!!params && !me.sunk && gunsLoading(me, params));
    const was = this.sea.screenMode.mode;
    const mode = stepScreenMode(this.sea.screenMode, { foeM, danger }, nowS, viewJson.screenMode);
    if (mode !== was) {
      this.sea.fightZoom = null;
      this.sea.noteTouch(mode === 'fight' ? `the screen of a fight (${foeM < Infinity ? `an enemy at ${Math.round(foeM)} m` : 'danger'})` : 'the screen of a quiet sea');
    }
    if (!this.sea.touch) return void (this.sea.look = screenLook(mode, false, false));
    const aimed = this.sea.joystick.picked?.kind === 'ship' ? this.sea.joystick.picked.id : this.sea.aim.aimTouch !== null && this.sea.time.now < this.sea.aim.aimTouch.until ? this.sea.aim.aimTouch.targetId : null;
    this.sea.framed = mode === 'fight' ? framedFoe(foes.filter((f) => f.m <= viewJson.screenMode.leaveM), this.sea.framed, aimed, viewJson.fightCamera.switchShare) : null;
    if (this.sea.screenTaken() || this.sea.paused) this.sea.mapBigUntil = 0;
    this.sea.look = screenLook(mode, isCompact(this.sea.scale.height), this.actionNow !== null);
    this.sea.touch.setLook({ guns: this.sea.look.guns, tools: this.sea.look.tools, corner: true, stick: this.sea.joystick.helpOn(), padAlpha: this.sea.look.padAlpha });
    this.sea.strips?.setVisible(this.sea.look.guns && !this.sea.joystick.helpOn());
    this.sea.joystick.stepTarget(me, foes, beasts);
    const career = world.career;
    const mapBig = this.sea.mapBigUntil > this.sea.time.now;
    this.sea.minimap.setForm(mapBig ? 'big' : this.sea.look.map);
    this.sea.touchMenu?.update(!mapBig && this.sea.started && !this.sea.ended && !this.sea.paused && !this.sea.screenTaken(), {
      career: career !== undefined,
      lan: this.sea.lan.lanOn(),
      unread: this.sea.messages.unreadCount(this.sea.messageLog),
      goalNews: nowS < this.sea.goals.goalFlashUntil,
      points: career ? freePoints(career) : 0,
      squad: this.sea.squad.has(),
      lamps: !!world.daylight,
      lampsLit: lanternsLit(me),
      soundOn: this.sea.panel.values.sound,
      text: TEXT_SIZE_LABELS[letters()],
    });
  }

  /** MOB-1: the round button and the short message of a touch screen. Returns true when the message shows whole (a computer: always). */
  stepShortLine(toast: ShipToast | null, hint: BoardHint | null): boolean {
    if (!this.sea.touch || !this.sea.shortLine || !this.sea.actionBtn) return true;
    const me = this.sea.ship(this.sea.myId);
    const taken = !this.sea.started || this.sea.paused || this.sea.ended || this.sea.screenTaken() || !!this.sea.touchMenu?.isOpen() || !me || me.sunk;
    const fight = this.sea.look.guns;
    this.actionNow = taken ? null : (actionWord(hint) ?? (!fight && hint === null && safePortIndex(me.x, me.y) >= 0 ? PORT_ACTION : null));
    const { width, height } = this.sea.scale;
    this.sea.actionBtn.update(this.actionNow, actionButton(width, height, fight));
    if (toast !== null && toast === this.sea.toastFading?.toast) return this.sea.shortLine.isOpened(toast) || shownWhole(toast);
    const wasOpen = toast !== null && this.sea.shortLine.isOpened(toast);
    const ship = this.sea.hud.shipRect();
    this.sea.shortLine.update(toast, messageStrip(width, height, ship.x + ship.w), this.sea.time.now / 1000, taken || (toast !== null && (shownWhole(toast) || (fight && !shownInFight(toast)))));
    if (toast === null) return false;
    if (wasOpen && this.sea.boardToast && !this.toastRead) this.sea.boardToast.until = this.sea.time.now + toastMs(6000); // time to read the whole message
    this.toastRead = wasOpen;
    return wasOpen || shownWhole(toast);
  }

  private toastRead = false;

  hasMates(): boolean {
    return this.sea.lan.lanClient !== null && !this.sea.arena && matesOf(this.sea.sim.world, this.sea.myId).length > 0;
  }

  seeSign(s: SeenSign): void {
    const words = SIGN_WORDS[s.sign];
    const mine = s.from === this.sea.myId;
    this.sea.signsNow = this.sea.signsNow.filter((o) => o.s.from !== s.from);
    if (!mine || s.sign === 'hit') this.sea.signsNow.push({ s, untilMs: this.sea.time.now + LINE.signShowSeconds * 1000 });
    this.sea.say(mine ? `SENT: ${words}` : `${s.name}: ${words}!`, s.sign !== 'help' || mine, 4000);
    if (mine) return;
    this.sea.sounds.playUi('bell', 0.6);
    this.sea.messageLog.add({ atSeconds: worldSeconds(this.sea.sim.world), title: s.name, line: `${words}!`, good: s.sign !== 'help' });
  }

  /** MOB-1: what the edge arrows and pins keep clear of on a touch screen now. */
  touchRects(w: number, h: number): Rect[] {
    if (this.sea.arena) return Object.values(touchButtonRects(w, h));
    const b = touchButtonRects(w, h);
    const { move, fire } = crossRects(w, h);
    const tools = cornerTools(w, h);
    return [move, menuButton(w, h), ...(this.hasMates() ? [signRects(w, h, true).button] : []), ...(this.sea.look.guns ? (this.sea.joystick.helpOn() ? Object.values(stickRects(w, h)) : [fire, b.gunsUp, b.gunsDown]) : []), ...(this.sea.look.tools ? [tools.clock, tools.spyglass] : []), ...(this.actionNow ? [actionButton(w, h, this.sea.look.guns)] : [])];
  }

  /** MOB-3: does this point lie on the pad or the guns? */
  onControls(x: number, y: number): boolean {
    const { move, fire } = crossRects(this.sea.scale.width, this.sea.scale.height);
    return [move, ...(this.sea.look.guns ? [fire] : [])].some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  }

  /** The CONTROLS window changed something: the buttons take their new places. */
  private setupChanged(): void {
    this.sea.joystick.picked = null;
    this.sea.aim.aimTouch = null;
    this.sea.joystick.shift = { x: 0, y: 0 };
    this.sea.touch?.layout(this.sea.scale.width, this.sea.scale.height);
    this.sea.noteTouch(`controls: ${Object.values(touchSetup()).join(', ')}`);
  }

  /** MOB-1: a press on the round button. */
  pressAction(): void {
    if (this.actionNow !== PORT_ACTION) return this.sea.fights.boardPlayer();
    const me = this.sea.ship(this.sea.myId);
    if (me) this.sea.houses.openPortCard(safePortIndex(me.x, me.y));
  }

  /** MOB-1: a press in the menu of a touch screen. */
  pickMenu(id: MenuId): void {
    if (id === 'goals') this.sea.plates.toggleGoals();
    else if (id === 'log') this.sea.plates.toggleMessages();
    else if (id === 'captain') this.sea.houses.openCaptain();
    else if (id === 'dice') this.sea.houses.openDice(); // FUN-1
    else if (id === 'ship') this.sea.toggleConsole();
    else if (id === 'orders') {
      this.sea.chart.setOpen(true);
      this.sea.ordersWindow.show(this.sea.scale.width, this.sea.scale.height, true, this.sea.orders);
    } else if (id === 'friends') this.sea.squad.has() ? this.sea.squad.openCard() : this.callHelp();
    else if (id === 'lamp') this.sea.toggleLanterns();
    else if (id === 'sound') this.sea.panel.toggleSound();
    else if (id === 'text') this.sea.toggleTextSize();
    else if (id === 'lan') this.sea.lan.lanTools?.show();
    else if (id === 'setup') this.sea.setPaused(true);
    else if (id === 'end') this.sea.session.endGame();
  }

  /** 13c (your wish 12 Dec): C or the CALL button: the friends you see within 1000 m come to your fight. */
  callHelp(): void {
    const me = this.sea.ship(this.sea.myId);
    if (!this.sea.started || this.sea.arena || !me || me.sunk || this.sea.paused || this.sea.ended || this.sea.windows.any('fight')) return;
    this.sea.sim.queueCommand({ type: 'callHelp', shipId: this.sea.myId });
  }
}
