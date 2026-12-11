/**
 * MP-3 (D107): the host's game, without any socket. `HostCore` owns the one world of a LAN battle, lets people join and leave,
 * accepts their commands (only for their own ship), does the host's duties (sails the bots, gives a sunk captain a new sloop) and
 * makes the snapshots. The socket glue (host/lanHost.ts) only moves its strings; the tests drive it directly.
 *
 * It repeats the Solo set-up of `SeaScene.restart` (flags by side, classes, places of the bots) in a Phaser-free way. Solo itself is
 * not changed in MP-3; sharing one function between both is a later tidy-up.
 */
import { applyCommand } from '../sim/commands';
import { ISLANDS, NET, SHIP_CLASSES, WORLD } from '../sim/data';
import { makeFog } from '../sim/fog';
import { touchesLand } from '../sim/land';
import { addCaptain, humanIds, removeCaptain } from '../sim/captains';
import { PORTS } from '../sim/port';
import { Simulation } from '../sim/simulation';
import { applySide, friendEnemyFor, navyNationFor, playerNationFor } from '../sim/sides';
import type { PlayerSide } from '../sim/sides';
import type { Nation } from '../sim/nation';
import { openWaterSpot } from '../sim/spawn';
import { STEP_SECONDS } from '../sim/step';
import type { Command, ShipState, SimEvent, World } from '../sim/types';
import { battleClasses, createWorld, enemiesFor } from '../sim/world';
import { respawnSpot, seaHeading } from '../view/respawn';
import { commandProblem } from './protocol';
import type { HostMessage } from './protocol';

export interface LanOptions {
  seed: number;
  side: PlayerSide; // the side of every human (one team in the first version)
  bots: number; // how many bots (0 = from the seed, as in Solo)
  nation?: Nation; // MP-6: the navy's nation when side is 'navy' (the lobby leader chooses it); by the seed when missing
}

const BOT_SPAWN_MIN = WORLD.spawnMinM ?? 400;
const BOT_SPAWN_MAX = WORLD.spawnMaxM ?? 800;
/** The speed factor Solo uses (data/view.json soloSpeedScale); the host plays with the same boats. */
const HOST_SPEED_SCALE = 1.15;
/** Duties that are not needed every step (the bots' orders) run this often. */
const DUTY_EVERY_STEPS = 10;

/** The world of a LAN battle, ready for the first captain: Solo's world with flags by side, bots in place, the LAN rules on. */
export function createLanWorld(opts: LanOptions): { world: World; navyNation: Nation } {
  const { seed } = opts;
  const world = createWorld(seed, enemiesFor(seed, opts.bots));
  const navyNation = opts.nation ?? navyNationFor(seed);
  applySide(world.ships, [1], opts.side, navyNation, seed);
  world.fog = makeFog(seed);
  world.net = true;
  const classes = battleClasses(seed, world.ships.length - 1, 'mix');
  const isTrader = (k: string | undefined): boolean => !!SHIP_CLASSES[k ?? '']?.trader;
  const nations = world.ships.slice(1).map((s) => s.nation);
  if (!nations.some((n, i) => n === 'pirates' && !isTrader(classes[i]))) {
    const p = nations.findIndex((n, i) => n === 'pirates' && isTrader(classes[i]));
    const w = classes.findIndex((k, i) => !isTrader(k) && nations[i] !== 'pirates');
    if (p >= 0 && w >= 0) [classes[p], classes[w]] = [classes[w]!, classes[p]!];
  }
  const sloop = SHIP_CLASSES['sloop'];
  const me = world.ships[0];
  if (me && sloop) {
    const placed: ShipState[] = [{ ...me }];
    for (const [k, bot] of world.ships.slice(1).entries()) {
      const shipClass = classes[k] ?? 'sloop';
      const spot = openWaterSpot(world, ISLANDS, me, BOT_SPAWN_MIN, BOT_SPAWN_MAX, SHIP_CLASSES[shipClass] ?? sloop, placed);
      if (!spot) continue;
      placed.push({ ...bot, x: spot.x, y: spot.y });
      applyCommand(world, { type: 'placeShip', shipId: bot.id, x: spot.x, y: spot.y, headingRad: Math.atan2(me.y - spot.y, me.x - spot.x), shipClass });
    }
  }
  return { world, navyNation };
}

interface Connection {
  shipId: number;
  name: string;
}

/** Bot memory that only the host's decisions use; the screen and the log never read it (checked in D108). */
const HOST_ONLY_BOT_FIELDS = ['progress', 'plan', 'planIndex', 'route', 'tradeTo', 'tackSeconds', 'weighLeft', 'weighDistance', 'wasAground', 'chaseStartDistance', 'chaseSeconds', 'sinceTick', 'waitingBerth', 'aimErrorDeg', 'ramMemory', 'breakOffLeft', 'quietSeconds'];

/** Numbers go out with 3 decimals (a millimetre, a twentieth of a degree): the long tails cost a third of the text. */
export function roundNumbers(_key: string, value: unknown): unknown {
  return typeof value === 'number' && Number.isFinite(value) ? Math.round(value * 1000) / 1000 : value;
}

/** A copy of the world for the wire: the same shape, less in it. The host's own world is not touched. */
export function slimWorld(world: World, withFog: boolean): World {
  const humans = new Set(humanIds(world));
  const slim: World = { ...world };
  slim.bots = world.bots.map((bot) => {
    const copy: Record<string, unknown> = { ...bot };
    for (const key of HOST_ONLY_BOT_FIELDS) delete copy[key];
    return copy as unknown as World['bots'][number];
  });
  if (world.sight) slim.sight = world.sight.filter((s) => humans.has(s.shipId));
  if (!withFog) delete slim.fog;
  return slim;
}

/** What `join` answers. */
export type JoinResult = { ok: true; shipId: number; name: string; reclaimed: boolean } | { ok: false; reason: string };

export class HostCore {
  readonly sim: Simulation;
  readonly seed: number;
  readonly side: PlayerSide;
  readonly navyNation: Nation;
  private readonly connections = new Map<number, Connection>();
  /** Ships that a person has had: his name -> the ship (he gets it back when he comes again). */
  private readonly claimed = new Map<string, number>();
  private readonly respawnAt = new Map<number, number>();
  private events: SimEvent[] = [];
  /** Counters for the host log. */
  private snapshotsMade = 0;
  readonly stats = { commands: 0, rejected: 0, snapshots: 0, snapshotBytes: 0, steps: 0 };

  private readonly log: (line: string) => void;

  constructor(opts: LanOptions, log: (line: string) => void = () => undefined) {
    this.log = log;
    const made = createLanWorld(opts);
    this.sim = new Simulation(made.world);
    this.sim.tuning.speedScale = HOST_SPEED_SCALE;
    this.seed = opts.seed;
    this.side = opts.side;
    this.navyNation = made.navyNation;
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
  join(connId: number, rawName: string): JoinResult {
    if (this.connections.has(connId)) return { ok: false, reason: 'already joined' };
    const world = this.world;
    const name = rawName;
    if (this.connections.size >= NET.maxHumans) return { ok: false, reason: `the host is full (${NET.maxHumans} captains)` };
    for (const c of this.connections.values()) if (c.name === name) return { ok: false, reason: `the name ${name} is in use` };
    const old = this.claimed.get(name);
    let shipId = old !== undefined && world.ships.some((s) => s.id === old) ? old : undefined;
    const reclaimed = shipId !== undefined;
    if (shipId !== undefined) {
      applyCommand(world, { type: 'setBot', shipId, enemyId: null }); // the ship was a friendly bot while he was away
    } else if (![...this.claimed.values()].includes(1)) {
      shipId = 1;
    } else {
      shipId = this.addShip();
    }
    this.claimed.set(name, shipId);
    this.connections.set(connId, { shipId, name });
    addCaptain(world, shipId, name, true);
    this.log(`JOIN: ${name} on ship ${shipId}${reclaimed ? ' (back on his own ship)' : ''}; ${this.connections.size} on board`);
    return { ok: true, shipId, name, reclaimed };
  }

  /** A person leaves: he is no captain any more; his ship goes on as a friendly bot (see `duties`). */
  leave(connId: number): void {
    const c = this.connections.get(connId);
    if (!c) return;
    this.connections.delete(connId);
    removeCaptain(this.world, c.shipId);
    this.log(`LEAVE: ${c.name} (ship ${c.shipId}); ${this.connections.size} on board`);
  }

  /** An order from a person. Returns the reason when it is refused (the caller may tell him). */
  command(connId: number, command: unknown): string | null {
    const c = this.connections.get(connId);
    if (!c) return 'not joined';
    const problem = commandProblem(command, c.shipId);
    if (problem) {
      this.stats.rejected += 1;
      this.log(`REJECTED: ${c.name}: ${problem}`);
      return problem;
    }
    this.stats.commands += 1;
    this.sim.queueCommand(command as Command);
    return null;
  }

  /** One simulation step plus the host's duties. False when the world stands still (nobody on board). */
  step(): boolean {
    if (!this.running) return false;
    this.sim.update(STEP_SECONDS);
    this.stats.steps += 1;
    this.events.push(...this.sim.takeEvents());
    this.respawns();
    if (this.world.tick % DUTY_EVERY_STEPS === 0) this.duties();
    return true;
  }

  /** Is it time to send the world? */
  snapshotDue(): boolean {
    return this.running && this.world.tick % NET.snapshotEverySteps === 0;
  }

  /**
   * The snapshot as text (the same for everybody), with the events since the last one. It is a slim copy of the world (D108):
   * what only the host needs is left out (the bots' route and progress memory, the sight lists of ships that nobody steers),
   * the fog banks (static puffs, slow drift) go only every `fogEverySnapshots`-th time, and numbers are rounded to 3 decimals.
   */
  snapshot(): string {
    const full = this.snapshotsMade % NET.fogEverySnapshots === 0;
    this.snapshotsMade += 1;
    const message: HostMessage = { t: 'snap', tick: this.world.tick, world: slimWorld(this.world, full), events: this.events };
    this.events = [];
    const text = JSON.stringify(message, roundNumbers);
    this.stats.snapshots += 1;
    this.stats.snapshotBytes += text.length;
    return text;
  }

  /** The world as text for a person who has just joined: no events (he has not seen the old ones), fog included. */
  fullSnapshot(): string {
    const message: HostMessage = { t: 'snap', tick: this.world.tick, world: slimWorld(this.world, true), events: [] };
    return JSON.stringify(message, roundNumbers);
  }

  welcome(shipId: number, name: string): HostMessage {
    return { t: 'welcome', shipId, name, snapEverySteps: NET.snapshotEverySteps, seed: this.seed, side: this.side, navyNation: this.navyNation, players: this.players() };
  }

  /** A new sloop of the side for a person who is not on ship 1: in a port of his side, in open water. */
  private addShip(): number {
    const world = this.world;
    const id = world.ships.reduce((m, s) => Math.max(m, s.id), 0) + 1;
    const fresh = createWorld(this.seed, 1).ships[0]!;
    const ship: ShipState = { ...fresh, id, nation: playerNationFor(this.side, this.navyNation), team: 0 };
    world.ships.push(ship);
    this.place(ship, fresh);
    return id;
  }

  /** Put a sloop of this ship into a port of the side (what Solo does after a loss). */
  private place(ship: ShipState, from: { x: number; y: number }): void {
    const sloop = SHIP_CLASSES['sloop'];
    const spot = respawnSpot(this.side, this.navyNation, from, PORTS);
    const blocked = (x: number, y: number): boolean => !!sloop && touchesLand({ ...ship, x, y, headingRad: 0 }, sloop, ISLANDS);
    applyCommand(this.world, { type: 'placeShip', shipId: ship.id, x: spot.x, y: spot.y, headingRad: seaHeading(spot.x, spot.y, blocked), shipClass: 'sloop' });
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

  /** What Solo's scene does every frame for the bots, done here: friends hunt the nearest enemy, enemies hunt the first captain. */
  private duties(): void {
    const world = this.world;
    const humans = new Set(humanIds(world));
    const hunted = humanIds(world)[0] ?? 1;
    for (const sh of world.ships) {
      if (humans.has(sh.id)) continue;
      const bot = world.bots.find((b) => b.shipId === sh.id);
      if (sh.team === 0 && !sh.prizeOf && !sh.sunk) {
        const enemy = bot ? world.ships.find((s) => s.id === bot.enemyId) : undefined;
        if (!bot || !enemy || enemy.sunk) {
          const id = friendEnemyFor(world.ships, sh);
          if (id !== null && id !== bot?.enemyId) applyCommand(world, { type: 'setBot', shipId: sh.id, enemyId: id, skilled: !bot });
        }
        continue;
      }
      if (!bot) applyCommand(world, { type: 'setBot', shipId: sh.id, enemyId: hunted, skilled: true });
    }
  }

  private nameOf(shipId: number): string {
    return this.world.captains?.find((c) => c.shipId === shipId)?.name ?? `ship ${shipId}`;
  }
}
