import { worldSeconds, STEPS_PER_SECOND } from '../../sim/time';
import { loadableAmmo } from '../../sim/ammo';
import { seaCause } from '../../sim/causes';
import { villageOfOwner } from '../../sim/villageGuns';
import { sailShare, crewShare } from '../../sim/condition';
import { lossChoice } from '../../view/changeShip';
import { ammoSlots, slotsInView } from '../../view/ammoIcons';
import type { AmmoSlot } from '../../view/ammoIcons';
import { PORTS, inSafeWater } from '../../sim/port';
import { repairNote } from '../../view/repairNote';
import { rakeNow, rakeWords, RAKE_COLOUR } from '../../view/rakeView';
import { characterOf } from '../../sim/character';
import { m4TallyLines, shipM4Tag } from '../../view/m4Status';
import { updateRosterMemory } from '../../view/roster';
import { gunRange } from '../../view/gunRange';
import { boatHint, boardingBar, plunderWindow } from '../../view/boardingUi';
import { sideOfCaptain } from '../../sim/captains';
import { goalLine, goalBannerWord } from '../../view/goal';
import { contractOf } from '../../sim/contracts';
import { whereWords } from '../../view/placeWords';
import { contactOf } from '../../sim/perception';
import { goalsPage, wardWords } from '../../view/goalsPage';
import { pickTarget, classWords, targetRows, targetAsk } from '../../view/targetInfo';
import type { TargetFacts } from '../../view/targetInfo';
import { woundList } from '../../view/woundView';
import { caravanMarkOf } from '../../sim/convoy';
import { markColour, markTag } from '../../view/caravanMark';
import { neutralTo } from '../../sim/career';
import { isMate } from '../../sim/squad';
import { gunNotches } from '../../view/strips';
import { goalsButton, goalsIconPc, starIcon } from '../../view/messageLog';
import { bosunNote, autoNote } from '../../view/helmNotes';
import { routeOf, routeTacking } from '../../sim/autopilot';
import Phaser from 'phaser';
import viewJson from '../../data/view.json';
import { SHIP_CLASSES, DAMAGE } from '../../sim/data';
import { villageHint } from '../../view/villageUi';
import { sailingInfo } from '../../sim/step';
import { GUNS } from '../../sim/data';
import type { FlagKey } from '../../view/flags';
import type { ShipState } from '../../sim/types';
import { RENEGADE } from '../../sim/renegade';
import { flagSeen } from '../../view/knownShips';
import type { Rect } from '../../view/hudLayout';
import { debugLines } from '../Hud';
import { toastMs } from '../../view/toasts';
import { windAt } from '../../sim/weather';
import { digBoardHint } from '../../view/treasureUi';
import { freePoints, learningPlace } from '../../sim/captain';
import { rumourText } from '../../view/tavern';
import { rumoursOf, houseOf } from '../../sim/tavern';
import { skillsText } from '../../sim/skills';
import { calledShip } from '../../view/arenaLog';
import type { OwnFrame } from './frame';
import { prizeWindowOf } from '../../sim/captains';
import { shown, tr } from '../../view/lang';
import type { SeaScene } from '../SeaScene';

/** VIL-2: the piers of the villages (landing end and shore end), in the order of world.villages. */
export const TOAST_FADE_MIN = 0.65;

/** What this part takes from the scene. */
type Sea = Pick<
  SeaScene,
  'cameras' | 'screenFit' | 'panel' | 'zoomGoal' | 'spyglassLeft' | 'sim' | 'joystick' | 'touch' | 'aim' | 'course' | 'ship' | 'signTarget' |
  'signButton' | 'started' | 'paused' | 'ended' | 'windows' | 'screenTaken' | 'thumbs' | 'cardTargetId' | 'picture' | 'turn' | 'minimap' | 'chart' |
  'endCardsShown' | 'chartState' | 'arena' | 'myId' | 'hud' | 'arenaHud' | 'ordersWindow' | 'gunHudAlpha' | 'counters' | 'session' | 'lan' | 'perf' |
  'game' | 'xmas' | 'time' | 'pauseMenu' | 'arenaResults' | 'rosterMemory' | 'goals' | 'roster' | 'scale' | 'houses' | 'pinsNow' | 'boardToast' |
  'choiceNote' | 'banner' | 'captainStar' | 'messages' | 'messageLog' | 'strips' | 'ammoMenu' | 'bosun' | 'helmNotes' | 'boardingUi' | 'fights' |
  'toastFading' | 'boardScreen' | 'windowRects' | 'enterKey' | 'anyCardOpen' | 'dim' | 'captainsRead' | 'rakeSign' | 'aimNote' | 'targetWindowId' |
  'targetWindow' | 'uiLockUntil' | 'say' | 'look'
>;

/** AU2-9: the plates and messages over the sea: your ship, the target card, GOALS and MESSAGES, the word of the bosun, boarding, the banner at the end. */
export class Plates {
  private readonly sea: Sea;

  constructor(sea: Sea) {
    this.sea = sea;
  }

  private shot: { type: string; until: number } | null = null;

  /** UI-12: the frames of shot over the guns panel: one on a quiet sea; all three in a fight, and for a moment after another kind was loaded. */
  private shotFrames(me: ShipState): AmmoSlot[] {
    const slots = ammoSlots(me);
    const type = slots.find((x) => x.loaded)?.type ?? '';
    const now = this.sea.time.now;
    if (this.shot?.type !== type) this.shot = { type, until: this.shot ? now + viewJson.screenMode.ammoSeconds * 1000 : 0 };
    return slotsInView(slots, this.sea.look.guns || now < this.shot.until);
  }

  private toastSlot: 'top' | 'bottom' = 'top'; // HC-5
  private slotHoldUntil = 0;
  private toastFade = 1; // HC-4: 1 = the message is solid, less = something to shoot at stands under it
  private dimOn = false;
  private notchCache = { key: '', notches: [] as { range: number; value: number }[] };

  /** The plates: your ship, the target card, the guns, the minimap, the help list. */
  drawHud(f: OwnFrame): void {
    const cam = this.sea.cameras.main;
    const { v, seconds, s, halfW, halfH, known, myShip } = f;
    const layout = this.sea.screenFit.layout;
    this.sea.panel.info.pixelScale = `x${layout.pixelScale} (${layout.width} x ${layout.height})`;
    this.sea.panel.info.view = `${Math.round(halfW * 2)} x ${Math.round(halfH * 2)}`;
    this.sea.panel.info.zoomNow = `x${this.sea.zoomGoal}${this.sea.spyglassLeft > 0 ? ' (spyglass)' : this.sea.zoomGoal !== v.zoom ? ' (auto)' : ''}`;
    const wind = this.sea.sim.world.weather ? { ...this.sea.sim.world.wind, ...windAt(this.sea.sim.world, myShip.x, myShip.y) } : this.sea.sim.world.wind; // LS-3: the wind your ship feels (a squall's gusts)
    const params = SHIP_CLASSES[myShip.shipClass];
    const sailing = params ? sailingInfo(myShip, params, wind) : { twaDeg: 0, share: 0, noGoDeg: 0 };
    // JOB-1 (your wish 22 Dec): the card shows the ship you chase, else the one you aim at, else the nearest foe in view, else a friend.
    const aimId = this.sea.joystick.helpOn() ? this.sea.joystick.stickShip() : this.sea.touch ? (this.sea.aim.aimTouch?.targetId ?? null) : this.sea.aim.aimLockPc;
    const chaseId = this.sea.course.chase?.id ?? null;
    const wardId = this.wardShip()?.id; // CR-3b: the merchant in your care is a friend: a raider goes first on the card, no word about raking her
    const picked = pickTarget(this.sea.sim.world.ships.flatMap((sh, i) => (sh.id === myShip.id || sh.sunk || isMate(this.sea.sim.world, sh.id) ? [] : [{ id: sh.id, distanceM: Math.hypot(sh.x - myShip.x, sh.y - myShip.y), shown: known[i]?.shown ?? true, dot: known[i]?.dot ?? false, friend: sh.team === myShip.team || sh.id === wardId }])), chaseId, aimId);
    const target = picked === null ? undefined : this.sea.ship(picked);
    this.sea.signTarget = target && !target.sunk && target.team !== myShip.team && target.id !== wardId ? target.id : null;
    this.sea.signButton?.update(this.sea.started && !this.sea.paused && !myShip.sunk && !this.sea.ended && !this.sea.windows.any('chart', 'menu') && !this.sea.screenTaken() && this.sea.thumbs.hasMates(), this.sea.signTarget !== null, cam.width, cam.height, this.sea.touch !== null);
    this.sea.cardTargetId = picked;
    const facts = target ? this.targetFacts(myShip, target, known[this.sea.sim.world.ships.indexOf(target)]?.detail ?? 0, this.sea.picture.flagOn(f, this.sea.sim.world.ships.indexOf(target))) : null;
    if (facts && picked === wardId) facts.friend = true;
    const rangeM = params ? gunRange(myShip, params) : 0;
    const shipsOnScreen = this.sea.picture.shipsOnScreen(f);
    // The minimap's frame: the box that holds the (turned) screen.
    const cosT = Math.abs(Math.cos(this.sea.turn));
    const sinT = Math.abs(Math.sin(this.sea.turn));
    const viewNow = { x: (cam.scrollX + cam.width / 2) / s, y: (cam.scrollY + cam.height / 2) / s, halfW: halfW * cosT + halfH * sinT, halfH: halfW * sinT + halfH * cosT };
    this.sea.minimap.update(v.minimap && !(this.sea.touch !== null && this.sea.chart.isOpen()) && !this.sea.endCardsShown(), this.sea.chartState, myShip, shipsOnScreen, seconds, this.sea.panel.openWidthCss() / layout.cssZoom, viewNow, this.sea.arena ? [] : (routeOf(this.sea.sim.world, this.sea.myId)?.points ?? []), this.sea.arena ? [] : (routeOf(this.sea.sim.world, this.sea.myId)?.legs ?? []), this.sea.arena ? [] : (routeOf(this.sea.sim.world, this.sea.myId)?.later ?? []));
    this.sea.hud.setDebugBeside(this.sea.arena && this.sea.arenaHud.right() > 0 ? { x: this.sea.arenaHud.right() + 10, y: this.sea.arenaHud.top() + 3 } : null);
    this.sea.hud.update({
      soundOn: v.sound,
      autoElevation: this.sea.aim.fireMode === 'aimed',
      autoZoomOn: v.autoZoom,
      spyglassOn: this.sea.spyglassLeft > 0,
      ...(!this.sea.arena && sideOfCaptain(this.sea.sim.world, myShip.id) === 'renegade' ? { myFlag: 'renegade' as const } : {}),
      minimapOn: v.minimap,
      covered: this.sea.windows.any('chart', 'list', 'ship', 'banner') || this.sea.paused,
      ordersOpen: this.sea.ordersWindow.isOpen(),
      repairSeaShare: DAMAGE.repair.seaMaxShare,
      repairPortShare: PORTS.length > 0 ? DAMAGE.port.maxShare : 0,
      safeWater: inSafeWater(myShip.x, myShip.y),
      repairNote: repairNote(this.sea.sim.world, myShip),
      offender: !myShip.offender ? 'no' : myShip.offender.forgiveLeft < DAMAGE.port.law.forgiveSeconds ? 'outside' : 'inside',
      pardonSeconds: myShip.offender?.forgiveLeft ?? 0,
      ships: shipsOnScreen,
      seconds,
      ship: myShip,
      hullMax: params?.hullPoints ?? 1,
      sailShare: sailShare(myShip),
      crewShare: crewShare(myShip),
      ammoSlots: this.shotFrames(myShip),
      gunHudAlpha: this.sea.gunHudAlpha,
      coveredRightPx: this.sea.panel.openWidthCss() / layout.cssZoom,
      sailing,
      wind,
      rangeM,
      target: target
        ? {
            shipClass: target.shipClass,
            distance: Math.hypot(target.x - myShip.x, target.y - myShip.y),
            hull: target.hull,
            hullMax: SHIP_CLASSES[target.shipClass]?.hullPoints ?? 1,
            sunk: target.sunk,
            repairing: target.repairing,
            sailShare: sailShare(target),
            crewShare: crewShare(target),
            // M4b step 3: the card shows only what can be seen from here (class and distance; the hull bar within 450 m; sails and crew within 200 m).
            detail: known[this.sea.sim.world.ships.indexOf(target)]?.detail ?? 0, // M4b step 5a: the same rule as the ship bars
            speedMs: v.shipSpeeds && (known[this.sea.sim.world.ships.indexOf(target)]?.detail ?? 0) > 0 ? target.speed : undefined, // M4d-2: the speed on the card (Y)
            name: facts?.name, // LIFE-1: read off her stern where her flag can be seen
            words: facts ? classWords(facts) : '',
            friend: facts?.friend ?? false,
            chased: target.id === chaseId,
            chosen: target.id === chaseId || target.id === aimId,
            flag: this.sea.picture.flagOn(f, this.sea.sim.world.ships.indexOf(target)), // M4c-2: the target's flag, as far as it can be seen
          }
        : null,
      turnRad: this.sea.turn,
      debug: v.debugText,
      debugMarks: v.debugText ? this.sea.sim.world.bots.flatMap((bot, k, all) => { const m = caravanMarkOf(this.sea.sim.world, bot.shipId); return m ? [{ fromEnd: 2 + (all.length - k), colour: markColour(m) }] : []; }) : [], // the bot lines are followed by '' and the perf line
      debugLines: v.debugText
        ? (this.sea.arena ? ['SPACE next ship  T speed  L log', 'B bot view  + / - zoom  ESC pause', 'H hide this', ''] : []).concat(debugLines({
            ship: myShip,
            sailing,
            wind,
            tick: this.sea.sim.world.tick,
            rangeM,
            ballsFired: this.sea.counters.ballsFired,
            hullHits: this.sea.counters.hullHits,
            gunsPerSide: params?.gunsPerSide ?? 1,
            viewWidthM: halfW * 2,
            viewHeightM: halfH * 2,
            zoom: this.sea.zoomGoal,
            logicalWidth: layout.width,
            logicalHeight: layout.height,
            pixelScale: layout.pixelScale,
          })
            // In the arena you do not steer: the arena keys instead of the ship keys (a shorter box, M3 step 6b).
            .filter((_line, i) => !this.sea.arena || i === 0 || i >= 8))
            // M4-3: surrender, boarding, prizes and cargo of this game, and the state of the ship you sail or follow.
            .concat(['', ...m4TallyLines(this.sea.session.m4), `mine: taken ${this.sea.session.m4.myCaptures}, gold ${this.sea.session.m4.myGold}`, shipM4Tag(this.sea.sim.world, myShip), ''])
            .concat(this.sea.lan.lanLines())
            .concat(this.botLine())
            .concat(['', this.sea.perf.line(this.sea.game.loop.actualFps)])
        : [],
    });
    this.sea.hud.setMenuMode(this.sea.touch !== null && !this.sea.arena);
    this.stepTargetWindow(facts && target ? { id: target.id, facts } : null);
    this.drawRakeSign(myShip, facts && target && !facts.friend && !this.sea.arena ? target : null);
    // 3l: snow and baubles on the plates, the minimap frame and the open chart; a garland on PAUSED / ARENA RESULTS.
    {
      const frames: Rect[] = [...this.sea.hud.plateRects()];
      const mini = this.sea.minimap.bounds();
      if (mini && !this.sea.chart.isOpen()) frames.push(mini);
      this.sea.xmas.frame(this.sea.time.now / 1000, frames, this.sea.chart.bounds(), this.sea.pauseMenu.bounds() ?? this.sea.arenaResults.bounds());
    }
  }

  /** GOALS, MESSAGES, the star, the strips of a phone, the word of the bosun. */
  drawBattle(f: OwnFrame): void {
    const { v, known, myShip } = f;
    // M4b 5d (D75): the list of the other ships (a battle only, not the arena).
    updateRosterMemory(this.sea.rosterMemory, this.sea.sim.world.ships, known, this.sea.myId);
    const shipBox = this.sea.hud.shipRect();
    const nameOf = (id: number): string => this.sea.goals.goalNameOf(id);
    const goalFull = this.sea.started ? goalLine(this.sea.goals.shownGoal(), nameOf) : '';
    // A phone: a shorter line (it must stay clear of the top buttons).
    const goalText = this.sea.touch !== null ? shown(goalFull).replace(tr('GOAL: '), '').replace('THE ', '').replace(tr('GOAL DONE: '), tr('DONE: ')).replace(tr('GOAL LOST: '), tr('LOST: ')) : goalFull;
    // M4g-5 (your note 9 Dec): GOALS and MESSAGES are two icons in a column, GOALS on top. JOB-1: each opens one parchment page.
    this.sea.roster.update(this.sea.started, this.sea.touch !== null ? goalsButton(this.sea.scale.width, this.sea.scale.height) : goalsIconPc(), worldSeconds(this.sea.sim.world) < this.sea.goals.goalFlashUntil, () =>
      goalsPage({
        goal: this.sea.goals.shownGoal(),
        job: contractOf(this.sea.sim.world, this.sea.myId),
        drop: this.sea.houses.dropLine(),
        ward: wardWords(this.wardShip(), this.sea.ship(this.sea.myId)),
        tick: this.sea.sim.world.tick,
        nameOf: (id) => this.sea.goals.goalNameOf(id), // the goal names her from the start, met or not
        portName: (i) => PORTS[i]?.name ?? '?',
        rumours: rumoursOf(this.sea.sim.world, this.sea.myId).map((r) => ({ id: r.id, kind: r.kind, line: rumourText(this.sea.sim.world, r, PORTS).line, heardAt: `${houseOf(PORTS[r.port]!).name.toUpperCase()}, ${(PORTS[r.port]?.name ?? '?').toUpperCase()}`, left: (r.expireTick - this.sea.sim.world.tick) / STEPS_PER_SECOND })),
        where: (no) => {
          const pin = this.sea.pinsNow.find((p) => p.no === no);
          return pin ? `${pin.note !== undefined ? `${pin.note}: ` : ''}${whereWords(myShip, pin)}` : '';
        },
      }),
      this.sea.touch === null,
      sideOfCaptain(this.sea.sim.world, myShip.id) === 'renegade' ? 'renegade' : ((myShip.nation as FlagKey | undefined) ?? null), // NAV-2: his own flag
    );
    // A phone: the strip and its list step aside while a boarding message, the plunder window or a banner needs the place (your screenshots 4 Dec).
    const crowded = (this.sea.touch !== null && ((this.sea.boardToast !== null && this.sea.boardToast.until > this.sea.time.now) || this.sea.choiceNote !== null || prizeWindowOf(this.sea.sim.world, this.sea.myId) !== undefined || this.sea.banner.isShown() || this.sea.ended)) || (this.sea.touch === null && v.debugText); // a computer: the help / debug text (H) takes the strip's place
    const career = this.sea.sim.world.career;
    const starShown = this.sea.started && !this.sea.ended && !this.sea.arena && !crowded && !this.sea.windows.any('fight', 'chart', 'banner');
    const look = !starShown || this.sea.touch !== null ? null : !career || freePoints(career) <= 0 ? 'grey' : learningPlace(this.sea.sim.world, myShip) !== null ? 'blink' : 'gold';
    this.sea.captainStar.update(look, starIcon(this.sea.scale.width, this.sea.scale.height, this.sea.touch !== null, this.sea.roster.bottom() + 4)); // CR-2, UI-10: the third of the column
    this.sea.messages.update(this.sea.messageLog, this.sea.scale.width, this.sea.scale.height, this.sea.touch !== null, crowded || this.sea.touch !== null, this.sea.touch === null ? this.sea.roster.bottom() + 4 : undefined); // (MOB-1: a touch screen opens them from the menu)
    // M4d-3: the sail and gun strips and the shot menu (a phone).
    const shipParams = SHIP_CLASSES[myShip.shipClass];
    if (this.sea.strips && shipParams) {
      const key = `${myShip.shipClass}|${loadableAmmo(myShip)}`;
      if (key !== this.notchCache.key) this.notchCache = { key, notches: gunNotches((deg) => gunRange({ ...myShip, elevationDeg: deg }, shipParams), GUNS.maxElevationDeg) };
      this.sea.strips.update(this.sea.scale.width, this.sea.scale.height, myShip.elevationDeg / GUNS.maxElevationDeg, this.notchCache.notches);
    }
    if (this.sea.touch) {
      this.sea.course.watchShipPress();
      this.sea.course.watchSeaPress();
    }
    this.sea.ammoMenu?.update(myShip, this.sea.scale.width, this.sea.scale.height);
    // D73 AUTO / HEADWIND - TACKING, and the bosun's word below half the hull (24 Nov).
    const route = routeOf(this.sea.sim.world, this.sea.myId);
    const full = SHIP_CLASSES[myShip.shipClass]?.hullPoints ?? myShip.hull;
    const bosun = myShip.sunk ? '' : bosunNote(this.sea.bosun, myShip.hull / full, myShip.repairing, worldSeconds(this.sea.sim.world), viewJson.bosunBelowHull, viewJson.bosunSeconds);
    this.sea.helmNotes.update(
      autoNote(!!route && !myShip.sunk, routeTacking(route), route?.course),
      worldSeconds(this.sea.sim.world) < this.sea.goals.goalFlashUntil ? goalText : this.sea.touch !== null ? bosun.replace(', OR ', '\nOR ') : bosun, // the goal's result for 8 s, else the bosun; a phone: two short lines between the buttons
      this.sea.touch !== null ? { x: shipBox.x + 2, y: shipBox.y + shipBox.h + 17 } : { x: shipBox.x, y: shipBox.y - 12 }, // MOB-1: under the status word (the short message stands beside the panel)
      this.sea.touch !== null ? { x: this.sea.scale.width / 2, y: this.sea.scale.height - 40 } : undefined, // a phone: bottom middle, clear of the buttons
      '', // Squadrons 3: no words for the time speed any more: the clock icon shows it (gold: running, orange: held at x1)
    );
  }

  /** Boarding (the hint, the fight bar, the plunder window, the ropes) and the message near your ship. */
  drawMessages(f: OwnFrame): void {
    const { seconds, s, poses, myShip } = f;
    const world = this.sea.sim.world;
    const waiting = this.sea.ordersWindow.isOpen() && !this.sea.lan.lanOn(); // Solo stands still under the orders: a message waits too
    if (waiting && this.sea.boardToast) this.sea.boardToast.until += seconds * 1000;
    if (this.sea.boardingUi.takeToastClose()) this.closeToast(); // LS-8: the X (HC-5: it melts)
    if (this.sea.boardToast && this.sea.boardingUi.takeToastTouch()) this.sea.boardToast.until = Math.max(this.sea.boardToast.until, this.sea.time.now + toastMs(6000)); // LS-7: a message being read stays
    const hint = this.sea.windows.any('chart', 'target') ? null : (this.sea.fights.actionHint(world, myShip) ?? digBoardHint(world, myShip, this.sea.touch !== null) ?? villageHint(world, myShip, this.sea.touch !== null) ?? boatHint(world, myShip));
    const toastNow = waiting ? null : this.sea.boardToast && this.sea.boardToast.until > this.sea.time.now && !this.sea.windows.any('card', 'target') ? this.sea.boardToast.toast : this.sea.toastFading ? this.sea.toastFading.toast : null;
    const whole = this.sea.thumbs.stepShortLine(toastNow, hint);
    this.sea.boardingUi.update(this.sea.touch !== null && hint?.reason === 'ok' ? null : hint, this.sea.boardScreen.isOpen() ? null : boardingBar(world, this.sea.myId), this.sea.choiceNote ? null : plunderWindow(world, this.sea.counters.lastPlunder, this.sea.myId), this.sea.touch !== null, this.sea.choiceNote, whole ? toastNow : null, this.sea.windowRects()); // LS-8: a card on the screen hides the little message under it
    this.sea.chart.locked = this.sea.windows.any('orders', 'list');
    this.stepDim();
    this.sea.boardingUi.ropes(
      (world.boardings ?? []).flatMap((b) => {
        const ia = world.ships.findIndex((sh) => sh.id === b.attackerId);
        const ib = world.ships.findIndex((sh) => sh.id === b.defenderId);
        const pa = poses[ia];
        const pb = poses[ib];
        const cls = SHIP_CLASSES[world.ships[ia]?.shipClass ?? ''];
        if (!pa || !pb || !cls) return [];
        const span = (cls.length / 4) * s;
        return [{ ax: pa.x * s, ay: pa.y * s, bx: pb.x * s, by: pb.y * s, hx: Math.cos(pa.headingRad) * span, hy: Math.sin(pa.headingRad) * span }];
      }),
    );
  }

  /** The end of the battle: a banner, then "sail again" (button or Enter). */
  judge(f: OwnFrame): void {
    const { v, seconds, myShip } = f;
    const mineTeam = myShip.team;
    const foes = this.sea.sim.world.ships.filter((sh) => sh.id !== this.sea.myId && sh.team !== mineTeam && !sh.abandoned); // M4-4: your prizes are no foes
    const takenLine = this.sea.counters.capturedBy > 0 ? `Taken by the ${this.sea.ship(this.sea.counters.capturedBy)?.shipClass ?? 'ship'}'s boarders` : '';
    if (this.sea.boardScreen.isOpen()) {
      // M4e-4: the boarding screen shows its own end card first; the banner comes after CONTINUE.
    } else if (this.sea.lan.lanOn()) {
      this.sea.lan.lanRespawn(myShip); // MP-2: no end banner in a LAN game: a new sloop after a delay; the sea goes on
    } else if (myShip.sunk && this.sea.sim.world.career) {
      this.sea.banner.setButton('A NEW SHIP');
      this.sea.banner.setChoice(lossChoice(this.sea.sim.world, myShip)); // CR-4c: or aboard his companion
      this.sea.banner.request('lose', takenLine !== '' ? takenLine : this.sea.sim.world.easy ? `ALL THE GOLD IS SAVED: ${this.sea.sim.world.career.purse ?? 0}` : `HALF THE GOLD IS SAVED: ${this.sea.sim.world.career.purse ?? 0}`, this.sea.session.duelStats());
    } else if (myShip.sunk) this.sea.banner.request('lose', takenLine !== '' ? takenLine : this.sea.counters.sunkBy < 0 ? (seaCause(this.sea.counters.sunkBy) ? `Sunk by ${seaCause(this.sea.counters.sunkBy)}` : villageOfOwner(this.sea.counters.sunkBy) > 0 ? 'Sunk by the village guns' : 'Sunk by the shore guns') : `Sunk by ${calledShip(this.sea.sim.world, this.sea.counters.sunkBy)}`, this.sea.session.duelStats());
    else if (!this.sea.sim.world.fleet && v.targetBehaviour === 'bot' && foes.length > 0 && foes.every((sh) => sh.sunk || this.sea.session.traderGone(sh, myShip))) {
      // M3 step 7d: a trader that got clean away (beyond TRADER_GONE_M) does not keep the battle going.
      const sunk = foes.filter((sh) => sh.sunk).length;
      const gone = foes.length - sunk;
      const line = gone > 0 ? `${sunk} sunk, ${gone} trader${gone > 1 ? 's' : ''} got away` : foes.length === 1 ? `Enemy ${foes[0]?.shipClass ?? 'ship'} sunk` : `All ${foes.length} enemies sunk`;
      const done = goalBannerWord(this.sea.goals.shownGoal(), (id) => this.sea.goals.goalNameOf(id));
      this.sea.banner.request('win', line, this.sea.session.duelStats(), done !== '' ? 'GOAL DONE!' : undefined); // D77: the title tells the goal is done
    }
    this.sea.banner.update(seconds, this.sea.touch !== null);
    if (this.sea.banner.isShown() && Phaser.Input.Keyboard.JustDown(this.sea.enterKey)) this.sea.session.sailAgain();
  }

  /** HC-4: the game message turns transparent while a target stands under it (and solid again after). */
  stepToastFade(): void {
    const r = this.sea.boardingUi.toastBounds();
    if (this.sea.toastFading) {
      this.sea.toastFading.left -= this.sea.game.loop.delta / 1000;
      if (this.sea.toastFading.left <= 0) this.sea.toastFading = null;
      else return void this.sea.boardingUi.setToastAlpha(this.sea.toastFading.left / 0.3);
    }
    // HC-5 (your question 21 Dec: where is the fight?): the "active" objects are the live targets and your own ship on the screen. A message moves to the other
    // edge (top / bottom) when something stands in its place and the other place is empty, and stays there at least 1.5 s so it does not jump.
    if (r && this.sea.time.now >= this.slotHoldUntil) {
      const here = this.toastSlot;
      const other = here === 'top' ? 'bottom' : 'top';
      const o = this.sea.boardingUi.toastRectIn(other);
      if (this.sea.aim.targetsIn(r) > 0 && o && this.sea.aim.targetsIn(o) === 0) {
        this.toastSlot = other;
        this.slotHoldUntil = this.sea.time.now + 1500;
        this.sea.boardingUi.setToastSlot(other);
      }
    }
    const goal = r && !this.sea.chart.isOpen() && this.sea.aim.targetUnder(r) ? TOAST_FADE_MIN : 1; // over the chart there is nothing to see through to // your wish 21 Dec: the text must stay readable (above 50 %)
    this.toastFade += Math.sign(goal - this.toastFade) * Math.min(Math.abs(goal - this.toastFade), 0.1);
    this.sea.boardingUi.setToastAlpha(r ? this.toastFade : 1);
  }

  /** TAB: the GOALS window, open and shut; it takes the place of MESSAGES. */
  toggleGoals(): void {
    if (this.sea.roster.isExpanded()) return this.sea.roster.collapse();
    if (!this.sea.started || this.sea.arena || this.sea.paused || this.sea.ended || this.sea.windows.any('banner', 'fight', 'ship', 'house')) return;
    this.sea.messages.closeWindow();
    this.sea.ordersWindow.close();
    this.sea.roster.expand();
  }

  /** SHIFT + TAB: the MESSAGES page, open and shut. */
  toggleMessages(): void {
    if (this.sea.messages.windowOpen()) return this.sea.messages.closeWindow();
    if (!this.sea.started || this.sea.arena || this.sea.paused || this.sea.ended || this.sea.windows.any('banner', 'fight', 'ship', 'house')) return;
    this.sea.roster.collapse();
    this.sea.ordersWindow.close();
    this.sea.messages.openWindow();
  }

  /** While a message or a card shows over the chart, the chart and the orders under it are dimmed (your test 22 Dec). */
  private stepDim(): void {
    const on = this.sea.chart.isOpen() && (this.sea.boardingUi.toastBounds() !== null || this.sea.anyCardOpen());
    if (on === this.dimOn && !on) return;
    this.dimOn = on;
    this.sea.dim.clear();
    if (on) this.sea.dim.fillStyle(0x000000, 0.5).fillRect(0, 0, this.sea.scale.width, this.sea.scale.height);
  }

  /** HC-5 (your wish 21 Dec): CHASE: the helmsman follows an enemy ship, aiming a little ahead of her. Only `setCourse` commands, nothing in the sim. */
  /** HC-5: close the game message with a melt (the X or ESC). */
  closeToast(): void {
    if (this.sea.boardToast) this.sea.toastFading = { toast: this.sea.boardToast.toast, left: 0.3 };
    this.sea.boardToast = null;
  }

  /** QB-3: where the hunted ship was when the job was taken (the port's tip): words from the view/placeWords helper. */
  /** CR-3b: the merchant in your care. */
  wardShip(): ShipState | undefined {
    const id = contractOf(this.sea.sim.world, this.sea.myId)?.wardId;
    return id === undefined ? undefined : this.sea.ship(id);
  }

  /** One line per bot for the debug text: "bot 2 engage, port side". */
  private botLine(): string[] {
    // M3 step 7c: the bot's name (the arena pilot, or the ship's nation in a battle) and its ship class.
    const pilots = this.sea.sim.world.arena?.pilots ?? [];
    return this.sea.sim.world.bots.map((bot) => {
      const ship = this.sea.ship(bot.shipId);
      const pilot = pilots.find((p) => p.shipId === bot.shipId);
      const name = pilot ? `#${pilot.number} ${pilot.name}` : `${(ship && flagSeen(this.sea.sim.world, this.sea.myId, ship, false)) ?? 'bot'} ${bot.shipId}`; // D82: the flag you believe, not the real one
      const mark = caravanMarkOf(this.sea.sim.world, bot.shipId); // Squadrons 3: [C3] = caravan 3, [C?] = waits in port for an escort
      const head = `${name}${mark ? ` ${markTag(mark)}` : ''}, ${ship?.shipClass ?? '?'}`;
      if (ship?.sunk) return `${head}: sunk`;
      const skills = skillsText(ship, bot); // M3 step 7c
      const m4 = ship ? shipM4Tag(this.sea.sim.world, ship) : ''; // M4-3: struck, boarding, prize, crew, gold, hold
      return `${head}${skills ? ` (${skills})` : ''}: ${bot.mode}${bot.side ? `, ${bot.side}` : ''}${bot.tack !== 0 ? `, tack ${bot.tack > 0 ? '+' : '-'}` : ''}${m4 ? ` | ${m4}` : ''}`;
    });
  }

  /** JOB-1: what is known of a ship: the sight list of yours keeps the best look so far; the flag is sure where a false one would have come down. */
  private targetFacts(me: ShipState, t: ShipState, detail: 0 | 1 | 2, flagKey: string | null | undefined): TargetFacts {
    const cls = SHIP_CLASSES[t.shipClass];
    const distanceM = Math.hypot(t.x - me.x, t.y - me.y);
    const friend = t.team === me.team;
    const best = this.sea.sim.world.sight && !friend ? (contactOf(this.sea.sim.world, me.id, t.id)?.level ?? 1) : 4;
    const seen = flagKey ?? null;
    return {
      shipClass: t.shipClass,
      best,
      detail,
      distanceM,
      headingRad: t.headingRad,
      speedMps: t.speed,
      hullShare: t.hull / Math.max(1, cls?.hullPoints ?? 1),
      sailShare: sailShare(t),
      crewShare: crewShare(t),
      flag: seen === 'struck' ? 'white: she struck' : seen,
      flagSure: friend || seen === 'struck' || seen === 'pirates' || seen === 'renegade' || distanceM <= RENEGADE.hoistM,
      ...(seen && t.name !== undefined ? { name: t.name } : {}),
      ...(!friend && characterOf(this.sea.sim.world, t) ? { character: this.sea.captainsRead.has(t.id) ? characterOf(this.sea.sim.world, t)! : null } : {}),
      wounds: woundList(t),
      sunk: t.sunk,
      repairing: t.repairing,
      friend,
      ...(this.sea.sim.world.career && !friend && seen ? { stance: neutralTo(this.sea.sim.world, me, t) ? ('peace' as const) : ('enemy' as const) } : {}),
    };
  }

  /** ST-1: you lie at the bow or the stern of the ship on your card and a side bears on her: say so, always at the same place. */
  private drawRakeSign(me: ShipState, target: ShipState | null): void {
    const end = target && !this.sea.windows.any('card', 'chart', 'target', 'fight') ? rakeNow(me, target) : null;
    this.sea.rakeSign.begin();
    if (end) {
      const words = rakeWords(end);
      const w = shown(words).length * 8 + 14;
      const y = Math.round(this.sea.aimNote.y + (this.sea.touch ? -19 : 14)); // (touch: above the word, so that it does not lie on your ship)
      this.sea.rakeSign.plate({ x: Math.round(this.sea.scale.width / 2 - w / 2), y, w, h: 15 }, 0x10161c, 0xffd24a, 0.85);
      this.sea.rakeSign.text('main', words, Math.round(this.sea.scale.width / 2), y + 4, RAKE_COLOUR);
    }
    this.sea.rakeSign.end();
  }

  /** JOB-1: the window behind the target card follows its ship; it closes when she is no longer on the card. */
  private stepTargetWindow(t: { id: number; facts: TargetFacts } | null): void {
    if (this.sea.targetWindowId === null) return;
    const card = this.sea.hud.targetRect();
    if (!t || !card || t.id !== this.sea.targetWindowId || this.sea.arena || this.sea.windows.any('chart', 'fight') || this.sea.ended || this.sea.paused || this.sea.endCardsShown()) return this.closeTargetWindow();
    this.sea.targetWindow.show(this.sea.scale.width, this.sea.scale.height, card, this.sea.touch !== null, { title: classWords(t.facts), rows: targetRows(t.facts), ask: targetAsk(t.facts, this.sea.course.chase?.id === t.id) });
  }

  closeTargetWindow(): void {
    this.sea.targetWindowId = null;
    this.sea.targetWindow.hide();
  }

  /** JOB-1: Y / N in the target window: chase her, or stop the chase you are on. */
  answerTarget(yes: boolean): void {
    const id = this.sea.targetWindowId;
    const chasing = id !== null && this.sea.course.chase?.id === id;
    this.closeTargetWindow();
    this.sea.uiLockUntil = this.sea.time.now + 300;
    if (!yes || id === null) return;
    if (!chasing) return this.sea.course.startChase(id);
    this.sea.course.chase = null;
    this.sea.sim.queueCommand({ type: 'clearRoute', shipId: this.sea.myId });
    this.sea.say('CHASE STOPPED', false, 1500);
  }
}
