import { stepContracts } from './contracts';
import { stepGoodName } from './goodName';
import { stepAboard } from './aboard';
import { stepDice } from './dice';
import { stepTavern } from './tavern';
import { stepPayouts } from './payouts';
import { stepTowFree } from './towFree';
import { stepEconomy, stepPortBudget } from './economy';
import { stepTrade } from './trade';
import { stepRenegades } from './renegade';
import { callFriends } from './friends';
import { humanIds } from './captains';
import { noteGunfire, rumourOfPlayer, stepPerception } from './perception';
import { stepBoarding } from './boarding';
import { notePrizeHits, stepPrizes } from './prize';
import { stepReborn } from './truce';
import { noteFights } from './convoyReward';
import { stepLifeboats } from './lifeboat';
import { darkSpeedFactor, stepLamps } from './daylight';
import { stepHappenings } from './happenings';
import { stepTreasure } from './treasure';
import { phaseChange } from './daylight';
import { stepWeather, weatherSpeedFactor, windAt } from './weather';
import { stepLegends } from './legends';
import { stepElmo } from './elmo';
import { songSpeed, songTurn, stepSirens } from './sirens';
import { stepStruck } from './surrender';
import { stepFog } from './fog';
import { pushShip } from './storm';
import { cargoSpeedFactor, crewAccelFactor, crewSpeedFactor, crewTurnFactor, sailSpeedFactor } from './condition';
import { collideShips } from './collide';
import { stepRepair } from './repair';
import { mastFactor, rudderFactor, stepWounds } from './wounds';
import { normalizeAngle, twaDeg } from './angles';
import { DAMAGE, ISLANDS, polarOf, SHIP_CLASSES, WIND } from './data';
import { stepGunsAndBalls } from './guns';
import { stepLaw } from './law';
import { stepShore } from './shore';
import { stepVillageGuns } from './villageGuns';
import { stepTolls } from './toll';
import { touchesLand } from './land';
import { clamp } from './math';
import { polarShare } from './polar';
import type { DamageParams, Island, ShipParams, ShipState, SimEvent, Tuning, WindNow, World } from './types';
import { DEFAULT_TUNING } from './types';
import { inHarbour, portsCached, stepPortRepair, PORTS } from './port';
import { driftWind } from './wind';
import { refitSpeed, refitTurn } from './refit';
import { seamanshipSpeed, seamanshipTurn } from './skills';
import { upwindMps } from './upwind';

/** The crawl floor of sim/upwind.ts also covers this many degrees beyond the no-go angle, where the polar is still very low. */
const UPWIND_BLEND_DEG = 10;

/** One simulation step is 1/30 of a second. */
export const STEP_SECONDS = 1 / 30;

/** How the wind meets one ship right now. Used by the step and by the HUD. */
export interface SailingInfo {
  twaDeg: number; // 0 = bow into the wind
  share: number; // polar share of top speed, 0..1
  noGoDeg: number; // closer than this to the wind, the sails give no drive
}

export function sailingInfo(ship: ShipState, params: ShipParams, wind: WindNow): SailingInfo {
  const polar = polarOf(params);
  const twa = twaDeg(ship.headingRad, wind.fromRad);
  return { twaDeg: twa, share: polar ? polarShare(polar, twa) : 0, noGoDeg: polar?.noGoDeg ?? 0 };
}

/** A light wind still moves a ship a little: 0 -> 0.4, 1 -> 1 (plan 4.3). */
export function windFactor(strength: number): number {
  return 0.4 + 0.6 * clamp(strength, 0, 1);
}

/**
 * The speed the ship is heading for (plan 4.3):
 *   maxSpeed x polar(TWA) x sailLevel x (0.4 + 0.6 x wind)
 *   x (0.2 + 0.8 x sail condition)   (M3 step 4: shot-away sails slow the ship)
 *   x crew factor                     (M3 step 4b, 7a: only below the sailing crew it falls much)
 *   x (1 - ladenSlowdown x cargo)     (M3 step 7a: a full hold)
 *   x mast factor                     (ST-2: a hurt mast)
 *   x refit                           (SH-1: bigger sails, thicker sides)
 *   x seamanship                      (M3 step 7c: bot skills, 0.85..1.2; the Navigation skill joins in M6)
 */
export function targetSpeed(ship: ShipState, params: ShipParams, wind: WindNow, tuning: Tuning = DEFAULT_TUNING): number {
  const { share, twaDeg: twa, noGoDeg } = sailingInfo(ship, params, wind);
  const polarMps = params.maxSpeed * tuning.speedScale * share * seamanshipSpeed(ship) * refitSpeed(ship);
  // M4c-2: close to the wind the sails still give a crawl (sim/upwind.ts): a floor under the polar speed, never above it
  // where the polar is higher. Only the near-wind part (up to the no-go angle plus a little) is lifted.
  // it fades out over UPWIND_BLEND_DEG beyond the no-go angle, so the speed does not jump where the polar takes over
  const crawl = twa < noGoDeg + UPWIND_BLEND_DEG ? upwindMps(twa, noGoDeg, ship) * Math.min(1, (noGoDeg + UPWIND_BLEND_DEG - twa) / UPWIND_BLEND_DEG) : 0;
  const speed = Math.max(polarMps, crawl) * ship.sailLevel * windFactor(wind.strength) * sailSpeedFactor(ship) * crewSpeedFactor(ship) * cargoSpeedFactor(ship) * mastFactor(ship);
  return damagedSpeed(speed, ship.hull / params.hullPoints);
}

/**
 * A badly damaged ship sails slower (M3 step 1b): below half of the hull the target speed falls
 * in a straight line to minFactor at hull 0. Speeds up to freeSpeed are never cut, so a wreck
 * can still crawl to a port.
 */
export function damagedSpeed(speed: number, hullShare: number, d: DamageParams = DAMAGE): number {
  const s = d.slowdown;
  if (hullShare >= s.startShare) return speed;
  const factor = s.minFactor + (1 - s.minFactor) * Math.max(0, hullShare) / s.startShare;
  return Math.max(Math.min(speed, s.freeSpeed), speed * factor);
}

/**
 * How much of its speed the damage leaves a ship (hull x sails x crew), 0..1: for the log and the screen.
 * The freeSpeed floor of damagedSpeed is left out (it only matters for a crawling wreck).
 */
export function damageSpeedFactor(ship: ShipState, params: ShipParams, d: DamageParams = DAMAGE): number {
  const s = d.slowdown;
  const hullShare = ship.hull / params.hullPoints;
  const hull = hullShare >= s.startShare ? 1 : s.minFactor + (1 - s.minFactor) * Math.max(0, hullShare) / s.startShare;
  return hull * sailSpeedFactor(ship) * crewSpeedFactor(ship, d) * mastFactor(ship);
}

/** How much of the turn rate the rudder gives at this speed: minSteerShare at a standstill, 1 from half of top speed. */
export function steerShare(ship: ShipState, params: ShipParams, tuning: Tuning = DEFAULT_TUNING): number {
  const fullSteerSpeed = 0.5 * params.maxSpeed * tuning.speedScale;
  return params.minSteerShare + (1 - params.minSteerShare) * Math.min(1, ship.speed / fullSteerSpeed);
}

/**
 * Move one ship forward by `dt` seconds.
 *  1. Speed moves toward the target speed. Each second it closes the same SHARE of the gap
 *     (not the same number of m/s): fast at first, then gently. After `speedTimeConstant`
 *     seconds about 63% of the gap is closed.
 *  2. The rudder turns the ship. A slow ship steers badly: at a standstill only
 *     `minSteerShare` of the turn rate is left; from half of top speed it steers fully.
 *  3. The ship moves along its heading.
 */
export function stepShip(ship: ShipState, params: ShipParams, wind: WindNow, dt: number, tuning: Tuning = DEFAULT_TUNING, towMps = 0, speedMul = 1, song: Pick<World, 'sirens'> = {}): void {
  // In a harbour (M3 step 6c) the harbour boats tow a ship that has any sail set: never slower than towMps.
  const sailing = targetSpeed(ship, params, wind, tuning) * speedMul; // LS-5b: wet sails, ice
  const target = ship.sailLevel > 0.05 ? Math.max(sailing, towMps) : sailing;
  // A short-handed crew (M3 step 7a) gathers way and loses it slower.
  ship.speed += (target - ship.speed) * (1 - Math.exp(-dt / (params.speedTimeConstant * crewAccelFactor(ship))));

  // Aground, the crew warps the ship round with boats and anchors: it turns at the full rate.
  // A short-handed ship turns slower (M3 step 4b), aground or not.
  const steer = (ship.aground ? 1 : steerShare(ship, params, tuning)) * crewTurnFactor(ship) * seamanshipTurn(ship) * rudderFactor(ship) * refitTurn(ship);
  ship.headingRad = normalizeAngle(ship.headingRad + (params.turnRate * ship.rudder * steer + (song.sirens?.now ? songTurn(song, ship, params, steer) : 0)) * dt); // FUN-2: the sirens pull the wheel

  ship.x += Math.cos(ship.headingRad) * ship.speed * dt;
  ship.y += Math.sin(ship.headingRad) * ship.speed * dt;
}

/** How far an aground ship slides back per step while it turns away (0.15 m x 30 = 4.5 m/s). */
export const PUSH_OFF_METRES = 0.15;

/**
 * Try to slide the ship PUSH_OFF_METRES (then 3x, then 6x) back, forward, then to either side of where it was
 * (keeping its new heading). Takes the first place that is clear of land. True if one was found.
 */
function pushOff(ship: ShipState, params: ShipParams, islands: readonly Island[], from: { x: number; y: number; headingRad: number }): boolean {
  const ways = [Math.PI, 0, Math.PI / 2, -Math.PI / 2]; // relative to the old heading
  // A short slide first; if the turn needs more room (the ship turns fast while aground), a longer one.
  for (const metres of [PUSH_OFF_METRES, 3 * PUSH_OFF_METRES, 6 * PUSH_OFF_METRES]) {
    for (const way of ways) {
      const a = from.headingRad + way;
      ship.x = from.x + Math.cos(a) * metres;
      ship.y = from.y + Math.sin(a) * metres;
      if (!touchesLand(ship, params, islands)) return true;
    }
  }
  return false;
}

/** How many steps pass between two small wind changes. */
export const WIND_DRIFT_TICKS = Math.round(WIND.driftEverySeconds / STEP_SECONDS);

/**
 * Run one fixed step for the whole world:
 *  1. now and then the wind drifts a little;
 *  2. every ship moves;
 *  4. reload timers run down, guns fire (ripple), balls fly and splash.
 *  3. a ship that would touch land goes back to where it was and stops ("aground").
 *     It keeps its new heading if the turn alone does not touch land. If the turn does
 *     touch land, the crew pushes off: the ship slides a little (PUSH_OFF_METRES per step)
 *     back, forward or sideways, whichever way is free, while it turns. So a ship can
 *     always turn away from the shore: with the sails set, in irons, bow or stern on the sand.
 * Hull damage from grounding comes with hull points in M3.
 *
 * `before` (AUD-1b): what the commands of this step have already done (a ship taken, scuttled, a village stormed). The rules below read
 * the list of the step (jobs, bounties, treasure maps, lifeboats ...); before this they never heard of a deed done by a command.
 */
export function stepWorld(
  world: World,
  dt: number = STEP_SECONDS,
  tuning: Tuning = DEFAULT_TUNING,
  islands: readonly Island[] = ISLANDS,
  before: readonly SimEvent[] = [],
): void {
  world.events = [...before];
  if (tuning.windDrift && world.tick > 0 && world.tick % WIND_DRIFT_TICKS === 0) driftWind(world, WIND);
  stepStruck(world, dt); // M4-1 (D92): struck ships keep their sails down; left alone, they hoist their colours again

  for (const ship of world.ships) {
    const params = SHIP_CLASSES[ship.shipClass];
    if (!params || ship.sunk) continue; // a wreck does not sail
    const before = { x: ship.x, y: ship.y, headingRad: ship.headingRad };
    const tow = inHarbour(ship.x, ship.y, portsCached(islands)) ? DAMAGE.port.towMps : 0;
    stepShip(ship, params, world.weather ? windAt(world, ship.x, ship.y) : world.wind, dt, tuning, tow, (world.weather ? weatherSpeedFactor(world, ship.x, ship.y) : 1) * darkSpeedFactor(world, ship) * songSpeed(world, ship), world); // LS-3: a squall's gusts
    pushShip(ship, dt); // M3b: the current of the storm band at the edge of the open area (sim/storm.ts)
    if (touchesLand(ship, params, islands)) {
      ship.x = before.x;
      ship.y = before.y;
      ship.speed = 0;
      ship.aground = true;
      if (touchesLand(ship, params, islands) && !pushOff(ship, params, islands, before)) {
        // Every way is blocked: undo the turn too.
        ship.x = before.x;
        ship.y = before.y;
        ship.headingRad = before.headingRad;
      }
    } else {
      ship.aground = false;
    }
  }
  collideShips(world, islands); // ships cannot sail through each other
  stepBoarding(world, dt, undefined, islands); // M4-2 (D93): locked pairs drift together; their crews fight in rounds
  stepPrizes(world, dt, undefined, islands); // M4-3 (D94): prizes reaching a port are sold; too slow, they are lost
  stepWounds(world, dt); // ST-2: fire, leaks, and the men who fight them
  stepRepair(world, dt); // crews mend the hull when it is safe
  stepEconomy(world, PORTS); // E1-1: who came into a port pays its fee
  stepPortBudget(world, PORTS); // E2-1: production in, upkeep out, once a minute
  stepTrade(world, islands); // E1-2: merchants arrive and earn; plunder is sold
  stepPortRepair(world, dt); // a port does it faster and better
  stepLaw(world, dt); // port law: offenders that stayed away long enough are pardoned
  stepShore(world, dt); // the shore guns fire at offenders
  stepTolls(world); // VIL-8: a foreign merchant under a village's guns pays or is fired at
  stepVillageGuns(world, dt); // VIL-6: village guns fire at enemies passing close
  stepGunsAndBalls(world, dt, undefined, islands);
  noteFights(world); // UI 5: an escort that fights for its caravan
  stepReborn(world); // UI 4: counts deeds, ends the immunity of a re-born prize
  notePrizeHits(world); // M4-7: shelling your own prize cuts its price
  stepPayouts(world); // E1-3: insurance and prize money for this step's losses
  stepTowFree(world); // E1-4: a bot aground for 90 s in a row is towed to open water
  if (world.fog) stepFog(world.fog, world.wind, dt); // M4b step 5a: fog banks drift down the wind
  stepRenegades(world); // M4b 5b-2: counts sinkings and rams; a bot may turn pirate or renegade (every 60 s)
  noteGunfire(world); // M4b step 5a: a shot gives the shooter away
  stepPerception(world, islands); // M4b: every ship's list of what it has seen (3 times a second)
  if (!world.arena) {
    for (const id of humanIds(world)) {
      callFriends(world, id); // M4c-6: your friends come to your fight (MP-1: every captain's fight)
      if (tuning.huntPlayer) rumourOfPlayer(world, id); // TEST switch "bots hunt me" (M4b 5b-2)
    }
  }
  stepLifeboats(world, dt); // M4-5 (D84): survivors of the ships that sank in this step row away; ships take them aboard
  if (tuning.seaEvents !== false) stepHappenings(world, islands); // LS-1 (D110): flotsam, bottles, castaways
  if (tuning.seaEvents !== false) stepTreasure(world, islands); // LS-4 (D110): treasure maps, digging, secret places
  if (tuning.seaEvents !== false) stepLegends(world, islands); // LS-5 (D110): whirlpool, the Flying Dutchman, the kraken
  if (tuning.seaEvents !== false) stepSirens(world, islands); // FUN-2: before the finds of the next step
  stepContracts(world); // LS-6: the quest board's carry jobs
  stepGoodName(world); // REP-1: deeds at sea that a side likes
  stepAboard(world); // FUN-1: small incidents on a captain's ship, the good cheer of the crew
  stepDice(world); // FUN-1: the dice game of the crew
  stepTavern(world); // TAV-1: rumours that are used up or old
  stepLamps(world); // LS-3b: harbour lamps and lighthouses, once a second
  stepWeather(world, dt); // LS-3 (D110): rain, squalls, snow, waterspouts
  if (tuning.seaEvents !== false) stepElmo(world); // FUN-2: St Elmo's fire in a squall
  const phase = phaseChange(world); // LS-2: night falls, dawn breaks (for the log and the screen)
  if (phase) world.events.push({ type: 'daylight', phase });
  world.tick += 1;
}
