import { STEPS_PER_SECOND } from '../../sim/time';
import { PORTS, inSafeWater } from '../../sim/port';
import { safePortIndex } from '../../sim/law';
import { onSea } from '../../view/pinch';
import { contractOf, dropCost } from '../../sim/contracts';
import { infoButtonSpot, portHitIndex } from '../../view/portHit';
import Phaser from 'phaser';
import { devUnlocked } from '../../view/devUnlock';
import { lightNow, DAYLIGHT, phaseAt, dayClockS, dayNumber } from '../../sim/daylight';
import { gazette } from '../../view/gazette';
import type { Gazette } from '../../view/gazette';
import { PortCard } from '../PortCard';
import { portInView, portCardView, shipsAt } from '../../view/portCard';
import { ShipyardWindow } from '../ShipyardWindow';
import { shipyardView } from '../../view/shipyard';
import type { LevelsView } from '../../view/levels';
import { captainView } from '../../view/captain';
import { CAPTAIN_SKILLS, freePoints } from '../../sim/captain';
import { REFIT_PLACES } from '../../sim/refit';
import { LevelsWindow } from '../LevelsWindow';
import { IncidentCard } from '../IncidentCard';
import { DiceWindow } from '../DiceWindow';
import { incidentView } from '../../view/aboard';
import { shareView } from '../../view/shares';
import type { IncidentAnswer, ShareAnswer } from '../../sim/types';
import { NO_DICE } from '../../view/dice';
import { gameOf, diceProblem } from '../../sim/dice';
import { dropWords } from '../../view/goodName';
import { dealOf, peaceHere, governorView } from '../../view/governor';
import { hostsOf } from '../../sim/governor';
import { CaptainStar } from '../CaptainStar';
import { TavernWindow } from '../TavernWindow';
import { rumourText, tavernView } from '../../view/tavern';
import type { TavernView } from '../../view/tavern';
import { tavernNight, rumoursOf } from '../../sim/tavern';
import type { CardView } from '../../view/portCard';
import mapPicture from '../../data/mapPicture.json';
import { calledShip } from '../../view/arenaLog';
import type { PortStats } from '../../view/portStats';
import { DRAG_START_PX } from './frame';
import type { SeaScene } from '../SeaScene';

/** UI-6: what the card knows of each town's picture (data/mapPicture.json). */
const TOWN_INFO = new Map<string, { size: string; fort: boolean; tower: boolean; houses: number }>(
  (mapPicture.towns ?? []).filter((t) => !t.village).map((t) => [t.port, { size: t.size, fort: !!(t as { fort?: unknown }).fort, tower: !!(t as { tower?: unknown }).tower, houses: t.houses.length }]),
);

/** What this part takes from the scene. */
type Sea = Pick<
  SeaScene,
  'sys' | 'arena' | 'sim' | 'myId' | 'events' | 'ship' | 'sounds' | 'captainStar' | 'paused' | 'ended' | 'cameraCentre' | 'panel' | 'shownZoom' |
  'turn' | 'scale' | 'arenaLog' | 'session' | 'windows' | 'started' | 'setPaused' | 'say' | 'screenTaken' | 'lan' | 'game' | 'portTowns' | 'toScreen' |
  'windowRects' | 'messages' | 'input' | 'arenaHud' | 'toWorld'
> & Phaser.Scene;

/** AU2-9: the houses of a port (its card, the tavern, the shipyard, the governor) and what the crew brings (the captain, an incident, the dice). What a window shows is made in `view/`; what you choose becomes a command. */
export class Houses {
  private readonly sea: Sea;

  constructor(sea: Sea) {
    this.sea = sea;
  }

  tavern!: TavernWindow; // TAV-1: the room over the whole screen
  governor!: LevelsWindow; // CR-3a: the governor of the port, the Dutch agent, the chief of the Brotherhood
  private governorHost = ''; // who of them
  shares!: IncidentCard<ShareAnswer>; // ECO-1b: the crew wants its part of the plunder
  incident!: IncidentCard<IncidentAnswer>; // FUN-1: something small happens on board
  dice!: DiceWindow; // FUN-1: the dice game of the crew
  captainWindow!: LevelsWindow; // CR-2: the free captain's skills
  private captainFrom = -1; // UI-10: the port card he came from
  private captainPage = 'skills'; // REP-1: ... or 'name'
  shipyard!: ShipyardWindow; // SH-1: the shipyard of the port, a window like the tavern
  tavernStep = false; // ... Solo stands still under it: one step for what you paid for
  portCard!: PortCard; // UI-6: the port card (a tap on a name or a ring, the (i) button, U)
  private infoPort = -1; // UI-6: the port the (i) button opens

  /** The windows of a port and of your crew: the port card, the shipyard, the governor, the captain, an incident, the dice, the tavern. */
  createHouses(): void {
    const isTouch = this.sea.sys.game.device.input.touch;
    this.portCard = new PortCard({
      touch: isTouch && !this.sea.arena, // MOB-3b
      view: (i) => this.portCardFor(i),
      size: (i) => TOWN_INFO.get(PORTS[i]?.name ?? '')?.size ?? 'small',
      act: (id) => this.boardAct(id), // LS-6: the quest board's buttons
      tavern: (index) => this.openTavern(index), // TAV-1
      shipyard: (index) => this.openShipyard(index), // SH-1
      governor: (index) => this.openGovernor(index), // CR-3a
      captain: (index) => { // UI-10
        this.openCaptain();
        this.captainFrom = this.captainWindow.isOpen() ? index : -1;
      },
    });
    this.shipyard = new ShipyardWindow({
      view: (i) => this.shipyardFor(i),
      buy: (row) => {
        const place = REFIT_PLACES.find((p) => p === row);
        if (place) this.sea.sim.queueCommand({ type: 'buyRefit', shipId: this.sea.myId, place });
        this.tavernStep = true; // (Solo stands still under the window: one step carries it out)
      },
      left: (port) => this.backToPort(port),
    });
    this.sea.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.shipyard.destroy());
    this.governor = new LevelsWindow({
      view: (i) => this.governorFor(i),
      tab: (key) => (this.governorHost = key),
      buy: (row) => {
        const d = dealOf(row);
        if (row.startsWith('mend:')) this.sea.sim.queueCommand({ type: 'mendName', shipId: this.sea.myId, side: row.slice(5) }); // REP-1
        if (d) this.sea.sim.queueCommand({ type: 'governor', shipId: this.sea.myId, ...d });
        this.tavernStep = true;
      },
      left: (port) => this.backToPort(port),
    });
    this.sea.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.governor.destroy());
    this.captainWindow = new LevelsWindow({
      view: () => {
        const me = this.sea.ship(this.sea.myId);
        return me && !me.sunk ? captainView(this.sea.sim.world, me, this.captainPage) : null;
      },
      tab: (key) => (this.captainPage = key),
      buy: (row) => {
        const skill = CAPTAIN_SKILLS.find((s) => s === row);
        if (skill) this.sea.sim.queueCommand({ type: 'learnSkill', shipId: this.sea.myId, skill });
        this.tavernStep = true;
      },
      left: () => {
        if (this.captainFrom >= 0) this.backToPort(this.captainFrom);
        this.captainFrom = -1;
      },
    });
    this.sea.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.captainWindow.destroy());
    this.shares = new IncidentCard<ShareAnswer>({
      answer: (how) => {
        this.sea.sim.queueCommand({ type: 'shareOut', shipId: this.sea.myId, how });
        this.tavernStep = true;
      },
      shut: 'fair',
    });
    this.sea.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.shares.destroy());
    this.incident = new IncidentCard<IncidentAnswer>({
      shut: 'none',
      answer: (answer) => {
        this.sea.sim.queueCommand({ type: 'incident', shipId: this.sea.myId, answer });
        this.tavernStep = true;
      },
    });
    this.sea.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.incident.destroy());
    this.dice = new DiceWindow({
      game: () => gameOf(this.sea.sim.world, this.sea.myId),
      problem: () => {
        const me = this.sea.ship(this.sea.myId);
        const p = me ? diceProblem(this.sea.sim.world, me) : 'busy';
        return p ? NO_DICE[p] : '';
      },
      start: () => {
        this.sea.sim.queueCommand({ type: 'diceStart', shipId: this.sea.myId });
        this.tavernStep = true;
      },
      bid: (b) => this.sea.sim.queueCommand({ type: 'diceBid', shipId: this.sea.myId, ...b }),
      call: () => this.sea.sim.queueCommand({ type: 'diceCall', shipId: this.sea.myId }),
      next: () => this.sea.sim.queueCommand({ type: 'diceNext', shipId: this.sea.myId }),
      leave: () => {
        this.sea.sim.queueCommand({ type: 'diceLeave', shipId: this.sea.myId });
        this.tavernStep = true;
      },
      knock: (loud) => {
        const me = this.sea.ship(this.sea.myId);
        if (me) this.sea.sounds.play('hit_wood', me.x, me.y, me, 400, loud ? 0.5 : 0.3, 0);
      },
    });
    this.sea.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.dice.destroy());
    this.sea.captainStar = new CaptainStar(this.sea, () => this.openCaptain());
    this.tavern = new TavernWindow({
      view: (i, sitting) => this.tavernFor(i, sitting),
      night: () => tavernNight(this.sea.sim.world),
      buy: (seller, turn) => {
        this.sea.sim.queueCommand({ type: 'buyRumour', shipId: this.sea.myId, seller, turn });
        this.tavernStep = true;
      },
      left: (port) => this.backToPort(port), // TAV-4: back to where you came from
      read: (port, seller) => {
        const r = rumoursOf(this.sea.sim.world, this.sea.myId).find((q) => q.port === port && q.seller === seller);
        return r ? rumourText(this.sea.sim.world, r, PORTS) : null;
      },
    });
    this.sea.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.tavern.destroy());
    this.portCard.setInfoButton(false, () => this.openPortCard(this.infoPort));
    this.sea.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.portCard.destroy());
  }

  /** UI-6: open the card of a port (-1: none). */
  openPortCard(index: number): void {
    if (index < 0 || !PORTS[index] || this.sea.paused || this.sea.ended) return;
    this.portCard.open(index);
  }

  /** UI-7: the key U: the card of a port that is on the screen (no port in sight: a short note); again: close. Same rule in Solo, LAN and the arena. */
  toggleNearestPortCard(): void {
    if (this.portCard.isOpen()) return void this.portCard.close();
    const at = this.sea.cameraCentre ?? { x: 0, y: 0 };
    const s = this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom;
    const half = this.sea.turn !== 0 ? Math.min(this.sea.scale.width, this.sea.scale.height) / 2 / s : undefined; // a turned view: the circle that fits
    const index = portInView(PORTS, at, { w: half ?? this.sea.scale.width / 2 / s, h: half ?? this.sea.scale.height / 2 / s });
    if (index < 0) return this.portCard.hint('NO PORT IN SIGHT');
    this.openPortCard(index);
  }

  /** TAV-4: a task given up in the GOALS window. Solo stands still under it, so one step runs to carry the order out. */
  giveUpTask(action: string): void {
    if (this.sea.arena) return;
    if (action === 'job') this.sea.sim.queueCommand({ type: 'abandonContract', shipId: this.sea.myId });
    else if (action.startsWith('rumour:')) this.sea.sim.queueCommand({ type: 'dropRumour', shipId: this.sea.myId, rumourId: Number(action.slice(7)) });
    this.tavernStep = true;
  }

  /** REP-1: what giving up the job costs now. */
  dropLine(): string {
    const me = this.sea.ship(this.sea.myId);
    const job = contractOf(this.sea.sim.world, this.sea.myId);
    return me && job ? dropWords(dropCost(this.sea.sim.world, me, job, PORTS)) : '';
  }

  /** LS-6: a button of the BOARD tab: take a job of the port you lie in, or give it up. */
  private boardAct(id: string): void {
    if (this.sea.arena) return;
    if (id === 'abandon') this.sea.sim.queueCommand({ type: 'abandonContract', shipId: this.sea.myId });
    else if (id.startsWith('share:')) this.sea.sim.queueCommand({ type: 'shareOut', shipId: this.sea.myId, how: id === 'share:ask' ? 'ask' : 'always' }); // ECO-1b
    else if (id.startsWith('food:')) this.sea.sim.queueCommand({ type: 'setStores', shipId: this.sea.myId, days: Number(id.slice(5)) }); // ECO-1a
    else if (id.startsWith('crew:')) this.sea.sim.queueCommand({ type: 'setStores', shipId: this.sea.myId, crew: Number(id.slice(5)) });
    else if (id.startsWith('mend:')) this.sea.sim.queueCommand({ type: 'mendName', shipId: this.sea.myId, side: id.slice(5) }); // REP-1
    else if (id.startsWith('accept:')) this.sea.sim.queueCommand({ type: 'acceptContract', shipId: this.sea.myId, offer: Number(id.slice(7)) });
  }

  /** UI-6: may this screen show the money of a port? The arena's watcher, the debug switch, or a host that left the money in. */
  private portFinanceAllowed(): boolean {
    return this.sea.arena || this.sea.panel.values.portFinance || this.sea.sim.world.economy?.open === true;
  }

  private portCardFor(index: number): CardView | null {
    const port = PORTS[index];
    if (!port) return null;
    const me = this.sea.arena ? undefined : this.sea.ship(this.sea.myId);
    const stats = (this.sea.arena ? this.sea.arenaLog : this.sea.session.battleLog).portStats;
    const card = portCardView({ world: this.sea.sim.world, ports: PORTS, index, town: TOWN_INFO.get(port.name), count: this.sea.sim.world.told ? this.sea.sim.world.told.ports[index]?.count : stats.counts[index], viewer: me && !me.sunk ? me : undefined, finance: this.portFinanceAllowed(), dev: this.sea.arena || this.sea.panel.values.portFinance || devUnlocked(), dark: 1 - (lightNow(this.sea.sim.world) - DAYLIGHT.nightLight) / (1 - DAYLIGHT.nightLight), gazette: this.gazetteFor(index, stats) });
    const career = this.sea.arena ? undefined : this.sea.sim.world.career;
    return { ...card, tavern: !this.sea.arena, shipyard: !this.sea.arena, ...(me && !me.sunk ? { captain: { star: career !== undefined && freePoints(career) > 0 } } : {}), ...(career && hostsOf(port).length > 0 ? { governor: { sign: !!me && peaceHere(me, port) } } : {}), ...(me?.patron !== undefined && me.patron === port.owner ? { patron: true } : {}) };
  }

  /** A window covers the screen and Solo stands still: the tavern, the shipyard, the captain's skills. */
  houseOpen(): boolean {
    return this.sea.windows.any('house');
  }

  /** CR-2: the window of the captain: his skills (a career), REP-1: his name with the five sides (every mode): the star, the pause window, the port card; the key J in a career. */
  openCaptain(): void {
    if (this.sea.arena || !this.sea.started || this.sea.ended || this.sea.windows.any('house', 'fight') || this.sea.ship(this.sea.myId)?.sunk) return;
    this.sea.setPaused(false);
    this.portCard.close();
    this.captainFrom = -1;
    this.captainPage = 'skills';
    this.captainWindow.open(0);
  }

  /** FUN-1: DICE in the pause window or in the menu of a touch screen: sit down with the crew. */
  openDice(): void {
    if (this.sea.arena || !this.sea.started || this.sea.ended || this.sea.windows.any('house', 'fight')) return;
    this.sea.setPaused(false);
    const me = this.sea.ship(this.sea.myId);
    const problem = me ? diceProblem(this.sea.sim.world, me) : 'busy';
    if (problem === 'busy' || problem === 'foe') return void this.sea.say(NO_DICE[problem], false, 3000);
    this.portCard.close();
    this.dice.open();
  }

  /** FUN-1: every frame: the card of an incident on board, and the dice. */
  private stepCrew(): void {
    const me = this.sea.arena || !this.sea.started ? undefined : this.sea.ship(this.sea.myId);
    const card = me && this.sea.sim.world.aboard?.[me.id]?.card;
    const covered = this.sea.paused || this.dice.isOpen() || this.sea.windows.any('menu', 'target', 'card') || (!this.incident.isOpen() && this.sea.screenTaken());
    if (this.sea.paused || this.sea.ended) this.incident.close();
    this.incident.update(me && card && !this.sea.ended ? incidentView(this.sea.sim.world, me) : null, covered, this.sea.lan.lanOn() && card ? Math.max(0, (card.untilTick - this.sea.sim.world.tick) / STEPS_PER_SECOND) : null);
    // ECO-1b: never two cards at once (a career only: the sea stands still under it)
    if (this.sea.paused || this.sea.ended) this.shares.close();
    this.shares.update(me && !me.sunk && !this.sea.ended && !card ? shareView(this.sea.sim.world, me) : null, covered || (!this.shares.isOpen() && this.sea.screenTaken()), null);
    if (this.sea.paused || this.sea.ended || !me || me.sunk) this.dice.close();
    this.dice.update(this.sea.game.loop.delta / 1000, this.sea.lan.lanOn());
  }

  /** You came out of a house: the card of the port again, while you still lie there. */
  private backToPort(port: number): void {
    const me = this.sea.ship(this.sea.myId);
    if (me && !me.sunk && safePortIndex(me.x, me.y) === port) this.openPortCard(port);
  }

  /** SH-1: go to the shipyard of the port you lie in. */
  private openShipyard(index: number): void {
    const me = this.sea.arena ? undefined : this.sea.ship(this.sea.myId);
    if (!me || me.sunk || !this.sea.started) return;
    if (safePortIndex(me.x, me.y) !== index) return this.portCard.hint('COME INTO THE PORT TO USE THE SHIPYARD');
    this.portCard.close();
    this.shipyard.open(index);
  }

  /** CR-3a: ask to be received in the port you lie in (a career only). */
  private openGovernor(index: number): void {
    const me = this.sea.ship(this.sea.myId);
    if (!me || me.sunk || !this.sea.started || !this.sea.sim.world.career) return;
    if (safePortIndex(me.x, me.y) !== index) return this.portCard.hint('COME INTO THE PORT TO BE RECEIVED');
    this.portCard.close();
    this.governorHost = '';
    this.governor.open(index);
  }

  private governorFor(index: number): LevelsView | null {
    const me = this.sea.ship(this.sea.myId);
    if (!me || me.sunk || safePortIndex(me.x, me.y) !== index) return null;
    return governorView(this.sea.sim.world, me, index, this.governorHost, PORTS);
  }

  private shipyardFor(index: number): LevelsView | null {
    const me = this.sea.ship(this.sea.myId);
    const port = PORTS[index];
    if (!port || !me || me.sunk || safePortIndex(me.x, me.y) !== index) return null;
    return shipyardView(this.sea.sim.world, me, index, PORTS);
  }

  /** TAV-1: go into the tavern of the port you lie in. */
  private openTavern(index: number): void {
    const me = this.sea.arena ? undefined : this.sea.ship(this.sea.myId);
    if (!me || me.sunk || !this.sea.started) return;
    if (safePortIndex(me.x, me.y) !== index) return this.portCard.hint('COME INTO THE PORT TO VISIT THE TAVERN');
    this.portCard.close();
    this.tavern.open(index);
  }

  private tavernFor(index: number, sitting: number): TavernView | null {
    const me = this.sea.ship(this.sea.myId);
    const port = PORTS[index];
    if (!port || !me || me.sunk || safePortIndex(me.x, me.y) !== index) return null;
    const world = this.sea.sim.world;
    return tavernView({ world, ports: PORTS, index, me, phase: phaseAt(dayClockS(world)), day: dayNumber(world), docked: shipsAt(world, port).docked, sitting });
  }

  /** GN-2d: the town gazette of a port, from what this page saw (the log's port visits and news) and the world. */
  private gazetteFor(index: number, stats: PortStats): Gazette | undefined {
    const port = PORTS[index];
    if (!port) return undefined;
    const world = this.sea.sim.world;
    const day = dayNumber(world);
    const { told } = world; // NET-1: on a LAN the host keeps the gazette
    return gazette({
      portName: port.name,
      portIndex: index,
      day,
      timeWord: phaseAt(dayClockS(world)),
      wind: world.wind,
      cells: (world.weather?.cells ?? []).map((c) => ({ kind: c.kind, dx: c.x - port.x, dy: c.y - port.y })),
      visitors: told ? (told.ports[index]?.visitors ?? []).filter((v) => v.day === day).map((v) => v.name) : stats.visitorsOn(index, day),
      news: told ? told.news : stats.news,
      wanted: told ? told.wanted.map((w) => ({ ...w, name: w.name.replace(/^./, (c) => c.toUpperCase()) })) : world.ships.filter((sh) => !sh.sunk && (sh.bounty ?? 0) > 0).map((sh) => ({ name: calledShip(world, sh.id).replace(/^./, (c) => c.toUpperCase()), price: sh.bounty ?? 0 })),
    });
  }

  /** UI-6: every frame: the card's numbers, the (i) button in a port's water, a tap on a port's ring. */
  updatePortCard(): void {
    if (this.sea.paused || this.sea.ended) this.portCard.close();
    this.portCard.update();
    if (this.sea.paused || this.sea.ended) {
      this.tavern.close();
      this.shipyard.close();
      this.governor.close();
      this.captainWindow.close();
    }
    this.stepCrew(); // FUN-1
    this.captainWindow.update(this.sea.game.loop.delta / 1000, this.sea.lan.lanOn());
    this.governor.update(this.sea.game.loop.delta / 1000, false);
    this.shipyard.update(this.sea.game.loop.delta / 1000, this.sea.lan.lanOn());
    this.tavern.update(this.sea.game.loop.delta / 1000, this.sea.lan.lanOn());
    const me = this.sea.arena ? undefined : this.sea.ship(this.sea.myId);
    const inPort = !!me && !me.sunk && this.sea.started && inSafeWater(me.x, me.y);
    this.infoPort = inPort ? safePortIndex(me.x, me.y) : -1;
    let show = this.infoPort >= 0 && !this.sea.paused && !this.sea.windows.any('house', 'list', 'chart', 'fight', 'orders', 'ship', 'banner');
    if (show) show = this.placeInfoButton(this.infoPort);
    this.portCard.setInfoButton(show);
  }

  /** TAV-4: put the (i) button at the port's pier. False: a card or a window of the sea lies there now (the button is over the canvas, so it hides). */
  private placeInfoButton(index: number): boolean {
    const port = PORTS[index];
    if (!port) return false;
    const pier = this.sea.portTowns.pierOf(port.name) ?? { foot: port, head: port };
    const s = this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom;
    const box = this.sea.game.canvas.getBoundingClientRect();
    const k = box.width / this.sea.scale.width; // logical pixels to page pixels
    const page = (p: { x: number; y: number }): { x: number; y: number } => {
      const q = this.sea.toScreen(p.x, p.y, s);
      return { x: box.left + q.x * k, y: box.top + q.y * k };
    };
    const at = infoButtonSpot(page(pier.foot), page(pier.head), window.innerWidth, window.innerHeight);
    this.portCard.placeInfoButton(at.x, at.y);
    const x = (at.x - box.left) / k;
    const y = (at.y - box.top) / k;
    return !this.sea.windowRects().some((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h);
  }

  /** UI-6 / HC-4: a press and a release in one place on a port's buoy or town open its card (no longer the whole ring). */
  tapPortRing(down: { x: number; y: number }, up: Phaser.Input.Pointer): void {
    const w = this.sea.scale.width;
    const h = this.sea.scale.height;
    if (this.sea.paused || this.sea.ended || this.sea.windows.any('chart', 'banner', 'fight', 'ship') || this.sea.messages.windowOpen()) return;
    if (!onSea(down.x, down.y, w, h) || Math.hypot(up.x - down.x, up.y - down.y) >= DRAG_START_PX) return;
    if (this.sea.input.pointer1.isDown && this.sea.input.pointer2.isDown) return;
    if (this.sea.arena && this.sea.arenaHud.onButton(down.x, down.y)) return;
    const s = this.sea.panel.values.pixelsPerMetre * this.sea.shownZoom;
    const at = this.sea.toWorld(down.x, down.y, s);
    this.openPortCard(this.portAt(at.x, at.y, s));
  }

  /** HC-4: the port whose buoy or town lies under a world point (view/portHit.ts), or -1. */
  portAt(wx: number, wy: number, s: number): number {
    const spots = this.sea.portTowns.spots();
    const i = portHitIndex(spots, wx, wy, s);
    return i < 0 ? -1 : PORTS.findIndex((p) => p.name === spots[i]?.name);
  }
}
