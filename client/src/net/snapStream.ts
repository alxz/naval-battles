// MOB-5: the snapshots of ONE player. Before, everybody got the same text. Now each line has its own chain of patches, so a slow phone gets fewer of
// them without slowing the others, and the ships far from a captain (he does not see them, only the chart moves) go twice a second, not thirty times.
// A chain: a whole world first, then patches (net/delta.ts), each laid on the snapshot before it.
import { NET } from '../sim/data';
import { STEP_SECONDS } from '../sim/step';
import type { SimEvent } from '../sim/types';
import { makePatch } from './delta';
import { LINE } from './lineWatch';

/** The world of one step as it goes out: slim, rounded, the fog apart. Made once for all players. */
export interface Frame {
  tick: number;
  base: Record<string, unknown>;
  fog: unknown;
}

interface Item {
  id?: number;
  shipId?: number;
  x?: number;
  y?: number;
  sunk?: boolean;
}

const MAX_EVENTS = 3000;

export class SnapStream {
  private base: Record<string, unknown> | null = null;
  private tick = -1;
  private wholeTick = 0;
  private fogTick = 0;
  private events: SimEvent[] = [];
  private toldEvery: number;
  private readonly shipId: number | null;

  /** `shipId`: the captain's ship (null: a watcher, who sees everything); `every`: what the welcome said about the gap. */
  constructor(shipId: number | null, every: number) {
    this.shipId = shipId;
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
    const base = this.base === null || whole ? frame.base : this.thin(frame, this.base, every);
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

  /** The new world, but a far ship (and what her bot does) stays as it was sent last, except when her turn comes. */
  private thin(frame: Frame, old: Record<string, unknown>, every: number): Record<string, unknown> {
    const ships = frame.base.ships as Item[] | undefined;
    const me = this.shipId === null ? undefined : ships?.find((s) => s.id === this.shipId);
    if (!ships || !me || me.sunk) return frame.base; // (a sunk captain watches the others)
    const turns = Math.max(1, Math.round(LINE.farEverySteps / every));
    const now = Math.floor(frame.tick / every);
    const captains = new Set(((frame.base.captains as Item[] | undefined) ?? []).map((c) => c.shipId));
    const before = new Map(((old.ships as Item[] | undefined) ?? []).map((s) => [s.id, s]));
    const waits = new Set<number>();
    const thinShips = ships.map((s) => {
      const was = before.get(s.id);
      const id = s.id ?? 0;
      if (!was || captains.has(id) || (now + id) % turns === 0 || was.sunk !== s.sunk) return s;
      if (Math.hypot((s.x ?? 0) - (me.x ?? 0), (s.y ?? 0) - (me.y ?? 0)) <= LINE.nearM) return s;
      waits.add(id);
      return was;
    });
    const oldBots = new Map(((old.bots as Item[] | undefined) ?? []).map((b) => [b.shipId, b]));
    const bots = (frame.base.bots as Item[] | undefined)?.map((b) => (waits.has(b.shipId ?? 0) ? (oldBots.get(b.shipId) ?? b) : b));
    return { ...frame.base, ships: thinShips, ...(bots ? { bots } : {}) };
  }
}
