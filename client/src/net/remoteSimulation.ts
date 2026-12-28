/**
 * MP-3 (D107), smoothing rebuilt in D108: the browser's side of a LAN game. It looks like a `Simulation` to the screen (same
 * methods) but it computes nothing: the world comes from the host in snapshots (15 or 30 a second, MP 8: mostly small patches, see net/delta.ts), the orders go to the host as text.
 *
 * Why the picture used to jerk: the first version drew a ship from "where the last snapshot found it" to "where the new one has it"
 * over the average gap. A snapshot that came early made the ship jump to the old target; one that came late made it stand still.
 * Now (snapshot interpolation, as in Gaffer On Games, Valve and Unity): the screen keeps the last snapshots with their host tick and draws
 * the sea at a render tick that runs a little BEHIND the newest snapshot, so the two snapshots around it are nearly always there.
 *
 * - The render tick follows the host's clock: `clock * 30 + offset - delay`. `offset` is the best (earliest) arrival seen in the last
 *   `OFFSET_WINDOW` snapshots, smoothed; it moves slowly, so the picture does not shake with every packet.
 * - `delay` is one snapshot gap plus a safety margin that grows with the unevenness of the arrivals (a bad Wi-Fi gets a longer buffer).
 * - Short of snapshots (MP 8) the ships go on along their last way for a few steps (dead reckoning), then stand still; a big break (a hidden tab) re-sets the clock.
 *
 * Pure TypeScript: the text goes through `send`, which the socket glue (net/lanClient.ts) or a test provides.
 */
import { lerp, lerpAngle } from '../sim/interpolate';
import { stepFog } from '../sim/fog';
import type { Pose, SimulationLike } from '../sim/simulation';
import { STEP_SECONDS } from '../sim/time';
import { NET } from '../sim/data';
import type { Command, SimEvent, Tuning, World } from '../sim/types';
import { fromClocks } from './captainView';
import { applyPatch } from './delta';
import { commandProblem } from './protocol';
import type { HostMessage } from './protocol';

/** Lock a value and everything in it (parts that are locked already are left: a patch shares them). */
export function freezeAll(v: unknown): void {
  if (typeof v !== 'object' || v === null || Object.isFrozen(v)) return;
  Object.freeze(v);
  for (const part of Object.values(v)) freezeAll(part);
}

/** Snapshots remembered for interpolation. */
const FRAMES = 12;
/** The recent arrivals that decide the clock offset and the unevenness cover this many seconds (30 snapshots at 15 a second). */
const OFFSET_WINDOW_SECONDS = 2;
/** Share of the way the clock offset goes toward the best recent arrival at each snapshot (at 15 a second; less when they come faster). */
const OFFSET_FOLLOW = 0.1;
/** A snapshot gap longer than this (seconds of real time) means the tab slept: the clock starts again. */
const BREAK_SECONDS = 1.5;
const TICKS_PER_SECOND = 1 / STEP_SECONDS;
/**
 * MP 8: how fast the picture delay may change, in steps of delay per second of real time. A delay that jumps by a step moves
 * every ship back or forward by a step in one frame; changed slowly (3% of the clock speed up, 1% down) nobody sees it.
 */
const DELAY_GROW_PER_SECOND = 1;
const DELAY_SHRINK_PER_SECOND = 0.3;
/** A ship that moved farther than this between two snapshots was put somewhere (a new sloop): it is not drawn sliding there. */
const TELEPORT_METRES = 60;

interface Frame {
  tick: number;
  poses: Map<number, Pose>;
}

export class RemoteSimulation implements SimulationLike {
  /** Local only (the screen writes to it); the host's own tuning rules the game. */
  readonly tuning: Tuning = { speedScale: 1, windDrift: true };
  private current: World;
  /** MP-8: the world as the host sent it, never shown to the screen (patches are laid on this one; the screen gets a copy). */
  private base: World | null = null;
  /** Steps between two snapshots (the welcome tells it; data/net.json until then). */
  private gapSteps = NET.snapshotEverySteps;
  private readonly send: (text: string) => void;
  private readonly frames: Frame[] = [];
  /** The development build and the tests: every part of the world that came is locked, so code of the screen that writes into it fails at once. */
  static watchWrites = false;
  private clock = 0; // seconds of this browser, advanced by update()
  private lastArrival = 0; // clock at the last snapshot
  private readonly samples: number[] = []; // host tick minus clock in ticks, one per snapshot
  private offset = 0; // smoothed best of the samples
  private jitterSteps = 0; // how late a typical snapshot is against the best one, in steps
  private delayNow = -1; // the picture delay in use, in steps: it follows `wantedDelay()` slowly (-1: not set yet)
  private events: SimEvent[] = [];
  private received = 0;
  private lastTick = -1;
  // The frame pair around the render tick, found once per update().
  private older: Frame | null = null;
  private newer: Frame | null = null;
  private mix = 0;
  /** Snapshots that arrived out of order or twice (dropped). */
  stale = 0;
  /** Times the clock was set again after a long break (a sleeping tab, a lost Wi-Fi). */
  resets = 0;
  /** MP-8: frames drawn since the start of the log minute, and how many of them went past the newest snapshot (the ships were guessed ahead) or stood still. */
  drawn = 0;
  guessedFrames = 0;
  frozenFrames = 0;
  /** MP-8: patches that did not fit (a snapshot was missed): a whole world was asked for. */
  resyncs = 0;
  /** MP-8: called when a whole world is needed (the glue sends `resync`). */
  onResync: () => void = () => undefined;
  private waitingKey = false;
  private over = 0; // steps the render tick is past the newest snapshot (0 when it is inside)

  /** `placeholder` is only the world shown until the first snapshot arrives. */
  constructor(placeholder: World, send: (text: string) => void) {
    this.current = placeholder;
    this.send = send;
  }

  get world(): World {
    return this.current;
  }

  /** Has the host sent a world yet? */
  get hasWorld(): boolean {
    return this.received > 0;
  }

  get snapshots(): number {
    return this.received;
  }

  /** How far behind the newest snapshot the picture runs, in seconds (for the log). */
  get delaySeconds(): number {
    return this.delaySteps() * STEP_SECONDS;
  }

  /** The delay the network asks for: one gap, a margin, and twice the unevenness of the arrivals. */
  private wantedDelay(): number {
    return this.gapSteps + NET.interpolationExtraSteps + Math.min(NET.interpolationMaxExtraSteps, 2 * this.jitterSteps);
  }

  private delaySteps(): number {
    return this.delayNow < 0 ? this.wantedDelay() : this.delayNow;
  }

  /** E2-1b: the host's time speed (an arena watched from the host). */
  rate = 1;
  private baseGap = 0;

  /** E2-1b: the host runs its arena at `rate` x: steps between snapshots grow with it. */
  setRate(rate: number): void {
    if (!Number.isFinite(rate) || rate < 1) return;
    this.rate = rate;
    if (this.baseGap > 0) this.gapSteps = this.baseGap * rate;
  }

  /** The host's snapshot gap, from the welcome. */
  setGap(steps: number): void {
    if (Number.isFinite(steps) && steps >= 1) {
      this.baseGap = Math.round(steps);
      this.gapSteps = this.baseGap * this.rate;
    }
  }

  /** A new connection (a retry, a new sea): forget the snapshots of the old one, or every new snapshot looks "old" (its tick is lower). */
  reset(): void {
    this.frames.length = 0;
    this.samples.length = 0;
    this.offset = 0;
    this.jitterSteps = 0;
    this.delayNow = -1;
    this.lastTick = -1;
    this.received = 0;
    this.events = [];
    this.older = null;
    this.newer = null;
    this.mix = 0;
    this.base = null;
    this.waitingKey = false;
    this.over = 0;
  }

  /** A message from the host. Only snapshots matter here; the glue handles the others. */
  receive(message: HostMessage): void {
    if (message.t !== 'snap') return;
    if (message.tick <= this.lastTick) {
      this.stale += 1;
      return;
    }
    if (message.gap !== undefined) this.setGap(message.gap); // MOB-5: the host sends less often down a narrow line
    const tickGap = this.lastTick < 0 ? 0 : message.tick - this.lastTick;
    // MP-8: a whole world (key snapshot) or a patch on the world of the snapshot before. The base is ours alone; the screen gets a copy.
    let freshFog: World['fog'];
    if (message.world) {
      freshFog = message.world.fog;
      this.base = message.world;
      delete this.base.fog; // the fog is kept apart (below): the patches never mention it
      this.waitingKey = false;
    } else {
      freshFog = message.fog; // MOB-5: the fog comes with a patch now and then
      if (!this.base || message.from !== this.lastTick || message.delta === undefined) {
        // A patch that does not follow what we have (a snapshot was missed, or the first one was lost): ask for a whole world, skip until it comes.
        if (!this.waitingKey) {
          this.waitingKey = true;
          this.resyncs += 1;
          this.onResync();
        }
        return;
      }
      try {
        this.base = applyPatch(this.base, message.delta) as World;
      } catch {
        this.base = null;
        this.waitingKey = true;
        this.resyncs += 1;
        this.onResync();
        return;
      }
    }
    // NET-2: the screen gets the world itself, not a copy of all of it (a copy 30 times a second was the dearest work of a LAN page). A patch
    // never changes the world it is laid on (it makes new parts), and the screen only reads; `watchWrites` is there to catch one that writes.
    if (RemoteSimulation.watchWrites) freezeAll(this.base);
    const { tick } = message;
    const world: World = { ...this.base, ships: this.base.ships.map((s) => fromClocks(s, tick)) };
    // The fog banks come only with a key snapshot (D108): between them the banks drift here, by the same rule as on the host.
    if (freshFog) world.fog = freshFog;
    else if (this.current.fog) {
      world.fog = this.current.fog;
      for (let i = 0; i < tickGap; i++) stepFog(world.fog, world.wind, STEP_SECONDS);
    }
    const gone = this.received > 0 && this.clock - this.lastArrival > BREAK_SECONDS * this.rate; // AUD-1a: `clock` runs `rate` times faster than real time, the limit is real time
    if (gone) {
      this.samples.length = 0;
      this.frames.length = 0;
      this.jitterSteps = 0;
      this.delayNow = -1;
      this.resets += 1;
    }
    const sample = message.tick - this.clock * TICKS_PER_SECOND;
    this.samples.push(sample);
    const window = Math.max(8, Math.round((OFFSET_WINDOW_SECONDS * TICKS_PER_SECOND) / this.gapSteps));
    while (this.samples.length > window) this.samples.shift();
    const rate = Math.min(1, this.gapSteps / 2); // the same speed of following in seconds, whatever the snapshot rate
    const best = Math.max(...this.samples);
    this.offset = this.received === 0 || gone ? best : this.offset + (best - this.offset) * OFFSET_FOLLOW * rate;
    const mean = this.samples.reduce((a, b) => a + b, 0) / this.samples.length;
    this.jitterSteps = lerp(this.jitterSteps, best - mean, 0.1 * rate);

    const poses = new Map<number, Pose>();
    for (const s of world.ships) poses.set(s.id, { x: s.x, y: s.y, headingRad: s.headingRad });
    this.frames.push({ tick: message.tick, poses });
    if (this.frames.length > FRAMES) this.frames.shift();
    this.current = world;
    this.lastTick = message.tick;
    this.lastArrival = this.clock;
    this.received += 1;
    this.events.push(...message.events);
    this.locate();
  }

  /** Orders the host would refuse (the wind slider, test switches) are not even sent; they are counted. */
  dropped = 0;

  queueCommand(command: Command): void {
    if (commandProblem(command, 'shipId' in command ? command.shipId : -1) !== null) {
      this.dropped += 1;
      return;
    }
    this.send(JSON.stringify({ t: 'cmd', c: command }));
  }

  /** Real time passes. Returns the time since the last snapshot in steps (the screen draws shots that far ahead). */
  update(deltaSeconds: number): number {
    this.clock += deltaSeconds * this.rate; // E2-1b: the host's arena may run its time faster: the picture follows it
    if (this.received > 0) {
      const wanted = this.wantedDelay();
      if (this.delayNow < 0) this.delayNow = wanted;
      else if (wanted > this.delayNow) this.delayNow = Math.min(wanted, this.delayNow + DELAY_GROW_PER_SECOND * deltaSeconds);
      else this.delayNow = Math.max(wanted, this.delayNow - DELAY_SHRINK_PER_SECOND * deltaSeconds);
    }
    this.locate();
    if (this.received > 0) {
      this.drawn += 1;
      if (this.over > 0) this.guessedFrames += 1;
      if (this.over > NET.extrapolateMaxSteps) this.frozenFrames += 1;
    }
    return Math.min(this.clock - this.lastArrival, 0.4 * this.rate) / STEP_SECONDS;
  }

  /** Find the two snapshots around the render tick and how far between them it is. */
  private locate(): void {
    const n = this.frames.length;
    if (n === 0) {
      this.older = null;
      this.newer = null;
      return;
    }
    const renderTick = this.clock * TICKS_PER_SECOND + this.offset - this.delaySteps();
    const last = this.frames[n - 1]!;
    this.over = 0;
    if (n === 1 || renderTick >= last.tick) {
      // MP-8: the picture has caught up with the newest snapshot (a late packet). Instead of standing still, the ships go on along
      // the way they were going for a few steps (dead reckoning); the next snapshot corrects the guess. A longer wait stands still.
      this.over = n === 1 ? 0 : renderTick - last.tick;
      if (this.over > 0) {
        const before = this.frames[n - 2]!;
        this.older = before;
        this.newer = last;
        this.mix = 1 + Math.min(this.over, NET.extrapolateMaxSteps) / (last.tick - before.tick);
      } else {
        this.older = last;
        this.newer = last;
        this.mix = 0;
      }
      return;
    }
    if (renderTick <= this.frames[0]!.tick) {
      this.older = this.frames[0]!;
      this.newer = this.frames[0]!;
      this.mix = 0;
      return;
    }
    for (let i = n - 1; i > 0; i--) {
      const a = this.frames[i - 1]!;
      const b = this.frames[i]!;
      if (a.tick <= renderTick) {
        this.older = a;
        this.newer = b;
        this.mix = (renderTick - a.tick) / (b.tick - a.tick);
        return;
      }
    }
  }

  takeEvents(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  /** Where to draw a ship: between its places in the two snapshots around the render tick. (`alpha` of the local simulation is not used.) */
  pose(shipIndex: number, _alpha: number): Pose {
    const now = this.current.ships[shipIndex];
    if (!now) throw new Error(`No ship with index ${shipIndex}`);
    const a = this.older?.poses.get(now.id);
    const b = this.newer?.poses.get(now.id);
    if (!b) return { x: now.x, y: now.y, headingRad: now.headingRad };
    if (!a) return b;
    if (Math.hypot(b.x - a.x, b.y - a.y) > TELEPORT_METRES) return b; // put somewhere (a new sloop): not drawn sliding there
    return { x: lerp(a.x, b.x, this.mix), y: lerp(a.y, b.y, this.mix), headingRad: lerpAngle(a.headingRad, b.headingRad, this.mix) };
  }
}
