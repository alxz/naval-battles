/**
 * MP-3 (D107), smoothing rebuilt in D108: the browser's side of a LAN game. It looks like a `Simulation` to the screen (same
 * methods) but it computes nothing: the world comes from the host in snapshots (about 10 a second), the orders go to the host as text.
 *
 * Why the picture used to jerk: the first version drew a ship from "where the last snapshot found it" to "where the new one has it"
 * over the average gap. A snapshot that came early made the ship jump to the old target; one that came late made it stand still.
 * Now (snapshot interpolation, as in Gaffer On Games, Valve and Unity): the screen keeps the last snapshots with their host tick and draws
 * the sea at a render tick that runs a little BEHIND the newest snapshot, so the two snapshots around it are nearly always there.
 *
 * - The render tick follows the host's clock: `clock * 30 + offset - delay`. `offset` is the best (earliest) arrival seen in the last
 *   `OFFSET_WINDOW` snapshots, smoothed; it moves slowly, so the picture does not shake with every packet.
 * - `delay` is one snapshot gap plus a safety margin that grows with the unevenness of the arrivals (a bad Wi-Fi gets a longer buffer).
 * - Short of snapshots the ship holds still at the newest one (no guessing ahead); a big break (a hidden tab) re-sets the clock.
 *
 * Pure TypeScript: the text goes through `send`, which the socket glue (net/lanClient.ts) or a test provides.
 */
import { lerp, lerpAngle } from '../sim/interpolate';
import { stepFog } from '../sim/fog';
import type { Pose, SimulationLike } from '../sim/simulation';
import { STEP_SECONDS } from '../sim/step';
import { NET } from '../sim/data';
import type { Command, SimEvent, Tuning, World } from '../sim/types';
import { commandProblem } from './protocol';
import type { HostMessage } from './protocol';

/** Snapshots remembered for interpolation. */
const FRAMES = 12;
/** How many recent arrivals decide the clock offset and the unevenness. */
const OFFSET_WINDOW = 30;
/** Share of the way the clock offset goes toward the best recent arrival at each snapshot. */
const OFFSET_FOLLOW = 0.1;
/** A snapshot gap longer than this (seconds of real time) means the tab slept: the clock starts again. */
const BREAK_SECONDS = 1.5;
const TICKS_PER_SECOND = 1 / STEP_SECONDS;

interface Frame {
  tick: number;
  poses: Map<number, Pose>;
}

export class RemoteSimulation implements SimulationLike {
  /** Local only (the screen writes to it); the host's own tuning rules the game. */
  readonly tuning: Tuning = { speedScale: 1, windDrift: true };
  private current: World;
  private readonly send: (text: string) => void;
  private readonly frames: Frame[] = [];
  private clock = 0; // seconds of this browser, advanced by update()
  private lastArrival = 0; // clock at the last snapshot
  private readonly samples: number[] = []; // host tick minus clock in ticks, one per snapshot
  private offset = 0; // smoothed best of the samples
  private jitterSteps = 0; // how late a typical snapshot is against the best one, in steps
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

  private delaySteps(): number {
    return NET.snapshotEverySteps + NET.interpolationExtraSteps + Math.min(NET.interpolationMaxExtraSteps, 2 * this.jitterSteps);
  }

  /** A new connection (a retry, a new sea): forget the snapshots of the old one, or every new snapshot looks "old" (its tick is lower). */
  reset(): void {
    this.frames.length = 0;
    this.samples.length = 0;
    this.offset = 0;
    this.jitterSteps = 0;
    this.lastTick = -1;
    this.received = 0;
    this.events = [];
    this.older = null;
    this.newer = null;
    this.mix = 0;
  }

  /** A message from the host. Only snapshots matter here; the glue handles the others. */
  receive(message: HostMessage): void {
    if (message.t !== 'snap') return;
    if (message.tick <= this.lastTick) {
      this.stale += 1;
      return;
    }
    const tickGap = this.lastTick < 0 ? 0 : message.tick - this.lastTick;
    const world = message.world;
    // The fog banks come only now and then (D108): between them the banks drift here, by the same rule as on the host.
    if (!world.fog && this.current.fog) {
      world.fog = this.current.fog;
      for (let i = 0; i < tickGap; i++) stepFog(world.fog, world.wind, STEP_SECONDS);
    }
    const gone = this.received > 0 && this.clock - this.lastArrival > BREAK_SECONDS;
    if (gone) {
      this.samples.length = 0;
      this.frames.length = 0;
      this.jitterSteps = 0;
      this.resets += 1;
    }
    const sample = message.tick - this.clock * TICKS_PER_SECOND;
    this.samples.push(sample);
    if (this.samples.length > OFFSET_WINDOW) this.samples.shift();
    const best = Math.max(...this.samples);
    this.offset = this.received === 0 || gone ? best : this.offset + (best - this.offset) * OFFSET_FOLLOW;
    const mean = this.samples.reduce((a, b) => a + b, 0) / this.samples.length;
    this.jitterSteps = lerp(this.jitterSteps, best - mean, 0.1);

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
    this.clock += deltaSeconds;
    this.locate();
    return Math.min(this.clock - this.lastArrival, 0.4) / STEP_SECONDS;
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
    if (n === 1 || renderTick >= last.tick) {
      this.older = last;
      this.newer = last;
      this.mix = 0;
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
    return { x: lerp(a.x, b.x, this.mix), y: lerp(a.y, b.y, this.mix), headingRad: lerpAngle(a.headingRad, b.headingRad, this.mix) };
  }
}
