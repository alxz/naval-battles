// LS-1 (D110, the Living Sea, docs/living-sea-plan-en.md section 2): things to find at sea. A small frame that later LS steps
// grow: a find ("happening") is born somewhere a captain can reach it, out of everybody's sight; a ship's lookout sees it like a
// ship (range x masts x fog); a ship that comes alongside slowly takes it. Bots are honest: they sail only to what they saw.
//   flotsam    wreckage: some gold, sometimes a cask of powder (one broadside of chain or grape)
//   bottle     a letter: tells of another find (the reader "has seen" it: a chart mark), else a few old coins
//   castaways  men on the beach of a small island: they join the crew (up to the full crew + the surplus), some old hands
// Own seeded random numbers (`world.happeningRng`), so the rest of the dice stay as they were. Numbers: data/seaEvents.json.
import { STEPS_PER_SECOND } from './time';
import { addGold } from './purse';
import seaJson from '../data/seaEvents.json';
import { humanIds } from './captains';
import { crewOf } from './condition';
import { crewCap, ISLANDS, SHIP_CLASSES, WORLD } from './data';
import { fogBetween, fogVisibility } from './fog';
import { distanceToLand } from './land';
import { boatGap } from './lifeboat';
import { mastScale } from './perception';
import { PORTS, inSafeWater, portsCached } from './port';
import { maybeMap } from './treasure';
import { nextRandom } from './random';
import type { Happening, HappeningKind, Island, SeaEventParams, ShipState, World } from './types';
import ammoJson from '../data/ammo.json';

export const SEA_EVENTS: SeaEventParams = seaJson as SeaEventParams;
export const HAPPENING_KINDS: readonly HappeningKind[] = ['flotsam', 'bottle', 'castaways'];


function rng(world: World): { rngState: number } {
  return (world.happeningRng ??= { rngState: (world.rngState ^ 0x2c1b3c6d) | 0 });
}

function between(r: { rngState: number }, min: number, max: number): number {
  return min + nextRandom(r) * (max - min);
}

/** May this ship take a find now (afloat, its own master, not a prize on her way)? */
export function canTake(ship: ShipState): boolean {
  return !ship.sunk && !ship.struck && !ship.abandoned && !ship.prizeOf;
}

/** How many castaways this ship has room for (its full crew plus the class's surplus, M4c-4). */
export function roomFor(ship: ShipState): number {
  if (!SHIP_CLASSES[ship.shipClass]) return 0;
  return Math.max(0, Math.floor(crewCap(ship.shipClass) - crewOf(ship)));
}

/** How far the lookout of this ship sees a find of this kind (metres): its range x the masts x the fog on the line. */
export function seeRangeM(world: World, ship: ShipState, h: Happening, p: SeaEventParams = SEA_EVENTS): number {
  const params = SHIP_CLASSES[ship.shipClass];
  const masts = params ? mastScale(params.mastHeight) : 1;
  const fog = world.fog ? fogVisibility(fogBetween(world.fog, world.wind, ship.x, ship.y, h.x, h.y)) : 1;
  return p.kinds[h.kind].seeM * masts * fog;
}

/** Inside the open area with room to spare, and far enough from every port? */
function goodWater(x: number, y: number, p: SeaEventParams): boolean {
  const margin = (WORLD.stormBandM ?? 0) + p.edgeM;
  if (x < WORLD.minX + margin || x > WORLD.maxX - margin || y < WORLD.minY + margin || y > WORLD.maxY - margin) return false;
  return PORTS.every((port) => Math.hypot(port.x - x, port.y - y) >= p.minPortM);
}

/** LIFE-1: two finds never share a place. */
const APART_M = 300;

/** Nobody sees this place now (a find is never born in front of somebody's eyes). */
function unseen(world: World, x: number, y: number, seeM: number): boolean {
  if ((world.happenings ?? []).some((h) => Math.hypot(h.x - x, h.y - y) < APART_M)) return false;
  return world.ships.every((s) => s.sunk || Math.hypot(s.x - x, s.y - y) > seeM * 1.4);
}

/** The small islands whose beaches may have castaways (not the big ones, not rocks or piers). */
function beachIslands(islands: readonly Island[]): Island[] {
  return islands.filter((i) => {
    if (i.kind === 'reef' || i.kind === 'structure' || i.kind === 'rock' || i.points.length < 4) return false;
    const xs = i.points.map((q) => q.x);
    const ys = i.points.map((q) => q.y);
    return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) <= 1700;
  });
}

/**
 * A place for a new find of this kind near `anchor` (between nearMinM and nearMaxM away; ahead of it within aheadDeg when its heading
 * is given), or null after a few tries.
 * 'open': open water at least minLandM from land. 'shore': 40-90 m off a beach of a small island.
 */
export function placeFor(world: World, kind: HappeningKind, anchor: { x: number; y: number; headingRad?: number }, islands: readonly Island[] = ISLANDS, p: SeaEventParams = SEA_EVENTS): { x: number; y: number } | null {
  const k = p.kinds[kind];
  const r = rng(world);
  const cone = (p.aheadDeg * Math.PI) / 180;
  const ahead = (x: number, y: number): boolean => {
    if (anchor.headingRad === undefined) return true;
    const d = Math.atan2(y - anchor.y, x - anchor.x) - anchor.headingRad;
    return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) <= cone * 1.3; // a beach a little wider of the bow still counts
  };
  if (k.place === 'shore') {
    const near = beachIslands(islands).filter((i) => {
      const d = Math.hypot(i.points[0]!.x - anchor.x, i.points[0]!.y - anchor.y);
      return d <= p.nearMaxM + 1500;
    });
    for (let t = 0; t < 40 && near.length > 0; t++) {
      const island = near[Math.floor(nextRandom(r) * near.length)]!;
      const v = island.points[Math.floor(nextRandom(r) * island.points.length)]!;
      const cx = island.points.reduce((a, q) => a + q.x, 0) / island.points.length;
      const cy = island.points.reduce((a, q) => a + q.y, 0) / island.points.length;
      const len = Math.hypot(v.x - cx, v.y - cy) || 1;
      const off = between(r, 55, 75);
      const x = v.x + ((v.x - cx) / len) * off;
      const y = v.y + ((v.y - cy) / len) * off;
      const fromAnchor = Math.hypot(x - anchor.x, y - anchor.y);
      if (fromAnchor < p.nearMinM || fromAnchor > p.nearMaxM + 1500 || !ahead(x, y)) continue;
      if (!goodWater(x, y, p) || !unseen(world, x, y, k.seeM)) continue;
      const land = distanceToLand(x, y, islands).distance;
      if (land < k.minLandM || land > 90) continue;
      return { x, y };
    }
    return null;
  }
  for (let t = 0; t < 16; t++) {
    const a = anchor.headingRad === undefined ? nextRandom(r) * Math.PI * 2 : anchor.headingRad + (nextRandom(r) * 2 - 1) * cone;
    const d = between(r, p.nearMinM, p.nearMaxM);
    const x = anchor.x + Math.cos(a) * d;
    const y = anchor.y + Math.sin(a) * d;
    if (!goodWater(x, y, p) || !unseen(world, x, y, k.seeM)) continue;
    if (distanceToLand(x, y, islands).distance < k.minLandM) continue;
    return { x, y };
  }
  return null;
}

/** Who a new find is placed near: a living captain (a human) by lot, else (the arena) any ship afloat. */
function anchorShip(world: World): ShipState | undefined {
  const r = rng(world);
  const humans = humanIds(world).map((id) => world.ships.find((s) => s.id === id)).filter((s): s is ShipState => !!s && !s.sunk);
  // LIFE-1 (your test 22 Dec: 7 of 12 finds came and went while you lay in Leogane): none are born for a captain in port
  const pool = humanIds(world).length > 0 ? humans.filter((s) => !inSafeWater(s.x, s.y, portsCached(ISLANDS))) : world.ships.filter((s) => !s.sunk);
  return pool.length > 0 ? pool[Math.floor(nextRandom(r) * pool.length)] : undefined;
}

/** A new find of this kind, with what it holds. */
export function makeHappening(world: World, kind: HappeningKind, at: { x: number; y: number }, p: SeaEventParams = SEA_EVENTS): Happening {
  const k = p.kinds[kind];
  const r = rng(world);
  world.happeningSeq = (world.happeningSeq ?? 0) + 1;
  const h: Happening = { id: world.happeningSeq, kind, x: at.x, y: at.y, radiusM: k.radiusM, bornTick: world.tick, untilTick: world.tick + Math.round(k.lifeSeconds * STEPS_PER_SECOND), seenBy: [] };
  if (k.goldMax !== undefined) h.gold = Math.round(between(r, k.goldMin ?? 0, k.goldMax));
  if (k.itemChance && nextRandom(r) < k.itemChance) h.item = nextRandom(r) < 0.5 ? 'chain' : 'grape';
  if (k.menMax !== undefined) {
    h.men = Math.round(between(r, k.menMin ?? 1, k.menMax));
    let vets = 0;
    for (let i = 0; i < h.men; i++) if (nextRandom(r) < (k.vetChance ?? 0)) vets++;
    if (vets > 0) h.vets = vets;
  }
  return h;
}

/** A ship takes a find: gold, a cask of powder, men. */
function take(world: World, ship: ShipState, h: Happening, p: SeaEventParams): void {
  let gold = 0;
  let men = 0;
  let item: string | undefined;
  let vets: number | undefined;
  if (h.kind === 'bottle') {
    // LS-4: a quarter of the letters are a treasure map (the map has its own message)
    if (maybeMap(world, ship.id, 'bottle')) {
      world.events.push({ type: 'happeningTaken', id: h.id, kind: h.kind, shipId: ship.id, gold: 0, men: 0 });
      return;
    }
    // the letter tells of the nearest other find this ship has not seen yet; with none, a few old coins
    const others = (world.happenings ?? []).filter((o) => o.id !== h.id && o.kind !== 'bottle' && !o.seenBy.includes(ship.id));
    others.sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y));
    const told = others[0];
    if (told) {
      told.seenBy.push(ship.id);
      world.events.push({ type: 'rumour', shipId: ship.id, fromId: h.id, targetId: told.id, kind: told.kind, x: told.x, y: told.y });
    } else gold = h.gold ?? 0;
  } else if (h.kind === 'flotsam') {
    gold = h.gold ?? 0;
    if (h.item === 'chain' || h.item === 'grape') {
      const left = (ship.ammoLeft ??= { chain: ammoJson.startBroadsides.chain, grape: ammoJson.startBroadsides.grape });
      const cap = ammoJson.startBroadsides[h.item];
      if (left[h.item] < cap) {
        left[h.item] += 1;
        item = h.item;
      }
    }
  } else if (h.kind === 'castaways') {
    men = Math.min(h.men ?? 0, roomFor(ship));
    ship.crew = crewOf(ship) + men;
    const v = Math.min(men, h.vets ?? 0);
    if (v > 0) {
      ship.veterancy = Math.min(1, (ship.veterancy ?? 0) + p.vetGain * v);
      vets = v;
    }
  }
  if (gold > 0) addGold(world, ship, gold);
  world.events.push({ type: 'happeningTaken', id: h.id, kind: h.kind, shipId: ship.id, gold, men, ...(item ? { item } : {}), ...(vets ? { vets } : {}) });
}

/** Can this ship take this find right now (its hull within the find's radius, slow enough, room for castaways)? */
export function canTakeNow(ship: ShipState, h: Happening, p: SeaEventParams = SEA_EVENTS): boolean {
  if (!canTake(ship) || Math.abs(ship.speed) > p.takeMps) return false;
  if (h.kind === 'castaways' && roomFor(ship) <= 0) return false;
  return boatGap(ship, h.x, h.y) <= h.radiusM;
}

/**
 * Every step: ships alongside take their finds. Once a second (everyTicks): old finds go, lookouts see new ones, new ones are born.
 * Call after the ships have moved (stepWorld).
 */
export function stepHappenings(world: World, islands: readonly Island[] = ISLANDS, p: SeaEventParams = SEA_EVENTS): void {
  const list = (world.happenings ??= []);
  // taking (every step, so a ship that passes slowly does not miss it)
  for (let i = list.length - 1; i >= 0; i--) {
    const h = list[i]!;
    const taker = world.ships.find((s) => canTakeNow(s, h, p));
    if (taker) {
      list.splice(i, 1);
      take(world, taker, h, p);
    }
  }
  if (world.tick % p.everyTicks !== 0) return;
  // old ones go
  for (let i = list.length - 1; i >= 0; i--) {
    const h = list[i]!;
    if (world.tick < h.untilTick) continue;
    list.splice(i, 1);
    world.events.push({ type: 'happeningLost', id: h.id, kind: h.kind });
  }
  // lookouts
  for (const h of list) {
    for (const s of world.ships) {
      if (s.sunk || h.seenBy.includes(s.id)) continue;
      if (Math.hypot(s.x - h.x, s.y - h.y) > seeRangeM(world, s, h, p)) continue;
      h.seenBy.push(s.id);
      world.events.push({ type: 'happeningSeen', id: h.id, kind: h.kind, shipId: s.id, x: h.x, y: h.y });
    }
  }
  // births: each kind rolls its rate once a second
  const r = rng(world);
  const seconds = p.everyTicks / STEPS_PER_SECOND;
  for (const kind of HAPPENING_KINDS) {
    const k = p.kinds[kind];
    if (list.filter((h) => h.kind === kind).length >= k.maxAlive) continue;
    if (nextRandom(r) >= (k.perHour / 3600) * seconds) continue;
    const anchor = anchorShip(world);
    if (!anchor) continue;
    const at = placeFor(world, kind, anchor, islands, p);
    if (!at) continue;
    const h = makeHappening(world, kind, at, p);
    list.push(h);
    world.events.push({ type: 'happeningBorn', id: h.id, kind, x: h.x, y: h.y });
  }
}

/** LS-1: the nearest find this ship has seen (or heard of) within `seekM` that it can use: a bot on cruise sails to it. */
export function findToSeek(world: World, ship: ShipState, seekM: number): Happening | null {
  let best: Happening | null = null;
  let bestD = seekM;
  for (const h of world.happenings ?? []) {
    if (!h.seenBy.includes(ship.id)) continue;
    if (h.kind === 'castaways' && roomFor(ship) <= 0) continue;
    const d = Math.hypot(h.x - ship.x, h.y - ship.y);
    if (d < bestD) {
      best = h;
      bestD = d;
    }
  }
  return best;
}
