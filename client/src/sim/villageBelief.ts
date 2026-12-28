// AI-1: what an attacker knows of a village and its fight, taken out of the world in ONE place. The captain's screen shows these
// numbers and the brain of a bot or of the bosun thinks with them: a computer knows no more than a person in its place.
import { ASSAULT } from './assault';
import type { Belief } from './assaultBrain';
import { boardStock } from './boarding';
import { hashUnit } from './renegade';
import { reliefFor } from './siege';
import { strawSeen } from './spies';
import { landOf } from './villageLand';
import { broadsideAt, gateGun, bonfireAt, defenderNow, guardSeen, holderOf, isAwake, isNight, kindOf, smokeNow, spiritOf, stealthAt } from './villageAssault';
import { VILLAGES, gunsWorking, landingOf, menToLand, sideKey } from './villages';
import type { Assault, AssaultKind, Landing, ShipState, Village, VillageParams, World } from './types';

/** So big a part of the guard stands at a forest, for one who cannot see it. */
export const GUESS_SENTRIES = 0.2;

/** The defenders on the three roads and the square as the attacker sees them: about 15% off; null where the land hides them; exact for a spy before the fight. */
export function defendersSeen(l: Landing, v: Village, fireAt = -1, straw: { road: number; men: number } | null = null): (number | null)[] {
  const all = menSeen(l, v, fireAt);
  return straw ? all.map((n, i) => (i === straw.road && n !== null ? n + straw.men : n)) : all; // VB-2f: from the beach straw looks like men
}

function menSeen(l: Landing, v: Village, fireAt: number): (number | null)[] {
  const s = l.assault;
  const sides = landOf(v).sides;
  const spied = !!l.deeds?.spied;
  const guess = (n: number, i: number): number => (n <= 0 ? 0 : Math.max(1, Math.round(n * (0.85 + 0.3 * hashUnit(s?.defStart ?? 0, v.id * 8 + i, s?.round ?? 0)))));
  if (!s) return [...guardSeen(l, v, spied, fireAt).map((n, i) => (n === null || spied ? n : guess(n, i))), 0];
  // VB-2b: before the first shots nobody sees who waits in the bushes, and who listens at the forest till your men come out of it.
  const hidden = (i: number): boolean => !spied && s.phase === 'roads' && ((sides[i] === 'bush' && s.round === 0 && s.fireAt !== i) || (sides[i] === 'forest' && s.fireAt !== i && s.roads[i]!.a === 0 && s.roads[i]!.d > 0));
  return [...s.roads.map((r) => r.d), s.square.d].map((n, i) => (i < 3 && hidden(i) ? null : guess(n, i)));
}

/** What one of their men is worth, by the look of the place and the flag that was seen. */
export function worthSeen(kind: AssaultKind, shown: string, p: VillageParams = VILLAGES): number {
  const w = kind === 'hamlet' ? p.strength.locals : kind === 'garrison' ? p.strength.navy : shown === 'pirates' || shown === 'none' ? p.strength.pirates : p.strength.held;
  return w * p.defenderBonus;
}

/** The battle without the defenders' secrets: the attacker's own men, and of theirs only what all can see. */
function publicFight(s: Assault, estimate: number): Assault {
  const { nextD: _n, dOrder: _d, waiting: _w, asked: _a, rec: _r, arms: _arms, ambush: _b, ...open } = structuredClone(s);
  return { ...open, away: 0, defStart: estimate + s.lostD, square: { a: s.square.a, d: 0 }, roads: open.roads.map((r) => ({ ...r, d: 0, dStart: 0 })) };
}

/** The belief of this ship's captain about the village where his boats lie (null: no boats ashore). */
export function beliefOf(world: World, ship: ShipState, p: VillageParams = VILLAGES): Belief | null {
  if (world.told) return world.told.belief ?? null; // NET-1: the page of a LAN captain does not hold the secrets this is made of
  const l = landingOf(world, ship.id);
  const v = l && world.villages?.find((x) => x.id === l.villageId);
  if (!l || !v) return null;
  const key = sideKey(world, ship);
  const holder = holderOf(world, v, ship.id);
  const s = l.assault;
  const kind = s?.kind ?? kindOf(v, new Set(holder ? [key, v.owner] : [key]));
  const fireAt = s ? (s.fireAt ?? -1) : bonfireAt(world, l, v);
  const straw = strawSeen(world, l, v);
  const seen = defendersSeen(l, v, fireAt, straw);
  const spied = !!l.deeds?.spied && !s;
  const men = spied ? seen.reduce<number>((n, x) => n + (x ?? 0), 0) : l.estimate + (straw?.men ?? 0);
  return {
    kind,
    sides: [...landOf(v).sides],
    men,
    error: spied ? 0 : p.estimateError,
    seen: seen.slice(0, 3),
    worth: worthSeen(kind, l.shown, p),
    skillA: ship.battleSkill ?? 0,
    skillD: p.defenderSkill,
    surprise: isNight(world) && !isAwake(l),
    gateOpen: !!l.deeds?.gateOpen,
    stealth: stealthAt(world, v, isAwake(l)),
    fireAt,
    smoke: s ? null : smokeNow(world, v),
    trap: !spied && !s?.round,
    dSpirit: spiritOf(l, kind),
    relief: s ? null : (l.siege?.relief ?? reliefFor(world, l, v)),
    broadside: s ? 0 : broadsideAt(ship, v, p),
    gateGun: s ? !!s.grape : gateGun(world, l, v, kind, p),
    guns: s ? 0 : gunsWorking(v, world.tick, p),
    items: Math.min(boardStock(ship).items, p.maxItems),
    can: menToLand(ship, p),
    spirit: s?.aSpirit ?? ASSAULT.attackerSpirit + ((ship.veterancy ?? 0) > 0.2 ? ASSAULT.veteranSpirit : 0),
    cry: s && defenderNow(world, l, v) === undefined ? s.cry : null,
    insider: !!l.deeds?.insider && (s?.misheard ?? 0) < ASSAULT.spies.doubt,
    whisper: (s?.misheard ?? 0) < ASSAULT.spies.doubt ? (s?.whisper ?? null) : null,
    revolt: !s && !!l.deeds?.revolt,
    ...(s ? { fight: publicFight(s, l.estimate) } : {}),
  };
}

/** The guard at the forest: seen by a spy, else a guess (for the chance shown on the button). */
export const sentriesSeen = (b: Pick<Belief, 'sides' | 'seen' | 'men'>): number => b.seen[b.sides.indexOf('forest')] ?? Math.round(b.men * GUESS_SENTRIES);
