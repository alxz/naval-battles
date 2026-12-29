// AU2-2: what the fuzz tests share: their own dice, and the list of things that must always be true of a world.
// Fuzzing: a program sends the game random orders; after every step a test looks whether the world is still whole. `npm run fuzz`.
import { crewCap, SHIP_CLASSES } from '../src/sim/data';
import type { ShipState, World } from '../src/sim/types';

const env = (name: string, usual: string): string => process.env[name] ?? usual;
/** `npm run fuzz -- --minutes 20 --seeds 7,8` comes here through tools/fuzz.mjs. */
export const MINUTES = Number(env('FUZZ_MINUTES', '5'));
export const SEEDS = env('FUZZ_SEEDS', '1,2').split(',').map(Number);

export interface Dice {
  next(): number;
  int(below: number): number;
  yes(share?: number): boolean;
  pick<T>(list: readonly T[]): T;
}

/** Dice of the test, apart from the dice of the world (the same seed gives the same orders). */
export function dice(seed: number): Dice {
  let s = seed >>> 0 || 1;
  const next = (): number => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
  return { next, int: (below) => Math.floor(next() * below), yes: (share = 0.5) => next() < share, pick: (list) => list[Math.floor(next() * list.length)]! };
}

/** What went wrong, each kind once, with the place where it was seen first. */
export class Troubles {
  readonly found = new Map<string, { times: number; first: string }>();

  note(what: string, where: () => string): void {
    const old = this.found.get(what);
    if (old) old.times++;
    else this.found.set(what, { times: 1, first: where() });
  }

  /** For `expect(...).toBe('')`: readable, with the last orders before the trouble. */
  text(): string {
    return [...this.found].map(([what, t]) => `${what} (${t.times} times), first at ${t.first}`).join('\n');
  }
}

/** Numbers that are not finite, by their path. JSON turns them into null, so a save or a LAN page would lose them. */
function badNumbers(o: unknown, path = '', out: string[] = [], depth = 0): string[] {
  if (typeof o === 'number') {
    if (!Number.isFinite(o)) out.push(path);
  } else if (o && typeof o === 'object' && depth < 12) for (const [k, v] of Object.entries(o)) badNumbers(v, `${path}.${k}`, out, depth + 1);
  return out;
}
/** Two notes of a bot that mean "not yet" by Infinity and are read as such after a load. */
const MAY_BE_ENDLESS = /chaseStartDistance|replanSeconds/;

function shipTroubles(s: ShipState): string[] {
  const p = SHIP_CLASSES[s.shipClass];
  if (!p) return [`no such class ${s.shipClass}`];
  const rules: readonly [string, boolean][] = [
    ['afloat without a hull', !s.sunk && s.hull <= 0],
    ['more hull than she has', s.hull > p.hullPoints + 1e-6],
    ['less than no crew', (s.crew ?? 0) < 0],
    ['more crew than she holds', (s.crew ?? 0) > crewCap(s.shipClass) + 1],
    ['sails out of range', s.sails !== undefined && (s.sails < 0 || s.sails > p.sailPoints + 1e-6)],
    ['less than no gold', (s.gold ?? 0) < 0],
    ['a part of a coin', Math.abs((s.gold ?? 0) - Math.round(s.gold ?? 0)) > 1e-6],
    ['cargo out of range', (s.cargo ?? 0) < -1e-9 || (s.cargo ?? 0) > 1 + 1e-9],
    ['a name out of range', Object.values(s.repute?.points ?? {}).some((v) => v < -10 || v > 10)],
    ['less than no boarding stock', (s.boardItems ?? 0) < 0 || (s.boardRopes ?? 0) < 0],
  ];
  return rules.filter(([, broken]) => broken).map(([what]) => what);
}

const twice = (ids: readonly number[]): boolean => new Set(ids).size < ids.length;

/** Everything that must be true after every step. An empty list: the world is whole. */
export function troublesOf(w: World): string[] {
  const out = badNumbers(w).filter((path) => !MAY_BE_ENDLESS.test(path)).map((path) => `not a number: ${path.replace(/\d+/g, 'N')}`);
  for (const s of w.ships) out.push(...shipTroubles(s));
  if (twice(w.ships.map((s) => s.id))) out.push('two ships with one number');
  if ((w.economy?.ports ?? []).some((m) => m.treasury < -1e-6)) out.push('a port with less than no gold');
  for (const v of w.villages ?? []) {
    if (v.men < 0 || v.men > v.room || !Number.isInteger(v.men)) out.push('men of a village out of range');
    if (v.treasury < 0) out.push('a village with less than no gold');
  }
  if (twice((w.boardings ?? []).flatMap((b) => [b.attackerId, b.defenderId]))) out.push('a ship in two boardings');
  if (twice((w.landings ?? []).map((l) => l.shipId))) out.push('a ship in two landings');
  if (twice((w.contracts ?? []).map((c) => c.shipId))) out.push('a captain with two jobs');
  for (const m of w.career?.squad ?? []) {
    // CR-4a
    const s = w.ships.find((q) => q.id === m.shipId);
    if (!s || s.sunk || s.prizeOf || !w.bots.some((b) => b.shipId === m.shipId)) out.push('a companion who is none');
    else if (s.team !== 0 && w.tick % 30 > 3) out.push('a companion in a strange team');
  }
  return [...new Set(out)];
}

/** The first differences between two JSON things (the order of the keys does not count). */
export function differences(a: unknown, b: unknown, path = '', out: string[] = [], slack = 0): string[] {
  if (out.length >= 6) return out;
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) {
    if (typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= slack) return out;
    if (a !== b) out.push(`${path}: ${String(a)} | ${String(b)}`);
    return out;
  }
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) differences(x[k], y[k], `${path}.${k}`, out, slack);
  return out;
}

export const copy = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

/** Puts a captain somewhere interesting, as a tester would; a full purse and men enough, but never more than the ship holds. */
export function setDown(ship: ShipState, at: { x: number; y: number }, d: Dice): void {
  Object.assign(ship, { x: at.x, y: at.y, speed: 0, sailLevel: 0 });
  delete ship.offender;
  if (d.yes(0.7)) {
    ship.gold = 500 + d.int(4000);
    ship.crew = Math.max(ship.crew ?? 0, Math.min(55, crewCap(ship.shipClass)));
  }
  if (d.yes()) ship.hull = Math.max(ship.hull, Math.min(100, SHIP_CLASSES[ship.shipClass]!.hullPoints));
}
