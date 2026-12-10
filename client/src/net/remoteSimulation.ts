/**
 * MP-3 (D107): the browser's side of a LAN game. It looks like a `Simulation` to the screen (same methods) but it computes nothing:
 * the world comes from the host in snapshots (about 10 a second), the orders go to the host as text. Between two snapshots the ships
 * are drawn on a straight line from their place in the older snapshot to their place in the newer one (the picture is about one
 * snapshot late, which is what makes the movement smooth without any guessing).
 *
 * Pure TypeScript: the text goes through `send`, which the socket glue (net/lanClient.ts) or a test provides.
 */
import { lerp, lerpAngle } from '../sim/interpolate';
import type { Pose, SimulationLike } from '../sim/simulation';
import { STEP_SECONDS } from '../sim/step';
import { NET } from '../sim/data';
import type { Command, SimEvent, Tuning, World } from '../sim/types';
import { commandProblem } from './protocol';
import type { HostMessage } from './protocol';

/** The gap between snapshots is smoothed, but never believed beyond these limits (seconds). */
const MIN_GAP = 0.04;
const MAX_GAP = 0.4;

export class RemoteSimulation implements SimulationLike {
  /** Local only (the screen writes to it); the host's own tuning rules the game. */
  readonly tuning: Tuning = { speedScale: 1, windDrift: true };
  private current: World;
  private readonly send: (text: string) => void;
  private readonly before = new Map<number, Pose>();
  private sinceSnapshot = 0;
  private gap = NET.snapshotEverySteps * STEP_SECONDS;
  private events: SimEvent[] = [];
  private received = 0;
  private lastTick = -1;
  /** Snapshots that arrived out of order or twice (dropped). */
  stale = 0;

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

  /** A message from the host. Only snapshots matter here; the glue handles the others. */
  receive(message: HostMessage): void {
    if (message.t !== 'snap') return;
    if (message.tick <= this.lastTick) {
      this.stale += 1;
      return;
    }
    this.lastTick = message.tick;
    this.before.clear();
    for (const s of this.current.ships) this.before.set(s.id, { x: s.x, y: s.y, headingRad: s.headingRad });
    if (this.received > 0) this.gap = Math.min(MAX_GAP, Math.max(MIN_GAP, lerp(this.gap, this.sinceSnapshot, 0.2)));
    this.current = message.world;
    this.sinceSnapshot = 0;
    this.received += 1;
    this.events.push(...message.events);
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
    this.sinceSnapshot += deltaSeconds;
    return Math.min(this.sinceSnapshot, MAX_GAP) / STEP_SECONDS;
  }

  takeEvents(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  /** Where to draw a ship: between its places in the two last snapshots. (`alpha` of the local simulation is not used.) */
  pose(shipIndex: number, _alpha: number): Pose {
    const now = this.current.ships[shipIndex];
    if (!now) throw new Error(`No ship with index ${shipIndex}`);
    const before = this.before.get(now.id);
    if (!before) return { x: now.x, y: now.y, headingRad: now.headingRad };
    const f = Math.min(1, this.sinceSnapshot / this.gap);
    return { x: lerp(before.x, now.x, f), y: lerp(before.y, now.y, f), headingRad: lerpAngle(before.headingRad, now.headingRad, f) };
  }
}
