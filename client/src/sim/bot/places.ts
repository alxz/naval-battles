// CR-5a: a companion fires at a target that is no ship: the guns of a village, a legend (sim/marks.ts). She lays herself broadside on and fires
// by the rules of the captain's own helmsman (sim/attack.ts): settled guns, half the side loaded, no friend on the line.
import { ammoOf } from '../ammo';
import { attackPlace } from '../attack';
import { ORDERS } from '../data';
import type { Mark } from '../marks';
import { stationOff } from '../orders';
import type { Command } from '../types';
import { amongShips } from './flee';
import { avoidLand, landLook } from './land';
import type { Captain } from './situation';
import { rudderFor, windwardCourse } from './steering';

const BALL_MPS = 110; // (a rough flight, only for the lead on a slow legend)

export function bombard({ world, bot, ship, params, islands, p, thinkSeconds, commands }: Captain, m: Mark): Command[] {
  const id = ship.id;
  if (bot.place?.id !== m.id) bot.place = { id: m.id };
  const work = bot.place;
  if (ammoOf(ship) !== 'round') commands.push({ type: 'setAmmo', shipId: id, ammo: 'round' }); // (grape and chain do nothing to a gun)
  const flight = Math.hypot(m.x - ship.x, m.y - ship.y) / BALL_MPS;
  const at = { x: m.x + m.vx * flight, y: m.y + m.vy * flight };
  const village = m.outRad !== undefined;
  const move = attackPlace(world, work, ship, at, village ? ORDERS.villageStandM : p.preferredRange, islands, thinkSeconds, village ? stationOff(m, m.outRad!, ORDERS, islands) : undefined, p);
  // (broadside on she creeps or lies still: no trouble, sim/bot/land.ts need not work her free)
  bot.mode = work.board ? 'idle' : 'chase';
  let steer = work.board ? move.headingRad : windwardCourse(move.headingRad, ship, params, world, bot, p);
  let sails = move.sails;
  ({ steer, sails } = amongShips(world, bot, ship, params, steer, sails, islands));
  const away = avoidLand(ship, params, islands, steer, landLook(world, !!work.way, bot, p));
  if (away !== null) steer = away;
  const rudder = rudderFor(ship, params, steer, world.wind, p, true);
  if (Math.abs(rudder - ship.rudder) > 0.02) commands.push({ type: 'setRudder', shipId: id, value: rudder });
  if (Math.abs(sails - ship.sailLevel) > 0.01) commands.push({ type: 'setSails', shipId: id, value: sails });
  if (move.fire && ammoOf(ship) === 'round') commands.push(move.fire);
  return commands;
}
