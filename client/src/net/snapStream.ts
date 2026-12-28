// MOB-5: the snapshots of ONE player. Before, everybody got the same text. Now each line has its own chain of patches, so a slow phone gets fewer of
// them without slowing the others. NET-1: and the world in it is his own: what his ship sees (net/captainView.ts makes it, the stream only packs it).
// A chain: a whole world first, then patches (net/delta.ts), each laid on the snapshot before it.
import { NET } from '../sim/data';
import { STEP_SECONDS } from '../sim/time';
import type { SimEvent } from '../sim/types';
import { makePatch } from './delta';
import { LINE } from './lineWatch';

/** The world of one step as it goes out to this player: slim, rounded, the fog apart. */
export interface Frame {
  tick: number;
  base: Record<string, unknown>;
  fog: unknown;
}

const MAX_EVENTS = 3000;

export class SnapStream {
  private base: Record<string, unknown> | null = null;
  private tick = -1;
  private wholeTick = 0;
  private fogTick = 0;
  private events: SimEvent[] = [];
  private toldEvery: number;

  /** `every`: what the welcome said about the gap. */
  constructor(every: number) {
    this.toldEvery = every;
  }

  /** The tick of the newest snapshot sent (-1: none). */
  get sentTick(): number {
    return this.tick;
  }

  tell(events: readonly SimEvent[]): void {
    if (events.length > 0) this.events.push(...events);
    if (this.events.length > MAX_EVENTS) this.events.splice(0, this.events.length - MAX_EVENTS); // a line that stands still
  }

  /** The next snapshot is a whole world (the page missed a patch). */
  needWhole(): void {
    this.base = null;
  }

  /** The text for the wire and whether it is a whole world. */
  next(frame: Frame, every: number): { text: string; whole: boolean } {
    const events = this.events;
    this.events = [];
    const gap = every !== this.toldEvery ? { gap: every } : {};
    this.toldEvery = every;
    const seconds = (from: number): number => (frame.tick - from) * STEP_SECONDS;
    const whole = this.base === null || seconds(this.wholeTick) >= NET.keyEverySeconds;
    const { base } = frame;
    const withFog = whole || seconds(this.fogTick) >= LINE.fogEverySeconds;
    const fog = withFog && frame.fog !== undefined ? { fog: frame.fog } : {};
    const text = whole
      ? JSON.stringify({ t: 'snap', tick: frame.tick, ...gap, world: { ...base, ...fog }, events })
      : JSON.stringify({ t: 'snap', tick: frame.tick, from: this.tick, ...gap, delta: makePatch(this.base, base) ?? {}, ...fog, events });
    if (whole) this.wholeTick = frame.tick;
    if (withFog) this.fogTick = frame.tick;
    this.base = base;
    this.tick = frame.tick;
    return { text, whole };
  }
}
