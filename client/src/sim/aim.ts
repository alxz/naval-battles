// GN-1 (aimed fire, your idea 18 Dec): the guns of the side that faces a point train on it and fire at it.
// Pure: no random numbers, no Phaser. `planAimedFire` says which guns can fire at a point and how each must be laid
// (direction and elevation); `orderAimedFire` in guns.ts turns that plan into shots. The screen uses the same plan to
// show "OUT OF ARC" and the scatter ellipse, so the picture and the shot always agree.

import { STEP_SECONDS } from './time';
import { accuracyInputs, gunSigmaDeg, salvoSigmaDeg } from './accuracy';
import { ammoGuns, loadableAmmo, spendAmmo } from './ammo';
import { nextGaussian, nextRandom } from './random';
import { degToRad } from './angles';
import { normalizeAngle } from './angles';
import { crewOf, menPerGun } from './condition';
import { GUNS, SHIP_CLASSES } from './data';
import { gunBroken } from './parts';
import { batteryAmmo, batteryReloadSeconds, gunPosition, gunsOn, isChaser, sideAngleRad, stepBall } from './guns';
import type { GunParams, PendingShot, ShipParams, ShipState, Side, World } from './types';

const SIDES: readonly Side[] = ['port', 'starboard', 'bow', 'stern'];
/** The step used to fly the test ball of the range table (the same as the simulation's). */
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
      while (ball.z > 0 && ball.ageSeconds < g.maxBallSeconds) stepBall(ball, STEP_SECONDS, g);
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

/** How many guns of a battery are loaded now (a broken one is not). */
export function readyGuns(ship: ShipState, params: ShipParams, side: Side): number {
  let n = 0;
  for (let i = 0; i < gunsOn(params, side); i++) if (gunReloadLeft(ship, side, i) <= 0 && !gunBroken(ship, side, i)) n++;
  return n;
}

/** GN-2: seconds the guns need to settle on a point (the captain's Battle skill shortens it). */
export function settleSecondsOf(ship: ShipState, g: GunParams = GUNS): number {
  return Math.max(g.settleMinSeconds, g.settleBaseSeconds - g.settlePerBattleSeconds * Math.max(0, ship.battleSkill));
}

/** GN-2: how much wider a shot scatters when the guns had settled only `settle` (0..1) of the way: 1 = settled, `hastyScatter` = not at all. */
export function scatterMulOf(settle: number, g: GunParams = GUNS): number {
  const k = Math.max(0, Math.min(1, Number.isFinite(settle) ? settle : 1));
  return 1 + (g.hastyScatter - 1) * (1 - k);
}

/** GN-3: the bearing (radians) of a point from the middle of a battery, measured from the bow: the angle the guns are trained to. */
export function aimBearingRel(ship: ShipState, origin: { x: number; y: number }, x: number, y: number): number {
  return normalizeAngle(Math.atan2(y - origin.y, x - origin.x) - ship.headingRad);
}

/**
 * GN-3 (review 19 Dec): one step of the guns settling on an aim. They settle by `dtS / settleSecondsOf` and lose `settleLossPerDeg` for every
 * degree they must be trained round (`swingRad`: the aim swept or the ship turned). A slow drift of a target costs almost nothing, a fast turn
 * of the ship or a sweep of the aim costs a lot: the player and the bots use the same rule. Returns 0..1.
 */
export function settleStep(settle: number, dtS: number, swingRad: number, ship: ShipState, g: GunParams = GUNS): number {
  const k = Number.isFinite(settle) ? settle : 0;
  const swingDeg = Math.abs(Number.isFinite(swingRad) ? normalizeAngle(swingRad) : 0) * (180 / Math.PI);
  return Math.max(0, Math.min(1, k + Math.max(0, dtS) / settleSecondsOf(ship, g) - swingDeg * g.settleLossPerDeg));
}

/**
 * GN-3 (review 19 Dec: the aim ellipse showed about a quarter of the real spread along the line of fire): the scatter of an aimed salvo at
 * `distanceM`, one sigma, metres. Along the line: the elevation errors (the gun's and the roll's, both widened by a hasty shot) turned into
 * range by the flight table; across: the gun's direction error. The same numbers `stepGunsAndBalls` rolls, so the picture tells the truth.
 */
export function aimSpread(ship: ShipState, distanceM: number, settle: number, windStrength: number, g: GunParams = ammoGuns(loadableAmmo(ship))): { alongM: number; acrossM: number } {
  const inputs = accuracyInputs(ship, windStrength);
  const mul = scatterMulOf(settle, g);
  const gunSigma = gunSigmaDeg(inputs, g) * mul;
  const elevSigma = Math.hypot(gunSigma * g.gunElevShare, salvoSigmaDeg(inputs, g) * mul);
  const t = flightTable(g);
  const n = TABLE_STEPS;
  const rangeAt = (deg: number): number => {
    const f = Math.max(0, Math.min(n, (deg / t.maxDeg) * n));
    const i = Math.min(n - 1, Math.floor(f));
    return t.range[i]! + (f - i) * (t.range[i + 1]! - t.range[i]!);
  };
  // Past the highest elevation the slope of the table goes on as at its end (the guns can be laid no higher, the error can still throw a ball long).
  const slope = (t.range[n]! - t.range[n - 1]!) / (t.maxDeg / n);
  const rangeOf = (deg: number): number => (deg <= t.maxDeg ? (deg >= 0 ? rangeAt(deg) : t.range[0]! + deg * ((t.range[1]! - t.range[0]!) / (t.maxDeg / n))) : t.range[n]! + (deg - t.maxDeg) * slope);
  const e = elevationFor(distanceM, g)?.elevDeg ?? t.maxDeg;
  // Inside point-blank range (the ball laid level still flies past the point) a ball meets a hull in flight, low over the water: the
  // range error hardly matters, so the shown spread is held to half the distance (it no longer reaches back over your own ship).
  const along = Math.max(0, (rangeOf(e + elevSigma) - rangeOf(e - elevSigma)) / 2);
  return {
    alongM: distanceM < t.range[0]! ? Math.min(along, Math.max(0, distanceM) * 0.5) : along,
    acrossM: Math.max(0, distanceM) * Math.tan(degToRad(gunSigma)),
  };
}

/** GN-2: the middle of a battery: where the line of fire starts (the broadside's guns lie along the ship, the chasers side by side). */
export function batteryOrigin(ship: ShipState, params: ShipParams, side: Side, g: GunParams = GUNS): { x: number; y: number } {
  const n = gunsOn(params, side);
  let x = 0;
  let y = 0;
  for (let i = 0; i < n; i++) {
    const p = gunPosition(ship, params, side, i, g);
    x += p.x;
    y += p.y;
  }
  return n > 0 ? { x: x / n, y: y / n } : { x: ship.x, y: ship.y };
}

/**
 * Lay the battery on the point (x, y). GN-2 (your idea 19 Dec): the guns of a side fire PARALLEL, all in the direction from the middle of the
 * battery to the point, all at the elevation for that range, so the balls fall in a strip along the ship, as the old broadside did, but where
 * you aimed. A point is served by the side whose arc holds its bearing from the middle of the battery. The ball keeps the ship's speed, so the
 * aim point is moved against it; a target ship's own motion is led by the gunners' share.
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
  const manned = Math.floor(crewOf(ship) / menPerGun(ship, g));

  let best: { side: Side; off: number; arc: number; origin: { x: number; y: number } } | null = null;
  for (const side of SIDES) {
    if (gunsOn(params, side) <= 0) continue;
    const origin = batteryOrigin(ship, params, side, g);
    const arc = arcDegOf(ship, side, g);
    const off = Math.abs(normalizeAngle(Math.atan2(y - origin.y, x - origin.x) - sideAngleRad(ship.headingRad, side)));
    if (off > degToRad(arc)) continue;
    if (!best || off < best.off) best = { side, off, arc, origin };
  }
  if (!best) return none;
  const { side, arc, origin } = best;
  const ag = ammoGuns(batteryAmmo(ship, side), g);
  // Iterate: the flight time depends on the range, the lead on the flight time.
  let qx = x;
  let qy = y;
  let sol: { elevDeg: number; seconds: number } | null = null;
  for (let k = 0; k < 4; k++) {
    sol = elevationFor(Math.hypot(qx - origin.x, qy - origin.y), ag);
    if (!sol) break;
    qx = x + (tvx - svx) * sol.seconds;
    qy = y + (tvy - svy) * sol.seconds;
  }
  if (!sol) return { side, guns: [], reason: 'range', arcDeg: arc };
  const dirRad = Math.atan2(qy - origin.y, qx - origin.x);
  const distanceM = Math.hypot(qx - origin.x, qy - origin.y);
  const ready: AimedGun[] = [];
  for (let i = 0; i < gunsOn(params, side); i++) {
    if (gunReloadLeft(ship, side, i) > 0 || gunBroken(ship, side, i)) continue; // BT-1
    ready.push({ gun: i, dirRad, elevDeg: sol.elevDeg, seconds: sol.seconds, distanceM });
  }
  if (ready.length === 0) return { side, guns: [], reason: 'reload', arcDeg: arc };
  const fit = ready.slice(0, Math.max(0, manned));
  if (fit.length === 0) return { side, guns: [], reason: 'crew', arcDeg: arc };
  return { side, guns: fit, reason: 'ok', arcDeg: arc };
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
  opts: { targetId?: number; volley?: boolean; settle?: number; single?: boolean } = {},
  stepSeconds = STEP_SECONDS,
  g: GunParams = GUNS,
): AimPlan {
  const params = SHIP_CLASSES[ship.shipClass];
  const target = opts.targetId !== undefined ? world.ships.find((s) => s.id === opts.targetId && !s.sunk) : undefined;
  // A volley (a double click) also calls in this ship's own aimed shots that still wait in the ripple: all go off now.
  if (opts.volley) for (const w of world.pendingShots) if (w.shipId === ship.id && w.aimDirRad !== undefined && w.tick > world.tick) w.tick = world.tick;
  const plan = planAimedFire(ship, x, y, target, g);
  if (!params || !plan.side || plan.guns.length === 0) return plan;
  // GN-2d (your question 20 Dec: can I fire one gun?): `single` fires only the loaded gun nearest the point (the shortest flight)
  if (opts.single && plan.guns.length > 1) plan.guns = [plan.guns.reduce((a, b) => (b.seconds < a.seconds ? b : a))];
  const side = plan.side;
  const ammo = batteryAmmo(ship, side);
  // Chain and grape are counted in broadsides: a click that fires only a few guns pays for them in parts.
  // GN-3 (review 19 Dec): the part is a SHARE of this battery's broadside, and only chain and grape count. It used to count guns of any side and
  // any ammunition: 7 round shot from a broadside then one chain shot from a 2-gun chaser paid 4 whole broadsides of chain.
  const n = gunsOn(params, side);
  if (ammo !== 'round') {
    ship.ammoCarry = (ship.ammoCarry ?? 0) + plan.guns.length / n;
    while (ship.ammoCarry >= 1 - 1e-9) {
      spendAmmo(ship, ammo);
      ship.ammoCarry -= 1;
    }
    if (ship.ammoCarry < 1e-9) delete ship.ammoCarry;
  }
  const salvoErrorDeg = nextGaussian(world) * salvoSigmaDeg(accuracyInputs(ship, world.wind.strength), g);
  const reload = batteryReloadSeconds(world, ship, params, g);
  if (!ship.gunReload) ship.gunReload = {};
  const timers = ship.gunReload[side] ?? new Array<number>(n).fill(0);
  ship.gunReload[side] = timers;
  plan.guns.forEach((a, k) => {
    const delay = !opts.volley && plan.guns.length > 1 ? (k / (plan.guns.length - 1)) * g.rippleSeconds : 0;
    const shot: PendingShot = {
      shipId: ship.id, side, gun: a.gun, tick: world.tick + Math.round(delay / stepSeconds), salvoErrorDeg, ammo,
      aimDirRad: a.dirRad, aimElevDeg: a.elevDeg, scatterMul: scatterMulOf(opts.settle ?? 1, g),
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
