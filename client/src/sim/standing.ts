// REP-1 (docs/rep-myths-plan): what each side thinks of a captain, a number from -10 to +10 for every one of the five sides (England, Spain,
// France, the Dutch guild, the Brotherhood of pirates). It belongs to the man: it is written on his ship (`ShipState.repute`), goes over with him
// to a prize (sim/prize.ts) and stays when a ship is lost. No number = 0, a stranger.
//   - it grows with jobs done and falls with jobs dropped; an attack that a side hears of costs 5 (sim/career.ts);
//   - prices, the pay of jobs, letters and pardons follow from its level (data/standing.json); sim/relations.ts puts the prices together;
//   - a dropped job shuts that house for a game day; three in a row make a cheat.
// Bots have none. Not to be mixed up with `reputation()` of sim/career.ts (one word that follows from who is his enemy), nor with the flag.
// Pure: no Phaser, no Math.random.
import { isEasy } from './easy';
import { STEPS_PER_SECOND } from './time';
import standingJson from '../data/standing.json';
import type { ReputeWhy, ShipState, World } from './types';

export type StandingParams = typeof standingJson;
export const STANDING: StandingParams = standingJson;
export type StandingKey = 'hero' | 'friend' | 'stranger' | 'bad' | 'cheat';
export type StandingLevel = StandingParams['levels'][number];

type Known = Pick<ShipState, 'repute'>;

/** The number: 0 for a side that knows nothing of him. */
export function standingOf(ship: Known, side: string | undefined): number {
  return side === undefined ? 0 : (ship.repute?.points[side] ?? 0);
}

/** The level a number belongs to (the table goes from the best to the worst). */
export function levelAt(points: number, p: StandingParams = STANDING): StandingLevel {
  return p.levels.find((l) => points >= l.from) ?? p.levels[p.levels.length - 1]!;
}

export const levelWith = (ship: Known, side: string | undefined): StandingLevel => levelAt(standingOf(ship, side));
export const standingKey = (ship: Known, side: string | undefined): StandingKey => levelWith(ship, side).key as StandingKey;

/** The least number that still has this level. */
export const floorOf = (key: StandingKey, p: StandingParams = STANDING): number => p.levels.find((l) => l.key === key)!.from;
/** The most number of the level under it: a man with it is a cheat. */
export const cheatAt = (p: StandingParams = STANDING): number => floorOf('bad', p) - 1;

/**
 * The price for him: `base` (how the port sees his flag) times what it thinks of him, times what he haggles off. A bad name never makes it
 * dearer than an enemy pays, and all the discounts together never cheaper than the floor.
 */
export function priceWith(base: number, ship: Known, side: string | undefined, haggle = 1, p: StandingParams = STANDING): number {
  const k = levelWith(ship, side).price;
  const asked = k > 1 ? Math.min(Math.max(base, p.priceCeil), base * k) : base * k;
  return Math.max(Math.min(base, p.priceFloor), asked * haggle);
}

/** What this side adds to the pay of a job for him. */
export const jobBonus = (ship: Known, side: string | undefined, pay: number): number => Math.round(pay * levelWith(ship, side).jobBonus);

/** Change the number, remember the words, tell the captain. */
export function addStanding(world: World, ship: ShipState, side: string | undefined, by: number, why: ReputeWhy, p: StandingParams = STANDING): void {
  if (side === undefined || by === 0) return;
  const before = standingOf(ship, side);
  const now = Math.max(p.least, Math.min(p.most, before + by));
  const old = ship.repute;
  ship.repute = { ...old, points: { ...old?.points, [side]: now }, words: [{ side, by: now - before, why }, ...(old?.words ?? [])].slice(0, p.wordsKept) };
  if (now !== before) world.events.push({ type: 'repute', shipId: ship.id, side, by: now - before, now, why });
}

/** Up to `least` when he stands lower (peace was made). */
export function raiseTo(world: World, ship: ShipState, side: string, least: number, why: ReputeWhy): void {
  addStanding(world, ship, side, Math.max(0, least - standingOf(ship, side)), why);
}

// --- a house that gives him no work -------------------------------------------------------------------------------------------------

/** The key of a house: the board of a port, or a governor's (an agent's) house in it. */
export const houseKey = (port: number, payer?: string): string => `${payer ?? 'port'}:${port}`;

/** Seconds until this house gives him work again (0: now). */
export function shutFor(world: Pick<World, 'tick'>, ship: Known, house: string): number {
  return Math.max(0, Math.ceil(((ship.repute?.shut?.[house] ?? 0) - world.tick) / STEPS_PER_SECOND));
}

export type NoWork = 'cheat' | 'shut';

/** Why the board of a port, or a governor, has no work for him; null: it has. `house`: `houseKey`. */
export function noWork(world: Pick<World, 'tick'>, ship: Known, side: string | undefined, house: string): NoWork | null {
  if (standingKey(ship, side) === 'cheat') return 'cheat';
  return shutFor(world, ship, house) > 0 ? 'shut' : null;
}

/** He did what he said: the drops in a row are forgotten. */
export function keptWord(world: World, ship: ShipState, side: string | undefined, by: number, why: ReputeWhy): void {
  if (side === undefined) return;
  if (ship.repute?.drops?.[side]) ship.repute = { ...ship.repute, drops: { ...ship.repute.drops, [side]: 0 } };
  addStanding(world, ship, side, by, why);
}

/** What the next dropped job costs him with this side: the number, and whether it makes him a cheat. */
export function dropPrice(ship: Known, side: string | undefined, theft: boolean, p: StandingParams = STANDING): { by: number; cheat: boolean } {
  const before = standingOf(ship, side);
  const n = (side === undefined ? 0 : (ship.repute?.drops?.[side] ?? 0)) + 1;
  const plain = (n === 1 ? p.deeds.drop : p.deeds.dropAgain) + (theft ? p.deeds.theft : 0);
  const cheat = n >= p.dropsToCheat;
  const now = Math.max(p.least, cheat ? Math.min(before + plain, cheatAt(p)) : before + plain);
  return { by: now - before, cheat };
}

/** He dropped a job: the number falls, the house is shut for a day. */
export function brokeWord(world: World, ship: ShipState, side: string | undefined, house: string, theft: boolean, p: StandingParams = STANDING): void {
  if (side === undefined || isEasy(world, ship.id)) return; // EASY-1
  const price = dropPrice(ship, side, theft, p);
  const n = (ship.repute?.drops?.[side] ?? 0) + 1;
  const shut = Object.fromEntries(Object.entries(ship.repute?.shut ?? {}).filter(([, until]) => until > world.tick));
  shut[house] = world.tick + p.closedSeconds * STEPS_PER_SECOND;
  ship.repute = { points: {}, ...ship.repute, shut, drops: { ...ship.repute?.drops, [side]: price.cheat ? 0 : n } };
  addStanding(world, ship, side, price.by, price.cheat ? 'cheat' : theft ? 'theft' : 'dropped', p);
}
