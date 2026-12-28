import { STEP_SECONDS, worldSeconds } from '../../sim/time';
import { isChristmasNow } from '../../view/season';
import { newM4Tally } from '../../view/m4Status';
import { caravanMarkOf } from '../../sim/convoy';
import { nextSoloSpeed } from '../../view/soloSpeed';
import Phaser from 'phaser';
import viewJson from '../../data/view.json';
import { Simulation } from '../../sim/simulation';
import type { SimEvent } from '../../sim/types';
import { ARENA_LOG_KEY } from '../../view/sessionSave';
import { makeFog } from '../../sim/fog';
import { speedScaleFor } from '../../view/wreck';
import { hudLayout } from '../../view/hudLayout';
import type { Point } from '../../view/combatCamera';
import { startDaylight } from '../../sim/daylight';
import { startWeather } from '../../sim/weather';
import { skillsText } from '../../sim/skills';
import { arenaResults } from '../../view/arenaResults';
import { createArenaWorld } from '../../sim/arena';
import { clock, ArenaLog, headerLines, placeText } from '../../view/arenaLog';
import type { OwnFrame } from './frame';
import type { SeaScene } from '../SeaScene';

/**
 * M4b step 4: on a touch screen the arena buttons go under my ship panel, and under the target card when it is
 * shown (with five buttons the row reached under the card). A rect whose bottom is the lower of the two.
 */
function belowPanels(ship: { x: number; y: number; w: number; h: number }, target: { x: number; y: number; w: number; h: number } | null): { x: number; y: number; w: number; h: number } {
  if (!target) return ship;
  const bottom = Math.max(ship.y + ship.h, target.y + target.h);
  return { ...ship, h: bottom - ship.y };
}
const FREE_VIEW_PX_PER_SECOND = 500;

/** The auto-bot arena (M3 step 2): time speeds, how fast the free view moves (screen px per second), where the log is kept. */
const ARENA_SPEEDS = [1, 2, 4, 8];

/** What this part takes from the scene. */
type Sea = Pick<
  SeaScene,
  'cameras' | 'boardingUi' | 'roster' | 'messages' | 'helmNotes' | 'arenaHud' | 'sim' | 'xmas' | 'xmasShips' | 'picture' | 'hud' | 'touch' | 'arena' |
  'strips' | 'ammoMenu' | 'lan' | 'arenaResults' | 'focusIndex' | 'panel' | 'started' | 'session' | 'ship' | 'arenaSeed' | 'rebuildShipImages' |
  'wake' | 'hitFlash' | 'cameraCentre' | 'banner' | 'chartState' | 'ended' | 'paused' | 'setPaused' | 'arenaLog' | 'keys' | 'houses' | 'chart' |
  'seaInput' | 'cursors' | 'shownZoom' | 'messageLog'
>;

/** AU2-9: the arena of the bots on the screen (M3): start, leave, whom to watch, the speed of the clock, the keys, the results, the log. */
export class ArenaMode {
  private readonly sea: Sea;

  constructor(sea: Sea) {
    this.sea = sea;
  }

  peaceShown = false; // the results open by themselves once, when the arena reaches peace
  autoFocus = true; // follow the bot with the most wins (until you pick one with NEXT / Space)
  freeView: Point | null = null; // metres: you dragged the view away from the ships
  timeScale = 1;
  soloSpeed = 1; // M4b 5b-2: the time speed you chose in Solo (T); held at x1 while a ship is in view
  arenaStartedAt = '';
  arenaModes = new Map<number, string>(); // the last bot mode written to the log
  private logSaveSeconds = 0;

  /** The table of the arena (no battle messages, no goals). */
  drawArena(f: OwnFrame): void {
    const cam = this.sea.cameras.main;
    const { v, seconds, s, poses, known, myShip } = f;
    this.sea.boardingUi.update(null, null, null, false);
    this.sea.boardingUi.ropes([]);
    this.sea.roster.hide();
    this.sea.messages.hide();
    this.sea.helmNotes.update('', '', { x: 0, y: 0 });
    this.sea.arenaHud.update(this.sea.sim.world, poses, s, myShip.id, this.freeView === null, this.timeScale, clock(this.sea.sim.world.tick * STEP_SECONDS), {
      known,
      decorated: (id) => this.sea.xmas.enabled && this.sea.xmasShips.has(id),
      mark: (id) => caravanMarkOf(this.sea.sim.world, id),
      botEyes: v.botEyes,
      speeds: v.shipSpeeds,
      ships: this.sea.picture.shipsOnScreen(f),
      ship: belowPanels(this.sea.hud.shipRect(), this.sea.hud.targetRect()),
      avoid: hudLayout(cam.width, cam.height, this.sea.touch !== null).target,
      seconds,
    });
  }

  /** Into the arena: a fresh sea with ARENA.bots bots; you watch. */
  enterArena(): void {
    this.sea.arena = true;
    this.sea.touch?.setShipButtonsVisible(false);
    this.sea.strips?.setVisible(false);
    this.sea.ammoMenu?.hide();
    this.sea.arenaHud.setShown(true);
    this.startArena();
  }

  /** Back to a normal battle with your own ship. */
  leaveArena(): void {
    if (this.sea.lan.watching()) {
      // E1-5b: a watcher leaves for the start page
      this.saveLog();
      window.location.href = window.location.pathname;
      return;
    }
    this.saveLog();
    this.sea.arena = false;
    this.sea.arenaResults.hide();
    this.sea.focusIndex = 0;
    this.freeView = null;
    this.timeScale = 1;
    this.soloSpeed = 1;
    this.sea.touch?.setSpeed(1);
    this.sea.panel.setArenaSpeed(1);
    this.sea.touch?.setShipButtonsVisible(true);
    this.sea.strips?.setVisible(true);
    this.sea.arenaHud.setShown(false);
    this.sea.started = false; // start at the sea's start place, not where some bot was
    this.sea.session.restart();
  }

  /** LEAVE (and peace, once): the results with the best three; EXIT leaves, BACK keeps watching (M3 step 4c). */
  showArenaResults(): void {
    const world = this.sea.sim.world;
    if (!world.arena) {
      this.leaveArena();
      return;
    }
    const rows = arenaResults(world.arena.pilots, (id) => this.sea.ship(id)?.shipClass ?? 'sloop', world.convoyStats);
    const line = `${clock(world.tick * STEP_SECONDS)} game time   ${world.arena.totalWins} wins${world.arena.peace ? '   PEACE' : ''}`;
    this.sea.arenaResults.show(rows, line, this.sea.panel.values.shipArt);
  }

  startArena(): void {
    const v = this.sea.panel.values;
    const seed = (Date.now() & 0x7fffffff) || 1;
    this.sea.arenaSeed = seed;
    this.sea.session.m4 = newM4Tally(); // M4-3: the statistics of surrenders, boardings and prizes start again
    this.sea.sim = new Simulation(createArenaWorld(seed, v.arenaBots));
    if (v.daylight) startDaylight(this.sea.sim.world, seed); // LS-2: night and day
    if (v.weather) startWeather(this.sea.sim.world, seed, v.christmas && isChristmasNow()); // LS-3: rain, squalls, snow in season
    if (v.fog) this.sea.sim.world.fog = makeFog(seed); // M4b step 5a
    this.sea.sim.tuning.speedScale = speedScaleFor(v.speedScale, true, viewJson.soloSpeedScale);
    this.sea.sim.tuning.windDrift = v.windDrift;
    this.sea.sim.update(0.05);
    this.sea.rebuildShipImages();
    this.sea.wake.clear();
    this.sea.hitFlash = [];
    this.sea.focusIndex = 0;
    this.autoFocus = true;
    this.freeView = null;
    this.sea.cameraCentre = null;
    this.sea.banner.hide();
    this.sea.chartState.sightings = [];
    this.arenaModes.clear();
    this.peaceShown = false;
    this.sea.ended = false;
    if (this.sea.paused) this.sea.setPaused(false);
    this.sea.arenaResults.hide();
    this.sea.arenaLog = new ArenaLog();
    this.arenaStartedAt = new Date().toLocaleString();
    const pilots = this.sea.sim.world.arena?.pilots ?? [];
    for (const line of headerLines(this.sea.sim.world, seed)) this.sea.arenaLog.add(0, line);
    this.sea.arenaLog.add(0, `arena started with ${pilots.length} bots (seed ${seed}):`);
    for (const p of pilots) {
      const ship = this.sea.ship(p.shipId);
      const skills = skillsText(ship, this.sea.sim.world.bots.find((b) => b.shipId === p.shipId));
      this.sea.arenaLog.add(0, `   #${p.number} ${p.name}, ${ship?.shipClass ?? '?'}${ship?.cargo !== undefined ? ` (hold ${Math.round(ship.cargo * 100)}% full)` : ''}, at ${placeText(ship?.x ?? 0, ship?.y ?? 0)}${skills ? `; ${skills}` : ''}`);
    }
  }

  /** The arena's keys: Space = follow the next ship, W A S D / arrows = move the view, T = time speed, L = log, B = bot's eyes (M4b step 4). */
  readArenaInput(seconds: number): void {
    const k = this.sea.keys;
    if (Phaser.Input.Keyboard.JustDown(k.SPACE)) this.nextFocus();
    if (Phaser.Input.Keyboard.JustDown(k.T)) this.nextSpeed();
    if (Phaser.Input.Keyboard.JustDown(k.L)) this.sea.session.downloadLog();
    if (Phaser.Input.Keyboard.JustDown(k.B)) this.toggleBotEyes();
    if (Phaser.Input.Keyboard.JustDown(k.Y)) this.sea.panel.values.shipSpeeds = !this.sea.panel.values.shipSpeeds;
    if (Phaser.Input.Keyboard.JustDown(k.U)) this.sea.houses.toggleNearestPortCard();
    if (Phaser.Input.Keyboard.JustDown(k.O)) this.sea.panel.toggleSound();
    if (Phaser.Input.Keyboard.JustDown(k.M)) this.sea.chart.setOpen(!this.sea.chart.isOpen());
    if (Phaser.Input.Keyboard.JustDown(k.H)) this.sea.panel.toggleDebugText();
    this.sea.seaInput.readZoomKeys(); // + / - (with or without Shift): the arena has no guns to raise
    if (Phaser.Input.Keyboard.JustDown(k.V)) this.sea.seaInput.toggleSpyglass();
    const dx = (k.D.isDown || this.sea.cursors.right.isDown ? 1 : 0) - (k.A.isDown || this.sea.cursors.left.isDown ? 1 : 0);
    const dy = (k.S.isDown || this.sea.cursors.down.isDown ? 1 : 0) - (k.W.isDown || this.sea.cursors.up.isDown ? 1 : 0);
    if (dx !== 0 || dy !== 0) {
      const s = this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom;
      const from = this.freeView ?? this.sea.cameraCentre ?? { x: 0, y: 0 };
      const step = (FREE_VIEW_PX_PER_SECOND * seconds) / s;
      this.freeView = { x: from.x + dx * step, y: from.y + dy * step };
    }
  }

  /** M4b step 4: B / the EYES button: the arena screen shows everything, or only what the watched bot sees. */
  toggleBotEyes(): void {
    this.sea.panel.values.botEyes = !this.sea.panel.values.botEyes;
  }

  /** NEXT / Space: follow the next ship afloat (by number); this stops the automatic choice. */
  nextFocus(): void {
    const ships = this.sea.sim.world.ships;
    if (ships.length === 0) return;
    this.autoFocus = false;
    this.freeView = null;
    for (let k = 1; k <= ships.length; k++) {
      const i = (this.sea.focusIndex + k) % ships.length;
      if (!ships[i]?.sunk) {
        this.sea.focusIndex = i;
        break;
      }
    }
    this.sea.cameraCentre = null;
  }

  /** The clock icon: the arena's x1 / x2 / x4 / x8, or Solo's x1 / x2 / x4. */
  cycleClock(): void {
    if (this.sea.arena) this.nextSpeed();
    else this.cycleSoloSpeed();
  }

  /** Solo: x1 -> x2 -> x4 -> x1 (T, or the speed button on a touch screen). */
  cycleSoloSpeed(): void {
    if (this.sea.arena) return;
    if (this.sea.lan.lanOn()) {
      this.sea.messageLog.add({ atSeconds: worldSeconds(this.sea.sim.world), title: 'LAN RULES', line: 'Time runs at x1 for everybody', good: true });
      return;
    }
    this.soloSpeed = nextSoloSpeed(this.soloSpeed);
    this.sea.touch?.setSpeed(this.soloSpeed);
  }

  /** x1 -> x2 -> x4 -> x8 -> x1 (T, or the speed button). */
  nextSpeed(): void {
    if (this.sea.lan.watching()) {
      // E2-1b: a watcher alone in the host's arena asks the host (the admin page sets it for everybody); the host answers
      // with the new speed (shown when it comes) or with a refusal when more people watch.
      const c = this.sea.lan.lanClient!;
      const i = ARENA_SPEEDS.indexOf(c.sim.rate);
      c.askRate(ARENA_SPEEDS[(i + 1) % ARENA_SPEEDS.length] ?? 1);
      return;
    }
    const i = ARENA_SPEEDS.indexOf(this.timeScale);
    this.timeScale = ARENA_SPEEDS[(i + 1) % ARENA_SPEEDS.length] ?? 1;
    this.sea.panel.setArenaSpeed(this.timeScale);
  }

  /**
   * Whom to follow: by default the bot with the most wins (it changes as the scores change);
   * after NEXT the ship you picked. A sunk ship is left for the next one afloat.
   */
  pickFocus(): void {
    const world = this.sea.sim.world;
    const arena = world.arena;
    if (!arena) return;
    if (this.autoFocus) {
      const best = [...arena.pilots].filter((p) => !this.sea.ship(p.shipId)?.sunk).sort((a, b) => b.wins - a.wins || a.losses - b.losses)[0];
      const i = best ? world.ships.findIndex((s) => s.id === best.shipId) : -1;
      if (i >= 0 && i !== this.sea.focusIndex) {
        this.sea.focusIndex = i;
        this.sea.cameraCentre = null;
      }
    } else if (world.ships[this.sea.focusIndex]?.sunk) {
      // The ship you picked sank (M3 step 4c): back to following the best bot, as agreed,
      // instead of the next number; NEXT picks a ship by hand again.
      this.autoFocus = true;
      this.freeView = null;
      this.pickFocus();
    }
  }

  /** Write this frame's arena events to the log, and a line when a bot flees or sails to port. */
  recordArena(events: readonly SimEvent[], seconds: number): void {
    const world = this.sea.sim.world;
    this.sea.arenaLog.record(world, events);
    for (const bot of world.bots) {
      if (this.arenaModes.get(bot.shipId) === bot.mode) continue;
      this.arenaModes.set(bot.shipId, bot.mode);
      this.sea.arenaLog.modeChanged(world, bot.shipId, bot.mode);
    }
    this.logSaveSeconds += seconds;
    if (this.logSaveSeconds > 20) this.saveLog();
  }

  /** Keep the log in the browser (it can come back empty: private windows, cleared data). */
  private saveLog(): void {
    this.logSaveSeconds = 0;
    if (!this.sea.sim.world.arena) return;
    try {
      localStorage.setItem(ARENA_LOG_KEY, this.sea.arenaLog.text(this.sea.sim.world, this.arenaStartedAt));
    } catch {
      // no storage here: the download still works
    }
  }

  /** For headless tests (dev build): the arena log as text. */
  arenaLogText(): string {
    return this.sea.arenaLog.text(this.sea.sim.world, this.arenaStartedAt);
  }
}
