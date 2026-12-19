// GN-1 (aimed fire, your idea 18 Dec): the guns of the side that faces a point train on it and fire at it.
// Pure: no random numbers, no Phaser. `planAimedFire` says which guns can fire at a point and how each must be laid
// (direction and elevation); `orderAimedFire` in guns.ts turns that plan into shots. The screen uses the same plan to
// show "OUT OF ARC" and the scatter ellipse, so the picture and the shot always agree.

import { accuracyInputs, salvoSigmaDeg } from './accuracy';
import { ammoGuns, spendAmmo } from './ammo';
import { nextGaussian, nextRandom } from './random';
import { degToRad } from './angles';
import { normalizeAngle } from './angles';
import { crewOf } from './condition';
import { GUNS, SHIP_CLASSES } from './data';
import { batteryAmmo, batteryReloadSeconds, gunPosition, gunsOn, isChaser, sideAngleRad, stepBall } from './guns';
import type { GunParams, PendingShot, ShipParams, ShipState, Side, World } from './types';

const SIDES: readonly Side[] = ['port', 'starboard', 'bow', 'stern'];
/** The step used to fly the test ball of the range table (the same as the simulation's). */
const TABLE_DT = 1 / 30;
const TABLE_STEPS = 200;

/** How a point may fail to be served: no gun bears on it, it is too far, every gun that bears is still loading, or nobody can man them. */
export type AimReason = 'ok' | 'arc' | 'range' | 'reload' | 'crew';

export interface AimedGun {
  gun: number; // index in its battery
  dirRad: number; // world direction the ball leaves in (ship motion already allowed for)
  elevDeg: number;
  seconds: number; // flight time
  distanceM: number; // from the gun to the point it is laid on
}

export interface AimPlan {
  side: Side | null;
  guns: AimedGun[];
  reason: AimReason;
  /** The firing arc of the chosen (or best) side, degrees either side of its line. */
  arcDeg: number;
}

/** The arc of a battery in degrees either side of its line: the base grows with the captain's Battle skill (0..8). */
export function arcDegOf(ship: ShipState, side: Side, g: GunParams = GUNS): number {
  const skill = Math.max(0, Math.min(8, ship.battleSkill));
  return isChaser(side) ? g.arcChaserDeg + g.arcChaserPerBattleDeg * skill : g.arcBroadsideDeg + g.arcBroadsidePerBattleDeg * skill;
}

/** The share of a target's own motion the gunners lead (the ship's own motion is always allowed for). */
export function leadShareOf(ship: ShipState, g: GunParams = GUNS): number {
  return Math.min(g.leadMax, g.leadBase + g.leadPerBattle * Math.max(0, ship.battleSkill));
}

interface FlightTable {
  range: Float64Array; // metres from the gun to where the ball meets the water, for elevation i / TABLE_STEPS x maxDeg
  time: Float64Array;
  maxDeg: number;
}
const tables = new Map<string, FlightTable>();

/** Range and flight time of a ball fired from a still ship at each elevation 0 .. maxElevationDeg (made once per gun numbers). */
export function flightTable(g: GunParams): FlightTable {
  const key = `${g.muzzleSpeed}|${g.gravity}|${g.gunHeight}|${g.maxElevationDeg}|${g.maxBallSeconds}`;
  let t = tables.get(key);
  if (!t) {
    t = { range: new Float64Array(TABLE_STEPS + 1), time: new Float64Array(TABLE_STEPS + 1), maxDeg: g.maxElevationDeg };
    for (let i = 0; i <= TABLE_STEPS; i++) {
      const elev = degToRad((i / TABLE_STEPS) * g.maxElevationDeg);
      const ball = { id: 0, shipId: 0, x: 0, y: 0, z: g.gunHeight, vx: Math.cos(elev) * g.muzzleSpeed, vy: 0, vz: Math.sin(elev) * g.muzzleSpeed, ageSeconds: 0 };
      while (ball.z > 0 && ball.ageSeconds < g.maxBallSeconds) stepBall(ball, TABLE_DT, g);
      t.range[i] = ball.x;
      t.time[i] = ball.ageSeconds;
    }
    tables.set(key, t);
  }
  return t;
}

/** The longest shot of these gun numbers, metres. */
export function maxRangeM(g: GunParams): number {
  const t = flightTable(g);
  return t.range[TABLE_STEPS]!;
}

/** The elevation (degrees) and flight time (s) that put the ball `distanceM` away, or null when it is out of reach. */
export function elevationFor(distanceM: number, g: GunParams): { elevDeg: number; seconds: number } | null {
  const t = flightTable(g);
  const n = TABLE_STEPS;
  if (distanceM > t.range[n]!) return null;
  if (distanceM <= t.range[0]!) return { elevDeg: 0, seconds: t.time[0]! };
  let lo = 0;
  let hi = n;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (t.range[mid]! < distanceM) lo = mid;
    else hi = mid;
  }
  const f = (distanceM - t.range[lo]!) / (t.range[hi]! - t.range[lo]! || 1);
  return { elevDeg: ((lo + f) / n) * t.maxDeg, seconds: t.time[lo]! + f * (t.time[hi]! - t.time[lo]!) };
}

/** Seconds until gun `gun` of a battery is loaded (0 = ready). */
export function gunReloadLeft(ship: ShipState, side: Side, gun: number): number {
  return ship.gunReload?.[side]?.[gun] ?? 0;
}

/** How many guns of a battery are loaded now. */
export function readyGuns(ship: ShipState, params: ShipParams, side: Side): number {
  let n = 0;
  for (let i = 0; i < gunsOn(params, side); i++) if (gunReloadLeft(ship, side, i) <= 0) n++;
  return n;
}

/**
 * Lay the guns on the point (x, y). The ball keeps the ship's speed, so the aim point is moved against it; a target
 * ship's own motion is led by the gunners' share. Guns that do not bear (arc), or cannot reach, are left out.
 * `target`: the ship the point is on, if any (gives the lead).
 */
export function planAimedFire(
  ship: ShipState,
  x: number,
  y: number,
  target?: { speed: number; headingRad: number },
  g: GunParams = GUNS,
): AimPlan {
  const params = SHIP_CLASSES[ship.shipClass];
  const none: AimPlan = { side: null, guns: [], reason: 'arc', arcDeg: arcDegOf(ship, 'port', g) };
  if (!params || ship.sunk) return none;
  const lead = leadShareOf(ship, g);
  const svx = Math.cos(ship.headingRad) * ship.speed;
  const svy = Math.sin(ship.headingRad) * ship.speed;
  const tvx = target ? Math.cos(target.headingRad) * target.speed * lead : 0;
  const tvy = target ? Math.sin(target.headingRad) * target.speed * lead : 0;
  const manned = Math.floor(crewOf(ship) / g.crewPerGun);

  let best: { side: Side; bearing: AimedGun[]; inArc: number; reach: number; ready: AimedGun[]; arc: number; line: number } | null = null;
  for (const side of SIDES) {
    const n = gunsOn(params, side);
    if (n <= 0) continue;
    const ag = ammoGuns(batteryAmmo(ship, side), g);
    const arc = arcDegOf(ship, side, g);
    const line = sideAngleRad(ship.headingRad, side);
    let inArc = 0;
    let reach = 0;
    const ready: AimedGun[] = [];
    for (let i = 0; i < n; i++) {
      const from = gunPosition(ship, params, side, i, g);
      const toPoint = Math.atan2(y - from.y, x - from.x);
      if (Math.abs(normalizeAngle(toPoint - line)) > degToRad(arc)) continue;
      inArc++;
      // Iterate: the flight time depends on the range, the lead on the flight time.
      let qx = x;
      let qy = y;
      let sol: { elevDeg: number; seconds: number } | null = null;
      for (let k = 0; k < 4; k++) {
        const d = Math.hypot(qx - from.x, qy - from.y);
        sol = elevationFor(d, ag);
        if (!sol) break;
        qx = x + (tvx - svx) * sol.seconds;
        qy = y + (tvy - svy) * sol.seconds;
      }
      if (!sol) continue;
      reach++;
      if (gunReloadLeft(ship, side, i) > 0) continue;
      ready.push({ gun: i, dirRad: Math.atan2(qy - from.y, qx - from.x), elevDeg: sol.elevDeg, seconds: sol.seconds, distanceM: Math.hypot(qx - from.x, qy - from.y) });
    }
    if (inArc === 0) continue;
    const better = !best || inArc > best.inArc || (inArc === best.inArc && Math.abs(normalizeAngle(Math.atan2(y - ship.y, x - ship.x) - line)) < best.line);
    if (better) best = { side, bearing: [], inArc, reach, ready, arc, line: Math.abs(normalizeAngle(Math.atan2(y - ship.y, x - ship.x) - line)) };
  }
  if (!best) return none;
  if (best.reach === 0) return { side: best.side, guns: [], reason: 'range', arcDeg: best.arc };
  const fit = best.ready.slice(0, Math.max(0, manned));
  if (best.ready.length === 0) return { side: best.side, guns: [], reason: 'reload', arcDeg: best.arc };
  if (fit.length === 0) return { side: best.side, guns: [], reason: 'crew', arcDeg: best.arc };
  return { side: best.side, guns: fit, reason: 'ok', arcDeg: best.arc };
}

/**
 * The `fireAt` command: lay the guns that bear on the point and fire them. A click fires the loaded guns one after another
 * (ripple, `rippleSeconds`), a double click (`volley`) fires them in the same step. Each gun then loads on its own
 * (reload +- `reloadJitter`, seeded), so the guns drift apart and a stream of clicks fires them "when ready".
 * Returns the plan that was fired (guns empty = nothing fired; `reason` says why).
 */
export function orderAimedFire(
  world: World,
  ship: ShipState,
  x: number,
  y: number,
  opts: { targetId?: number; volley?: boolean } = {},
  stepSeconds = 1 / 30,
  g: GunParams = GUNS,
): AimPlan {
  const params = SHIP_CLASSES[ship.shipClass];
  const target = opts.targetId !== undefined ? world.ships.find((s) => s.id === opts.targetId && !s.sunk) : undefined;
  // A volley (a double click) also calls in this ship's own aimed shots that still wait in the ripple: all go off now.
  if (opts.volley) for (const w of world.pendingShots) if (w.shipId === ship.id && w.aimDirRad !== undefined && w.tick > world.tick) w.tick = world.tick;
  const plan = planAimedFire(ship, x, y, target, g);
  if (!params || !plan.side || plan.guns.length === 0) return plan;
  const side = plan.side;
  const ammo = batteryAmmo(ship, side);
  // Chain and grape are counted in broadsides: a click that fires only a few guns pays for them in parts.
  const n = gunsOn(params, side);
  ship.ammoCarry = (ship.ammoCarry ?? 0) + plan.guns.length;
  while (ship.ammoCarry >= n) {
    spendAmmo(ship, ammo);
    ship.ammoCarry -= n;
  }
  if (ship.ammoCarry === 0) delete ship.ammoCarry;
  const salvoErrorDeg = nextGaussian(world) * salvoSigmaDeg(accuracyInputs(ship, world.wind.strength), g);
  const reload = batteryReloadSeconds(world, ship, params, g);
  if (!ship.gunReload) ship.gunReload = {};
  const timers = ship.gunReload[side] ?? new Array<number>(n).fill(0);
  ship.gunReload[side] = timers;
  plan.guns.forEach((a, k) => {
    const delay = !opts.volley && plan.guns.length > 1 ? (k / (plan.guns.length - 1)) * g.rippleSeconds : 0;
    const shot: PendingShot = {
      shipId: ship.id, side, gun: a.gun, tick: world.tick + Math.round(delay / stepSeconds), salvoErrorDeg, ammo,
      aimDirRad: a.dirRad, aimElevDeg: a.elevDeg,
    };
    world.pendingShots.push(shot);
    timers[a.gun] = reload * (1 + g.reloadJitter * (nextRandom(world) * 2 - 1));
  });
  // The battery's own timer (the HUD pie, the old broadside) now means "until every gun is loaded".
  const all = Math.max(...timers);
  if (side === 'port') ship.reloadPort = Math.max(ship.reloadPort, all);
  else if (side === 'starboard') ship.reloadStarboard = Math.max(ship.reloadStarboard, all);
  else if (side === 'stern') ship.reloadStern = Math.max(ship.reloadStern ?? 0, all);
  else ship.reloadBow = Math.max(ship.reloadBow ?? 0, all);
  return plan;
}
