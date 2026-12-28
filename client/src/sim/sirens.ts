// FUN-2 (docs/rep-myths-plan 3.1): the sirens. On a dark night, by a small island with no port and no village, two of them sit on a rock and sing.
//   - the captain hears of it well before the song reaches him; nobody has to go there;
//   - inside the song the ship is slower and the wheel drifts to the rock. A helmsman (a route, a course) steers for it with all his heart;
//     a captain with the wheel in his own hand is always stronger than the song;
//   - any gun near them breaks the song. He who fires, or sails out of the song after some time in it, finds something drifting by the shore;
//   - he who comes aground or up to the rock gets a leak, and the sirens laugh.
// Born for living captains only (never in the arena); the bots keep away (sim/legends.ts legendNear). Own dice. Pure: no Phaser, no Math.random.
import mythsJson from '../data/myths.json';
import { foeInSight } from './aboard';
import { normalizeAngle } from './angles';
import { boardingOf } from './boarding';
import { humanIds } from './captains';
import { ISLANDS, SHIP_CLASSES } from './data';
import { lightNow } from './daylight';
import { makeHappening } from './happenings';
import { distanceToLand } from './land';
import { PORTS } from './port';
import { nextRandom } from './random';
import type { Island, ShipParams, ShipState, Sirens, SirenState, World } from './types';

export const SIRENS = mythsJson.sirens;
const TPS = 30;
const angleDiff = (from: number, to: number): number => normalizeAngle(to - from);

export function sirensOf(world: World): SirenState {
  return (world.sirens ??= { rngState: (world.rngState ^ 0x3ad8025f) | 0, seq: 0, nextTick: world.tick + SIRENS.firstSeconds * TPS });
}

const boxM = (i: Island): number => {
  const xs = i.points.map((q) => q.x);
  const ys = i.points.map((q) => q.y);
  return Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
};

/** The rocks of this sea where sirens may sit (each: a place just off a point of a small lonely island, and one for the find), found once. */
interface Rock {
  x: number;
  y: number;
  findX: number;
  findY: number;
}
const known = new WeakMap<readonly Island[], Rock[]>();
export function sirenRocks(islands: readonly Island[] = ISLANDS, villages: readonly { x: number; y: number }[] = []): Rock[] {
  let rocks = known.get(islands);
  if (!rocks) {
    rocks = [];
    for (const i of islands) {
      if (i.kind === 'reef' || i.kind === 'structure' || i.kind === 'rock' || i.points.length < 4 || boxM(i) > SIRENS.islandMaxM) continue;
      const cx = i.points.reduce((a, q) => a + q.x, 0) / i.points.length;
      const cy = i.points.reduce((a, q) => a + q.y, 0) / i.points.length;
      for (const v of i.points) {
        const len = Math.hypot(v.x - cx, v.y - cy) || 1;
        const out = (m: number): { x: number; y: number } => ({ x: v.x + ((v.x - cx) / len) * m, y: v.y + ((v.y - cy) / len) * m });
        const at = out(14);
        if (distanceToLand(at.x, at.y, islands).distance < 8 || PORTS.some((q) => Math.hypot(q.x - at.x, q.y - at.y) < SIRENS.portM)) continue;
        const find = SIRENS.findOutM.map(out).find((q) => distanceToLand(q.x, q.y, islands).distance >= SIRENS.findLandM);
        if (find) rocks.push({ ...at, findX: find.x, findY: find.y });
      }
    }
    known.set(islands, rocks);
  }
  return rocks.filter((r) => villages.every((v) => Math.hypot(v.x - r.x, v.y - r.y) >= SIRENS.villageM));
}

/** The rock nearest to the way this ship goes, some distance ahead of her; undefined: none. */
function rockAhead(world: World, me: ShipState, islands: readonly Island[]): Rock | undefined {
  const cone = (SIRENS.aheadDeg * Math.PI) / 180;
  let best: Rock | undefined;
  let bestOff = Infinity;
  for (const r of sirenRocks(islands, (world.villages ?? []).map((v) => ({ x: v.pierX, y: v.pierY })))) {
    const d = Math.hypot(r.x - me.x, r.y - me.y);
    if (d < SIRENS.nearMinM || d > SIRENS.nearMaxM) continue;
    const rel = Math.abs(angleDiff(me.headingRad, Math.atan2(r.y - me.y, r.x - me.x)));
    const off = d * Math.sin(rel);
    if (rel > cone || off >= bestOff) continue;
    best = r;
    bestOff = off;
  }
  return best;
}

/** The sirens whose song this ship is in, and how strong it is here (0 at the edge .. 1 at the rock); null: she hears nothing that matters. */
export function songAt(world: Pick<World, 'sirens'>, ship: { x: number; y: number }): { sirens: Sirens; power: number } | null {
  const s = world.sirens?.now;
  if (!s) return null;
  const d = Math.hypot(s.x - ship.x, s.y - ship.y);
  return d < SIRENS.songM ? { sirens: s, power: 1 - d / SIRENS.songM } : null;
}

/** The share of her speed a ship keeps: the crew listens. */
export const songSpeed = (world: Pick<World, 'sirens'>, ship: { x: number; y: number }): number => (songAt(world, ship) ? SIRENS.songSpeed : 1);

/**
 * The song pulls the wheel: how fast she turns to the rock by herself (radians a second, + = clockwise). It is a share of her own rudder, and a
 * smaller one while somebody holds the wheel, so the rudder always wins.
 */
export function songTurn(world: Pick<World, 'sirens'>, ship: ShipState, params: ShipParams, steer: number): number {
  const at = songAt(world, ship);
  if (!at || ship.aground) return 0;
  const rel = angleDiff(ship.headingRad, Math.atan2(at.sirens.y - ship.y, at.sirens.x - ship.x));
  const share = Math.abs(ship.rudder) > 0.1 ? SIRENS.pullHeld : SIRENS.pull;
  return params.turnRate * steer * share * Math.max(-1, Math.min(1, rel * 2)) * (0.5 + 0.5 * at.power);
}

/** Where the helmsman of this ship steers now instead of on her route: the rock. Null: he has his wits about him. */
export function lureOf(world: Pick<World, 'sirens'>, ship: ShipState): number | null {
  const at = songAt(world, ship);
  return at ? Math.atan2(at.sirens.y - ship.y, at.sirens.x - ship.x) : null;
}

/** The song is over: the reward, or the leak. */
function end(world: World, st: SirenState, why: 'gun' | 'held' | 'rocks' | 'dawn', ship?: ShipState): void {
  const s = st.now;
  if (!s) return;
  delete st.now;
  st.nextTick = world.tick + SIRENS.gapSeconds * TPS;
  world.events.push({ type: 'sirensGone', id: s.id, x: Math.round(s.x), y: Math.round(s.y), why, ...(ship ? { shipId: ship.id } : {}) });
  if (!ship) return;
  if (why === 'rocks') {
    ship.wounds = { ...ship.wounds, leak: Math.max(ship.wounds?.leak ?? 0, SIRENS.leak) };
    ship.woundedBy ??= ship.id;
    world.events.push({ type: 'wound', shipId: ship.id, byShipId: ship.woundedBy, kind: 'leak', stage: 'hit' });
    return;
  }
  const h = makeHappening(world, 'flotsam', { x: s.findX, y: s.findY });
  h.seenBy.push(ship.id);
  (world.happenings ??= []).push(h);
  world.events.push({ type: 'happeningBorn', id: h.id, kind: h.kind, x: h.x, y: h.y });
}

const afloat = (world: World, id: number): ShipState | undefined => world.ships.find((q) => q.id === id && !q.sunk && !q.struck);

/** Every step, after the guns. */
export function stepSirens(world: World, islands: readonly Island[] = ISLANDS): void {
  if (world.arena || !world.daylight) return;
  const st = sirensOf(world);
  const mine = humanIds(world);
  const s = st.now;
  if (s) {
    // thunder breaks a song
    for (const e of world.events) {
      if (e.type !== 'gunFired') continue;
      const by = world.ships.find((q) => q.id === e.shipId);
      if (by && songAt(world, by)) return end(world, st, 'gun', mine.includes(by.id) ? by : undefined);
    }
    for (const id of mine) {
      const me = afloat(world, id);
      if (!me || boardingOf(world, id)) continue;
      const near = songAt(world, me) !== null;
      const d = Math.hypot(s.x - me.x, s.y - me.y);
      if (near && (me.aground || d <= SIRENS.rocksM + (SHIP_CLASSES[me.shipClass]?.length ?? 40) / 2)) return end(world, st, 'rocks', me);
      if (world.tick % SIRENS.everyTicks !== 0) continue;
      const heard = s.heard[id];
      if (near) {
        s.heard[id] = (heard ?? 0) + 1;
        if (heard === undefined) world.events.push({ type: 'sirensSong', id: s.id, shipId: id });
      } else if ((heard ?? 0) >= SIRENS.holdSeconds) return end(world, st, 'held', me);
    }
    if (world.tick >= s.untilTick || lightNow(world) > 0.6) end(world, st, 'dawn');
    return;
  }
  if (world.tick % SIRENS.everyTicks !== 0 || world.tick < st.nextTick || lightNow(world) > 0.3) return;
  if (nextRandom(st) >= SIRENS.chance) return;
  const pool = mine.map((id) => afloat(world, id)).filter((q): q is ShipState => q !== undefined && !q.aground && !boardingOf(world, q.id) && !foeInSight(world, q, SIRENS.foeM));
  const me = pool[Math.floor(nextRandom(st) * pool.length)];
  const at = me && rockAhead(world, me, islands);
  if (!at) return;
  st.seq += 1;
  st.now = { id: st.seq, ...at, bornTick: world.tick, untilTick: world.tick + SIRENS.lifeSeconds * TPS, heard: {} };
  world.events.push({ type: 'sirensBorn', id: st.seq, x: Math.round(at.x), y: Math.round(at.y) });
}
