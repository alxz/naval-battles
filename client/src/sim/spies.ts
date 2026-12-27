// VB-2f: people instead of guns. A man of yours inside the village who whispers their style before each round (your spy, or an informer
// hired in a tavern); the captain on the walls who buys him, so that he lies; men of straw on the weakest road; villagers who rise
// against those who took their village. What the attacker may know of it goes through sim/villageBelief.ts, for people and computers alike.
// Commands: villageDeed (spy, revolt), villageTrick (dummies), villageCounter. Numbers: data/assault.json `spies`.
import { ASSAULT } from './assault';
import { goldOf } from './boarding';
import { dayNumber } from './daylight';
import { nextRandom } from './random';
import { hashUnit } from './renegade';
import { attackAt, bonfireAt, defenderNow, guardSeen, isNight } from './villageAssault';
import type { Assault, AssaultParams, Landing, ShipState, Village, WaveStyle, World } from './types';

const STYLES: readonly WaveStyle[] = ['rush', 'volley', 'hold'];

/** What the man inside whispers of the style they have chosen: mostly the truth; when he was bought, never. */
export function whisperOf(style: WaveStyle, turned: boolean, roll: () => number, p: AssaultParams = ASSAULT): WaveStyle {
  const honest = roll() < p.spies.truth;
  const other = STYLES.filter((s) => s !== style)[roll() < 0.5 ? 0 : 1]!;
  return honest && !turned ? style : other;
}

/** Before a round: he listens at the door. A captain on the walls has not ordered yet: then he hears nothing till the order is given. */
export function listen(world: World, l: Landing, v: Village, s: Assault, p: AssaultParams = ASSAULT): void {
  delete s.whisper;
  const style = defenderNow(world, l, v) ? s.dOrder : s.nextD;
  if (!l.deeds?.insider || !style) return;
  s.whisper = whisperOf(style, !!l.deeds.turned, () => nextRandom(world), p);
}

/** The men of straw as they stand before the fight (null: none): on the weakest road that can be seen from the beach. */
export function strawAt(world: World, l: Landing, v: Village, p: AssaultParams = ASSAULT): { road: number; men: number } | null {
  if (l.trick !== undefined || l.defender !== undefined) {
    if (l.trick !== 'dummies') return null;
  } else if (hashUnit(v.id, dayNumber(world), 31) >= p.spies.strawHabit) return null;
  const men = Math.max(p.spies.strawLeast, Math.round(v.men * p.spies.strawShare));
  let road = -1;
  let fewest = Infinity;
  guardSeen({ ...(l.posts ? { posts: l.posts } : {}) }, v, false, bonfireAt(world, l, v, p)).forEach((n, i) => {
    if (n === null || n <= 0 || n >= fewest) return; // (hidden, or a cliff: nobody would see them, or believe them)
    road = i;
    fewest = n;
  });
  return road < 0 || v.men <= 0 ? null : { road, men };
}

/** The men of straw the attacker takes for men: an informer has told him. */
export function strawSeen(world: World, l: Landing, v: Village, p: AssaultParams = ASSAULT): { road: number; men: number } | null {
  if (l.deeds?.informer) return null;
  if (l.assault) return l.assault.round === 0 ? (l.assault.straw ?? null) : null;
  return strawAt(world, l, v, p);
}

/** May the villagers be called to rise? Only against those who took the village by force, or when hunger has taken their patience. */
export const mayRevolt = (l: Pick<Landing, 'siege'>, v: Pick<Village, 'owner' | 'held'>, p: AssaultParams = ASSAULT): boolean => v.owner !== 'locals' && (!!v.held || (l.siege?.worn ?? 0) >= p.spies.revoltWorn);

/** The chance that they do. */
export function revoltChance(world: World, l: Landing, v: Village, p: AssaultParams = ASSAULT): number {
  const d = p.deeds.revolt;
  const hunger = p.spies.revoltHungry * Math.min(1, (l.siege?.worn ?? 0) / p.siege.wornMost);
  const c = (isNight(world) ? d.night : d.day) + hunger + (l.deeds?.informer ? p.spies.informer : 0);
  return Math.min(p.spies.most, c) * (defenderNow(world, l, v) ? p.spies.walls : 1);
}

/** The informer whom this ship hired for this village (sim/tavern.ts), if there is one. */
export const hiredFor = (world: World, shipId: number, villageId: number): boolean => !!world.tavern?.rumours.some((r) => r.kind === 'informer' && r.shipId === shipId && r.villageId === villageId);

/** The command `villageCounter`: the captain on the walls pays people who watch for spies, once a landing: a man inside is bought, now or as soon as he comes. */
export function watchSpies(world: World, ship: ShipState, villageId: number, p: AssaultParams = ASSAULT): boolean {
  const v = world.villages?.find((x) => x.id === villageId);
  const l = v && attackAt(world, v);
  const purse = goldOf(world, ship);
  if (!v || !l || l.assault || l.counter || defenderNow(world, l, v)?.id !== ship.id || purse < p.spies.counterGold) return false;
  ship.gold = purse - p.spies.counterGold;
  l.counter = true;
  const found = !!l.deeds?.insider;
  if (found) l.deeds!.turned = true;
  world.events.push({ type: 'villageCounter', shipId: ship.id, villageId: v.id, found });
  return true;
}
