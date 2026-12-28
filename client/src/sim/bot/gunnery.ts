// AU2-11: the guns of a bot: which side, how high, where to aim, which shot, and is a friend or a hill in the way.
import { STEP_SECONDS } from '../time';
import { ammoGuns, ammoLeftOf, ammoOf } from '../ammo';
import { sailShare } from '../condition';
import { ballBlocked, terrainFor } from '../terrain';
import { degToRad, normalizeAngle } from '../angles';
import { BOTS, GUNS } from '../data';
import { batteryAmmo, isChaser, predictLanding } from '../guns';
import { clamp } from '../math';
import type { Point } from '../path';
import type { AmmoType, BotParams, GunParams, Island, ShipParams, ShipState, Side, World } from '../types';
import { protectedByPort } from '../law';
import type { Port } from '../port';

export const SIDES: Side[] = ['port', 'starboard'];

/**
 * The heading that turns `side` toward a point at this bearing, bent toward it when we are too
 * far and away from it when too close (so the bot keeps about `preferredRange`); the bend grows
 * smoothly with the distance from the preferred range.
 * Port faces left of the bow: to have the enemy to port, head 90 degrees clockwise of the bearing.
 */
export function broadsideHeading(bearingRad: number, distance: number, side: Side, p: BotParams): number {
  // A smooth pull toward the preferred range: no bend at it, the full bend `rangeBand` metres
  // or more away from it. (A dead band let the bot sit at its outer edge, at 180 m, for ever.)
  const bend = clamp((distance - p.preferredRange) / p.rangeBand, -1, 1);
  const b = degToRad(p.rangeBendDeg) * bend; // > 0: turn the bow toward the enemy
  return side === 'port' ? normalizeAngle(bearingRad + Math.PI / 2 - b) : normalizeAngle(bearingRad - Math.PI / 2 + b);
}

/** ST-1: the side to turn to the enemy so that the course leads toward her stern (bearing to her, her heading). */
export function sternSide(bearingRad: number, enemyHeadingRad: number): Side {
  // Enemy to port = our course is the bearing + 90 degrees. Take it when that points against her heading.
  return Math.cos(bearingRad + Math.PI / 2 - enemyHeadingRad) < 0 ? 'port' : 'starboard';
}

/**
 * The elevation that throws the middle ball `distance` metres from the ship's centre, by halving
 * the interval (the landing distance grows with the elevation up to the maximum).
 * Measured as if the ship lay still: our own motion is already in `aimPoint` (relative motion).
 * Returns null when the distance is out of reach.
 */
export function aimElevation(ship: ShipState, params: ShipParams, side: Side, distance: number, maxDeg: number): number | null {
  // M3 step 6e (speed): read from a table of landing distances (REACH_STEPS + 1 elevations, made once
  // per ship size and kind of shot) instead of flying 21 test balls every time a bot aims.
  const table = reachTable(ship, params, side, maxDeg, ammoGuns(batteryAmmo(ship, side)));
  const n = table.length - 1;
  if (distance > table[n]!) return null;
  if (distance <= table[0]!) return 0;
  let lo = 0;
  let hi = n;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (table[mid]! < distance) lo = mid;
    else hi = mid;
  }
  const t = (distance - table[lo]!) / (table[hi]! - table[lo]! || 1);
  return ((lo + t) / n) * maxDeg;
}

/** Elevation steps in a reach table (0 to maxDeg). */
const REACH_STEPS = 400;
const reachTables = new Map<string, Float64Array>();

/**
 * How far a ball lands from a ship lying still (from its middle), for elevations 0 .. maxDeg in
 * REACH_STEPS steps. The same for any place, heading and side, so it is made once per ship beam,
 * muzzle speed and top elevation.
 */
export function reachTable(ship: ShipState, params: ShipParams, side: Side, maxDeg: number, g: GunParams): Float64Array {
  const key = `${isChaser(side) ? `chaser ${params.length}` : params.beam}|${g.muzzleSpeed}|${g.gravity}|${maxDeg}`;
  let table = reachTables.get(key);
  if (!table) {
    table = new Float64Array(REACH_STEPS + 1);
    const still = { ...ship, x: 0, y: 0, headingRad: 0, speed: 0 };
    for (let i = 0; i <= REACH_STEPS; i++) {
      const p = predictLanding({ ...still, elevationDeg: (i / REACH_STEPS) * maxDeg }, params, side, STEP_SECONDS, g);
      table[i] = Math.hypot(p.x, p.y);
    }
    reachTables.set(key, table);
  }
  return table;
}

/**
 * Where to aim: the enemy's position after the flight time, as seen from our moving deck
 * (the ball keeps our speed, so it is the enemy's motion relative to ours that counts).
 */
export function aimPoint(ship: ShipState, enemy: ShipState, flightSeconds: number): { x: number; y: number } {
  const rvx = enemy.speed * Math.cos(enemy.headingRad) - ship.speed * Math.cos(ship.headingRad);
  const rvy = enemy.speed * Math.sin(enemy.headingRad) - ship.speed * Math.sin(ship.headingRad);
  return { x: enemy.x + rvx * flightSeconds, y: enemy.y + rvy * flightSeconds };
}

/** GN-2: metres of range one degree of elevation error is worth at about 150 m (the old aimErrorDeg is turned into a range error). */
export const BOT_METRES_PER_DEG = 24;
/** GN-2: a bot fires when this share of the guns that bear are loaded (a salvo, not a dribble). */
export const BOT_READY_SHARE = 0.75;

/**
 * M3 step 7b: does a shot at this elevation clear the land on its way to `to`? The ball's path is
 * taken as an arc from the gun (3 m) over the top (a quarter of the distance x tan(elevation))
 * down to the water: a hill or a cliff higher than that on the way stops the shot.
 */
export function shotClear(ship: ShipState, to: Point, elevationDeg: number, islands: readonly Island[]): boolean {
  const t = terrainFor(islands);
  const dist = Math.hypot(to.x - ship.x, to.y - ship.y);
  const apex = (dist * Math.tan(degToRad(elevationDeg))) / 4;
  const steps = Math.max(1, Math.ceil(dist / (t.cellM / 2)));
  for (let k = 1; k < steps; k++) {
    const f = k / steps;
    const z = GUNS.gunHeight * (1 - f) + 4 * apex * f * (1 - f);
    const x = ship.x + (to.x - ship.x) * f;
    const y = ship.y + (to.y - ship.y) * f;
    if (ballBlocked(t, { x, y, z }, { x, y, z })) return false;
  }
  return true;
}

/**
 * The bot's choice of ammunition, with a gap so that it does not switch back and forth:
 *   grape  closer than grapeRangeM (kept until grapeLeaveM): clear the enemy's deck
 *   chain  the enemy is chainSpeedGap faster and its sails still draw, and it is within the chain shot's reach
 *   round  otherwise (and whenever the wanted kind has run out)
 */
export function chooseAmmo(ship: ShipState, params: ShipParams, enemy: ShipState, distance: number, p: BotParams = BOTS, rammer = false, chainFirst = false): AmmoType {
  const now = ammoOf(ship);
  const grapeLimit = rammer ? p.rammerGrapeM : now === 'grape' ? p.grapeLeaveM : p.grapeRangeM;
  if (distance < grapeLimit && ammoLeftOf(ship, 'grape') > 0) return 'grape';
  const chainTable = reachTable(ship, params, 'port', GUNS.maxElevationDeg, ammoGuns('chain'));
  const reach = chainTable[chainTable.length - 1]!;
  // A rammer tears the sails first (a slow enemy is easy to ram), whatever its speed.
  // ST-1: a gunner too: a ship without sails cannot keep her stern away from him.
  if ((rammer || chainFirst) && sailShare(enemy) > p.chainMinEnemySails && distance < reach * p.rammerChainShare && ammoLeftOf(ship, 'chain') > 0) return 'chain';
  const runner = enemy.speed > ship.speed + p.chainSpeedGap && sailShare(enemy) > p.chainMinEnemySails;
  if (runner && distance < reach * p.chainRangeShare && ammoLeftOf(ship, 'chain') > 0) return 'chain';
  return 'round';
}

/** M3b 3k: is a ship the port protects (not the shooter, not its target) within clearM of the aim point? */
export function bystanderNear(world: World, shooterId: number, enemyId: number, aim: Point, ports: readonly Port[], clearM: number): boolean {
  return world.ships.some(
    (o) => o.id !== shooterId && o.id !== enemyId && !o.sunk && Math.hypot(o.x - aim.x, o.y - aim.y) <= clearM && protectedByPort(o, ports),
  );
}
