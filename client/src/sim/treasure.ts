// LS-4 (D110, the Living Sea, docs/living-sea-plan-en.md section 5): treasure maps, digging, secret places.
//   spot       a place on the beach of a small island (the X). Made from the map's islands, the same every game; a ship lies in open water
//              60-90 m off it to land the party (`land`).
//   map        a captain holds it: a circle of `mapFuzzM` on his chart; within `revealM` of the beach his lookout sees the X. Maps come from a
//              captured ship (15%), a stormed village (20%), a bottle (25%), a clue map (an empty hole), the goal "find the treasure".
//   dig        command `dig` (key G): the party digs `digSeconds` s while the ship lies still (speed under digMaxMps, drift under digDriftM)
//              and no enemy warship is within digEnemyM. A chest: gold by the spot's richness, sometimes a cask; 20% a pirate hears the
//              spades and comes; 10% an empty hole with a clue map.
//   places     hidden until a ship sights them (seeM): the smugglers' cove mends a hull to 60% for nothing; the sunken galleon pays 400-900 gold
//              once per captain after 60 s of diving (command `dig` too); the Ice Cove of Acklins holds "Santa's lost cargo" (a rich spot).
// Own dice (`world.treasure.rngState`), so nothing else changes. Bots are honest: a pirate holding a map sails to the circle, then to the
// beach once its lookout has seen the X; at most `maxBotDiggers` bots go digging. Numbers: data/secrets.json.
import { STEPS_PER_SECOND, STEP_SECONDS } from './time';
import { addGold } from './purse';
import secretsJson from '../data/secrets.json';
import { humanIds, isHuman } from './captains';
import { ISLANDS, SHIP_CLASSES } from './data';
import { allied } from './fireLine';
import { distanceToLand } from './land';
import { PORTS } from './port';
import { nextRandom } from './random';
import type { Island, SecretPlace, SecretsParams, ShipState, TreasureMap, TreasureSpot, TreasureState, World } from './types';
import ammoJson from '../data/ammo.json';

export const SECRETS: SecretsParams = secretsJson as unknown as SecretsParams;

function between(r: { rngState: number }, min: number, max: number): number {
  return min + nextRandom(r) * (max - min);
}

/** The islands with a beach worth a chest: small ones (up to 1700 m across), not reefs, rocks or piers. */
function beachIslands(islands: readonly Island[]): Island[] {
  return islands.filter((i) => {
    if (i.kind === 'reef' || i.kind === 'structure' || i.kind === 'rock' || i.points.length < 4) return false;
    const xs = i.points.map((q) => q.x);
    const ys = i.points.map((q) => q.y);
    return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) <= 1700;
  });
}

function centroid(i: Island): { x: number; y: number } {
  return { x: i.points.reduce((a, q) => a + q.x, 0) / i.points.length, y: i.points.reduce((a, q) => a + q.y, 0) / i.points.length };
}

function hash(n: number): number {
  let h = (n | 0) * 0x9e3779b1;
  h ^= h >>> 15;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}

/** A point `off` metres out from the vertex v, away from the island's centre. */
function pushOut(i: Island, v: { x: number; y: number }, off: number): { x: number; y: number } {
  const c = centroid(i);
  const len = Math.hypot(v.x - c.x, v.y - c.y) || 1;
  return { x: v.x + ((v.x - c.x) / len) * off, y: v.y + ((v.y - c.y) / len) * off };
}

function portsFar(x: number, y: number, minM: number): boolean {
  return PORTS.every((q) => Math.hypot(q.x - x, q.y - y) >= minM);
}

/** A landing point 60-90 m off the vertex at `index` (or the next ones) that lies in open water; null if none. */
function landingNear(island: Island, index: number, islands: readonly Island[]): { v: { x: number; y: number }; land: { x: number; y: number } } | null {
  const n = island.points.length;
  for (let k = 0; k < n; k++) {
    const v = island.points[(index + k) % n]!;
    for (const off of [70, 85, 60]) {
      const land = pushOut(island, v, off);
      const d = distanceToLand(land.x, land.y, islands).distance;
      if (d >= 40 && d <= 95) return { v, land };
    }
  }
  return null;
}

const spotCache = new WeakMap<readonly Island[], TreasureSpot[]>();
const placeCache = new WeakMap<readonly Island[], SecretPlace[]>();

/** The treasure spots of a sea (the same every game): one on each small island far enough from the ports, then Santa's cargo at the Ice Cove. */
export function spotsOf(islands: readonly Island[] = ISLANDS, p: SecretsParams = SECRETS): TreasureSpot[] {
  const hit = spotCache.get(islands);
  if (hit) return hit;
  const out: TreasureSpot[] = [];
  const all = beachIslands(islands);
  const iceIsland = p.places.find((q) => q.kind === 'ice')?.island;
  all.forEach((island, idx) => {
    if (out.length >= p.maxSpots - 1 || island.name === iceIsland) return;
    const found = landingNear(island, Math.floor(hash(idx * 7 + 3) * island.points.length), islands);
    if (!found || !portsFar(found.v.x, found.v.y, p.spotMinPortM)) return;
    const rich = Math.min(2, Math.floor(hash(idx * 11 + 5) * 3)) as 0 | 1 | 2;
    out.push({ x: found.v.x, y: found.v.y, landX: found.land.x, landY: found.land.y, island: island.name, rich });
  });
  const ice = placesOf(islands, p).find((q) => q.kind === 'ice');
  // LS-4b (your test 18 Dec: penguins and the dig stood in the water): the chest lies on the beach, the ship lies at the water point.
  if (ice) out.push({ x: ice.beachX ?? ice.x, y: ice.beachY ?? ice.y, landX: ice.x, landY: ice.y, island: iceIsland ?? 'ice', rich: 2, special: 'santa' });
  spotCache.set(islands, out);
  return out;
}

/** The secret places of a sea: found by island name (a place whose island is missing is left out, as on the small test sea). */
export function placesOf(islands: readonly Island[] = ISLANDS, p: SecretsParams = SECRETS): SecretPlace[] {
  const hit = placeCache.get(islands);
  if (hit) return hit;
  const out: SecretPlace[] = [];
  for (const q of p.places) {
    const by = islands.find((i) => i.name === (q.island ?? q.near));
    if (!by) continue;
    if (q.near) {
      const c = centroid(by);
      out.push({ kind: q.kind, name: q.name, x: c.x + (q.dx ?? 0), y: c.y + (q.dy ?? 0) });
      continue;
    }
    // the northern (or southern) most vertex, pushed out into the water
    const v = by.points.reduce((a, b) => ((q.side === 's' ? b.y > a.y : b.y < a.y) ? b : a));
    const at = pushOut(by, v, 70);
    const beach = pushOut(by, v, -28); // LS-4b: the beach (dry land) behind the water point: penguins and the chest are there
    out.push({ kind: q.kind, name: q.name, x: at.x, y: at.y, beachX: beach.x, beachY: beach.y });
  }
  placeCache.set(islands, out);
  return out;
}

/** LS-4b: the winter (Christmas season) cove is a white cove with Santa's cargo; in the other months it is a wandering isle with a castaway's cache. */
export function winterOf(world: World): boolean {
  return !!world.weather?.snow;
}

export const SANTA_WINTER = "SANTA'S LOST CARGO";
export const SANTA_SUMMER = "THE CASTAWAY KING'S CACHE";

export function santaName(world: World): string {
  return winterOf(world) ? SANTA_WINTER : SANTA_SUMMER;
}

/** The name the captain reads: the ice cove changes its dress with the season. */
export function placeNameOf(world: World, q: SecretPlace): string {
  return q.kind === 'ice' && !winterOf(world) ? 'WANDERING ISLE OF ACKLINS' : q.name;
}

/** The state, made at the first need with its own dice. */
export function treasureOf(world: World): TreasureState {
  return (world.treasure ??= { maps: [], digs: [], dug: [], known: [], salvaged: [], coveReady: {}, coveBusy: [], diggers: [], seq: 0, rngState: (world.rngState ^ 0x5a17c3d1) | 0 });
}

export function mapsOf(world: World, shipId: number): TreasureMap[] {
  return (world.treasure?.maps ?? []).filter((m) => m.shipId === shipId);
}

/** Hand a map to this ship: the X of a spot not yet dug and not already on this ship's maps. Null when there is none to give. */
export function giveMap(world: World, shipId: number, source: 'captured' | 'village' | 'bottle' | 'clue' | 'goal' | 'tavern', islands: readonly Island[] = ISLANDS, p: SecretsParams = SECRETS, like?: TreasureMap): TreasureMap | null {
  const t = treasureOf(world);
  const ship = world.ships.find((s) => s.id === shipId);
  if (!ship || ship.sunk) return null;
  const spots = spotsOf(islands, p);
  const mine = mapsOf(world, shipId);
  if (mine.length >= p.maxMapsPerShip) return null;
  const free = spots.map((_, i) => i).filter((i) => !t.dug.includes(i) && !mine.some((m) => m.spot === i) && !spots[i]!.special);
  if (free.length === 0) return null;
  if (like && free.includes(like.spot)) {
    // LAN-1: a copy of a chart another captain holds (the same tavern sold it to both): the same X in the same circle
    t.seq += 1;
    const copy: TreasureMap = { ...like, id: t.seq, shipId };
    t.maps.push(copy);
    world.events.push({ type: 'treasureMap', shipId, spot: copy.spot, cx: Math.round(copy.cx), cy: Math.round(copy.cy), source });
    return copy;
  }
  const spot = free[Math.floor(nextRandom(t) * free.length)]!;
  const s = spots[spot]!;
  // the circle's centre: open water within 80% of the fuzz of the X
  let cx = s.landX;
  let cy = s.landY;
  for (let k = 0; k < 14; k++) {
    const a = nextRandom(t) * Math.PI * 2;
    const d = Math.sqrt(nextRandom(t)) * p.mapFuzzM * 0.8;
    const x = s.x + Math.cos(a) * d;
    const y = s.y + Math.sin(a) * d;
    if (distanceToLand(x, y, islands).distance >= 80) {
      cx = x;
      cy = y;
      break;
    }
  }
  t.seq += 1;
  const map: TreasureMap = { id: t.seq, shipId, spot, cx, cy, fuzzM: p.mapFuzzM };
  t.maps.push(map);
  if (!isHuman(world, shipId) && t.diggers.length < p.maxBotDiggers && !t.diggers.includes(shipId)) t.diggers.push(shipId);
  world.events.push({ type: 'treasureMap', shipId, spot, cx: Math.round(cx), cy: Math.round(cy), source });
  return map;
}

/** Roll the chance of a map for this source (captured ship, stormed village, bottle). */
export function maybeMap(world: World, shipId: number, source: 'captured' | 'village' | 'bottle', islands: readonly Island[] = ISLANDS, p: SecretsParams = SECRETS): TreasureMap | null {
  const t = treasureOf(world);
  if (nextRandom(t) >= p.mapChance[source]) return null;
  return giveMap(world, shipId, source, islands, p);
}

/** An enemy warship near this ship (hears the spades, interrupts the work). */
function enemyNear(world: World, ship: ShipState, rangeM: number): boolean {
  return world.ships.some((o) => {
    if (o.sunk || o.id === ship.id || o.struck || o.prizeOf || o.abandoned) return false;
    if (SHIP_CLASSES[o.shipClass]?.trader) return false;
    if (allied(world, ship, o)) return false;
    return Math.hypot(o.x - ship.x, o.y - ship.y) <= rangeM;
  });
}

export type DigReason = 'ok' | 'nomap' | 'far' | 'fast' | 'enemy' | 'busy' | 'wreck';
export interface DigHint {
  reason: DigReason;
  /** The spot to dig (reason ok) / the place to dive on (reason wreck). */
  target?: number;
  what?: 'dig' | 'salvage';
  name?: string;
}

/** What `dig` would do now for this ship (also the hint on the screen). */
export function digHint(world: World, ship: ShipState, islands: readonly Island[] = ISLANDS, p: SecretsParams = SECRETS): DigHint {
  const t = world.treasure;
  if (!t) return { reason: 'nomap' };
  if (t.digs.some((d) => d.shipId === ship.id)) return { reason: 'busy' };
  const spots = spotsOf(islands, p);
  const maxMps = isHuman(world, ship.id) ? p.digMaxMps : p.digMaxMps * 2;
  const speed = Math.abs(ship.speed);
  // a map whose landing is at hand
  const near = mapsOf(world, ship.id).filter((m) => !t.dug.includes(m.spot) && Math.hypot(spots[m.spot]!.landX - ship.x, spots[m.spot]!.landY - ship.y) <= p.digRangeM);
  if (near.length > 0) {
    const m = near[0]!;
    if (speed > maxMps) return { reason: 'fast', target: m.spot, what: 'dig' };
    if (enemyNear(world, ship, p.digEnemyM)) return { reason: 'enemy', target: m.spot, what: 'dig' };
    return { reason: 'ok', target: m.spot, what: 'dig', name: spots[m.spot]!.island };
  }
  // Santa's lost cargo: no map needed once the Ice Cove has been found
  const placesAll = placesOf(islands, p);
  const iceIdx = placesAll.findIndex((q) => q.kind === 'ice');
  const santa = spots.findIndex((q) => q.special === 'santa');
  if (iceIdx >= 0 && santa >= 0 && !t.dug.includes(santa) && t.known.some(([sid, pl]) => sid === ship.id && pl === iceIdx) && Math.hypot(spots[santa]!.landX - ship.x, spots[santa]!.landY - ship.y) <= p.digRangeM) {
    if (speed > maxMps) return { reason: 'fast', target: santa, what: 'dig' };
    if (enemyNear(world, ship, p.digEnemyM)) return { reason: 'enemy', target: santa, what: 'dig' };
    return { reason: 'ok', target: santa, what: 'dig', name: santaName(world) };
  }
  // the wreck: known to this captain, in reach, not yet salvaged by him
  const places = placesAll;
  const w = places.findIndex((q, i) => q.kind === 'wreck' && t.known.some(([s, pl]) => s === ship.id && pl === i) && !t.salvaged.some(([s, pl]) => s === ship.id && pl === i) && Math.hypot(q.x - ship.x, q.y - ship.y) <= p.salvage.rangeM);
  if (w >= 0) {
    if (speed > maxMps) return { reason: 'fast', target: w, what: 'salvage' };
    if (enemyNear(world, ship, p.digEnemyM)) return { reason: 'enemy', target: w, what: 'salvage' };
    return { reason: 'wreck', target: w, what: 'salvage', name: places[w]!.name };
  }
  return { reason: mapsOf(world, ship.id).length > 0 ? 'far' : 'nomap' };
}

/** The command: start work when the hint says go. */
export function startDig(world: World, ship: ShipState, islands: readonly Island[] = ISLANDS, p: SecretsParams = SECRETS): boolean {
  const hint = digHint(world, ship, islands, p);
  if ((hint.reason !== 'ok' && hint.reason !== 'wreck') || hint.target === undefined || !hint.what) return false;
  const t = treasureOf(world);
  const seconds = hint.what === 'dig' ? p.digSeconds : p.salvage.seconds;
  t.digs.push({ shipId: ship.id, what: hint.what, target: hint.target, startX: ship.x, startY: ship.y, leftS: seconds });
  world.events.push({ type: 'digStart', shipId: ship.id, what: hint.what, target: hint.target, seconds });
  return true;
}

/** A warship that hears the spades: the nearest one that is no friend of the digger comes at him. Returns its id, or 0. */
function ambush(world: World, ship: ShipState, p: SecretsParams): number {
  let best: ShipState | undefined;
  let bestD = p.ambushRangeM;
  for (const o of world.ships) {
    if (o.sunk || o.id === ship.id || o.struck || o.prizeOf || o.abandoned || isHuman(world, o.id)) continue;
    if (SHIP_CLASSES[o.shipClass]?.trader || allied(world, ship, o)) continue;
    const d = Math.hypot(o.x - ship.x, o.y - ship.y);
    if (d < bestD) {
      best = o;
      bestD = d;
    }
  }
  const bot = best ? world.bots.find((b) => b.shipId === best!.id) : undefined;
  if (!best || !bot) return 0;
  bot.enemyId = ship.id;
  bot.mode = 'chase';
  return best.id;
}

/** The chest is open. */
function openChest(world: World, ship: ShipState, spotIdx: number, islands: readonly Island[], p: SecretsParams): void {
  const t = treasureOf(world);
  const spot = spotsOf(islands, p)[spotIdx]!;
  const empty = !spot.special && nextRandom(t) < p.emptyChance;
  const range = spot.special ? p.santaGold : p.gold[spot.rich] ?? p.gold[0]!;
  const gold = empty ? 0 : Math.round(between(t, range[0], range[1]));
  let item: string | undefined;
  if (!empty && nextRandom(t) < p.itemChance) {
    const kind = nextRandom(t) < 0.5 ? 'chain' : 'grape';
    const left = (ship.ammoLeft ??= { chain: ammoJson.startBroadsides.chain, grape: ammoJson.startBroadsides.grape });
    if (left[kind] < ammoJson.startBroadsides[kind]) {
      left[kind] += 1;
      item = kind;
    }
  }
  addGold(world, ship, gold);
  t.dug.push(spotIdx);
  t.maps = t.maps.filter((m) => m.spot !== spotIdx);
  const ambushId = !empty && nextRandom(t) < p.ambushChance ? ambush(world, ship, p) : 0;
  const clue = empty ? giveMap(world, ship.id, 'clue', islands, p) !== null : false;
  world.events.push({ type: 'treasureDug', shipId: ship.id, spot: spotIdx, name: spot.special ? santaName(world) : spot.island, gold, ...(item ? { item } : {}), empty, clue, ambushId });
}

/** Maps and chances that follow the events of this step (a captured ship, a stormed village). */
function followEvents(world: World, islands: readonly Island[], p: SecretsParams): void {
  for (const e of world.events) {
    if (e.type === 'captured' && !e.retaken) maybeMap(world, e.byShipId, 'captured', islands, p);
    else if (e.type === 'villageStormed' && e.won) maybeMap(world, e.shipId, 'village', islands, p);
  }
}

/**
 * Every step: work in progress (digs, diving); once a second: new maps from the events, the X in sight, places seen, the cove, bots that dig.
 * Call after the ships have moved and the events of the step are in (stepWorld).
 */
export function stepTreasure(world: World, islands: readonly Island[] = ISLANDS, p: SecretsParams = SECRETS): void {
  const t = treasureOf(world);
  followEvents(world, islands, p);
  // work in progress
  for (let i = t.digs.length - 1; i >= 0; i--) {
    const d = t.digs[i]!;
    const ship = world.ships.find((s) => s.id === d.shipId);
    const stop = (why: 'moved' | 'enemy' | 'sunk'): void => {
      t.digs.splice(i, 1);
      world.events.push({ type: 'digStop', shipId: d.shipId, what: d.what, why });
    };
    if (!ship || ship.sunk) {
      stop('sunk');
      continue;
    }
    const maxMps = isHuman(world, ship.id) ? p.digMaxMps : p.digMaxMps * 2;
    if (Math.abs(ship.speed) > maxMps || Math.hypot(ship.x - d.startX, ship.y - d.startY) > p.digDriftM) {
      stop('moved');
      continue;
    }
    if (world.tick % p.everyTicks === 0 && enemyNear(world, ship, p.digEnemyM)) {
      stop('enemy');
      continue;
    }
    d.leftS -= STEP_SECONDS;
    if (d.leftS > 0) continue;
    t.digs.splice(i, 1);
    t.diggers = t.diggers.filter((id) => id !== ship.id);
    if (d.what === 'dig') openChest(world, ship, d.target, islands, p);
    else {
      const gold = Math.round(between(t, p.salvage.goldMin, p.salvage.goldMax));
      addGold(world, ship, gold);
      t.salvaged.push([ship.id, d.target]);
      world.events.push({ type: 'salvaged', shipId: ship.id, place: d.target, gold });
    }
  }
  if (world.tick % p.everyTicks !== 0) return;
  const spots = spotsOf(islands, p);
  const places = placesOf(islands, p);
  const humans = humanIds(world);
  // the maps of the sunk go down with them; the diggers are those afloat that still hold a map
  const afloat = new Set(world.ships.filter((s) => !s.sunk).map((s) => s.id));
  t.maps = t.maps.filter((m) => afloat.has(m.shipId));
  t.diggers = t.diggers.filter((id) => afloat.has(id) && t.maps.some((m) => m.shipId === id));
  // the X in sight
  for (const m of t.maps) {
    const ship = world.ships.find((s) => s.id === m.shipId);
    const spot = spots[m.spot];
    if (!ship || !spot || m.revealed) continue;
    const reach = isHuman(world, ship.id) ? p.revealM : p.revealM * 2; // a bot's lookout sweeps the shore wider (it has no eyes on a chart)
    if (Math.hypot(ship.x - spot.x, ship.y - spot.y) <= reach) {
      m.revealed = true;
      world.events.push({ type: 'treasureX', shipId: ship.id, spot: m.spot, x: Math.round(spot.x), y: Math.round(spot.y) });
    }
  }
  // places come into view of the captains (of every ship in an arena without humans)
  const watchers = humans.length > 0 ? world.ships.filter((s) => !s.sunk && humans.includes(s.id)) : world.ships.filter((s) => !s.sunk);
  places.forEach((q, i) => {
    const seeM = p.places.find((x) => x.name === q.name)?.seeM ?? 400;
    for (const s of watchers) {
      if (t.known.some(([a, b]) => a === s.id && b === i) || Math.hypot(s.x - q.x, s.y - q.y) > seeM) continue;
      t.known.push([s.id, i]);
      world.events.push({ type: 'secretFound', shipId: s.id, place: i, kind: q.kind, name: placeNameOf(world, q), x: Math.round(q.x), y: Math.round(q.y) });
    }
    if (q.kind !== 'cove') return;
    // the smugglers mend a known visitor's hull up to the share, once per cooldown
    for (const s of watchers) {
      const params = SHIP_CLASSES[s.shipClass];
      if (!params || !t.known.some(([a, b]) => a === s.id && b === i)) continue;
      const full = params.hullPoints;
      const busy = t.coveBusy.includes(s.id);
      const here = Math.hypot(s.x - q.x, s.y - q.y) <= p.cove.rangeM && Math.abs(s.speed) <= p.digMaxMps;
      const goal = full * p.cove.repairShare;
      if (!here || s.hull >= goal) {
        if (busy) t.coveBusy = t.coveBusy.filter((id) => id !== s.id);
        continue;
      }
      if (!busy && (t.coveReady[s.id] ?? 0) > world.tick) continue;
      if (!busy) {
        t.coveBusy.push(s.id);
        world.events.push({ type: 'coveRepair', shipId: s.id, place: i, from: Math.round(s.hull), to: Math.round(goal) });
      }
      s.hull = Math.min(goal, s.hull + full * p.cove.perSecond);
      if (s.hull >= goal) {
        t.coveBusy = t.coveBusy.filter((id) => id !== s.id);
        t.coveReady[s.id] = world.tick + p.cove.cooldownS * STEPS_PER_SECOND;
      }
    }
  });
  // bots with a map: start work when they lie at the landing
  for (const id of t.diggers) {
    const ship = world.ships.find((s) => s.id === id);
    if (ship) startDig(world, ship, islands, p);
  }
}

/** AU2-1c: is her party ashore or diving now? Then she must lie still. */
export function isDigging(world: World, shipId: number): boolean {
  return world.treasure?.digs.some((d) => d.shipId === shipId) ?? false;
}

/** A bot's place to sail to: the beach once its lookout has seen the X, else the circle of its map. Null for a ship that is no digger. */
export function treasureToSeek(world: World, ship: ShipState, seekM: number = SECRETS.botSeekM, islands: readonly Island[] = ISLANDS, p: SecretsParams = SECRETS): { x: number; y: number; radiusM: number } | null {
  const t = world.treasure;
  if (!t || !t.diggers.includes(ship.id) || t.digs.some((d) => d.shipId === ship.id)) return null;
  const spots = spotsOf(islands, p);
  let best: { x: number; y: number; radiusM: number } | null = null;
  let bestD = seekM;
  for (const m of t.maps) {
    if (m.shipId !== ship.id || t.dug.includes(m.spot)) continue;
    const s = spots[m.spot];
    if (!s) continue;
    const at = m.revealed ? { x: s.landX, y: s.landY, radiusM: 50 } : { x: m.cx, y: m.cy, radiusM: 80 };
    const d = Math.hypot(at.x - ship.x, at.y - ship.y);
    if (d < bestD) {
      best = at;
      bestD = d;
    }
  }
  return best;
}

/** How the screen words the dig hint (a short line, or '' when there is nothing to say). */
export function digHintLine(h: DigHint, touch: boolean): string {
  const key = touch ? 'THE DIG BUTTON' : 'G';
  if (h.reason === 'ok') return `${key}: DIG AT ${h.name ?? 'THE X'}`;
  if (h.reason === 'wreck') return `${key}: DIVE ON THE ${h.name ?? 'WRECK'}`;
  if (h.reason === 'fast') return h.what === 'salvage' ? 'SLOW DOWN: DIVERS CANNOT WORK' : 'SLOW DOWN: THE PARTY CANNOT LAND';
  if (h.reason === 'enemy') return 'AN ENEMY IS NEAR: NO DIGGING NOW';
  if (h.reason === 'busy') return 'THE PARTY IS AT WORK: HOLD STILL';
  return '';
}
