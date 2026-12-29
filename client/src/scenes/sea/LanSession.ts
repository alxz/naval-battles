import { worldSeconds, STEP_SECONDS } from '../../sim/time';
import { PORTS } from '../../sim/port';
import { newM4Tally } from '../../view/m4Status';
import { sideLine } from '../../sim/sides';
import type { PlayerSide } from '../../sim/sides';
import type { Nation as SimNation } from '../../sim/nation';
import { routeOf } from '../../sim/autopilot';
import Phaser from 'phaser';
import { NET, SHIP_CLASSES, ISLANDS } from '../../sim/data';
import { touchesLand } from '../../sim/land';
import { respawnSpot, seaHeading } from '../../view/respawn';
import { LanClient } from '../../net/lanClient';
import { takeAway, lineStep, sameBerth, backWords } from '../../net/lineWatch';
import type { Berth } from '../../net/lineWatch';
import { LanTools } from '../LanTools';
import { SignButton } from '../SignButton';
import { askNewSea } from '../../net/newSea';
import { isSideChoice } from '../../net/sideChoice';
import type { SideChoice } from '../../net/sideChoice';
import { LobbyPanel } from '../LobbyPanel';
import { lobbyView } from '../../view/lobbyView';
import type { RemoteSimulation } from '../../net/remoteSimulation';
import type { ShipState } from '../../sim/types';
import { playerKey, keptInvite, keepInvite } from '../../view/playerKey';
import { lastingStorage } from '../../view/sessionSave';
import { ArenaLog, headerLines, setLogYou } from '../../view/arenaLog';
import { textStyle } from '../text';
import { shown } from '../../view/lang';
import type { SeaScene } from '../SeaScene';

/** What this part takes from the scene. */
type Sea = Pick<
  SeaScene,
  'arena' | 'sim' | 'paused' | 'setPaused' | 'session' | 'game' | 'scene' | 'events' | 'cameras' | 'add' | 'myId' | 'hullPercent' |
  'rebuildShipImages' | 'wake' | 'messageLog' | 'say' | 'touch' | 'strips' | 'ammoMenu' | 'arenaHud' | 'arenaSeed' | 'started' | 'hitFlash' |
  'focusIndex' | 'arenaMode' | 'cameraCentre' | 'panel' | 'ended' | 'arenaLog' | 'signButton' | 'signTarget' | 'thumbs' | 'side' | 'navyNation' |
  'goals' | 'pendingToast' | 'elevationDeg' | 'ship' | 'shipImages' | 'counters'
> & Phaser.Scene;

/** AU2-7: a LAN game on this page: the lobby, the line to the host (lost and found again), our ship there, a new sloop, the log for the host. The protocol itself lives in `net/`. */
export class LanSession {
  private readonly sea: Sea;

  constructor(sea: Sea) {
    this.sea = sea;
  }

  /** MP-2: Solo with the LAN rules (URL ?net or the Tuning switch): the sea never stops, windows close by timers. */
  netTest = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('net');
  /** MP-2: the world tick when your sunk ship gets a new sloop (LAN rules), or -1. */
  respawnTick = -1;
  /** MP-3: the LAN game (URL ?join): the world comes from the host. null = Solo or the arena. */
  lanClient: LanClient | null = null;
  lanTools: LanTools | null = null; // MP-9: the corner menu (LOGS, SEND LOG, NEW SEA) of a joined LAN client
  private lanLogSendClock = 0; // MP-9: seconds since the log went to the host
  private lanPanel: LobbyPanel | null = null; // MP-4: the lobby (name box, players, START) until the game begins
  lanHost = ''; // address:port of the host
  lanReady = false; // the host has welcomed us and sent a world
  private lanNote: Phaser.GameObjects.Text | null = null;
  private lanFrames = 0;
  private lanWorstFrame = 0;
  private lanSlowFrames = 0;
  private lanLogClock = 0; // real seconds since the last LAN line in the battle log

  /** E1-5b: this page only watches the host's arena (no ship, no orders, the host's clock). */
  watching(): boolean {
    return this.sea.arena && this.lanClient !== null;
  }

  lanOn(): boolean {
    return !this.sea.arena && !!this.sea.sim.world.net;
  }

  /** MP-2 (Tuning switch): LAN rules on / off for this battle, and for the next ones. */
  setLanRules(on: boolean): void {
    if (this.lanClient) return; // MP-3: the host decides the rules
    this.netTest = on;
    if (this.sea.arena) return;
    this.sea.sim.queueCommand({ type: 'setNet', on });
    if (on && this.sea.paused) this.sea.setPaused(false);
    this.sea.session.battleLog?.add(worldSeconds(this.sea.sim.world), on ? 'TEST: LAN rules ON (the sea never stops, windows close by timers, x1 only, a new sloop after a loss)' : 'TEST: LAN rules off');
  }

  /** The page of a LAN game opens: the lobby over the title picture. `join`: the host, empty = the address of the page. */
  openLobby(join: string): void {
    // MP-3 / MP-4: a LAN game: the lobby panel asks for the name and shows who waits; the world comes from the host (the page's own address, or ?join=address:port).
    const query = new URLSearchParams(window.location.search);
    this.lanHost = join !== '' ? join : window.location.host;
    this.lanClient = new LanClient();
    this.lanClient.key = playerKey(lastingStorage());
    this.lanClient.invite = keptInvite(lastingStorage());
    this.sea.sim = this.lanClient.sim;
    let remembered = '';
    try {
      remembered = window.localStorage.getItem('naval.lanName') ?? '';
    } catch {
      // storage may be refused (private mode): the name is typed again
    }
    const asked = query.get('name') ?? remembered;
    this.lanPanel = new LobbyPanel(
      {
        onAction: (action, name, code) => (action === 'start' ? this.lanClient?.start() : this.lanConnect(name, true, code)),
        onSide: (choice) => {
          this.lanClient?.chooseSide(choice); // LAN-3: my own side; the page remembers it for the next time
          try {
            window.localStorage.setItem('naval.lanSide', choice);
          } catch {
            // storage may be refused: it is chosen again next time
          }
        },
        onNewSea: () => void askNewSea(`${window.location.protocol}//${this.lanHost}`, () => this.lanPanel?.ownerOnly()),
      },
      asked,
    );
    // MP-7/MP-8: the splash behind the lobby panel, with the name of the game (stopped when the game begins); the panel stands below the name
    const belowName = (fraction: number): void => this.lanPanel?.setTopFraction(fraction);
    this.sea.game.events.on('lan-title-bottom', belowName);
    this.sea.scene.launch('Title', { lan: true });
    this.sea.events.once('shutdown', () => {
      this.sea.game.events.off('lan-title-bottom', belowName);
      this.sea.scene.stop('Title');
    });
    let again = false;
    try {
      again = window.sessionStorage.getItem('naval.lanAuto') === '1';
      window.sessionStorage.removeItem('naval.lanAuto');
    } catch {
      // as above
    }
    if (takeAway(lastingStorage(), this.lanHost, Date.now())) again = true; // MOB-4: the phone threw the sleeping page away
    if ((query.has('name') || again) && asked !== '') this.lanConnect(asked); // a link with ?name=, or the page came back after a NEW SEA
  }

  /** MP-4: the name is chosen: connect to the host (it answers with the lobby, or with the world of a game already running). */
  private lanConnect(name: string, pick = false, code = ''): void {
    const c = this.lanClient;
    if (!c || c.status === 'connecting' || c.status === 'lobby' || c.status === 'joined') return;
    const clean = name.trim().toUpperCase();
    if (clean === '') return;
    if (code.trim() !== '') {
      keepInvite(lastingStorage(), code);
      c.invite = keptInvite(lastingStorage()) || code.trim().toUpperCase();
    }
    try {
      window.localStorage.setItem('naval.lanName', clean);
    } catch {
      // storage may be refused: nothing is lost but the memory of the name
    }
    c.connect(`${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${this.lanHost}`, clean, pick, this.lanSide());
  }

  /** MP-3 / MP-4: before the host's world has arrived: the lobby panel (name, players, START) and, when the world comes, the battle. */
  waitForHost(seconds: number): void {
    const c = this.lanClient;
    if (!c) return;
    if (c.status === 'joined' && c.sim.hasWorld) {
      this.lanPanel?.destroy();
      this.lanPanel = null;
      this.sea.scene.stop('Title');
      this.joinLan(c);
      return;
    }
    this.lanPanel?.render(lobbyView({ status: c.status, needInvite: c.needInvite, guest: c.guest, name: c.name, players: c.lobby?.players ?? [], leader: c.lobby?.leader ?? '', max: c.lobby?.max ?? 4, reason: c.reason, host: this.lanHost, choice: c.lobby?.choice ?? '', people: c.lobby?.people ?? [], running: c.lobby?.running ?? false }));
    void seconds;
  }

  private showLanNote(text: string): void {
    const cam = this.sea.cameras.main;
    if (!this.lanNote) this.lanNote = this.sea.add.text(0, 0, '', textStyle('main', '#ffffff')).setOrigin(0.5).setScrollFactor(0).setDepth(300).setAlign('center').setBackgroundColor('#10161c').setPadding(10, 8, 10, 6);
    this.lanNote.setText(shown(text)).setPosition(Math.round(cam.width / 2), Math.round(cam.height * 0.27)); // above the ship
  }

  /**
   * MOB-4: the line to the host, every frame. A phone that slept, a lost Wi-Fi, a host that starts again: the page connects anew by itself
   * under the same name and goes on where it was (before MOB-4 it loaded again, and the log of the battle was lost). The rules: net/lineWatch.ts.
   */
  private lanLost: { atMs: number; berth: Berth; hull: number } | null = null; // atMs: Date.now (the other clock may stand still in a sleep)

  keepLine(): void {
    const c = this.lanClient;
    if (!c || c.name === '' || document.visibilityState === 'hidden') return; // (asleep: nobody is here to take the ship back; never answered yet: the lobby panel asks for the name and has its own button)
    if (c.needInvite) {
      if (this.lanReady) this.lanReload(); // MOB-5: the owner has changed the code: the lobby asks for the new one
      return;
    }
    const step = lineStep({ status: c.status, silent: c.silentSeconds, sinceTry: c.sinceTrySeconds, tries: c.tries });
    if (step === 'fine') {
      if (this.lanLost && this.lanReady && c.status === 'joined' && c.sim.hasWorld) this.lanBack(c);
      return;
    }
    if (this.lanReady && !this.lanLost) {
      const world = this.sea.sim.world;
      this.lanLost = { atMs: Date.now() - this.sea.session.shownAtMs < 10000 ? this.sea.session.hiddenAtMs : Date.now(), berth: { seed: this.sea.session.battleSeed, shipId: this.sea.myId, tick: world.tick }, hull: this.sea.hullPercent() };
      this.sea.session.battleLog.add(world.tick * STEP_SECONDS, `LINE: the host is not heard for ${c.silentSeconds.toFixed(1)} s (${c.status}); connecting again`);
    }
    if (step === 'connect') c.connect(`${window.location.protocol === 'https:' ? 'wss' : 'ws'}://${this.lanHost}`, c.name, !this.lanReady, this.lanSide());
  }

  /** MOB-4: aboard again. The same sea and ship: the screen goes on; another sea: the page loads again and goes straight aboard. */
  private lanBack(c: LanClient): void {
    const lost = this.lanLost!;
    this.lanLost = null;
    if (!sameBerth(lost.berth, { seed: c.seed, shipId: c.shipId, tick: this.sea.sim.world.tick })) return this.lanReload();
    this.sea.rebuildShipImages();
    this.sea.wake.clear();
    const away = (Date.now() - lost.atMs) / 1000;
    this.sea.session.battleLog.add(this.sea.sim.world.tick * STEP_SECONDS, `LINE: back aboard after ${away.toFixed(1)} s; hull ${lost.hull}% -> ${this.sea.hullPercent()}%`);
    if (this.sea.arena) return;
    const { short, ...m } = backWords(away, lost.hull, this.sea.hullPercent(), !!routeOf(this.sea.sim.world, this.sea.myId));
    this.sea.messageLog.add({ atSeconds: worldSeconds(this.sea.sim.world), ...m });
    this.sea.say(short, m.good, 5000);
  }

  /** The side this browser chose last (the host proposes one when there is none). */
  private lanSide(): SideChoice | undefined {
    try {
      const side = window.localStorage.getItem('naval.lanSide');
      return isSideChoice(side) ? side : undefined;
    } catch {
      return undefined;
    }
  }

  /** Load the page again; it connects by itself with the same name. */
  private lanReload(): void {
    try {
      window.sessionStorage.setItem('naval.lanAuto', '1');
    } catch {
      // without it the name box is shown again
    }
    window.location.reload();
  }

  /** E1-5b: the host runs a bots-only arena: this page is a watcher (the arena screen on the host's world; no orders, the host's clock). */
  private watchLanArena(c: LanClient): void {
    this.sea.arena = true;
    this.sea.touch?.setShipButtonsVisible(false);
    this.sea.strips?.setVisible(false);
    this.sea.ammoMenu?.hide();
    this.sea.arenaHud.setShown(true);
    this.sea.session.battleSeed = c.seed;
    this.sea.arenaSeed = c.seed;
    this.sea.session.m4 = newM4Tally();
    this.sea.started = true;
    this.sea.rebuildShipImages();
    this.sea.wake.clear();
    this.sea.hitFlash = [];
    this.sea.focusIndex = 0;
    this.sea.arenaMode.autoFocus = true;
    this.sea.arenaMode.freeView = null;
    this.sea.cameraCentre = null;
    this.sea.arenaMode.timeScale = 1;
    this.sea.panel.setArenaSpeed(1);
    this.sea.arenaMode.arenaModes.clear();
    this.sea.arenaMode.peaceShown = false;
    this.sea.ended = false;
    this.sea.setPaused(false);
    this.sea.session.startBattleLog(c.seed);
    // LS-5c: an error anywhere in the page (not only in our frame) goes into the log, once per kind.
    const seenErrors = new Set<string>();
    window.addEventListener('error', (ev) => {
      const t = `${ev.message} @ ${String(ev.filename).split('/').pop()}:${ev.lineno}`;
      if (seenErrors.has(t) || seenErrors.size >= 20) return;
      seenErrors.add(t);
      this.sea.session.battleLog.add(this.sea.sim.world.tick * STEP_SECONDS, `PAGE ERROR: ${t.slice(0, 300)}`);
    });
    this.sea.session.battleLog.add(0, `LAN: ${c.name} watches the host's arena (seed ${c.seed}, ${this.sea.sim.world.ships.length} ships)`);
    this.sea.arenaLog = new ArenaLog();
    this.sea.arenaMode.arenaStartedAt = new Date().toLocaleString();
    const pilots = this.sea.sim.world.arena?.pilots ?? [];
    for (const line of headerLines(this.sea.sim.world, c.seed)) this.sea.arenaLog.add(0, line);
    this.sea.arenaLog.add(0, `arena watched from the host with ${pilots.length} bots (seed ${c.seed})`);
  }

  /** MP-3: the host has welcomed us and sent the world: start the battle on this screen as "you" = our ship. */
  private joinLan(c: LanClient): void {
    this.lanReady = true;
    this.sea.signButton ??= new SignButton(this.sea, (sign) => c.giveSign(sign, sign === 'hit' ? (this.sea.signTarget ?? undefined) : undefined));
    c.onSign = (s) => this.sea.thumbs.seeSign(s);
    this.lanTools?.destroy();
    this.lanTools = new LanTools(!c.guest, {
      onLogs: () => window.open(`${c.httpBase}/logs`, '_blank'),
      onSendLog: () => void this.sendLanLog(),
      onNewSea: () => void askNewSea(c.httpBase, () => this.lanTools?.setNote('OWNER ONLY: PRESS LOGS, TYPE THE KEY')),
    });
    const onHide = (): void => {
      if (document.visibilityState === 'hidden') void this.sendLanLog(true); // a phone going to sleep: push the log while the page lives
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onHide);
    this.sea.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onHide);
      this.lanTools?.destroy();
      this.lanTools = null;
    });
    this.lanNote?.destroy();
    this.lanNote = null;
    this.sea.myId = c.shipId;
    setLogYou(c.shipId);
    if (c.arena) {
      this.watchLanArena(c);
      return;
    }
    this.sea.side = c.side as PlayerSide;
    this.sea.navyNation = c.navyNation as SimNation;
    this.sea.session.battleSeed = c.seed;
    this.sea.goals.goal = null;
    this.sea.pendingToast = null;
    this.sea.messageLog.clear();
    this.followLan(0);
    this.sea.started = true;
    this.sea.rebuildShipImages();
    this.sea.wake.clear();
    this.sea.elevationDeg = this.sea.ship(this.sea.myId)?.elevationDeg ?? 5;
    this.sea.setPaused(false);
    this.sea.session.startBattleLog(c.seed);
    this.sea.session.battleLog.add(0, `LAN: joined the host as ${c.name} on ship ${c.shipId}; the host plays seed ${c.seed}, side ${c.side}; captains: ${(this.sea.sim.world.captains ?? []).map((k) => `${k.name} (${k.side === 'navy' ? k.navy : k.side})`).join(', ')}`);
    const sl = sideLine(this.sea.side, this.sea.navyNation);
    this.sea.messageLog.add({ atSeconds: 0, title: sl.title, line: sl.line, good: true });
    this.sea.session.battleLog.add(0, `${sl.title}. ${sl.line}`);
  }

  /** MP 3b: ship id -> the name of the person who sails it (LAN only; the bots have none). */
  captainNames(): Map<number, string> {
    const names = new Map<number, string>();
    for (const c of this.sea.sim.world.captains ?? []) names.set(c.shipId, c.name);
    return names;
  }

  /** MP 3b: one line for the help window (H): the connection now. */
  private lanStatLine(): string {
    const c = this.lanClient;
    if (!c) return '';
    const r = this.sea.sim as RemoteSimulation;
    return `LAN: ping ${c.rttMs} ms, picture ${Math.round(r.delaySeconds * 1000)} ms behind, ${Math.round(c.bytesIn / Math.max(1, r.snapshots))} bytes a snapshot`;
  }

  /** MP 3b: the lines of the help window (H) about the LAN game: who is on board, how the connection is. */
  lanLines(): string[] {
    if (!this.lanClient) return [];
    const people = (this.sea.sim.world.captains ?? []).map((c) => (c.shipId === this.sea.myId ? `${c.name} (you)` : c.name));
    return ['', `CAPTAINS ${people.length}: ${people.join(', ')}`, this.lanStatLine()];
  }

  /** MP-3, every frame of a LAN client: follow our own ship, keep the ship pictures in step with the host's list, log the line quality. */
  followLan(seconds: number): void {
    const c = this.lanClient;
    if (!c) return;
    const ships = this.sea.sim.world.ships;
    const mine = ships.findIndex((s) => s.id === this.sea.myId);
    if (mine >= 0) this.sea.focusIndex = mine;
    if (this.lanReady && this.sea.shipImages.length !== ships.length) this.sea.rebuildShipImages(); // somebody joined: one more ship
    if (this.lanReady) {
      if (c.status === 'lobby') {
        // MP-4: the host began a new sea: everybody goes back to the lobby (the page loads again and connects by itself).
        this.lanReload();
        return;
      }
      if (this.lanLost) this.showLanNote(c.status === 'rejected' ? `THE HOST SAYS NO\n${c.reason.toUpperCase()}` : 'LINE LOST\nCONNECTING...');
      else if (this.lanNote) {
        this.lanNote.destroy();
        this.lanNote = null;
      }
      this.lanLogClock += seconds;
      this.lanLogSendClock = this.lanLogSendClock + seconds;
      if (this.lanLogSendClock >= 60 && c.status === 'joined') {
        this.lanLogSendClock = 0;
        void this.sendLanLog(true);
      }
      this.lanFrames += 1;
      if (seconds > this.lanWorstFrame) this.lanWorstFrame = seconds;
      if (seconds > 0.05) this.lanSlowFrames += 1; // a frame slower than 20 fps
      if (this.lanLogClock >= 30) {
        const r = this.sea.sim as RemoteSimulation;
        this.sea.session.battleLog.add(this.sea.sim.world.tick * STEP_SECONDS, `LAN: ping ${c.rttMs} ms (worst of the last minute ${c.worstRttMs}), ${r.snapshots} snapshots, ${Math.round(c.bytesIn / 1024)} KB received (${Math.round(c.bytesIn / Math.max(1, r.snapshots))} bytes a snapshot), ${r.stale} stale, ${r.dropped} orders not sent; picture ${Math.round(r.delaySeconds * 1000)} ms behind, clock reset ${r.resets} times; frames ${Math.round(this.lanFrames / this.lanLogClock)} a second, worst ${Math.round(this.lanWorstFrame * 1000)} ms, ${this.lanSlowFrames} slower than 50 ms; late snapshots: ${r.guessedFrames} of ${r.drawn} frames drawn ahead of the newest snapshot, ${r.frozenFrames} of them standing still, ${r.resyncs} whole worlds asked for in all`);
        r.drawn = 0;
        r.guessedFrames = 0;
        r.frozenFrames = 0;
        this.lanLogClock = 0;
        this.lanFrames = 0;
        this.lanWorstFrame = 0;
        this.lanSlowFrames = 0;
      }
    }
  }

  /** MP-9: post this browser's battle log to the host (every 60 s, when the page is hidden, and by the button). */
  private async sendLanLog(quiet = false): Promise<void> {
    const c = this.lanClient;
    if (!c || c.status !== 'joined') return;
    const text = this.sea.session.battleLog.text(this.sea.sim.world, this.sea.session.battleStartedAt);
    await c.sendLog(text);
    if (!quiet) this.lanTools?.setNote(c.logSendNote);
  }

  /** MP-2 (LAN rules): your ship is lost: a new sloop in a port of your side after NET.respawnSeconds, in the same sea. */
  lanRespawn(me: ShipState): void {
    const world = this.sea.sim.world;
    if (!me.sunk) {
      if (this.lanClient && this.respawnTick >= 0) {
        // MP-3: the host has given us a new sloop.
        this.sea.counters.sunkBy = 0;
        this.sea.counters.capturedBy = 0;
        this.sea.messageLog.add({ atSeconds: worldSeconds(world), title: 'A NEW SLOOP', line: 'Your new ship is ready in port', good: true });
        this.sea.session.battleLog.add(world.tick * STEP_SECONDS, 'LAN: a new sloop for you in port');
      }
      this.respawnTick = -1;
      return;
    }
    if (this.respawnTick < 0) {
      this.respawnTick = world.tick + Math.round(NET.respawnSeconds / STEP_SECONDS);
      this.sea.messageLog.add({ atSeconds: worldSeconds(world), title: 'YOUR SHIP IS LOST', line: `Your gold went down with her. A new sloop waits in port: ${NET.respawnSeconds} s`, good: false });
      this.sea.session.battleLog.add(world.tick * STEP_SECONDS, `LAN: your ship is lost; a new sloop in ${NET.respawnSeconds} s`);
      return;
    }
    if (world.tick < this.respawnTick || this.lanClient) return; // MP-3: in a LAN game the host places the new sloop
    this.respawnTick = -1;
    const spot = respawnSpot(this.sea.side, this.sea.navyNation, me, PORTS);
    const sloop = SHIP_CLASSES['sloop'];
    const blocked = (x: number, y: number): boolean => !!sloop && touchesLand({ ...me, x, y, headingRad: 0 }, sloop, ISLANDS);
    this.sea.sim.queueCommand({ type: 'placeShip', shipId: this.sea.myId, x: spot.x, y: spot.y, headingRad: seaHeading(spot.x, spot.y, blocked), shipClass: 'sloop' });
    this.sea.counters.sunkBy = 0;
    this.sea.counters.capturedBy = 0;
    this.sea.messageLog.add({ atSeconds: worldSeconds(world), title: 'A NEW SLOOP', line: 'Your new ship is ready in port', good: true });
    this.sea.session.battleLog.add(world.tick * STEP_SECONDS, 'LAN: a new sloop for you in port');
    this.sea.rebuildShipImages();
  }
}
