// VB-2e: time as a weapon. Two things live here:
//   the relief: men of a neighbour village of the same holder, or of his ship close by, who run to help while a storm is on. They are
//     real men: they leave their village or ship at the first shot and go home when they come too late.
//   the siege: instead of storming, the boats' crew stands round the village. Every watch (some seconds) the food shrinks and the courage
//     sinks; when the food is gone men slip away, and one day a white flag goes up. Against it work the clock (the alarm calls the
//     holder's ships, a relief comes in), a sortie, the guns of the village, and the chest that melts away.
// Commands: villageSiege, villageBlock, villageSortie (sim/commands.ts). Numbers: data/assault.json `relief`, `siege`.
import { STEPS_PER_SECOND } from './time';
import { ASSAULT, fight, meetRelief } from './assault';
import { humanIds, isHuman } from './captains';
import { crewOf } from './condition';
import { nextRandom } from './random';
import { isBurnt, landOf } from './villageLand';
import { battleAt, defenderNow, holderOf, isNight, keysOf, kindOf, takeVillage } from './villageAssault';
import { VILLAGES, defenderWorth, landingOf, learn, menToLand, sideKey } from './villages';
import type { AssaultParams, Landing, ReliefForce, ShipState, SiegeNews, Village, VillageParams, World } from './types';

/** Who could run to help this village now: his ship close by, else the nearest neighbour with men to spare. null: nobody, or they have come already. */
export function reliefFor(world: World, l: Pick<Landing, 'helped' | 'shipId'>, v: Village, p: AssaultParams = ASSAULT, vp: VillageParams = VILLAGES): ReliefForce | null {
  const r = p.relief;
  if (l.helped || v.owner === 'locals') return null;
  const people = new Set(humanIds(world));
  let best: ReliefForce | null = null;
  let bestD = r.shipM;
  for (const s of world.ships) {
    if (s.sunk || s.struck || s.prizeOf || s.id === l.shipId || people.has(s.id) || sideKey(world, s) !== v.owner || landingOf(world, s.id)) continue; // (a person decides for himself)
    const d = Math.hypot(s.x - v.pierX, s.y - v.pierY);
    const men = Math.min(r.most, menToLand(s, vp));
    if (d > bestD || men < r.least) continue;
    best = { from: 'ship', id: s.id, men, rounds: r.shipRounds };
    bestD = d;
  }
  if (best) return best;
  bestD = r.villageM;
  for (const n of world.villages ?? []) {
    if (n === v || n.owner !== v.owner || (n.captain !== undefined && n.captain !== v.captain)) continue; // (nobody strips the village of another captain)
    if (world.landings?.some((o) => o.villageId === n.id && world.ships.some((s) => s.id === o.shipId && sideKey(world, s) !== n.owner))) continue; // they have guests of their own
    const d = Math.hypot(n.x - v.x, n.y - v.y);
    const men = Math.min(r.most, Math.floor(n.men * r.share), n.men - r.keep);
    if (d > bestD || men < r.least) continue;
    best = { from: 'village', id: n.id, men, rounds: d <= r.nearM ? r.nearRounds : r.farRounds };
    bestD = d;
  }
  return best;
}

/** They leave (sign -1) or are back home (+1). */
export function moveRelief(world: World, f: Pick<ReliefForce, 'from' | 'id'>, men: number, sign: 1 | -1): void {
  if (men <= 0) return;
  if (f.from === 'ship') {
    const s = world.ships.find((x) => x.id === f.id);
    if (s && !s.sunk) s.crew = Math.max(0, crewOf(s) + sign * men);
    return;
  }
  const v = world.villages?.find((x) => x.id === f.id);
  if (v) v.men = Math.max(0, Math.min(v.room, v.men + sign * men));
}

/** The watches this village can eat: its stores, and each of the riches that still stands. */
export function foodOf(world: World, v: Village, p: AssaultParams = ASSAULT): number {
  const riches = landOf(v).riches.filter((x) => x !== 'field' || !isBurnt(v, world.tick));
  return p.siege.base + p.siege.perRich * riches.length;
}

/** Men enough to stand round the place? By the guess of its garrison. */
export const canRing = (men: number, estimate: number, p: AssaultParams = ASSAULT): boolean => men >= Math.max(p.siege.leastMen, Math.ceil(estimate * p.siege.leastShare));

/** Why this ship may not begin a siege now, or null. */
export function siegeProblem(world: World, ship: ShipState, p: AssaultParams = ASSAULT): string | null {
  const l = landingOf(world, ship.id);
  const v = l && world.villages?.find((x) => x.id === l.villageId);
  if (!l || !v || l.assault || l.siege || v.owner === sideKey(world, ship)) return 'no village to besiege';
  if (battleAt(world, v.id, ship.id) !== undefined || world.landings?.some((o) => o !== l && o.villageId === v.id && o.siege)) return 'another ship is here';
  if (v.men <= 0) return 'nobody is there';
  return canRing(menToLand(ship), l.estimate, p) ? null : 'too few men to surround it';
}

function tell(world: World, l: Landing, v: Village, news: Omit<SiegeNews, 'men' | 'food'>): void {
  world.events.push({ type: 'villageSiege', shipId: l.shipId, villageId: v.id, news: { ...news, men: v.men, food: Math.max(0, l.siege?.food ?? 0) } });
}

/** The command `villageSiege`: stand round the village (on), or give it up and be back before it as you came (off: what they suffered stays). */
export function besiege(world: World, ship: ShipState, on: boolean, p: AssaultParams = ASSAULT): boolean {
  const l = landingOf(world, ship.id);
  const v = l && world.villages?.find((x) => x.id === l.villageId);
  if (!l || !v) return false;
  if (!on) {
    if (!l.siege?.on || l.assault) return false;
    stopSiege(world, l);
    tell(world, l, v, { what: 'over' });
    l.untilTick = world.tick + Math.round((isHuman(world, ship.id) ? VILLAGES.ownWindowSeconds : VILLAGES.decideSeconds) * STEPS_PER_SECOND);
    return true;
  }
  if (siegeProblem(world, ship, p) !== null) return false;
  const food = foodOf(world, v, p);
  const help = reliefFor(world, l, v, p);
  l.siege = { on: true, watches: 0, nextTick: world.tick + p.siege.watchSeconds * STEPS_PER_SECOND, food, foodStart: food, worn: 0, fled: 0, sorties: 0 };
  if (help) {
    l.siege.relief = { ...help, rounds: help.rounds + p.siege.reliefLater };
    moveRelief(world, help, help.men, -1);
  }
  l.helped = true; // whoever can come is on the way now
  l.untilTick = l.siege.nextTick + 600;
  tell(world, l, v, { what: 'begun' });
  return true;
}

/** The ring is opened: a relief still on the road goes home. */
export function stopSiege(world: World, l: Landing): void {
  const g = l.siege;
  if (!g) return;
  if (g.relief) moveRelief(world, g.relief, g.relief.men, 1);
  delete g.relief;
  delete g.block;
  g.on = false;
}

/** The command `villageBlock` in a siege: a party lies in wait on the road for the relief (the ring is thinner meanwhile). */
export function blockRoad(world: World, ship: ShipState, on: boolean): boolean {
  const l = landingOf(world, ship.id);
  const g = l?.siege;
  if (!l || !g?.on || !g.relief) return false;
  if (on) g.block = blockersOf(menToLand(ship), g.relief.men);
  else delete g.block;
  return true;
}

/** How many go to block the road: as many as come, but no more than a third of all. */
export const blockersOf = (ashore: number, coming: number, p: AssaultParams = ASSAULT): number => Math.min(coming, Math.floor(ashore * p.relief.blockShare));

/** The command `villageSortie`: the captain on the walls opens the gate for a blow at the ring. */
export function sortieBy(world: World, ship: ShipState, villageId: number, p: AssaultParams = ASSAULT): boolean {
  const v = world.villages?.find((x) => x.id === villageId);
  const l = v && world.landings?.find((x) => x.villageId === v.id && x.siege?.on && !x.assault);
  if (!v || !l || defenderNow(world, l, v)?.id !== ship.id || sortieWait(l) > 0) return false;
  return sortie(world, l, v, p);
}

/** Watches till they can try again. */
export const sortieWait = (l: Pick<Landing, 'siege'>, p: AssaultParams = ASSAULT): number => (l.siege?.sortieAt === undefined ? 0 : Math.max(0, l.siege.sortieAt + p.siege.sortieRest - l.siege.watches));

function sortie(world: World, l: Landing, v: Village, p: AssaultParams, vp: VillageParams = VILLAGES): boolean {
  const ship = world.ships.find((s) => s.id === l.shipId);
  const g = l.siege;
  const men = Math.floor(v.men * p.siege.sortieShare);
  if (!ship || !g || men < p.siege.sortieLeast) return false;
  const ring = Math.max(1, Math.round((menToLand(ship, vp) - (g.block ?? 0)) * p.siege.picket)); // so many of the ring are near enough
  const defence = defenderWorth(v, keysOf(world), vp) * p.siege.sortieFactor;
  const lost = fight({ a: ring, d: men, width: p.widthSide, styleA: 'hold', styleD: 'hold', spiritA: p.attackerSpirit, spiritD: Math.max(20, p.kinds[kindOf(v, keysOf(world))].spirit - g.worn), skillA: ship.battleSkill ?? 0, skillD: vp.defenderSkill, defence }, () => nextRandom(world), p);
  const lostA = Math.min(ring, Math.round(lost.lostA));
  const lostD = Math.min(men, Math.round(lost.lostD));
  ship.crew = Math.max(0, crewOf(ship) - lostA);
  v.men = Math.max(0, v.men - lostD);
  const good = lost.lostA / ring > lost.lostD / men;
  if (good) {
    g.food += p.siege.sortieFood; // a few sacks from the boats of the besiegers
    g.worn = Math.max(0, g.worn - p.siege.sortieSpirit);
  } else g.worn = Math.min(p.siege.wornMost, g.worn + p.siege.sortieSpirit);
  g.sorties++;
  g.sortieAt = g.watches;
  tell(world, l, v, { what: 'sortie', good, lostA, lostD });
  return true;
}

/** The relief reaches the ring. */
function reliefAtSiege(world: World, l: Landing, v: Village, p: AssaultParams): void {
  const g = l.siege!;
  const f = g.relief!;
  const ship = world.ships.find((s) => s.id === l.shipId)!;
  delete g.relief;
  const m = meetRelief(f.men, Math.min(g.block ?? 0, menToLand(ship)), () => nextRandom(world), p);
  delete g.block;
  ship.crew = Math.max(0, crewOf(ship) - m.lostA);
  if (m.beaten) moveRelief(world, f, m.left, 1);
  else {
    const over = Math.max(0, v.men + m.left - v.room);
    v.men += m.left - over;
    moveRelief(world, f, over, 1);
    g.worn = Math.max(0, g.worn - p.relief.spirit);
  }
  tell(world, l, v, { what: m.beaten ? 'beaten' : 'relief', lostA: m.lostA, lostD: m.fell, came: m.beaten ? 0 : m.left });
}

/** One step for every siege: a watch passes. */
export function stepSieges(world: World, p: AssaultParams = ASSAULT, vp: VillageParams = VILLAGES): void {
  for (const l of [...(world.landings ?? [])]) {
    const g = l.siege;
    if (!g?.on || l.assault) continue;
    const v = world.villages?.find((x) => x.id === l.villageId);
    const ship = world.ships.find((s) => s.id === l.shipId);
    if (!v || !ship) continue;
    l.untilTick = Math.max(l.untilTick, world.tick + 600); // the boats wait as long as the ring stands
    if (world.tick < g.nextTick) continue;
    if (battleAt(world, v.id, ship.id) !== undefined) { // (somebody else storms it: the clock of the siege stands still)
      g.nextTick = world.tick + 30;
      continue;
    }
    const s = p.siege;
    g.watches++;
    g.nextTick = world.tick + s.watchSeconds * STEPS_PER_SECOND;
    g.food = Math.max(0, g.food - 1);
    const hungry = g.food <= 0;
    g.worn = Math.min(s.wornMost, g.worn + (hungry ? s.hungry : s.fed));
    const gone = hungry ? Math.min(v.men, Math.max(1, Math.round(v.men * s.flee))) : 0;
    v.men -= gone;
    g.fled += gone;
    tell(world, l, v, { what: 'watch', ...(gone > 0 ? { gone } : {}) });
    if (g.relief && --g.relief.rounds <= 0) reliefAtSiege(world, l, v, p);
    const holder = holderOf(world, v, ship.id);
    const kind = kindOf(v, keysOf(world));
    if (!holder && sortieWait(l, p) === 0 && g.watches > 1 && nextRandom(world) < s.sortie * (isNight(world) ? s.sortieNight : 1)) sortie(world, l, v, p, vp);
    if (!canRing(menToLand(ship, vp), v.men * 0.8, p)) { // too many have fallen, or too many have come
      besiege(world, ship, false, p);
      continue;
    }
    // The white flag: never for a living captain, he decides himself.
    if (v.men <= 0 || (hungry && !holder && nextRandom(world) < p.kinds[kind].terms * s.flag)) {
      giveUp(world, ship, l, v, p, vp);
      continue;
    }
    if (g.watches >= s.most) besiege(world, ship, false, p);
    else learn(world, sideKey(world, ship), v, (l.estimate = Math.max(1, Math.round(v.men * (1 + vp.estimateError * 0.5 * (2 * nextRandom(world) - 1))))));
  }
}

/** The part of the chest that is left after so many watches (eaten, buried, carried off by night). */
export const chestAfter = (l: Pick<Landing, 'siege'>, p: AssaultParams = ASSAULT): number => Math.max(0, 1 - p.siege.chest * (l.siege?.watches ?? 0));

/** They open the gate: they walk free, the village is yours without a blow. */
function giveUp(world: World, ship: ShipState, l: Landing, v: Village, p: AssaultParams, vp: VillageParams): void {
  const ownerBefore = v.owner;
  const men = menToLand(ship, vp);
  stopSiege(world, l);
  tell(world, l, v, { what: 'flag' });
  ship.crew = Math.max(0, crewOf(ship) - men);
  const gold = takeVillage(world, ship, l, v, men, chestAfter(l, p), vp);
  delete l.siege;
  world.events.push({ type: 'villageStormed', shipId: ship.id, villageId: v.id, men: 0, items: 0, chance: 1, won: true, lostAttackers: 0, lostDefenders: 0, ownerBefore, gold, siege: true });
  learn(world, sideKey(world, ship), v, v.men);
}
