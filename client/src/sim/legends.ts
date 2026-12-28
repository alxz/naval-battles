// LS-7: the pale ghost of LS-5 is now called THE DROWNED in the texts (the code keeps `ghost`); the real Flying Dutchman is `dutchman`.
// LS-5 (D110, docs/living-sea-plan-en.md section 6): the light legends. A historical sea with a little of the old sailors' tales.
//   whirlpool       the sea turns in deep open water: a pull toward the core, a swirl, hull / sails / men lost in the core.
//                   Announced 20 s before it pulls. Bots keep away (weatherSeamanship in sim/bot.ts).
//   the Flying Dutchman   at night (or in thick fog) a pale green frigate with torn sails wanders the open sea. The crews cry out
//                   in terror. Half of them are an OMEN (harmless, cannot be hit: follow her for 3 minutes and she fades and
//                   leaves a map) and half CURSED (a ball hurts her; near her the guns load slower, men leap overboard, a ghostly
//                   salvo now and then; sunk, she leaves a chest of 700-1000 gold for the one who hurt her most).
//   kraken          in the north only: six tentacles grab ships near it. Round shot, grape and chain cut them (chain least);
//                   the crew's axes slowly wear a holding tentacle, so nobody is held for ever. Three tentacles cut: it dives and
//                   the gold is shared by the damage dealt. Left alone it dives without a purse.
// Own seeded dice (`world.legends.rngState`), so no other dice move. Numbers in data/legends.json. No `Math.random`, no `Date`.
import { BY_GHOST_SHIP, BY_KRAKEN, BY_WHIRLPOOL } from './causes';
import legendsJson from '../data/legends.json';
import mythsJson from '../data/myths.json';
import { humanIds } from './captains';
import { crewOf } from './condition';
import { ISLANDS, SHIP_CLASSES, WORLD } from './data';
import { damageHull } from './damage';
import { lightNow } from './daylight';
import { distanceToLand } from './land';
import { PORTS } from './port';
import { nextRandom } from './random';
import { giveMap } from './treasure';
import { bearHydra, stepHydra, strikeHydra } from './hydra';
import { tellFriend } from './friends';
import { isOutlaw } from './payouts';
import { AMMO } from './data';
import type { Ball, Curse, Dutchman, Ghost, Island, Kraken, LegendParams, LegendState, ShipState, Whirlpool, World } from './types';

export const LEGENDS: LegendParams = legendsJson as unknown as LegendParams;
const TPS = 30;

/** The state, made at the first need with its own dice. */
export function legendsOf(world: World): LegendState {
  return (world.legends ??= { rngState: (world.rngState ^ 0x51ed270b) | 0, seq: 0, whirlpools: [], born: { whirlpool: 0, omen: 0, cursed: 0, kraken: 0, dutchman: 0 } });
}

function between(r: { rngState: number }, min: number, max: number): number {
  return min + nextRandom(r) * (max - min);
}

function afloat(world: World): ShipState[] {
  return world.ships.filter((s) => !s.sunk);
}

/** Open sea with room to spare, far from every port? */
function goodWater(x: number, y: number, p: LegendParams): boolean {
  const margin = (WORLD.stormBandM ?? 0) + p.edgeM;
  if (x < WORLD.minX + margin || x > WORLD.maxX - margin || y < WORLD.minY + margin || y > WORLD.maxY - margin) return false;
  return PORTS.every((port) => Math.hypot(port.x - x, port.y - y) >= p.minPortM);
}

/** Nobody sees this place now. */
function unseen(world: World, x: number, y: number, seeM: number): boolean {
  return world.ships.every((s) => s.sunk || Math.hypot(s.x - x, s.y - y) > seeM);
}

/** A place 900-2500 m from this ship (ahead of her within the cone), or null after a few tries. */
function placeNear(world: World, anchor: ShipState, minLandM: number, p: LegendParams, islands: readonly Island[], extra?: (x: number, y: number) => boolean): { x: number; y: number } | null {
  const lg = legendsOf(world);
  const cone = (p.aheadDeg * Math.PI) / 180;
  for (let t = 0; t < 16; t++) {
    const a = anchor.headingRad + (nextRandom(lg) * 2 - 1) * cone;
    const d = between(lg, p.nearMinM, p.nearMaxM);
    const x = anchor.x + Math.cos(a) * d;
    const y = anchor.y + Math.sin(a) * d;
    if (!goodWater(x, y, p) || !unseen(world, x, y, 700)) continue;
    if (distanceToLand(x, y, islands).distance < minLandM) continue;
    if (extra && !extra(x, y)) continue;
    return { x, y };
  }
  return null;
}

function anchorShip(world: World): ShipState | undefined {
  const lg = legendsOf(world);
  const humans = humanIds(world).map((id) => world.ships.find((s) => s.id === id)).filter((s): s is ShipState => !!s && !s.sunk);
  const pool = humans.length > 0 ? humans : afloat(world);
  return pool.length > 0 ? pool[Math.floor(nextRandom(lg) * pool.length)] : undefined;
}

/** Is it dark enough (night) or thick enough (fog on her) for a ghost? A world with no daylight has no ghosts. */
export function ghostWeather(world: World, p: LegendParams = LEGENDS): boolean {
  void p;
  return !!world.daylight && lightNow(world) < 0.5;
}

// ---------- whirlpool ----------

/** The pull of whirlpools on this ship's position: strength 0..1 inside the pull radius (1 in the core). Null outside. */
export function whirlpoolAt(world: World, x: number, y: number, p: LegendParams = LEGENDS): { pool: Whirlpool; dist: number } | null {
  for (const w of world.legends?.whirlpools ?? []) {
    if (world.tick < w.activeTick) continue;
    const d = Math.hypot(w.x - x, w.y - y);
    if (d <= p.whirlpool.pullRadiusM) return { pool: w, dist: d };
  }
  return null;
}

/** The nearest whirlpool (active or warned) of a ship within this distance, for the bots' helm. */
export function legendNear(world: World, ship: ShipState, p: LegendParams = LEGENDS): { x: number; y: number; r: number } | null {
  const lg = world.legends;
  const sirens = world.sirens?.now;
  if (!lg && !sirens) return null;
  let best: { x: number; y: number; r: number } | null = null;
  let bestD = Infinity;
  const consider = (x: number, y: number, r: number): void => {
    const d = Math.hypot(x - ship.x, y - ship.y);
    if (d < r * 1.5 && d < bestD) {
      bestD = d;
      best = { x, y, r };
    }
  };
  if (sirens) consider(sirens.x, sirens.y, mythsJson.sirens.avoidM); // FUN-2
  if (!lg) return best;
  for (const w of lg.whirlpools) consider(w.x, w.y, p.whirlpool.avoidM);
  if (lg.ghost && lg.ghost.kind === 'cursed') consider(lg.ghost.x, lg.ghost.y, p.ghost.avoidM);
  if (lg.kraken) consider(lg.kraken.x, lg.kraken.y, p.kraken.avoidM);
  if (lg.hydra) consider(lg.hydra.x, lg.hydra.y, p.hydra.avoidM);
  return best;
}

function stepWhirlpools(world: World, p: LegendParams): void {
  const lg = legendsOf(world);
  const wp = p.whirlpool;
  const dt = 1 / TPS;
  for (let i = lg.whirlpools.length - 1; i >= 0; i--) {
    const w = lg.whirlpools[i]!;
    if (world.tick >= w.untilTick) {
      lg.whirlpools.splice(i, 1);
      world.events.push({ type: 'whirlpoolGone', id: w.id });
      continue;
    }
    if (world.tick < w.activeTick) continue; // the warning: it only shows
    for (const ship of afloat(world)) {
      const d = Math.hypot(w.x - ship.x, w.y - ship.y);
      if (d > wp.pullRadiusM) continue;
      const near = 1 - d / wp.pullRadiusM; // 0 at the edge, 1 in the middle
      const toward = Math.atan2(w.y - ship.y, w.x - ship.x);
      ship.x += Math.cos(toward) * wp.pullMps * near * dt;
      ship.y += Math.sin(toward) * wp.pullMps * near * dt;
      ship.headingRad += ((wp.swirlDegPerS * Math.PI) / 180) * near * dt;
      if (d <= wp.coreM) {
        const params = SHIP_CLASSES[ship.shipClass];
        if (!params) continue;
        ship.sails = Math.max(0, (ship.sails ?? params.sailPoints) - params.sailPoints * wp.sailsPerS * dt);
        const hull = params.hullPoints * wp.hullPerS * dt;
        damageHull(world, ship, hull, BY_WHIRLPOOL, PORTS, true);
        let men = 0;
        if (world.tick % Math.round(wp.manEveryS * TPS) === 0 && crewOf(ship) > 1) {
          ship.crew = crewOf(ship) - 1;
          men = 1;
        }
        if (world.tick % TPS === 0 || men > 0) world.events.push({ type: 'whirlpoolHit', shipId: ship.id, id: w.id, hull: Math.round(hull * TPS * 10) / 10, men });
      }
    }
  }
}

// ---------- the Flying Dutchman ----------

export const GHOST_CRIES: readonly string[] = [
  'GOD HAVE MERCY: THE DROWNED!',
  'THE BOSUN FALLS ON HIS KNEES AND PRAYS',
  'MEN CROSS THEMSELVES: A GREEN LIGHT ON HER MASTS',
  'I SEE MY DEAD BROTHER ON HER DECK!',
  'NO WIND, NO WAKE, AND SHE SAILS ON',
  'THE LOOKOUT SCREAMS AND WILL NOT COME DOWN',
  'THE COOK THROWS HIS SALT TO THE SEA',
  'CAPTAIN, TURN AWAY: SHE TAKES THE LIVING!',
];

function makeGhost(world: World, anchor: ShipState, p: LegendParams, islands: readonly Island[]): void {
  const lg = legendsOf(world);
  const gp = p.ghost;
  const at = placeNear(world, anchor, gp.minLandM, p, islands);
  if (!at) return;
  lg.seq += 1;
  const kind = nextRandom(lg) < gp.cursedShare ? 'cursed' : 'omen';
  const ghost: Ghost = {
    id: lg.seq,
    kind,
    x: at.x,
    y: at.y,
    headingRad: nextRandom(lg) * Math.PI * 2,
    speed: gp.speedMps,
    bornTick: world.tick,
    untilTick: world.tick + Math.round(between(lg, gp.lifeMinS, gp.lifeMaxS) * TPS),
    hull: gp.hullMax,
    hullMax: gp.hullMax,
    follow: {},
    damage: {},
    nextSalvoTick: world.tick + gp.salvoEveryS * TPS,
    nextLeapTick: world.tick + gp.leapEveryS * TPS,
    nextCryTick: world.tick,
  };
  lg.ghost = ghost;
  lg.born[kind === 'cursed' ? 'cursed' : 'omen'] += 1;
  world.events.push({ type: 'ghostBorn', id: ghost.id, kind, x: Math.round(at.x), y: Math.round(at.y) });
}

/** The distance from a ship to the ghost within which the ghost counts as "near" for the effects of a cursed one. */
export function nearGhost(world: World, ship: ShipState, rangeM: number): Ghost | null {
  const g = world.legends?.ghost;
  if (!g) return null;
  return Math.hypot(g.x - ship.x, g.y - ship.y) <= rangeM ? g : null;
}

/** The reload factor for a ship near a cursed Dutchman (1 when not near; used by sim/guns.ts). */
export function ghostReloadFactor(world: World, ship: ShipState, p: LegendParams = LEGENDS): number {
  const g = nearGhost(world, ship, p.ghost.cursedRangeM);
  return g && g.kind === 'cursed' ? p.ghost.reloadFactor : 1;
}

function endGhost(world: World, why: 'time' | 'dawn'): void {
  const lg = legendsOf(world);
  const g = lg.ghost;
  if (!g) return;
  void why;
  delete lg.ghost;
  world.events.push({ type: 'ghostGone', id: g.id });
}

function stepGhost(world: World, p: LegendParams, islands: readonly Island[]): void {
  const lg = legendsOf(world);
  const g = lg.ghost;
  const gp = p.ghost;
  if (!g) return;
  const dt = 1 / TPS;
  // she wanders: a slow turn that changes now and then; never into land
  g.headingRad += ((gp.turnDegPerS * Math.PI) / 180) * Math.sin((world.tick + g.id * 97) / 400) * dt;
  const nx = g.x + Math.cos(g.headingRad) * g.speed * dt;
  const ny = g.y + Math.sin(g.headingRad) * g.speed * dt;
  if (distanceToLand(nx, ny, islands).distance < 200 || !goodWater(nx, ny, p)) g.headingRad += Math.PI * 0.5 * dt * 3;
  else {
    g.x = nx;
    g.y = ny;
  }
  if (world.tick >= g.untilTick || (!ghostWeather(world, p) && world.tick - g.bornTick > 20 * TPS && lightNow(world) > 0.8)) {
    endGhost(world, world.tick >= g.untilTick ? 'time' : 'dawn');
    return;
  }
  if (world.tick % TPS !== 0) return; // the rest once a second
  // omen: follow her for a long time and she fades, leaving a map to the first follower (LAN: whoever has followed longest)
  for (const ship of afloat(world)) {
    const d = Math.hypot(g.x - ship.x, g.y - ship.y);
    if (d > gp.cryRangeM) continue;
    // the terror: a line from the list, every cryEveryS seconds, to every ship in range
    if (world.tick >= g.nextCryTick && (humanIds(world).includes(ship.id) || false)) {
      g.nextCryTick = world.tick + gp.cryEveryS * TPS;
      world.events.push({ type: 'ghostCry', shipId: ship.id, ghostId: g.id, line: (g.id * 3 + Math.floor(world.tick / TPS / gp.cryEveryS)) % GHOST_CRIES.length });
    }
    const bot = world.bots.find((b) => b.shipId === ship.id);
    if (bot && d <= gp.fearRangeM) bot.fear = Math.min(1, (bot.fear ?? 0) + gp.fearPerS);
    if (g.kind === 'omen' && d <= gp.followM) g.follow[ship.id] = (g.follow[ship.id] ?? 0) + 1;
  }
  if (g.kind === 'omen') {
    const best = Object.entries(g.follow).sort((a, b) => b[1] - a[1])[0];
    if (best && best[1] >= gp.followSeconds) {
      const shipId = Number(best[0]);
      const map = giveMap(world, shipId, 'clue', islands);
      delete lg.ghost;
      world.events.push({ type: 'ghostFaded', id: g.id, shipId, clue: !!map });
      world.events.push({ type: 'ghostGone', id: g.id });
      return;
    }
    return;
  }
  // cursed: a man leaps overboard, now and then a ghostly salvo, for the ships near her
  for (const ship of afloat(world)) {
    const d = Math.hypot(g.x - ship.x, g.y - ship.y);
    if (d <= gp.cursedRangeM && world.tick >= g.nextLeapTick && crewOf(ship) > 3) {
      g.nextLeapTick = world.tick + Math.round(between(lg, gp.leapEveryS * 0.9, gp.leapEveryS * 1.1) * TPS);
      ship.crew = crewOf(ship) - 1;
      world.events.push({ type: 'ghostLeap', shipId: ship.id, ghostId: g.id });
    }
  }
  if (world.tick >= g.nextSalvoTick) {
    let target: ShipState | undefined;
    let td = gp.salvoRangeM;
    for (const ship of afloat(world)) {
      const d = Math.hypot(g.x - ship.x, g.y - ship.y);
      if (d < td) {
        td = d;
        target = ship;
      }
    }
    g.nextSalvoTick = world.tick + Math.round(between(lg, gp.salvoEveryS * 0.8, gp.salvoEveryS * 1.2) * TPS);
    if (target) {
      const params = SHIP_CLASSES[target.shipClass];
      if (params) {
        const hull = params.hullPoints * gp.salvoHull;
        const men = Math.min(crewOf(target), Math.round(between(lg, gp.salvoMen[0], gp.salvoMen[1])));
        target.crew = crewOf(target) - men;
        damageHull(world, target, hull, BY_GHOST_SHIP, PORTS, true);
        world.events.push({ type: 'ghostSalvo', ghostId: g.id, shipId: target.id, hull: Math.round(hull), men });
      }
    }
  }
}

/** A cursed Dutchman takes a hit: damage by ball; at 0 she sinks and the chest goes to the one who hurt her most. */
function hurtGhost(world: World, ball: Ball, p: LegendParams): void {
  const lg = legendsOf(world);
  const g = lg.ghost!;
  const base = ball.damage ?? 27;
  const dmg = (ball.ammo ?? 'round') === 'round' ? base : base * 0.3;
  g.hull = Math.max(0, g.hull - dmg);
  g.damage[ball.shipId] = (g.damage[ball.shipId] ?? 0) + dmg;
  if (g.hull > 0) return;
  const top = Object.entries(g.damage).sort((a, b) => b[1] - a[1] || Number(a[0]) - Number(b[0]))[0];
  const shipId = top ? Number(top[0]) : ball.shipId;
  const gold = Math.round(between(lg, p.ghost.goldMin, p.ghost.goldMax));
  const winner = world.ships.find((s) => s.id === shipId);
  if (winner && !winner.sunk) winner.gold = (winner.gold ?? 0) + gold;
  const map = winner && !winner.sunk ? giveMap(world, shipId, 'clue') : null;
  delete lg.ghost;
  world.events.push({ type: 'ghostDestroyed', id: g.id, shipId, gold, clue: !!map });
  world.events.push({ type: 'ghostGone', id: g.id });
}


// ---------- the real Flying Dutchman (LS-7) ----------
// An EMPTY black ship under torn sails crosses the open sea ahead of a captain. She is a harbinger. From the tick a lookout sees her
// (`dutchmanMet`) the captain has `graceS` seconds to sink her. Sunk in time: a treasure map, two norms of grape shot, a norm of chain
// shot and a chest (twice as much when it took no more than `fastS` seconds). Not sunk in time: she melts away and for `curseS` seconds
// the pirates and renegades are told where you are every `tellEveryS` seconds (they come from `huntRangeM` away).

function makeDutchman(world: World, anchor: ShipState, p: LegendParams, islands: readonly Island[]): void {
  const lg = legendsOf(world);
  const dp = p.dutchman;
  const at = placeNear(world, anchor, dp.minLandM, p, islands);
  if (!at) return;
  lg.seq += 1;
  // she sails ACROSS the captain's way: aimed at a point ahead of his bow, a little to one side
  const side = nextRandom(lg) < 0.5 ? -1 : 1;
  const ahead = { x: anchor.x + Math.cos(anchor.headingRad) * 900 - Math.sin(anchor.headingRad) * 500 * side, y: anchor.y + Math.sin(anchor.headingRad) * 900 + Math.cos(anchor.headingRad) * 500 * side };
  const d: Dutchman = {
    id: lg.seq,
    x: at.x,
    y: at.y,
    headingRad: Math.atan2(ahead.y - at.y, ahead.x - at.x),
    speed: dp.speedMps,
    bornTick: world.tick,
    untilTick: world.tick + dp.lifeS * TPS,
    hull: dp.hullMax,
    hullMax: dp.hullMax,
    damage: {},
  };
  lg.dutchman = d;
  lg.born.dutchman = (lg.born.dutchman ?? 0) + 1;
  world.events.push({ type: 'dutchmanBorn', id: d.id, x: Math.round(at.x), y: Math.round(at.y) });
}

function endDutchman(world: World, cursed: boolean, shipId?: number): void {
  const lg = legendsOf(world);
  const d = lg.dutchman;
  if (!d) return;
  delete lg.dutchman;
  world.events.push({ type: 'dutchmanGone', id: d.id, cursed, ...(shipId !== undefined ? { shipId } : {}) });
}

/** The ships a Dutchman-cursed captain is hunted by: outlaw warships of the other team within the hunting range. */
function hunters(world: World, target: ShipState, p: LegendParams): ShipState[] {
  const out: ShipState[] = [];
  for (const s of world.ships) {
    if (s.sunk || s.id === target.id || s.prizeOf || s.team === target.team) continue;
    const params = SHIP_CLASSES[s.shipClass];
    if (!params || params.trader || !isOutlaw(world, s)) continue;
    if (Math.hypot(s.x - target.x, s.y - target.y) > p.dutchman.huntRangeM) continue;
    out.push(s);
  }
  return out;
}

/** The curse is on this ship now. */
export function cursedBy(world: World, shipId: number): boolean {
  return !!world.legends?.curses?.some((c) => c.shipId === shipId);
}

/** QB-4: put the hunt of the outlaws on a ship (the Dutchman's curse, for the pirates' map). */
export function startCurse(world: World, shipId: number, why?: 'map', p: LegendParams = LEGENDS): void {
  const target = world.ships.find((s) => s.id === shipId);
  if (!target || target.sunk) return;
  const lg = legendsOf(world);
  const dp = p.dutchman;
  lg.curses = (lg.curses ?? []).filter((c) => c.shipId !== shipId);
  lg.curses.push({ shipId, untilTick: world.tick + dp.curseS * TPS, nextTellTick: world.tick });
  world.events.push({ type: 'dutchmanCurse', shipId, minutes: Math.round(dp.curseS / 60), hunters: hunters(world, target, p).length, ...(why ? { why } : {}) });
}

/** QB-4: call the kraken near a ship in the far north (for the beak job). False if one lives already or no place was found. */
export function summonKraken(world: World, ship: ShipState, islands: readonly Island[] = ISLANDS, p: LegendParams = LEGENDS): boolean {
  const lg = legendsOf(world);
  if (lg.kraken) return false;
  makeKraken(world, ship, p, islands);
  if (lg.kraken) return true;
  // no good place by the usual rules (land, ports, a ship in sight): the job needs her, so she rises in open water a little way off
  for (let i = 0; i < 12; i++) {
    const a = ship.headingRad + (i / 12) * Math.PI * 2;
    const x = ship.x + Math.cos(a) * 1100;
    const y = ship.y + Math.sin(a) * 1100;
    if (distanceToLand(x, y, islands).distance < 350) continue;
    raiseKraken(world, { x, y }, p);
    return true;
  }
  return false;
}

/** QB-4: is this ship far enough north for the kraken's water? */
export function inKrakenWater(ship: ShipState, p: LegendParams = LEGENDS): boolean {
  return ship.y < p.kraken.maxY + p.nearMaxM;
}

function stepCurses(world: World, p: LegendParams): void {
  const curses = world.legends?.curses;
  if (!curses || curses.length === 0) return;
  const keep: Curse[] = [];
  for (const c of curses) {
    const ship = world.ships.find((s) => s.id === c.shipId);
    if (!ship || ship.sunk) {
      world.events.push({ type: 'curseEnded', shipId: c.shipId, why: 'sunk' });
      continue;
    }
    if (world.tick >= c.untilTick) {
      world.events.push({ type: 'curseEnded', shipId: c.shipId, why: 'time' });
      continue;
    }
    if (world.tick >= c.nextTellTick) {
      c.nextTellTick = world.tick + p.dutchman.tellEveryS * TPS;
      for (const h of hunters(world, ship, p)) {
        const bot = world.bots.find((b) => b.shipId === h.id);
        if (bot && !h.struck) tellFriend(world, bot, h.id, ship);
      }
    }
    keep.push(c);
  }
  world.legends!.curses = keep;
}

function stepDutchman(world: World, p: LegendParams, islands: readonly Island[]): void {
  const lg = legendsOf(world);
  const d = lg.dutchman;
  const dp = p.dutchman;
  if (!d) return;
  const dt = 1 / TPS;
  // she sails on, a slow wander, and turns away from land and from the edge
  d.headingRad += ((dp.turnDegPerS * Math.PI) / 180) * Math.sin((world.tick + d.id * 131) / 500) * dt;
  const nx = d.x + Math.cos(d.headingRad) * d.speed * dt;
  const ny = d.y + Math.sin(d.headingRad) * d.speed * dt;
  if (distanceToLand(nx, ny, islands).distance < 250 || !goodWater(nx, ny, p)) d.headingRad += Math.PI * 0.5 * dt * 3;
  else {
    d.x = nx;
    d.y = ny;
  }
  if (world.tick % TPS !== 0) return;
  if (d.metTick === undefined) {
    // the first captain (a human) whose lookout sees her starts the clock
    for (const id of humanIds(world)) {
      const ship = world.ships.find((s) => s.id === id);
      if (!ship || ship.sunk || Math.hypot(ship.x - d.x, ship.y - d.y) > dp.seeM) continue;
      d.metTick = world.tick;
      d.metBy = ship.id;
      d.untilTick = world.tick + (dp.graceS + dp.fadeS) * TPS;
      world.events.push({ type: 'dutchmanMet', id: d.id, shipId: ship.id, graceSeconds: dp.graceS });
      break;
    }
    if (d.metTick === undefined && world.tick >= d.untilTick) endDutchman(world, false); // nobody came: she melts into the mist
    return;
  }
  if (world.tick >= d.metTick + dp.graceS * TPS) {
    // the time is lost: she melts away and the hunt begins on the one who met her
    const target = world.ships.find((s) => s.id === d.metBy);
    const shipId = d.metBy;
    endDutchman(world, true, shipId);
    if (target && !target.sunk) {
      (lg.curses ??= []).push({ shipId: target.id, untilTick: world.tick + dp.curseS * TPS, nextTellTick: world.tick });
      world.events.push({ type: 'dutchmanCurse', shipId: target.id, minutes: Math.round(dp.curseS / 60), hunters: hunters(world, target, p).length });
    }
  }
}

/** A ball strikes the Dutchman: damage by ball; at 0 she sinks and the prize goes to the one who hurt her most (in time, always: she is gone after). */
function hurtDutchman(world: World, ball: Ball, p: LegendParams): void {
  const lg = legendsOf(world);
  const d = lg.dutchman!;
  const dp = p.dutchman;
  const base = ball.damage ?? 27;
  const dmg = (ball.ammo ?? 'round') === 'round' ? base : base * 0.3;
  d.hull = Math.max(0, d.hull - dmg);
  d.damage[ball.shipId] = (d.damage[ball.shipId] ?? 0) + dmg;
  world.events.push({ type: 'dutchmanHit', id: d.id, x: Math.round(d.x), y: Math.round(d.y), shipId: ball.shipId });
  if (d.hull > 0) return;
  const top = Object.entries(d.damage).sort((a, b) => b[1] - a[1] || Number(a[0]) - Number(b[0]))[0];
  const shipId = top ? Number(top[0]) : ball.shipId;
  const winner = world.ships.find((s) => s.id === shipId);
  const fast = d.metTick !== undefined && world.tick - d.metTick <= dp.fastS * TPS;
  const gold = Math.round(between(lg, dp.goldMin, dp.goldMax) * (fast ? dp.fastGoldFactor : 1));
  let grape = 0;
  let chain = 0;
  let clue = false;
  if (winner && !winner.sunk) {
    winner.gold = (winner.gold ?? 0) + gold;
    const left = (winner.ammoLeft ??= { chain: AMMO.startBroadsides.chain, grape: AMMO.startBroadsides.grape });
    grape = Math.round(AMMO.startBroadsides.grape * dp.grapeNorms);
    chain = Math.round(AMMO.startBroadsides.chain * dp.chainNorms);
    left.grape += grape;
    left.chain += chain;
    clue = !!giveMap(world, shipId, 'clue');
  }
  delete lg.dutchman;
  world.events.push({ type: 'dutchmanSunk', id: d.id, x: Math.round(d.x), y: Math.round(d.y), shipId, fast, gold, clue, grape, chain });
}

// ---------- kraken ----------

function makeKraken(world: World, anchor: ShipState, p: LegendParams, islands: readonly Island[]): void {
  const kp = p.kraken;
  const at = placeNear(world, anchor, kp.minLandM, p, islands, (x, y) => y <= kp.maxY && PORTS.every((q) => Math.hypot(q.x - x, q.y - y) >= kp.minPortM));
  if (!at) return;
  raiseKraken(world, at, p);
}

/** The kraken rises at `at` (tentacles round her, a warning first). */
function raiseKraken(world: World, at: { x: number; y: number }, p: LegendParams): void {
  const lg = legendsOf(world);
  const kp = p.kraken;
  lg.seq += 1;
  const tentacles = [];
  for (let i = 0; i < kp.tentacles; i++) {
    const a = (i / kp.tentacles) * Math.PI * 2;
    tentacles.push({ x: at.x + Math.cos(a) * 50, y: at.y + Math.sin(a) * 50, hp: kp.tentacleHp, cut: false });
  }
  const k: Kraken = { id: lg.seq, x: at.x, y: at.y, activeTick: world.tick + kp.warnSeconds * TPS, untilTick: world.tick + kp.lifeSeconds * TPS, tentacles, damage: {}, lastNearTick: world.tick };
  lg.kraken = k;
  lg.born.kraken += 1;
  world.events.push({ type: 'krakenBorn', id: k.id, x: Math.round(at.x), y: Math.round(at.y), activeInSeconds: kp.warnSeconds });
}

function dive(world: World, slain: boolean): void {
  const lg = legendsOf(world);
  const k = lg.kraken;
  if (!k) return;
  delete lg.kraken;
  world.events.push({ type: 'krakenGone', id: k.id, slain });
}

function stepKraken(world: World, p: LegendParams): void {
  const lg = legendsOf(world);
  const k = lg.kraken;
  const kp = p.kraken;
  if (!k) return;
  const dt = 1 / TPS;
  if (world.tick >= k.untilTick) return dive(world, false);
  if (world.tick < k.activeTick) return; // the boiling sea before it rises
  if (world.tick % TPS === 0) {
    if (afloat(world).some((s) => Math.hypot(s.x - k.x, s.y - k.y) <= kp.lonelyM)) k.lastNearTick = world.tick;
    else if (world.tick - k.lastNearTick >= kp.lonelySeconds * TPS) return dive(world, false);
  }
  const ships = afloat(world);
  for (const [i, t] of k.tentacles.entries()) {
    if (t.cut) continue;
    const held = t.holds !== undefined ? ships.find((s) => s.id === t.holds) : undefined;
    if (t.holds !== undefined && (!held || Math.hypot(held.x - k.x, held.y - k.y) > kp.reachM + 80)) delete t.holds;
    if (held && t.holds !== undefined) {
      // holding: the tip follows the ship, her way is stopped, the hull is crushed, a man is lost now and then, the axes wear the arm
      t.x = held.x;
      t.y = held.y;
      held.speed = Math.min(held.speed, 0.4);
      const params = SHIP_CLASSES[held.shipClass];
      if (params) damageHull(world, held, params.hullPoints * kp.hullPerS * dt, BY_KRAKEN, PORTS, true);
      if (world.tick % Math.round(kp.manEveryS * TPS) === (i * 17) % Math.round(kp.manEveryS * TPS) && crewOf(held) > 1) held.crew = crewOf(held) - 1;
      t.hp -= kp.axePerS * dt;
      if (t.hp <= 0) {
        t.cut = true;
        delete t.holds;
      }
      continue;
    }
    // hunting: the tip creeps toward the nearest ship inside seekM, never farther than reachM from the body
    let target: ShipState | undefined;
    let td = kp.seekM;
    for (const s of ships) {
      const d = Math.hypot(s.x - k.x, s.y - k.y);
      if (d < td) {
        td = d;
        target = s;
      }
    }
    const goalX = target ? target.x : k.x + Math.cos((i / kp.tentacles) * Math.PI * 2 + world.tick / 300) * 60;
    const goalY = target ? target.y : k.y + Math.sin((i / kp.tentacles) * Math.PI * 2 + world.tick / 300) * 60;
    const dx = goalX - t.x;
    const dy = goalY - t.y;
    const dd = Math.hypot(dx, dy) || 1;
    const step = Math.min(dd, kp.tipMps * dt);
    t.x += (dx / dd) * step;
    t.y += (dy / dd) * step;
    const fromBody = Math.hypot(t.x - k.x, t.y - k.y);
    if (fromBody > kp.reachM) {
      t.x = k.x + ((t.x - k.x) / fromBody) * kp.reachM;
      t.y = k.y + ((t.y - k.y) / fromBody) * kp.reachM;
    }
    const grabbed = ships.find((s) => Math.hypot(s.x - t.x, s.y - t.y) <= kp.grabM && !k.tentacles.some((o) => o !== t && o.holds === s.id));
    if (grabbed) {
      t.holds = grabbed.id;
      world.events.push({ type: 'krakenGrab', shipId: grabbed.id, krakenId: k.id });
    }
  }
  if (k.tentacles.filter((t) => t.cut).length >= kp.cutToDive) slayKraken(world, p);
}

function slayKraken(world: World, p: LegendParams): void {
  const lg = legendsOf(world);
  const k = lg.kraken!;
  const total = Object.values(k.damage).reduce((a, b) => a + b, 0);
  const gold = p.kraken.gold;
  let top = 0;
  let topId = -1;
  for (const [id, d] of Object.entries(k.damage)) {
    const ship = world.ships.find((s) => s.id === Number(id));
    if (!ship || ship.sunk || total <= 0) continue;
    const share = Math.round((gold * d) / total);
    ship.gold = (ship.gold ?? 0) + share;
    if (d > top) {
      top = d;
      topId = Number(id);
    }
    world.events.push({ type: 'krakenSlain', id: k.id, shipId: Number(id), gold: share, shares: Object.keys(k.damage).length });
  }
  void topId;
  dive(world, true);
}

/** A ball in this step (from -> its new place): does it strike a cursed Dutchman or a tentacle? True if it is spent. */
export function strikeLegends(world: World, ball: Ball, from: { x: number; y: number; z: number }, to: { x: number; y: number; z: number }, p: LegendParams = LEGENDS): boolean {
  const lg = world.legends;
  if (!lg || ball.shipId < 0) return false;
  const near = (cx: number, cy: number, r: number): boolean => {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = dx * dx + dy * dy;
    const t = len > 0 ? Math.max(0, Math.min(1, ((cx - from.x) * dx + (cy - from.y) * dy) / len)) : 0;
    return Math.hypot(from.x + dx * t - cx, from.y + dy * t - cy) <= r;
  };
  const g = lg.ghost;
  if (g && g.kind === 'cursed' && near(g.x, g.y, p.ghost.hitRadiusM) && from.z <= 25) {
    hurtGhost(world, ball, p);
    return true;
  }
  const dm = lg.dutchman;
  if (dm && near(dm.x, dm.y, p.dutchman.hitRadiusM) && from.z <= 25) {
    hurtDutchman(world, ball, p);
    return true;
  }
  if (strikeHydra(world, ball, from, near, p.hydra)) return true; // HYD-1
  const k = lg.kraken;
  if (k && world.tick >= k.activeTick) {
    for (const [i, t] of k.tentacles.entries()) {
      if (t.cut || !near(t.x, t.y, p.kraken.hitRadiusM) || from.z > p.kraken.topM) continue;
      const dmg = p.kraken.ammoDamage[ball.ammo ?? 'round'];
      t.hp = Math.max(0, t.hp - dmg);
      k.damage[ball.shipId] = (k.damage[ball.shipId] ?? 0) + dmg;
      if (t.hp <= 0) {
        t.cut = true;
        delete t.holds;
      }
      world.events.push({ type: 'krakenHit', shipId: ball.shipId, krakenId: k.id, tentacle: i, hp: Math.round(t.hp), cut: t.cut });
      return true;
    }
  }
  return false;
}

// ---------- births ----------

/** Every step: the three legends move; once a second new ones may be born (never in front of somebody's eyes). */
export function stepLegends(world: World, islands: readonly Island[] = ISLANDS, p: LegendParams = LEGENDS): void {
  const lg = legendsOf(world);
  stepWhirlpools(world, p);
  stepGhost(world, p, islands);
  stepDutchman(world, p, islands);
  stepCurses(world, p);
  stepKraken(world, p);
  stepHydra(world, p.hydra, islands); // HYD-1
  if (world.tick % p.everyTicks !== 0) return;
  const seconds = p.everyTicks / TPS;
  const chance = (perHour: number): boolean => nextRandom(lg) < (perHour / 3600) * seconds;
  if (lg.whirlpools.length < 1 && chance(p.whirlpool.perHour)) {
    const anchor = anchorShip(world);
    const at = anchor ? placeNear(world, anchor, p.whirlpool.minLandM, p, islands) : null;
    if (at) {
      lg.seq += 1;
      const w: Whirlpool = { id: lg.seq, x: at.x, y: at.y, activeTick: world.tick + p.whirlpool.warnSeconds * TPS, untilTick: world.tick + Math.round(between(lg, p.whirlpool.lifeMinS, p.whirlpool.lifeMaxS) * TPS) + p.whirlpool.warnSeconds * TPS };
      lg.whirlpools.push(w);
      lg.born.whirlpool += 1;
      world.events.push({ type: 'whirlpoolBorn', id: w.id, x: Math.round(at.x), y: Math.round(at.y), activeInSeconds: p.whirlpool.warnSeconds });
    }
  }
  if (!lg.ghost && ghostWeather(world, p) && chance(p.ghost.perHour)) {
    const anchor = anchorShip(world);
    if (anchor) makeGhost(world, anchor, p, islands);
  }
  if (!lg.dutchman && humanIds(world).length > 0 && chance(p.dutchman.perHour)) {
    const anchor = anchorShip(world);
    if (anchor) makeDutchman(world, anchor, p, islands);
  }
  if (!lg.kraken && chance(p.kraken.perHour)) {
    const anchor = anchorShip(world);
    if (anchor && anchor.y < p.kraken.maxY + p.nearMaxM) makeKraken(world, anchor, p, islands);
  }
  if (!lg.hydra && !lg.kraken && chance(p.hydra.perHour)) {
    const anchor = anchorShip(world);
    if (anchor && goodWater(anchor.x, anchor.y, p)) bearHydra(world, anchor, p.hydra, islands);
  }
}
