import { STEP_SECONDS, onTheSecond } from './time';
import { stepArena } from './arena';
import { stepCredit } from './credit';
import { stepSieges } from './siege';
import { stepVillageAlarm, stepPostOrders } from './villageBots';
import { stepCareer } from './career';
import { stepTerms } from './villageAssault';
import { stepVillages } from './villages';
import { stepConvoys } from './convoy';
import { stepFleet } from './fleet';
import { thinkBots } from './bot';
import { thinkAutopilot } from './autopilot';
import { applyCommand } from './commands';
import { ISLANDS } from './data';
import { lerp, lerpAngle } from './interpolate';
import { stepWorld } from './step';
import type { Command, SimEvent, Tuning, World } from './types';

/** Never run more than this many steps in one frame (protects after a long pause). */
export const MAX_STEPS_PER_UPDATE = 16; // x8 time in the arena needs up to 8 steps a frame at 30 fps

/** Where to draw a ship: a blend between the last two simulation steps. */
export interface Pose {
  x: number;
  y: number;
  headingRad: number;
}

/**
 * What the screen needs from a simulation (MP-3): the local `Simulation`, or the LAN client's `RemoteSimulation`, which gets the
 * world from the host. `update` returns how far we are past the last step, in steps (0..1 for a local world).
 */
export interface SimulationLike {
  readonly world: World;
  readonly tuning: Tuning;
  queueCommand(command: Command): void;
  update(deltaSeconds: number): number;
  takeEvents(): SimEvent[];
  pose(shipIndex: number, alpha: number): Pose;
}

/**
 * Runs the world at a fixed 30 steps per second, however fast the screen refreshes.
 * The screen calls `update(seconds)` every frame and gets back `alpha` (0..1):
 * how far we are between the previous step and the next one.
 */
export class Simulation implements SimulationLike {
  readonly world: World;
  /** Live tuning (lil-gui). Change the fields; the next step uses them. */
  readonly tuning: Tuning = { speedScale: 1, windDrift: true };
  private previous: Pose[] = [];
  private accumulator = 0;
  private queue: Command[] = [];
  private events: SimEvent[] = [];

  constructor(world: World) {
    this.world = world;
    this.previous = this.snapshot();
  }

  /** Commands wait here and are applied at the start of the next step. */
  queueCommand(command: Command): void {
    this.queue.push(command);
  }

  /**
   * AUD-1a: a step threw an error (the LAN host catches it). Forget the waiting commands: one of them may be the cause, and the queue is
   * emptied only after all of them were applied, so the same one would stop every next step too.
   */
  recover(): void {
    this.queue = [];
    this.accumulator = 0;
  }

  /** Feed in the real time that passed. Returns alpha for drawing. */
  update(deltaSeconds: number): number {
    this.accumulator += deltaSeconds;
    let steps = 0;
    while (this.accumulator >= STEP_SECONDS && steps < MAX_STEPS_PER_UPDATE) {
      this.previous = this.snapshot();
      // M4e-3 audit: the events of the player's own commands (his grapple, LEAVE, a ransom answer) were cleared with the
      // last step's list and never reached the screen or the log. Now they are kept with the bots' events.
      if (this.tuning.speedScale === 1) delete this.world.speedScale; // AUD-1c: the helmsmen know how fast ships sail here
      else this.world.speedScale = this.tuning.speedScale;
      this.world.events = []; // (already copied below last step)
      for (const command of this.queue) applyCommand(this.world, command);
      this.queue = [];
      // The bots think after the player's commands and act through commands too; what they do joins the same list.
      for (const command of thinkBots(this.world, ISLANDS)) applyCommand(this.world, command);
      for (const command of thinkAutopilot(this.world)) applyCommand(this.world, command); // D73: your route's helmsman
      stepWorld(this.world, STEP_SECONDS, this.tuning, ISLANDS, this.world.events); // AUD-1b: the step hears what the commands did, and keeps it at the head of its list
      stepCredit(this.world); // MP-12: the damage ledger and the shares of a sinking
      stepTerms(this.world); // VB-1d: a holder who does not answer the terms is stormed
      stepSieges(this.world); // VB-2e
      stepVillages(this.world); // VIL-1: landings, treasuries, garrisons, flags seen
      stepVillageAlarm(this.world); // VIL-3: the owner's ships answer a landing
      stepPostOrders(this.world); // VIL-8: a side sends a warship to take a passage village
      stepFleet(this.world, STEP_SECONDS); // LIFE-1: Solo and LAN: nations at war, lost ships replaced
      stepCareer(this.world); // CR-0: who holds it against the free captain
      stepArena(this.world, STEP_SECONDS); // the auto-bot arena only (it reads this step's events)
      if (!this.world.arena && onTheSecond(this.world)) stepConvoys(this.world, ISLANDS); // Squadrons 3: caravans in Solo (the arena does it in stepArena)
      this.events.push(...this.world.events);
      this.accumulator -= STEP_SECONDS;
      steps += 1;
    }
    if (steps === MAX_STEPS_PER_UPDATE) this.accumulator = 0; // too far behind: drop the rest
    return this.accumulator / STEP_SECONDS;
  }

  /** Events since the last call (gun flashes, splashes), oldest first. The screen plays them. */
  takeEvents(): SimEvent[] {
    const e = this.events;
    this.events = [];
    return e;
  }

  /** The smooth drawing position of a ship, for a given alpha. */
  pose(shipIndex: number, alpha: number): Pose {
    const now = this.world.ships[shipIndex];
    const before = this.previous[shipIndex];
    if (!now) throw new Error(`No ship with index ${shipIndex}`);
    if (!before) return { x: now.x, y: now.y, headingRad: now.headingRad };
    return {
      x: lerp(before.x, now.x, alpha),
      y: lerp(before.y, now.y, alpha),
      headingRad: lerpAngle(before.headingRad, now.headingRad, alpha),
    };
  }

  private snapshot(): Pose[] {
    return this.world.ships.map((s) => ({ x: s.x, y: s.y, headingRad: s.headingRad }));
  }
}
