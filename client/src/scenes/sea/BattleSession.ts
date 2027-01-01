import { STEP_SECONDS, worldSeconds, STEPS_PER_MINUTE } from '../../sim/time';
import { sailShare, crewShare } from '../../sim/condition';
import { PORTS } from '../../sim/port';
import { isChristmasNow } from '../../view/season';
import { tr } from '../../view/lang';
import { clockText } from '../../view/timeSpan';
import { battleName } from '../../view/wanted';
import { newM4Tally, m4FinalLines } from '../../view/m4Status';
import { newRosterMemory } from '../../view/roster';
import type { ShipToast } from '../../view/boardingUi';
import { goalLine } from '../../view/goal';
import { navyNationFor, applySide, sideLine } from '../../sim/sides';
import type { PlayerSide } from '../../sim/sides';
import { newLifePort, startCareer } from '../../sim/career';
import { careerStore, CAREER_NOT_SAVED, careerFileName, CAREER_IN_FILE } from '../../view/careerView';
import type { Nation as SimNation } from '../../sim/nation';
import type { GoalState } from '../../view/goal';
import { newBosunMemory } from '../../view/helmNotes';
import viewJson from '../../data/view.json';
import { bearingDegToHeadingRad } from '../../sim/angles';
import { SHIP_CLASSES, ISLANDS } from '../../sim/data';
import { touchesLand } from '../../sim/land';
import { openWaterSpot } from '../../sim/spawn';
import { seaHeading, soloStartSpot, respawnSpot } from '../../view/respawn';
import { Simulation } from '../../sim/simulation';
import { clearAway, markAway } from '../../net/lineWatch';
import type { ShipState, SimEvent } from '../../sim/types';
import { createWorld, enemiesFor, ENEMY_CLASS_WEIGHTS } from '../../sim/world';
import { launchFleet } from '../../sim/fleet';
import { clearSession, lastingStorage, lastBattleStore, battleText, keepText, browserStorage, keepLasting, BATTLE_LOG_KEY } from '../../view/sessionSave';
import type { SessionSnapshot } from '../../view/sessionSave';
import { putBack } from '../../view/chart';
import { RENEGADE } from '../../sim/renegade';
import { falseFlagFor } from '../../sim/nation';
import { makeFog } from '../../sim/fog';
import { speedScaleFor } from '../../view/wreck';
import { startDaylight } from '../../sim/daylight';
import { toastMs } from '../../view/toasts';
import { startWeather } from '../../sim/weather';
import { arenaLines, battleLines, battleVerdict, endWords } from '../../view/pauseStats';
import type { PauseText } from '../../view/pauseStats';
import type { BattleShipRow } from '../../view/pauseStats';
import { arenaResults } from '../../view/arenaResults';
import { ArenaLog, clock, headerLines, who, placeText } from '../../view/arenaLog';
import { newCounters } from '../../view/battleCounters';
import type { SeaScene } from '../SeaScene';

/** AU2-1a: no room for the career: how often it is said, and how long a file just given counts as saved (steps). */
const NO_ROOM_EVERY_MS = 180000;
const FILED_TICKS = STEPS_PER_MINUTE;

/** M3 step 7d: a trader this far from you has got away (the battle can end without it). */
const TRADER_GONE_M = 1500;

/** localStorage can throw (private windows, blocked storage). */
function safeRead(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** What this part takes from the scene. */
type Sea = Pick<
  SeaScene,
  'sim' | 'counters' | 'arena' | 'ended' | 'ship' | 'myId' | 'banner' | 'cameraCentre' | 'elevationDeg' | 'wake' | 'rebuildShipImages' | 'messageLog' |
  'boardToast' | 'time' | 'lan' | 'arenaMode' | 'panel' | 'started' | 'pendingToast' | 'rosterMemory' | 'captainsRead' | 'bosun' | 'navyNation' |
  'startCareerNow' | 'startEasy' | 'showPauseMenu' | 'side' | 'goals' | 'choiceNote' | 'lastRudder' | 'testTarget' | 'setPaused' | 'hitFlash' | 'chartState' | 'joystick' | 'input' |
  'settings' | 'touch' | 'paused' | 'boardScreen' | 'scale' | 'arenaLog'
>;

/** AU2-6: one battle of Solo or of a career from its first step to its end: a new world, the save, the way back, the log, END GAME. */
export class BattleSession {
  private readonly sea: Sea;

  constructor(sea: Sea) {
    this.sea = sea;
  }

  m4 = newM4Tally(); // M4-3 (your note 3 Dec): surrenders, boardings, prizes, cargo for the H screen
  battleLog = new ArenaLog(); // M3 step 7d: the log of a battle against bots
  battleStartedAt = '';
  battleSeed = 0; // M4f-2: kept with the session save
  private battleModes = new Map<number, string>();

  /** "3:42  hits: you 9  enemy 7" for the banner (fun check 1 wants duel times and hits). */
  duelStats(): string {
    const seconds = Math.round(this.sea.sim.world.tick * STEP_SECONDS);
    const time = clockText(seconds);
    return [`${time}  hits: you ${this.sea.counters.myDuelHullHits}  enemy ${this.sea.counters.enemyHullHits}`, ...m4FinalLines(this.m4)].join('\n');
  }

  /**
   * M4g-2 (your wish 8 Dec): SAIL AGAIN after a battle (won, lost or ended) goes back to the title screen: you choose your
   * side again and start a clean profile (a new chart, no old offences, nothing kept). The page is loaded anew (the session
   * save is empty while the end banner is up, so the title screen comes first). The arena restarts as before.
   */
  sailAgain(): void {
    if (this.sea.arena) return this.restart();
    if (this.sea.sim.world.career && !this.sea.ended) return this.newShip();
    clearSession();
    this.storeBattleLog();
    const url = new URL(window.location.href);
    url.searchParams.delete('nosplash');
    window.location.replace(url.toString());
  }

  /** CR-0: the career goes on after a lost ship: a new sloop in the nearest port, half the gold, nobody knows her. */
  private newShip(): void {
    const me = this.sea.ship(this.sea.myId);
    if (!me?.sunk) return;
    const port = newLifePort(me) ?? me;
    const sloop = SHIP_CLASSES['sloop'];
    const blocked = (x: number, y: number): boolean => !!sloop && touchesLand({ ...me, x, y, headingRad: 0 }, sloop, ISLANDS);
    this.sea.sim.queueCommand({ type: 'newLife', shipId: this.sea.myId, headingRad: seaHeading(port.x, port.y, blocked) });
    this.otherShip();
    const at = PORTS.find((p) => Math.hypot(p.x - port.x, p.y - port.y) < 5)?.name ?? 'PORT';
    const m = { title: 'A NEW SHIP', line: `A SLOOP AT ${at.toUpperCase()}, ${Math.floor(this.sea.ship(this.sea.myId)?.gold ?? 0)} GOLD LEFT. NOBODY KNOWS HER`, good: true };
    this.sea.messageLog.add({ atSeconds: worldSeconds(this.sea.sim.world), ...m });
    this.sea.boardToast = { toast: m, until: this.sea.time.now + toastMs(9000) };
    this.battleLog.add(this.sea.sim.world.tick * STEP_SECONDS, `CAREER: ${m.line}`);
    this.saveNow();
  }

  /** CR-4c: the career goes on aboard his companion. (She was lost in the last moment: the banner stays, with the sloop alone.) */
  boardMate(mateId: number): void {
    const me = this.sea.ship(this.sea.myId);
    if (!me?.sunk) return;
    this.sea.sim.queueCommand({ type: 'newLife', shipId: this.sea.myId, headingRad: 0, aboard: mateId });
    this.sea.sim.update(STEP_SECONDS);
    if (this.sea.ship(this.sea.myId)?.sunk) return;
    this.freshEyes();
    this.battleLog.add(this.sea.sim.world.tick * STEP_SECONDS, `CAREER: GOES ON ABOARD THE COMPANION, ${Math.floor(me.gold ?? 0)} GOLD LEFT`);
    this.saveNow();
  }

  private easyUntil = 0;

  /** EASY-1: may he still go over to the rules of the cabin boy? */
  mayGoEasy(): boolean {
    const w = this.sea.sim.world;
    return !this.sea.arena && !this.sea.lan.lanOn() && !w.easy && !w.arena && !w.net;
  }

  easySure(): boolean {
    return this.sea.time.now < this.easyUntil;
  }

  /** The button RULES of the pause window: the second press does it, and there is no way back. */
  pressRules(): void {
    if (!this.mayGoEasy()) return;
    if (!this.easySure()) this.easyUntil = this.sea.time.now + 5000;
    else {
      this.easyUntil = 0;
      this.sea.sim.queueCommand({ type: 'goEasy', shipId: this.sea.myId });
      this.sea.sim.update(STEP_SECONDS);
      this.battleLog.add(this.sea.sim.world.tick * STEP_SECONDS, 'RULES: CABIN BOY FROM NOW ON');
      this.saveNow();
    }
    this.sea.showPauseMenu();
  }

  /** CR-4c: he and her master change ships. */
  changeShips(mateId: number): void {
    this.sea.sim.queueCommand({ type: 'squadSwap', shipId: this.sea.myId, mateId });
    this.otherShip();
    this.saveNow();
  }

  private otherShip(): void {
    this.sea.sim.update(STEP_SECONDS);
    this.freshEyes();
  }

  /** Another ship under his number: the camera, the guns and the pictures begin anew. */
  private freshEyes(): void {
    this.sea.banner.hide();
    this.sea.counters.sunkBy = 0;
    this.sea.counters.capturedBy = 0;
    this.sea.cameraCentre = null;
    this.sea.elevationDeg = this.sea.ship(this.sea.myId)?.elevationDeg ?? 5;
    this.sea.wake.clear();
    this.sea.rebuildShipImages();
  }

  /**
   * Start a duel: a fresh world, the same settings from the panel.
   *   - You start where the last duel ended (easier to find your way on the chart); the very
   *     first time, at the start place of the sea.
   *   - In "bot" mode each bot appears at a random place in open water, spawnMinM-spawnMaxM from you (data/world.json).
   * A new seed each time, so every duel is different. (The time of day is only used here,
   * on the screen side, to pick the seed; inside the simulation everything follows from it.)
   */
  restart(): void {
    if (this.sea.lan.lanClient) return; // a LAN game has one battle: the host's
    if (this.sea.arena) {
      this.sea.arenaMode.startArena();
      return;
    }
    const v = this.sea.panel.values;
    const last = this.sea.started ? this.sea.ship(this.sea.myId) : undefined;
    const botMode = v.targetBehaviour === 'bot';
    const seed = (Date.now() & 0x7fffffff) || 1;
    this.battleSeed = seed; // AU2-14: before the goal is drawn (it was drawn from the seed of the battle before, 0 for a fresh page)
    this.sea.pendingToast = null;
    this.sea.messageLog.clear();
    this.sea.rosterMemory = newRosterMemory();
    this.sea.captainsRead.clear();
    this.sea.bosun = newBosunMemory();
    this.storeBattleLog(); // the battle that just ended stays downloadable (L) until the next one ends
    this.m4 = newM4Tally(); // M4-3: the statistics of surrenders, boardings and prizes start again
    this.sea.sim = new Simulation(createWorld(seed, botMode ? enemiesFor(seed, v.enemyCount) : 1));
    if (v.daylight) startDaylight(this.sea.sim.world, seed); // LS-2: night and day
    if (v.weather) startWeather(this.sea.sim.world, seed, v.christmas && isChristmasNow()); // LS-3: rain, squalls, snow in season
    this.sea.navyNation = navyNationFor(seed);
    const career = this.sea.startCareerNow; // CR-0
    this.sea.startCareerNow = false;
    if (this.sea.startEasy) this.sea.sim.world.easy = true; // EASY-1
    if (career) this.sea.side = 'free';
    if (botMode) applySide(this.sea.sim.world.ships, [this.sea.myId], this.sea.side, this.sea.navyNation, seed); // M4c-1 (D97): your flag by side (LIFE-1: the bots' flags and sides come with launchFleet below)
    this.sea.sim.world.captainSide = this.sea.side; // VIL-1: who holds villages for whom
    this.sea.goals.clearGoal(); // LIFE-1: drawn below, when the fleet is at sea
    if (v.fog) this.sea.sim.world.fog = makeFog(seed); // M4b step 5a
    this.sea.sim.tuning.speedScale = speedScaleFor(v.speedScale, false, viewJson.soloSpeedScale);
    this.sea.sim.tuning.windDrift = v.windDrift;
    this.sea.sim.queueCommand({ type: 'setWind', fromRad: bearingDegToHeadingRad(v.windFromBearingDeg), strength: v.windStrength });
    if (this.sea.lan.netTest) this.sea.sim.queueCommand({ type: 'setNet', on: true }); // MP-2: Solo with the LAN rules (test)
    this.sea.lan.respawnTick = -1;
    this.sea.sim.queueCommand({ type: 'addCaptain', shipId: this.sea.myId, name: 'YOU', manualBoarding: true }); // M4-4 / MP-1: your captures open your plunder window; M4e-3 / M4e-4: your side of a boarding is planned on the boarding screen
    this.sea.choiceNote = null;
    const world = this.sea.sim.world;
    const me = world.ships[0];
    const sloop = SHIP_CLASSES['sloop'];
    if (me && sloop) {
      // Where the last duel ended, if that is open water (a ship that sank on the shore starts at the old place).
      let here: { x: number; y: number } = last ?? me;
      if (!last && botMode) {
        // LS-5c: a new Solo game starts in the south-east (the friendly port nearest to the corner), a run before the trade wind.
        // CR-0: a career begins off one of the three ports nearest to the middle of the map
        const middle = [...PORTS].filter((p) => !p.haven).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)).slice(0, 3);
        const spot = career ? middle[seed % Math.max(1, middle.length)]! : soloStartSpot(this.sea.side, this.sea.navyNation, viewJson.soloStartM, PORTS);
        const blocked = (x: number, y: number): boolean => touchesLand({ ...me, x, y, headingRad: 0 }, sloop, ISLANDS);
        const free = blocked(spot.x, spot.y) ? openWaterSpot(world, ISLANDS, spot, 0, 400, sloop, []) : spot;
        const at = free ?? spot;
        this.sea.sim.queueCommand({ type: 'placeShip', shipId: this.sea.myId, x: at.x, y: at.y, headingRad: seaHeading(at.x, at.y, blocked), shipClass: 'sloop' });
        here = at;
      } else if (last?.sunk && botMode) {
        // M4c-8 (your test 8 Dec): a lost ship means a new life under your side: the new ship appears in the centre of the nearest
        // port of your side (a renegade: in the open sea, out of any port's guns), not at the wreck, where the shore guns were.
        const spot = respawnSpot(this.sea.side, this.sea.navyNation, last, PORTS);
        const blocked = (x: number, y: number): boolean => touchesLand({ ...me, x, y, headingRad: 0 }, sloop, ISLANDS);
        const heading = seaHeading(spot.x, spot.y, blocked);
        const free = blocked(spot.x, spot.y) ? openWaterSpot(world, ISLANDS, spot, 0, 400, sloop, []) : spot;
        const at = free ?? spot;
        this.sea.sim.queueCommand({ type: 'placeShip', shipId: this.sea.myId, x: at.x, y: at.y, headingRad: heading, shipClass: 'sloop' });
        here = at;
      } else if (last && !touchesLand({ ...me, x: last.x, y: last.y, headingRad: last.headingRad }, sloop, ISLANDS)) {
        this.sea.sim.queueCommand({ type: 'placeShip', shipId: this.sea.myId, x: last.x, y: last.y, headingRad: last.headingRad, shipClass: 'sloop' });
      }
      if (botMode) {
        // LIFE-1: the bots: classes, flags, names, places over the whole map, every nation a side of its own
        launchFleet(world, { seed, side: this.sea.side, navy: this.sea.navyNation, at: here, weights: ENEMY_CLASS_WEIGHTS, ...(v.botClasses !== 'mix' ? { oneClass: v.botClasses } : {}) });
        this.sea.goals.goal = career ? null : this.sea.goals.drawGoal(0, here); // CR-0: a career has jobs, not a goal of the battle
      } else {
        const target = world.ships[1];
        if (target) target.shipClass = SHIP_CLASSES[v.targetClass] ? v.targetClass : target.shipClass;
      }
    }
    this.sea.sim.update(0.05); // one step: the wind and the places take effect
    if (career && me) startCareer(this.sea.sim.world, me);
    this.sea.started = true;
    this.sea.rebuildShipImages();
    this.sea.wake.clear();
    this.sea.elevationDeg = this.sea.ship(this.sea.myId)?.elevationDeg ?? 5;
    this.sea.lastRudder = 0;
    this.sea.counters = newCounters();
    this.sea.testTarget.targetCircle = null;
    this.sea.cameraCentre = null;
    this.sea.banner.hide();
    this.sea.ended = false;
    this.sea.setPaused(false);
    this.sea.hitFlash = [];
    this.sea.chartState.sightings = []; // a new duel: the islands you know stay on the chart, the old ship marks go
    if (v.hidePirates && botMode) this.hidePirates(true); // TEST switch stays on for the next battle
    this.startBattleLog(seed);
    if (botMode) {
      const sl = sideLine(this.sea.side, this.sea.navyNation); // M4c-1: the first message says which side you sail for
      this.sea.messageLog.add({ atSeconds: 0, title: sl.title, line: sl.line, good: true });
      this.battleLog.add(0, `${sl.title}. ${sl.line}`);
      if (career) this.sea.boardToast = { toast: { title: 'YOUR CAREER BEGINS', line: 'OPEN THE PORT (THE ROUND i) AND TAKE A JOB FROM ITS BOARD. NOBODY IS YOUR ENEMY YET', good: true }, until: this.sea.time.now + toastMs(12000) };
    }
  }

  // --- M4f-2: the session save -----------------------------------------------------------------------------------------

  saveClock = 0; // real seconds since the last save

  /** The page goes to the background (lock screen, another app, a turned phone, a closed tab): keep the battle, and stop it. */
  hiddenAtMs = 0; // MOB-4: when the page was hidden the last time, and when it came back (Date.now)
  shownAtMs = 0; // (a line that died in the sleep is noticed a moment after it: the absence is counted from the sleep)
  private leaving = false;
  private keptForReload = false; // L10N-1: the last save lies where a loaded page looks for it
  private unkeptCareer = ''; // AU2-1a: the career that found no room in the browser
  private noRoomToldAt = -Infinity;
  private careerFiledTick = -Infinity;
  pauseNote: readonly string[] = []; // AU2-1a: words over the statistics of the pause

  /** The page is left by hand (another address, a reload): that is no sleep, so no mark to come straight back. */
  readonly onLeaving = (): void => {
    this.leaving = true;
    this.onHidden();
    clearAway(lastingStorage());
  };

  /** MOB-4: the page is on the screen again. Solo stands in the pause; a LAN page asks the host for a sign of life. */
  readonly onShown = (): void => {
    this.leaving = false;
    clearAway(lastingStorage());
    this.shownAtMs = Date.now();
    this.liftFingers();
    this.sea.lan.lanClient?.wake();
    if (this.sea.started && this.hiddenAtMs > 0) this.battleLog.add(this.sea.sim.world.tick * STEP_SECONDS, `SLEEP: the page was hidden for ${((Date.now() - this.hiddenAtMs) / 1000).toFixed(1)} s`);
  };

  /** MOB-4: a phone that locks may swallow the lifting of a finger: no button may stay pressed. */
  private liftFingers(): void {
    this.sea.joystick.stick?.release();
    for (const p of this.sea.input.manager.pointers) {
      if (!p.wasTouch) continue;
      p.buttons = 0;
      p.isDown = false;
      p.active = false;
    }
  }

  readonly onHidden = (): void => {
    this.sea.settings.keep(this.sea.panel.values); // SET-1: a phone may never wake this page again
    this.hiddenAtMs = Date.now();
    this.liftFingers();
    if (this.sea.touch && this.sea.lan.lanClient?.status === 'joined' && this.sea.lan.lanReady) {
      this.sea.lan.lanClient.sleep(); // MOB-4 (not on a computer: there another tab is often opened during the game)
      if (!this.leaving) markAway(lastingStorage(), this.sea.lan.lanHost, Date.now());
    }
    if (!this.sea.started || this.sea.arena || this.sea.lan.lanClient) return; // a LAN game cannot be kept or stopped: the sea goes on
    if (!this.sea.paused && !this.sea.ended && !this.sea.banner.isShown() && !this.sea.boardScreen.isOpen()) this.sea.setPaused(true); // (it saves)
    else this.saveNow();
  };

  /** Keep the battle in the session storage; forget it when the battle is over. */
  saveNow(): boolean {
    this.saveClock = 0;
    if (!this.sea.started || this.sea.arena || this.sea.lan.lanClient) return true;
    const career = this.sea.sim.world.career !== undefined;
    if (!career && (this.sea.ended || this.sea.banner.isShown())) {
      clearSession();
      clearSession(lastBattleStore());
      return true;
    }
    const c = { ballsFired: this.sea.counters.ballsFired, hullHits: this.sea.counters.hullHits, enemyBalls: this.sea.counters.enemyBalls, enemyHullHits: this.sea.counters.enemyHullHits, myDuelHullHits: this.sea.counters.myDuelHullHits, sunkBy: this.sea.counters.sunkBy, capturedBy: this.sea.counters.capturedBy };
    const text = battleText({
      savedAt: Date.now(),
      world: this.sea.sim.world,
      scene: { seed: this.battleSeed, side: this.sea.side, navyNation: this.sea.navyNation, goal: this.sea.goals.goal, goalNumber: this.sea.goals.goalNumber, battleStartedAt: this.battleStartedAt, charted: [...this.sea.chartState.known], log: this.battleLog.exportLines(), fights: this.battleLog.exportFights(), counts: c },
    }); // AU2-1a: one text for both places
    this.keptForReload = keepText(text, browserStorage());
    const kept = keepLasting(text, career ? careerStore : lastBattleStore); // CR-0: a career has a place of its own; VB-1f: this one outlives the browser (iPad asleep)
    if (career && !kept) this.careerHasNoRoom(text);
    return kept;
  }

  /** L10N-1: may the page be loaded again now (a new language)? In LAN the host keeps the ship; a battle here must be kept first. */
  readyToReload(): boolean {
    if (this.sea.arena) return false; // the arena is never kept
    if (this.sea.lan.lanClient) {
      try {
        window.sessionStorage.setItem('naval.lanAuto', '1'); // the loaded page goes straight back aboard, as after a NEW SEA (LanSession.openLobby)
      } catch {
        // then the lobby asks for the name
      }
      return true;
    }
    this.saveNow();
    return this.keptForReload;
  }

  /** AU2-1a: the browser has no room for the career: say it, now and every few minutes. */
  private careerHasNoRoom(text: string): void {
    this.unkeptCareer = text;
    if (this.sea.time.now < this.noRoomToldAt + NO_ROOM_EVERY_MS) return;
    this.noRoomToldAt = this.sea.time.now;
    this.tellCaptain(CAREER_NOT_SAVED);
  }

  private tellCaptain(m: ShipToast): void {
    this.sea.messageLog.add({ atSeconds: worldSeconds(this.sea.sim.world), ...m });
    this.sea.boardToast = { toast: m, until: this.sea.time.now + toastMs(12000) };
    this.battleLog.add(this.sea.sim.world.tick * STEP_SECONDS, `${m.title}: ${m.line}`);
  }

  /** A text as a file for the player. */
  private giveFile(text: string, name: string, type: string): void {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  /** Go on with a kept battle: the same world, paused, so you can look round before the sea moves again. */
  restoreSession(snap: SessionSnapshot): void {
    const v = this.sea.panel.values;
    this.sea.sim = new Simulation(snap.world);
    this.sea.sim.queueCommand({ type: 'addCaptain', shipId: this.sea.myId, name: 'YOU', manualBoarding: true }); // MP-1: make sure you are a captain (old saves are migrated on load)
    this.sea.sim.tuning.speedScale = speedScaleFor(v.speedScale, false, viewJson.soloSpeedScale);
    this.sea.sim.tuning.windDrift = v.windDrift;
    this.sea.side = (snap.scene.side as PlayerSide | undefined) ?? 'renegade'; // M4c-1 (saves of M4f have none)
    this.sea.navyNation = (snap.scene.navyNation as SimNation | undefined) ?? 'england';
    this.sea.goals.restoreGoal(snap.scene.goal as GoalState | null, snap.scene.goalNumber);
    this.battleSeed = snap.scene.seed;
    this.battleStartedAt = snap.scene.battleStartedAt;
    this.battleLog = new ArenaLog();
    this.battleLog.importLines(snap.scene.log, snap.scene.fights);
    const gone = Math.max(0, Math.round((Date.now() - snap.savedAt) / 1000));
    this.battleLog.add(snap.world.tick * STEP_SECONDS, `SESSION RESTORED: the page was loaded again after ${gone} s away; the battle goes on from here (the summary counts start again)`);
    this.sea.counters = { ...newCounters(), ...snap.scene.counts };
    this.m4 = newM4Tally();
    this.sea.messageLog.clear();
    this.sea.rosterMemory = newRosterMemory();
    this.sea.captainsRead.clear();
    this.sea.bosun = newBosunMemory();
    this.sea.pendingToast = null;
    this.sea.choiceNote = null;
    this.sea.started = true;
    this.sea.ended = false;
    this.sea.banner.hide();
    this.sea.rebuildShipImages();
    this.sea.wake.clear();
    this.sea.elevationDeg = this.sea.ship(this.sea.myId)?.elevationDeg ?? 5;
    this.sea.lastRudder = 0;
    this.sea.sim.queueCommand({ type: 'setRudder', shipId: this.sea.myId, value: 0, auto: true }); // AUD-1a: no key is held now: the rudder amidships (auto: a route goes on)
    this.sea.testTarget.targetCircle = null;
    this.sea.cameraCentre = null;
    this.sea.hitFlash = [];
    this.sea.chartState.sightings = [];
    putBack(this.sea.chartState, ISLANDS, snap.scene.charted);
    this.sea.setPaused(true);
  }

  /** The statistics in the pause window: the battle's ships, or the arena table. */
  pauseLines(): PauseText {
    const world = this.sea.sim.world;
    const time = clock(world.tick * STEP_SECONDS);
    if (this.sea.arena && world.arena) {
      const rows = arenaResults(world.arena.pilots, (id) => this.sea.ship(id)?.shipClass ?? 'sloop', world.convoyStats);
      const sunk = new Set(world.ships.filter((sh) => sh.sunk).map((sh) => sh.id));
      return arenaLines(time, rows, sunk, this.sea.scale.width < 640);
    }
    const { me, foes } = this.battleRows();
    if (!me) return { head: [tr('time {0}', time)], rows: [] };
    // LIFE-1: the ships you have met; the others are only counted (you do not learn from the list what you have not seen, D68)
    const others = world.ships.filter((sh) => sh.id !== this.sea.myId);
    const met = foes.filter((_, i) => this.sea.rosterMemory.met.has(others[i]!.id));
    const text = battleLines(time, me, met, tr('hits: you {0}  enemy {1}', this.sea.counters.myDuelHullHits, this.sea.counters.enemyHullHits), foes.length - met.length);
    return this.sea.lan.lanOn() ? { head: [tr('LAN RULES: THE SEA DOES NOT WAIT'), ...text.head], rows: text.rows } : text; // MP-2
  }

  private battleRows(): { me: BattleShipRow | null; foes: BattleShipRow[] } {
    const mine = this.sea.ship(this.sea.myId);
    const row = (sh: ShipState): BattleShipRow => ({
      name: battleName(sh, this.sea.myId),
      shipClass: sh.shipClass,
      hullShare: sh.hull / (SHIP_CLASSES[sh.shipClass]?.hullPoints ?? 1),
      sailShare: sailShare(sh),
      crewShare: crewShare(sh),
      sunk: sh.sunk,
      gone: !this.sea.sim.world.fleet && mine !== undefined && sh.id !== this.sea.myId && !sh.sunk && this.traderGone(sh, mine),
    });
    return { me: mine ? row(mine) : null, foes: this.sea.sim.world.ships.filter((sh) => sh.id !== this.sea.myId).map(row) };
  }

  /** END GAME (M3 step 7c): the arena's results, or the battle's end banner with the winner. */
  endGame(): void {
    this.sea.setPaused(false);
    if (this.sea.arena) {
      this.sea.arenaMode.showArenaResults();
      return;
    }
    const { me, foes } = this.battleRows();
    if (!me) return;
    const world = this.sea.sim.world;
    if (world.career) {
      // CR-0: a career does not end: it is saved, and the title screen comes
      const filed = world.tick - this.careerFiledTick < FILED_TICKS;
      if (!this.saveNow() && !filed) {
        // AU2-1a: nothing is lost without a word: the career goes into a file, and a second press leaves
        this.giveFile(this.unkeptCareer, careerFileName(), 'application/json');
        this.careerFiledTick = world.tick;
        this.pauseNote = CAREER_IN_FILE.map((l) => tr(l));
        this.sea.setPaused(true);
        return;
      }
      clearSession();
      this.storeBattleLog();
      this.sea.started = false; // (the page goes: nothing more is written)
      const url = new URL(window.location.href);
      url.searchParams.delete('nosplash');
      window.location.replace(url.toString());
      return;
    }
    // LIFE-1: the nations fight each other now: only what YOU did counts for the verdict (the credit ledger, MP-12)
    const mine = world.fleet ? (world.credit?.points[this.sea.myId] ?? 0) + Object.values(world.credit?.damage ?? {}).reduce((sum, l) => sum + (l[this.sea.myId] ?? 0), 0) : undefined;
    const verdict = battleVerdict(me, foes, mine);
    const words = endWords(verdict.winner, verdict.dealt, verdict.taken);
    this.sea.ended = true;
    clearSession();
    clearSession(lastBattleStore()); // M4f-2: the battle is over: a reload starts a new one
    this.battleLog.add(this.sea.sim.world.tick * STEP_SECONDS, `END GAME pressed: ${words.title} ${words.line}`);
    this.sea.banner.request(verdict.winner === 'you' ? 'win' : verdict.winner === 'enemy' ? 'lose' : 'draw', words.line, this.duelStats(), words.title, true);
  }

  /** M3 step 7d: a trader that ran farther than TRADER_GONE_M from you is out of the battle. */
  traderGone(ship: ShipState, me: ShipState): boolean {
    return SHIP_CLASSES[ship.shipClass]?.trader === true && Math.hypot(ship.x - me.x, ship.y - me.y) > TRADER_GONE_M;
  }

  /** TEST switch (M4b 5b-2b3): every bot pirate puts a false flag up (or takes it down), so the flag rule can be seen in play. */
  hidePirates(on: boolean): void {
    const world = this.sea.sim.world;
    for (const ship of world.ships) {
      if (ship.id === this.sea.myId || ship.nation !== 'pirates' || ship.sunk) continue;
      if (on) ship.falseFlag = falseFlagFor(7, ship.id);
      else delete ship.falseFlag;
    }
    this.battleLog?.add(worldSeconds(world), on ? 'TEST: "pirates hide" is ON: bot pirates show a false flag beyond 300 m' : 'TEST: "pirates hide" is off');
  }

  /** M3 step 7d: a new battle log (you against bots), like the arena's. */
  startBattleLog(seed: number): void {
    this.battleLog = new ArenaLog();
    this.battleStartedAt = new Date().toLocaleString();
    this.battleModes.clear();
    const world = this.sea.sim.world;
    for (const line of headerLines(world, seed)) this.battleLog.add(0, line);
    this.battleLog.add(0, `battle with ${world.ships.length - 1} bots (seed ${seed}); you sail under the ${world.ships[0]?.nation === 'pirates' || !world.ships[0]?.nation ? 'black' : world.ships[0].nation} flag:`);
    if (this.sea.sim.tuning.huntPlayer) this.battleLog.add(0, 'TEST: "bots hunt me" is ON (warships and pirates are told where you are)');
    if (this.sea.goals.goal) this.battleLog.add(0, goalLine(this.sea.goals.goal, (id) => who(world, id)) + ` (seed mod 6 = ${Math.abs(seed) % 6})`);
    for (const ship of world.ships) {
      if (ship.unseen) continue; // NET-1
      this.battleLog.add(0, `   ${who(world, ship.id)}${ship.cargo !== undefined ? ` (hold ${Math.round(ship.cargo * 100)}% full)` : ''}${ship.falseFlag ? ` FALSE FLAG ${ship.falseFlag} beyond ${RENEGADE.hoistM} m` : ''}, at ${placeText(ship.x, ship.y)}`);
    }
  }

  /** Keep the last battle's log in the browser (it can come back empty: private windows, cleared data). */
  private storeBattleLog(): void {
    if (!this.sea.started || this.battleLog.size === 0) return;
    try {
      localStorage.setItem(BATTLE_LOG_KEY, this.battleLog.text(this.sea.sim.world, this.battleStartedAt));
    } catch {
      // no storage here: the download still works while the battle lasts
    }
  }

  /** M3 step 7d: this frame's battle events into the battle log, and a line when a bot changes its mind. */
  recordBattle(events: readonly SimEvent[]): void {
    const world = this.sea.sim.world;
    this.battleLog.record(world, events);
    if (world.told) return; // NET-1: what the bots are about is in the log of the host
    for (const bot of world.bots) {
      if (this.battleModes.get(bot.shipId) === bot.mode) continue;
      this.battleModes.set(bot.shipId, bot.mode);
      this.battleLog.modeChanged(world, bot.shipId, bot.mode);
    }
  }

  /** The log as a text file: naval-arena-log-2026-11-16-1830.txt */
  downloadLog(): void {
    const world = this.sea.sim.world;
    // M3 step 7d: in a battle against bots, the battle's own log.
    const battle = !world.arena;
    const text = !battle ? this.sea.arenaLog.text(world, this.sea.arenaMode.arenaStartedAt) : this.battleLog.size > 0 ? this.battleLog.text(world, this.battleStartedAt) : (safeRead(BATTLE_LOG_KEY) ?? 'No battle log yet.\n');
    const d = new Date();
    const two = (n: number): string => String(n).padStart(2, '0');
    const name = `naval-${battle ? 'battle' : 'arena'}-log-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.txt`;
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
