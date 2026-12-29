// CR-4b: the captain and his companion side by side: men go from ship to ship; and how she leaves him.
// (In port she is mended and supplied from his purse: sim/port.ts stepPortRepair.) Pure: no Phaser. Numbers: data/squad.json.
import { wholeCrew } from './condition';
import { PRIZE, SHIP_CLASSES } from './data';
import { retellFlag } from './nation';
import { prizeCrewFor, prizeValue } from './prize';
import { refitWorth } from './refit';
import { SQUAD } from './squad';
import type { SquadParams } from './squad';
import { isMate, shipOf } from './squadList';
import type { ShipState, World } from './types';

const sailCrew = (s: ShipState): number => SHIP_CLASSES[s.shipClass]?.sailCrew ?? 1;
const holds = (s: ShipState): number => SHIP_CLASSES[s.shipClass]?.crew ?? 0;

export type MenProblem = 'far' | 'fast' | 'fight';

/** Can the boats go between them now? Null: yes. */
export function menProblem(world: World, me: ShipState, mate: ShipState, p: SquadParams = SQUAD): MenProblem | null {
  if (world.boardings?.some((b) => [b.attackerId, b.defenderId].some((id) => id === me.id || id === mate.id))) return 'fight';
  if (Math.hypot(mate.x - me.x, mate.y - me.y) > p.besideM) return 'far';
  return Math.max(Math.abs(me.speed), Math.abs(mate.speed)) > p.besideMps ? 'fast' : null;
}

/** How many men may go over to her (`over`) and come back (`back`): each ship keeps the men she needs to sail, none takes more than her full crew. */
export function menRoom(me: ShipState, mate: ShipState): { over: number; back: number } {
  const [mine, hers] = [wholeCrew(me), wholeCrew(mate)];
  const room = (from: number, keep: number, to: number, full: number): number => Math.max(0, Math.min(from - keep, full - to));
  return { over: room(mine, sailCrew(me), hers, holds(mate)), back: room(hers, sailCrew(mate), mine, holds(me)) };
}

/** `men` > 0 go over to her, < 0 come back; as many as may. Returns how many went. */
export function giveMen(world: World, me: ShipState, mateId: number, men: number, p: SquadParams = SQUAD): number {
  const mate = own(world, me, mateId);
  if (!mate || !Number.isFinite(men) || menProblem(world, me, mate, p)) return 0;
  const room = menRoom(me, mate);
  const n = Math.max(-room.back, Math.min(room.over, Math.round(men)));
  if (n === 0) return 0;
  me.crew = wholeCrew(me) - n;
  mate.crew = wholeCrew(mate) + n;
  return n;
}

const own = (world: World, me: ShipState, mateId: number): ShipState | undefined => {
  const mate = world.career?.shipId === me.id && !me.sunk && isMate(world, mateId) ? shipOf(world, mateId) : undefined;
  return mate && !mate.sunk ? mate : undefined;
};

/** What she would bring at the auction (before the port's duty). */
export const mateWorth = (mate: ShipState): number => prizeValue(mate.shipClass) + refitWorth(mate, SHIP_CLASSES[mate.shipClass]?.valueGold ?? 0);

/**
 * She leaves him. `sell`: she sails for the nearest port as his prize and goes under the hammer (the Crown takes its share, as of every prize).
 * `free`: she goes home under her old flag. His men come back when she lies beside him, but for those who must sail her.
 */
export function partWith(world: World, me: ShipState, mateId: number, how: 'sell' | 'free', p: SquadParams = SQUAD): boolean {
  const mate = own(world, me, mateId);
  if (!mate || mate.struck || world.boardings?.some((b) => b.attackerId === mateId || b.defenderId === mateId)) return false;
  if (!menProblem(world, me, mate, p)) {
    const n = Math.max(0, Math.min(wholeCrew(mate) - (how === 'sell' ? prizeCrewFor(mate.shipClass) : sailCrew(mate)), holds(me) - wholeCrew(me)));
    me.crew = wholeCrew(me) + n;
    mate.crew = wholeCrew(mate) - n;
  }
  world.career!.squad = world.career!.squad!.filter((m) => m.shipId !== mateId);
  for (const key of ['foes', 'patron'] as const) delete mate[key];
  const bot = world.bots.find((b) => b.shipId === mateId);
  if (bot) {
    for (const key of ['ignore', 'fear', 'escortRecall', 'hitBy', 'route', 'tradeTo'] as const) delete bot[key];
    bot.enemyId = -1;
    bot.mode = how === 'sell' ? 'port' : 'trade';
  }
  if (how === 'sell') mate.prizeOf = { captorId: me.id, seconds: 0, valueGold: mateWorth(mate), team: mate.team, ...(mate.nation !== undefined ? { nation: mate.nation } : {}) };
  else {
    if (mate.homeNation !== undefined) mate.nation = mate.homeNation;
    if (bot) bot.ignore = { enemyId: me.id, seconds: PRIZE.releaseIgnoreSeconds };
    retellFlag(world, mate);
  }
  world.events.push({ type: 'squadNews', shipId: me.id, otherId: mateId, what: how === 'sell' ? 'sold' : 'freed' });
  return true;
}
