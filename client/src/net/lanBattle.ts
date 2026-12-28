/**
 * MP-3 (D107): the host's game, without any socket. `HostCore` owns the one world of a LAN battle, lets people join and leave,
 * accepts their commands (only for their own ship), does the host's duties (gives a sunk captain a new sloop) and
 * makes the snapshots. The socket glue (host/lanHost.ts) only moves its strings; the tests drive it directly.
 *
 * It repeats the Solo set-up of `SeaScene.restart` (flags by side, classes, places of the bots) in a Phaser-free way. Solo itself is
 * not changed in MP-3; sharing one function between both is a later tidy-up.
 */
import { applyCommand } from '../sim/commands';
import { ARENA, createArenaWorld, portSpot } from '../sim/arena';
import { ISLANDS, NET, SHIP_CLASSES } from '../sim/data';
import { ECONOMY } from '../sim/economy';
import { makeFog } from '../sim/fog';
import { startDaylight } from '../sim/daylight';
import { startWeather } from '../sim/weather';
import { isChristmasNow } from '../view/season';
import { touchesLand } from '../sim/land';
import { hideDice } from '../sim/dice';
import { addCaptain, humanIds, removeCaptain } from '../sim/captains';
import { goalPauses, stepGoals } from '../sim/captainGoals';
import { PORTS } from '../sim/port';
import { Simulation } from '../sim/simulation';
import { applySide, navyNationFor, playerNationFor } from '../sim/sides';
import type { PlayerSide } from '../sim/sides';
import type { Nation } from '../sim/nation';
import { STEP_SECONDS } from '../sim/time';
import type { Command, Landing, ShipState, SimEvent, Told, World } from '../sim/types';
import { postsSeen } from '../sim/villageAssault';
import { createWorld, ENEMY_CLASS_WEIGHTS, enemiesFor } from '../sim/world';
import { captainTeam, launchFleet } from '../sim/fleet';
import { easternmostPort, respawnSpot, rivalSpot, seaHeading } from '../view/respawn';
import { commandProblem } from './protocol';
import { ArenaLog, headerLines, who, placeText } from '../view/arenaLog';
import { shipsAt } from '../view/portCard';
import { offersFor } from '../sim/contracts';
import { sellable } from '../sim/tavern';
import { beliefOf, defendersSeen } from '../sim/villageBelief';
import { strawSeen } from '../sim/spies';
import { landingOf } from '../sim/villages';
import { calledShip } from '../view/log/words';
import { AimWatch } from './aimWatch';
import type { AimAt } from './aimWatch';
import { heardBy } from './captainEars';
import { viewOf } from './captainView';
import { LineRate } from './lineRate';
import { matesOf, signProblem } from './signs';
import type { SeenSign, Sign } from './signs';
import { SnapStream } from './snapStream';
import type { Frame } from './snapStream';
import { sideOfChoice } from './sideChoice';
import type { SideChoice } from './sideChoice';
import type { HostMessage } from './protocol';

export interface LanOptions {
  seed: number;
  side: PlayerSide; // the side of every human (one team in the first version)
  bots: number; // how many bots (0 = from the seed, as in Solo)
  speedScale?: number; // MP-7: the ships' speed factor (data/net.json speedScale when missing)
  snapEverySteps?: number; // MP-8: steps between two snapshots (data/net.json snapshotEverySteps when missing; 1 = 30 a second)
  nation?: Nation; // MP-6: the navy's nation when side is 'navy' (the lobby leader chooses it); by the seed when missing
  arena?: boolean; // E1-5b: a bots-only arena; the people who come only watch (no ship, no orders)
}


/** LAN-3: whom a captain sails for. */
interface Serves {
  side: PlayerSide;
  nation: Nation | undefined;
}

function choiceOf(s: Serves | undefined): SideChoice {
  if (!s || s.side === 'navy') return (s?.nation ?? 'spain') as SideChoice;
  return s.side === 'free' ? 'renegade' : s.side; // CR-0: a career is Solo only
}

function choicesDiffer(s: Serves, side: PlayerSide, nation: Nation): boolean {
  return s.side !== side || (s.side === 'navy' && s.nation !== nation);
}

/** The world of a LAN battle, ready for the first captain: Solo's world with flags by side, bots in place, the LAN rules on. */
export function createLanWorld(opts: LanOptions): { world: World; navyNation: Nation } {
  const { seed } = opts;
  const world = createWorld(seed, enemiesFor(seed, opts.bots));
  startDaylight(world, seed); // LS-2: night and day
  startWeather(world, seed, isChristmasNow()); // LS-3
  const navyNation = opts.nation ?? navyNationFor(seed);
  applySide(world.ships, [1], opts.side, navyNation, seed);
  world.captainSide = opts.side; // VIL-1: who holds villages for whom
  world.fog = makeFog(seed);
  world.net = true;
  const me = world.ships[0];
  if (me && world.ships.length > 1) launchFleet(world, { seed, side: opts.side, navy: navyNation, at: me, weights: ENEMY_CLASS_WEIGHTS }); // LIFE-1: the same living fleet as Solo
  return { world, navyNation };
}

/** AUD-1a: this many steps in a row (3 s) may fail before the host gives up. */
const MAX_FAILED_STEPS = 90;

/** NET-1: a captain lies so near a port that he can open its card: the host tells him what is on its boards. */
const PORT_CARD_M = 1500;
/** ... and looks again after so many steps. */
const TOLD_EVERY = 10;

/** What the host keeps for one line. */
interface Line {
  stream: SnapStream;
  rate: LineRate;
  got: number;
  aim: AimWatch;
  told: { tick: number; value: Told } | null;
}

interface Connection {
  shipId: number;
  name: string;
}

/** Bot memory that only the host's decisions use; the screen and the log never read it (checked in D108). */
const HOST_ONLY_BOT_FIELDS = ['progress', 'plan', 'planIndex', 'route', 'tradeTo', 'tackSeconds', 'weighLeft', 'weighDistance', 'wasAground', 'chaseStartDistance', 'chaseSeconds', 'sinceTick', 'waitingBerth', 'aimErrorDeg', 'ramMemory', 'breakOffLeft', 'quietSeconds', 'portPick', 'foes'];

/** Numbers go out with 3 decimals (a millimetre, a twentieth of a degree): the long tails cost a third of the text. */
export function roundNumbers(_key: string, value: unknown): unknown {
  return typeof value === 'number' && Number.isFinite(value) ? Math.round(value * 1000) / 1000 : value;
}

/**
 * UI-6: the economy as the captains of a battle get it when the host keeps the money back: no purse holds a number (only whether
 * the port is poor, which its guns show anyway), and the Crowns and the Dutch purse are left out.
 */
export function hideMoney(economy: NonNullable<World['economy']>): NonNullable<World['economy']> {
  const below = ECONOMY.poorBelow ?? 0;
  return {
    ports: economy.ports.map((m) => ({ treasury: 0, fees: 0, paid: 0, unpaid: 0, trade: 0, cargoes: 0, guards: 0, tollsPaid: 0, poor: m.treasury < below })),
    calls: economy.calls,
    hidden: true,
  };
}

/** VB-2f: whether the captain on the walls has people watching for spies, and whether they found one, is told to him alone (by an event). */
function hideSpies(l: Landing): Landing {
  return l.counter || l.deeds?.turned ? { ...l, counter: undefined, ...(l.deeds ? { deeds: { ...l.deeds, turned: undefined } } : {}) } : l;
}

/** A copy of the world for the wire: the same shape, less in it. The host's own world is not touched. */
export function slimWorld(world: World, withFog: boolean, showFinance = false): World {
  const humans = new Set(humanIds(world));
  const arena = !!world.arena; // E1-5b: the watchers of an arena see every ship, so the sight lists of all stay
  const slim: World = { ...world };
  slim.bots = world.bots.map((bot) => {
    const copy: Record<string, unknown> = { ...bot };
    for (const key of HOST_ONLY_BOT_FIELDS) delete copy[key];
    return copy as unknown as World['bots'][number];
  });
  if (world.sight && !arena) slim.sight = world.sight.filter((s) => humans.has(s.shipId));
  if (!withFog) delete slim.fog;
  // BS-1d: the style a bot has already chosen for the coming wave stays on the host; a browser gets only what its captain cries.
  if (world.boardings) slim.boardings = world.boardings.map(({ nextA: _a, nextD: _d, rec: _r, attPlan, defPlan, ...seen }) => ({
    ...seen,
    // LAN-2: two people fight: that a plan has been given is known, what is in it is not.
    ...(attPlan ? { attPlan: {} as typeof attPlan } : {}),
    ...(defPlan ? { defPlan: {} as typeof defPlan } : {}),
  }));
  // VB-1b: the same for the defenders of a village.
  if (world.landings) slim.landings = world.landings.map(hideSpies).map((l) => (l.assault ? { ...l, trick: undefined, assault: { ...l.assault, nextD: undefined, rec: undefined, ambush: undefined, ...(l.assault.dOrder ? { dOrder: 'hold' as const } : {}), ...(l.assault.waiting ? { waiting: { untilTick: l.assault.waiting.untilTick, style: 'hold' as const } } : {}) } } : { ...l, ...(l.posts && !l.deeds?.spied ? { posts: postsSeen(world, l) } : {}), ...(l.trick ? { trick: l.trick === 'fire' || l.trick === 'grape' || l.trick === 'dummies' ? l.trick : ('none' as const) } : {}) })); // VB-2c: a bonfire (and VB-2d a gun at the gate) all can see, the other tricks nobody; LAN-4: that an order was given is known, which one is not
  if (world.dice) slim.dice = world.dice.map(hideDice); // FUN-1: what the sailors hold stays on the host
  if (world.happenings && !arena) slim.happenings = world.happenings.map((h) => ({ ...h, seenBy: h.seenBy.filter((id) => humans.has(id)) })); // LS-1: what the bots saw stays on the host
  if (world.treasure && !arena) slim.treasure = { ...world.treasure, maps: world.treasure.maps.filter((m) => humans.has(m.shipId)), known: world.treasure.known.filter(([id]) => humans.has(id)), salvaged: world.treasure.salvaged.filter(([id]) => humans.has(id)), coveReady: {}, diggers: [] }; // LS-4: what the bots hold stays on the host
  if (world.economy && !arena) slim.economy = showFinance ? { ...world.economy, open: true } : hideMoney(world.economy); // UI-6: the money is the host's to show
  return slim;
}

/** What `join` answers. */
export type JoinResult = { ok: true; shipId: number; name: string; reclaimed: boolean } | { ok: false; reason: string };

export class HostCore {
  readonly sim: Simulation;
  readonly seed: number;
  readonly side: PlayerSide;
  navyNation: Nation = 'spain';
  /** E1-5b: a bots-only arena: the people are watchers. */
  readonly arenaMode: boolean;
  /** UI-6: the captains of a battle see the money of the ports (the admin's debug switch); a watcher of an arena always does. */
  showFinance = false;
  /** E2-1b: the arena's time speed: steps per real second x rate (a battle with captains is always 1). */
  rate = 1;
  private readonly connections = new Map<number, Connection>();
  /** Ships that a person has had: his name -> the ship (he gets it back when he comes again). */
  private readonly claimed = new Map<string, number>();
  private readonly respawnAt = new Map<number, number>();
  /** Counters for the host log. */
  /** MOB-5: every person has a chain of snapshots of his own and a rate that his line can take. */
  private readonly lines = new Map<number, Line>();
  /** NET-1: the whole story of this sea. A page writes only what its captain saw and heard; the host writes everything (/logs/sea). */
  readonly seaLog = new ArenaLog();
  private readonly botModes = new Map<number, string>();
  private seaNews: SimEvent[] = []; // of this step
  private readonly common: SnapStream; // one chain for all (the tests)
  private made: Frame | null = null;
  private stale = false;
  private readonly signAt = new Map<number, number>();
  private failedSteps = 0; // steps in a row that threw an error
  /** MP-8: steps between two snapshots (data/net.json, host option --snap). */
  readonly snapEvery: number;
  readonly stats = { commands: 0, rejected: 0, snapshots: 0, keySnapshots: 0, snapshotBytes: 0, steps: 0 };

  private readonly log: (line: string) => void;

  constructor(opts: LanOptions, log: (line: string) => void = () => undefined) {
    this.log = log;
    this.arenaMode = opts.arena === true;
    if (this.arenaMode) {
      const arenaWorld = createArenaWorld(opts.seed, opts.bots > 0 ? opts.bots : ARENA.bots); // E1-5b: what the headless arena plays
      arenaWorld.fog = makeFog(opts.seed);
      startDaylight(arenaWorld, opts.seed); // LS-2
      startWeather(arenaWorld, opts.seed, isChristmasNow()); // LS-3
      this.sim = new Simulation(arenaWorld);
      this.sim.tuning.speedScale = opts.speedScale ?? 1;
    } else {
      const made = createLanWorld(opts);
      this.sim = new Simulation(made.world);
      this.world.goals = {}; // MP-13: every captain gets a goal
      this.world.goalSeed = opts.seed;
      this.sim.tuning.speedScale = opts.speedScale ?? NET.speedScale;
      this.navyNation = made.navyNation;
    }
    this.snapEvery = Math.max(1, Math.round(opts.snapEverySteps ?? NET.snapshotEverySteps));
    this.common = new SnapStream(this.snapEvery);
    this.seed = opts.seed;
    this.side = opts.side;
    if (this.arenaMode) this.navyNation = 'spain';
    this.openSeaLog();
  }

  get world(): World {
    return this.sim.world;
  }

  /** MP-4: is this connection on a ship now? */
  hasConnection(connId: number): boolean {
    return this.connections.has(connId);
  }

  /** MP-4: the name of the person on this connection. */
  connectionName(connId: number): string | undefined {
    return this.connections.get(connId)?.name;
  }

  /** MP-5: the connection of the person with this name, if he is on board (a page that comes again takes his place). */
  idByName(name: string): number | undefined {
    for (const [id, c] of this.connections) if (c.name === name) return id;
    return undefined;
  }

  /** Names of the people on board now. */
  players(): string[] {
    return [...this.connections.values()].map((c) => c.name);
  }

  /** The world stands still while nobody is on board (the first captain's ship must not be shot before he joins). */
  get running(): boolean {
    return this.connections.size > 0;
  }

  /** A person comes: his ship (the first one gets ship 1, then new sloops in a port of the side), his captain entry. */
  join(connId: number, rawName: string, choice?: SideChoice): JoinResult {
    if (this.connections.has(connId)) return { ok: false, reason: 'already joined' };
    const world = this.world;
    const name = rawName;
    if (this.arenaMode) {
      // E1-5b: a watcher: no ship, no captain, no orders; the arena is always running when somebody watches
      if (this.connections.size >= NET.maxHumans) return { ok: false, reason: `the host is full (${NET.maxHumans} watchers)` };
      for (const c of this.connections.values()) if (c.name === name) return { ok: false, reason: `the name ${name} is in use` };
      this.connections.set(connId, { shipId: -1, name });
      this.openLine(connId);
      this.common.needWhole();
      this.log(`WATCH: ${name} watches the arena; ${this.connections.size} watching`);
      return { ok: true, shipId: -1, name, reclaimed: false };
    }
    if (this.connections.size >= NET.maxHumans) return { ok: false, reason: `the host is full (${NET.maxHumans} captains)` };
    for (const c of this.connections.values()) if (c.name === name) return { ok: false, reason: `the name ${name} is in use` };
    const old = this.claimed.get(name);
    let shipId = old !== undefined && world.ships.some((s) => s.id === old) ? old : undefined;
    const reclaimed = shipId !== undefined;
    if (shipId !== undefined) {
      applyCommand(world, { type: 'setBot', shipId, enemyId: null }); // the ship was a friendly bot while he was away
      applyCommand(world, { type: 'setRudder', shipId, value: 0, auto: true }); // AUD-1a: ... and the bot's last rudder kept her turning until he touched the helm
      const before = this.serving.get(shipId);
      const wanted = choice ? sideOfChoice(choice) : before;
      if (wanted && before && (wanted.side !== before.side || wanted.nation !== before.nation)) {
        // LAN-3: he comes back under another flag: a new life in a new sloop, from a port of the new side
        this.serving.set(shipId, wanted);
        const ship = world.ships.find((s) => s.id === shipId)!;
        this.enlist(ship);
        this.place(ship, ship);
        this.log(`SIDE: ${name} changes sides (${before.nation ?? before.side} -> ${wanted.nation ?? wanted.side}): a new sloop`);
      }
    } else if (![...this.claimed.values()].includes(1)) {
      shipId = 1;
      this.serving.set(1, choice ? sideOfChoice(choice) : { side: this.side, nation: this.navyNation });
      if (choice && choicesDiffer(this.serving.get(1)!, this.side, this.navyNation)) this.place(world.ships.find((s) => s.id === 1)!, world.ships[0]!);
    } else {
      shipId = this.addShip(choice ? sideOfChoice(choice) : { side: this.side, nation: this.navyNation });
    }
    this.claimed.set(name, shipId);
    this.connections.set(connId, { shipId, name });
    this.openLine(connId);
    const serves = this.serving.get(shipId)!;
    addCaptain(world, shipId, name, true, { side: serves.side, ...(serves.side === 'navy' && serves.nation ? { navy: serves.nation } : {}) }); // LAN-3: each captain has his own side
    this.enlist(world.ships.find((s) => s.id === shipId)!);
    this.common.needWhole(); // the next snapshot is a whole world: the newcomer starts a chain of patches with everybody else
    this.log(`JOIN: ${name} on ship ${shipId}${reclaimed ? ' (back on his own ship)' : ''}, for ${serves.side === 'navy' ? serves.nation : serves.side}; ${this.connections.size} on board`);
    return { ok: true, shipId, name, reclaimed };
  }

  /** A person leaves: he is no captain any more; his ship goes on as a friendly bot (sim/fleet.ts gives her a bot). */
  leave(connId: number): void {
    const c = this.connections.get(connId);
    if (!c) return;
    this.connections.delete(connId);
    this.lines.delete(connId);
    if (c.shipId < 0) {
      this.log(`LEAVE: ${c.name} stops watching; ${this.connections.size} watching`);
      return;
    }
    goalPauses(this.world, c.name);
    removeCaptain(this.world, c.shipId);
    this.log(`LEAVE: ${c.name} (ship ${c.shipId}); ${this.connections.size} on board`);
  }

  /** An order from a person. Returns the reason when it is refused (the caller may tell him). */
  command(connId: number, command: unknown): string | null {
    const c = this.connections.get(connId);
    if (!c) return 'not joined';
    if (this.arenaMode) return 'a watcher gives no orders'; // E1-5b
    const problem = commandProblem(command, c.shipId);
    if (problem) {
      this.stats.rejected += 1;
      this.log(`REJECTED: ${c.name}: ${problem}`);
      return problem;
    }
    this.stats.commands += 1;
    const c1 = command as Command;
    // NET-1: a shot is no better aimed than the host knows
    this.sim.queueCommand(c1.type === 'fireAt' ? { ...c1, settle: this.lines.get(connId)?.aim.allow(c1.settle) ?? 0 } : c1);
    return null;
  }

  private openLine(connId: number): void {
    this.lines.set(connId, { stream: new SnapStream(this.snapEvery), rate: new LineRate(this.snapEvery), got: -1, aim: new AimWatch(), told: null });
  }

  private tell(news: readonly SimEvent[]): void {
    if (news.length === 0) return;
    const events = JSON.parse(JSON.stringify(news, roundNumbers)) as SimEvent[];
    this.common.tell(events);
    for (const [id, l] of this.lines) {
      const shipId = this.connections.get(id)?.shipId ?? -1;
      l.stream.tell(shipId < 0 ? events : heardBy(this.world, shipId, events));
    }
    this.seaNews.push(...news);
  }

  /** One simulation step plus the host's duties. False when the world stands still (nobody on board). */
  step(): boolean {
    if (!this.running) return false;
    let error: unknown;
    let broken = false;
    // AUD-1a: one error must not end the game of everybody. AU2-1a: the same guard for the goals and the new sloops.
    const guarded = (work: () => void): void => {
      try {
        work();
      } catch (e) {
        if (!broken) error = e;
        broken = true;
      }
    };
    guarded(() => void this.sim.update(STEP_SECONDS));
    if (broken) this.sim.recover();
    this.stats.steps += 1;
    guarded(() => {
      const stepEvents = this.sim.takeEvents();
      this.tell(stepEvents);
      if (this.arenaMode) return; // E1-5b: no captains: no goals, no new sloops, no duties
      const told = stepGoals(this.world, stepEvents); // MP-13: goals of the captains; a goal reached is told to everybody
      for (const e of told) {
        this.tell([e]);
        if (e.type === 'goalDone' || e.type === 'goalFailed') this.log(`GOAL: ${e.name}: ${e.text}`);
      }
    });
    if (!this.arenaMode) guarded(() => this.respawns());
    guarded(() => {
      for (const [id, l] of this.lines) l.aim.step(this.world, this.connections.get(id)?.shipId ?? -1);
    });
    guarded(() => this.writeSea());
    if (!broken) this.failedSteps = 0;
    else this.stepFailed(error);
    return true;
  }

  /** The orders that waited are dropped and the sea goes on; only when nothing helps for a while does the error go up (the host writes its log and ends, `npm run serve` starts it again). */
  private stepFailed(e: unknown): void {
    this.failedSteps += 1;
    if (this.failedSteps === 1) this.log(`STEP ERROR at tick ${this.world.tick}: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}`);
    if (this.failedSteps > MAX_FAILED_STEPS) throw e;
  }

  /** Is it time to send the world? */
  /** UI-6: the admin's switch for the money of the ports; the next snapshot is a whole world (the shape of the economy changes). */
  setFinance(on: boolean): boolean {
    if (on === this.showFinance) return false;
    this.showFinance = on;
    this.common.needWhole();
    return true;
  }

  /** E2-1b: set the arena's time speed (ignored in a battle). The next snapshot is a whole world (the gap between them changes). */
  setRate(rate: number): boolean {
    if (!this.arenaMode || !Number.isFinite(rate) || rate < 1 || rate > 8 || rate === this.rate) return false;
    this.rate = Math.round(rate);
    this.common.needWhole();
    return true;
  }

  /** How many people are on: captains or watchers. */
  get people(): number {
    return this.connections.size;
  }

  snapshotDue(): boolean {
    // E2-1b: at a faster time the snapshots come as often in real time as at x1 (each covers more steps)
    return this.running && this.world.tick % (this.snapEvery * this.rate) === 0;
  }

  /**
   * The snapshot as text (the same for everybody), with the events since the last one. It is a slim copy of the world (D108):
   * what only the host needs is left out (the bots' route and progress memory, the sight lists of ships that nobody steers),
   * and numbers are rounded to 3 decimals.
   *
   * MOB-5: this one is for the tests; the host asks `snapshotFor` each person.
   *
   * MP-8: most snapshots are PATCHES: only what changed since the snapshot before (`net/delta.ts`), about a fifth of the text. A whole
   * world (a "key snapshot", with the fog banks) goes first, then every `keyEverySeconds` seconds, and whenever somebody asks for it
   * (a new captain, a browser that missed a patch): then everybody gets the same whole world and the chain of patches begins again.
   */
  snapshot(): string {
    return this.send(this.common, this.snapEvery);
  }

  /** The next snapshot will be a whole world (a captain came, or a browser lost the thread). */
  requestKey(): void {
    this.common.needWhole();
  }

  /** NET-1: what this captain may know of the world of this step. A watcher of an arena gets all of it. */
  private frameFor(connId: number, line: Line): Frame {
    const frame = this.frame();
    const shipId = this.connections.get(connId)?.shipId ?? -1;
    if (shipId < 0) return frame;
    return { ...frame, base: viewOf({ ...(frame.base as unknown as World), fog: this.world.fog }, shipId, this.toldTo(shipId, line)) as unknown as Record<string, unknown> };
  }

  /** NET-1: the boards of the ports near him, the gazette, and what he knows of the village where his boats lie. */
  private toldTo(shipId: number, line: Line): Told {
    const { world } = this;
    const me = world.ships.find((s) => s.id === shipId);
    if (!line.told || world.tick - line.told.tick >= TOLD_EVERY || world.tick < line.told.tick) {
      const value: Told = { ports: {}, news: [], wanted: [] };
      if (me && !me.sunk) {
        const { portStats } = this.seaLog;
        PORTS.forEach((port, i) => {
          if (Math.hypot(port.x - me.x, port.y - me.y) > PORT_CARD_M) return;
          value.ports[i] = { offers: offersFor(world, me, i), sells: sellable(world, me, port), visitors: portStats.visitors[i] ?? [], ships: shipsAt(world, port), count: portStats.counts[i]! };
        });
        if (Object.keys(value.ports).length > 0) {
          value.news = [...portStats.news];
          value.wanted = world.ships.filter((s) => !s.sunk && (s.bounty ?? 0) > 0).map((s) => ({ name: calledShip(world, s.id), price: s.bounty ?? 0 }));
        }
      }
      line.told = { tick: world.tick, value: JSON.parse(JSON.stringify(value, roundNumbers)) as Told };
    }
    const l = me && landingOf(world, shipId);
    const v = l && world.villages?.find((x) => x.id === l.villageId);
    const belief = me && v ? beliefOf(world, me) : null;
    if (!l || !v || !belief) return line.told.value;
    return JSON.parse(JSON.stringify({ ...line.told.value, belief, theirs: defendersSeen(l, v, belief.fireAt, strawSeen(world, l, v)) }, roundNumbers)) as Told;
  }

  /** The log of the sea: who sails, at the start. */
  private openSeaLog(): void {
    const { world, seaLog } = this;
    for (const line of headerLines(world, this.seed)) seaLog.add(0, line);
    seaLog.add(0, `the whole sea as the host knows it: ${world.ships.length} ships`);
    for (const s of world.ships) seaLog.add(0, `   ${who(world, s.id)}${s.falseFlag ? ` FALSE FLAG ${s.falseFlag}` : ''}, at ${placeText(s.x, s.y)}`);
  }

  /** ... the events of every step, and what the bots are about when they change their minds. */
  private writeSea(): void {
    const { world, seaLog } = this;
    seaLog.record(world, this.seaNews);
    this.seaNews = [];
    for (const bot of world.bots) {
      if (this.botModes.get(bot.shipId) === bot.mode) continue;
      this.botModes.set(bot.shipId, bot.mode);
      seaLog.modeChanged(world, bot.shipId, bot.mode);
    }
  }

  /** The log of the sea as a file. */
  seaText(startedAt: string): string {
    return this.seaLog.text(this.world, startedAt);
  }

  /** NET-1: where this captain aims (null: he does not): his gunners settle on it. */
  aim(connId: number, at: AimAt | null): void {
    this.lines.get(connId)?.aim.aim(at);
  }

  /** MOB-5: the world of this step for the wire, made once and used for every player. */
  private frame(): Frame {
    const tick = this.world.tick;
    if (this.made?.tick === tick && !this.stale) return this.made;
    const slim = slimWorld(this.world, true, this.showFinance);
    slim.events = []; // the screen plays the events of the message, not the list inside the world
    const base = JSON.parse(JSON.stringify(slim, roundNumbers)) as Record<string, unknown>;
    const fog = base.fog; // what the patches are made against is the world without the fog (the browser moves the fog itself)
    delete base.fog;
    this.stale = false;
    this.made = { tick, base, fog };
    return this.made;
  }

  private send(stream: SnapStream, every: number, frame: Frame = this.frame()): string {
    const { text, whole } = stream.next(frame, every);
    if (whole) this.stats.keySnapshots += 1;
    this.stats.snapshots += 1;
    this.stats.snapshotBytes += text.length;
    return text;
  }

  /** MOB-5: the first snapshot of a person who has just come aboard: a whole world. */
  firstSnapshot(connId: number): string | null {
    const line = this.lines.get(connId);
    if (!line) return null;
    this.stale = true; // (he changed the world in this very step)
    line.stream.needWhole();
    return this.send(line.stream, line.rate.every, this.frameFor(connId, line));
  }

  /** MOB-5: after a step: the snapshot for this person, or null (not his turn, or his line is full). */
  snapshotFor(connId: number): string | null {
    const line = this.lines.get(connId);
    if (!line || this.world.tick % (line.rate.every * this.rate) !== 0) return null;
    line.rate.look(line.got < 0 ? 0 : ((line.stream.sentTick - line.got) * STEP_SECONDS) / this.rate, line.rate.every * STEP_SECONDS);
    return line.rate.holding ? null : this.send(line.stream, line.rate.every, this.frameFor(connId, line));
  }

  /** MOB-5: the page of this person has got the snapshot of this tick. */
  got(connId: number, tick: number): void {
    const line = this.lines.get(connId);
    if (line && tick > line.got && tick <= line.stream.sentTick) line.got = tick;
  }

  /** MOB-5: his page missed a patch: his next snapshot is a whole world (the others do not notice). */
  resync(connId: number): void {
    this.lines.get(connId)?.stream.needWhole();
  }

  /** MOB-5: a captain gives a sign: who gets it (his friends first, then himself: so he sees it went out), or why not. */
  sign(connId: number, sign: Sign, targetId?: number): { to: number[]; sign: SeenSign } | string {
    const me = this.connections.get(connId);
    if (!me || me.shipId < 0) return 'not aboard';
    const why = signProblem(this.world, me.shipId, sign, targetId, this.signAt.get(me.shipId) ?? -1e9);
    if (why) return why;
    this.signAt.set(me.shipId, this.world.tick);
    const mates = new Set(matesOf(this.world, me.shipId));
    const to = [...this.connections].filter(([, c]) => mates.has(c.shipId)).map(([id]) => id);
    return { to: [...to, connId], sign: { from: me.shipId, name: me.name, sign, ...(sign === 'hit' && targetId !== undefined ? { targetId } : {}) } };
  }

  /** MOB-5: how the lines are, for the log: ANNA 30/s, BOB 15/s (held 3). */
  lineNotes(): string {
    return [...this.lines].map(([id, l]) => `${this.connectionName(id) ?? '?'} ${Math.round(30 / l.rate.every)}/s${l.rate.holds > 0 ? ` (held ${l.rate.holds})` : ''}`).join(', ');
  }

  /** The world as text for a person who has just joined: no events (he has not seen the old ones), fog included. */
  fullSnapshot(): string {
    const slim = slimWorld(this.world, true, this.showFinance);
    slim.events = [];
    const message: HostMessage = { t: 'snap', tick: this.world.tick, world: slim, events: [] };
    return JSON.stringify(message, roundNumbers);
  }

  welcome(shipId: number, name: string): HostMessage {
    return { t: 'welcome', shipId, name, snapEverySteps: this.snapEvery, seed: this.seed, side: this.serving.get(shipId)?.side ?? this.side, navyNation: this.serving.get(shipId)?.nation ?? this.navyNation, players: this.players(), ...(this.arenaMode ? { arena: true } : {}) };
  }

  /** LAN-3: whom the captain of each ship sails for (kept while he is away). */
  private readonly serving = new Map<number, Serves>();

  /** LAN-3: the choices of the people aboard, for the lobby. */
  peopleAboard(): { name: string; choice: SideChoice }[] {
    return [...this.connections.values()].filter((c) => c.shipId >= 0).map((c) => ({ name: c.name, choice: choiceOf(this.serving.get(c.shipId)) }));
  }

  /** LAN-3: the side a person of this name sailed for before, if he has a ship here. */
  choiceByName(name: string): SideChoice | undefined {
    const id = this.claimed.get(name);
    return id === undefined ? undefined : choiceOf(this.serving.get(id));
  }

  /** LAN-3: the flag and the team of the side this captain has chosen. */
  private enlist(ship: ShipState): void {
    const s = this.serving.get(ship.id);
    if (!s) return;
    ship.nation = playerNationFor(s.side, s.nation ?? this.navyNation);
    ship.team = captainTeam(this.world, ship.id, s.side, s.nation);
    delete ship.falseFlag;
  }

  /** A new sloop for a person who is not on ship 1: in a port of his side, in open water. */
  private addShip(serves: Serves): number {
    const world = this.world;
    const id = world.ships.reduce((m, s) => Math.max(m, s.id), 0) + 1;
    const fresh = createWorld(this.seed, 1).ships[0]!;
    const ship: ShipState = { ...fresh, id };
    world.ships.push(ship);
    this.serving.set(id, serves);
    this.enlist(ship);
    this.place(ship, easternmostPort(serves.side, serves.nation ?? this.navyNation, PORTS) ?? fresh); // LS-5c: a new captain starts in the easternmost port of his side (the trade wind makes the way west easy)
    return id;
  }

  /** Put a sloop of this ship into a port of her captain's side (what Solo does after a loss), clear of every other ship there. */
  private place(ship: ShipState, from: { x: number; y: number }): void {
    const sloop = SHIP_CLASSES['sloop'];
    const serves = this.serving.get(ship.id) ?? { side: this.side, nation: this.navyNation };
    const others = humanIds(this.world).filter((id) => id !== ship.id).flatMap((id) => this.world.ships.filter((s) => s.id === id && !s.sunk));
    const home = serves.side === 'renegade' && others.length > 0 ? rivalSpot(from, others, PORTS) : respawnSpot(serves.side, serves.nation ?? this.navyNation, from, PORTS);
    // LAN-3 (your log 25 Dec: two captains came back at the same point and bumped): a free place at that port
    const spot = portSpot(home, ISLANDS, 'sloop', this.world.ships.filter((s) => s.id !== ship.id)) ?? home;
    const blocked = (x: number, y: number): boolean => !!sloop && touchesLand({ ...ship, x, y, headingRad: 0 }, sloop, ISLANDS);
    const told = this.world.events.length;
    applyCommand(this.world, { type: 'placeShip', shipId: ship.id, x: spot.x, y: spot.y, headingRad: seaHeading(spot.x, spot.y, blocked), shipClass: 'sloop' });
    this.tell(this.world.events.slice(told)); // AU2-14: a storm or a boarding that ended with the old ship: the step does not know of it, the others must hear it
  }

  /** A sunk captain gets a new sloop after NET.respawnSeconds. */
  private respawns(): void {
    const world = this.world;
    for (const id of humanIds(world)) {
      const ship = world.ships.find((s) => s.id === id);
      if (!ship) continue;
      if (!ship.sunk) {
        this.respawnAt.delete(id);
        continue;
      }
      const at = this.respawnAt.get(id);
      if (at === undefined) {
        this.respawnAt.set(id, world.tick + Math.round(NET.respawnSeconds / STEP_SECONDS));
        this.log(`SUNK: ship ${id} (${this.nameOf(id)}) is lost; a new sloop in ${NET.respawnSeconds} s`);
      } else if (world.tick >= at) {
        this.respawnAt.delete(id);
        this.place(ship, ship);
        this.log(`RESPAWN: a new sloop for ${this.nameOf(id)}`);
      }
    }
  }

  private nameOf(shipId: number): string {
    return this.world.captains?.find((c) => c.shipId === shipId)?.name ?? `ship ${shipId}`;
  }
}

/**
 * MP-8 (fix list F3): the first seconds of a new host were slow (the first snapshot after START came 0.4-2.8 s late): node compiles the
 * step, the bots' thinking and the snapshot code the first time they run. Here a throw-away world sails for a few seconds (steps, whole
 * and patch snapshots, a join snapshot) before the host listens, so the real game starts with warm code. Nothing of it is kept.
 * Returns how many milliseconds it took.
 */
export function warmUpHost(seconds = 12): number {
  const t0 = Date.now();
  const core = new HostCore({ seed: 1, side: 'navy', bots: 0 });
  core.join(1, 'WARMUP');
  core.fullSnapshot();
  for (let i = 0; i < Math.round(seconds / STEP_SECONDS); i++) {
    core.step();
    if (core.snapshotDue()) core.snapshot();
  }
  core.requestKey();
  core.snapshot();
  return Date.now() - t0;
}
