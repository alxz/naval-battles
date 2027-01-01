// AU2-11: when a bot fires.
import { STEP_SECONDS } from '../time';
import { friendOnLine, firesThrough } from '../fireLine';
import { isMate } from '../squadList';
import { inTruce } from '../truce';
import { ammoOf } from '../ammo';
import { crewOf, menPerGun } from '../condition';
import { mayFight } from '../peace';
import { isOffenderOf, offenderNear, safePortIndex } from '../law';
import { normalizeAngle } from '../angles';
import { DAMAGE, FRIEND_FIRE, GUNS } from '../data';
import { gunsOn, predictLanding, reloadLeft, sideAngleRad } from '../guns';
import { brokenOn } from '../parts';
import { aimBearingRel, batteryOrigin, planAimedFire, settleStep } from '../aim';
import { clamp } from '../math';
import { nextGaussian } from '../random';
import type { Side } from '../types';
import { aimPoint, chooseAmmo, BOT_METRES_PER_DEG, BOT_READY_SHARE, shotClear, bystanderNear } from './gunnery';
import { PORT_EDGE_MARGIN_M } from './ports';
import type { Duel, Intent } from './situation';

/** The guns: aim with the side that faces the enemy, fire when she is in the arc and nobody else is in the way. */
export function useGuns(d: Duel, intent: Intent): void {
  const { world, bot, ship, params, islands, p, character, thinkSeconds, commands, enemy, seen, distance, bearing, ports } = d;
  const id = ship.id;
  // Bots keep the port law: no fire at a protected ship, and no fire from inside safe water
  // unless an offender is there to be shot at.
  // Ammunition (M3 step 4): grape at close range, chain at a faster enemy whose sails still draw,
  // round shot for everything else. Takes effect from the next think (the aim uses the loaded kind).
  // A trader on its run (M3 step 7b) does not start a fight: its guns are for defence.
  if (bot.mode === 'trade' || !seen) return; // (no shot at a ship that cannot be seen)
  if (!mayFight(world, bot, ship, enemy.id)) return; // MP 19: a fleeing trader holds her fire until fired upon
  const ammo = chooseAmmo(ship, params, enemy, distance, p, bot.rammer === true, character?.chainFirst === true);
  if (ammo !== ammoOf(ship)) commands.push({ type: 'setAmmo', shipId: id, ammo });
  if (intent.enemySafe && !intent.goIn) return;
  const myPort = safePortIndex(ship.x, ship.y, ports);
  if (!intent.goIn && myPort >= 0 && !offenderNear(world, myPort, ship.id, ports)) return;
  // The battery that faces the enemy best: a broadside, the stern chasers of a trader (M3 step 7b)
  // or the bow chasers in a chase (step 7c). A loaded battery comes before one that is still loading.
  const batteries = (['port', 'starboard', 'stern', 'bow'] as Side[]).filter((s) => gunsOn(params, s) > 0);
  const facing = (s: Side): number => Math.cos(normalizeAngle(bearing - sideAngleRad(ship.headingRad, s))) + (reloadLeft(ship, s) <= 0 ? 1 : 0);
  const side: Side = batteries.reduce((a, b) => (facing(b) > facing(a) ? b : a));
  const flight = predictLanding(ship, params, side, STEP_SECONDS).seconds;
  const target = aimPoint(ship, enemy, flight);
  // The enemy will be in safe water when the balls come down (it is just slipping into port):
  // hold the fire, or the port would call this bot an offender.
  const landsIn = safePortIndex(target.x, target.y, ports, DAMAGE, PORT_EDGE_MARGIN_M);
  if (!intent.goIn && landsIn >= 0 && !isOffenderOf(enemy, landsIn)) return;
  // M3b 3k (your test 30 Nov: 5 offenders in a minute at Santiago): shooting at an offender in safe water, the bots also hit
  // the law-abiding ships around it and became offenders in turn. Hold the fire while a protected ship is near the aim point.
  if (!intent.goIn && bystanderNear(world, ship.id, enemy.id, target, ports, p.bystanderClearM)) return;
  if (inTruce(world, ship.id, enemy.id)) return; // M4f-2: no fire at the ship it has just parted from in a boarding
  // GN-2: the bot shoots as the player does (the `fireAt` command): it points at the enemy, its gunners lead by their skill,
  // and every gun that bears fires when it is loaded. The old elevation commands and the "abeam only" rule are gone.
  const aimDistance = Math.hypot(target.x - ship.x, target.y - ship.y);
  const longest = predictLanding({ ...ship, speed: 0, elevationDeg: GUNS.maxElevationDeg }, params, side, STEP_SECONDS);
  const inRange = aimDistance <= Math.hypot(longest.x - ship.x, longest.y - ship.y) * p.fireRangeShare;
  if (!inRange) return;
  // Its own misjudgement of the range (the old aimErrorDeg of the elevation, about 24 m a degree) moves the point it aims at.
  const toEnemy = Math.atan2(enemy.y - ship.y, enemy.x - ship.x);
  const rangeErrM = bot.aimErrorDeg * BOT_METRES_PER_DEG;
  const aimX = enemy.x + Math.cos(toEnemy) * rangeErrM;
  const aimY = enemy.y + Math.sin(toEnemy) * rangeErrM;
  const plan = planAimedFire(ship, aimX, aimY, enemy);
  // GN-2: the guns need time to settle on a target that stays in the arc, as the player's do with SHIFT held. Out of the arc: start again.
  // GN-3: by the player's rule (settleStep): a target that sweeps across the arc, or a turn of the ship, unsettles the guns.
  if (plan.reason === 'arc' || plan.reason === 'range' || !plan.side) {
    bot.aimSettle = 0;
    delete bot.aimRelRad;
  } else {
    const rel = aimBearingRel(ship, batteryOrigin(ship, params, plan.side), aimX, aimY);
    bot.aimSettle = settleStep(bot.aimSettle ?? 0, thinkSeconds, bot.aimRelRad === undefined ? 0 : rel - bot.aimRelRad, ship);
    bot.aimRelRad = rel;
  }
  const settled = (bot.aimSettle ?? 0) >= 1;
  // A salvo, not a dribble: wait until most of the guns that bear are loaded (the manned ones, at least one).
  const bearingGuns = plan.side ? gunsOn(params, plan.side) - brokenOn(ship, plan.side) : 0; // BT-1: nobody waits for a broken gun
  const wantReady = Math.max(1, Math.ceil(Math.min(bearingGuns, Math.floor(crewOf(ship) / menPerGun(ship))) * BOT_READY_SHARE));
  const ready = plan.reason === 'ok' && settled && plan.guns.length >= wantReady;
  // M3 step 7b: no shot into a hill or a cliff (the balls would stick in the land).
  const first = plan.guns[0];
  const lineClear = ready && first ? shotClear(ship, target, first.elevDeg, islands) : true;
  // MP-11: look before firing. A friend (same team, a human too) on the flight path takes the ball: hold the fire, unless this
  // bot is bold and careless enough to fire all the same (a fresh roll every few seconds). Meanwhile it keeps its course, and after a
  // while turns a little away from the friend, so that the line opens (or it boards or rams by its own rule).
  const friend = ready && lineClear ? friendOnLine(world, ship, enemy.id, target, FRIEND_FIRE) : null;
  if (friend) {
    const through = !isMate(world, id) && firesThrough(world, bot, ship, friend, FRIEND_FIRE); // CR-4b: a companion never takes that risk with her captain
    if (through) world.events.push({ type: 'holdFire', shipId: id, friendId: friend.id, through });
    if (!through) {
      const before = bot.blockedSeconds ?? 0;
      bot.blockedSeconds = before + thinkSeconds;
      if (Math.floor(bot.blockedSeconds) !== Math.floor(before)) world.events.push({ type: 'holdFire', shipId: id, friendId: friend.id, through }); // (one a second, not one a think)
      if (bot.blockedSeconds >= FRIEND_FIRE.blockedNudgeSeconds) {
        const away = Math.sign(Math.sin(normalizeAngle(Math.atan2(friend.y - ship.y, friend.x - ship.x) - ship.headingRad))) || 1;
        const set = commands.filter((c) => c.type === 'setRudder');
        const last = set.length > 0 ? (set[set.length - 1] as { value: number }).value : ship.rudder;
        commands.push({ type: 'setRudder', shipId: id, value: clamp(last - away * FRIEND_FIRE.nudgeRad, -1, 1) });
      }
      return;
    }
  } else if (ready && lineClear) {
    delete bot.blockedSeconds;
  }
  if (ready && lineClear) {
    delete bot.blockedSeconds;
    commands.push({ type: 'fireAt', shipId: id, x: aimX, y: aimY, targetId: enemy.id });
    bot.quietSeconds = 0;
    bot.aimErrorDeg = nextGaussian(world) * bot.personality.aimErrorSigmaDeg * (character?.aimErrorFactor ?? 1); // a new misjudgement for the next broadside
  }
}
