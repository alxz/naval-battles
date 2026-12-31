// CR-4c (docs/cr-4-plan-ru.md, section 4): the free captain and his companion change ships; and, when his ship is lost, he goes on aboard her.
// Only the man goes over (his gold, name, skills, debts, letter and enemies): the crews, the guns, the shot, the wounds and the work of the
// yard stay with the ships. A ship keeps her number only as a place in the list: the captain's number is his for life, so the BODIES change places.
// Every rule here works on one companion given by her number: a third ship needs nothing new. Pure: no Phaser. Numbers: data/squad.json.
import { SHIP_CLASSES } from './data';
import { christen } from './fleet';
import { leaveBehind } from './leaveBehind';
import { retellFlag } from './nation';
import { SQUAD, dangerFor } from './squad';
import type { SquadParams } from './squad';
import { menProblem } from './squadCare';
import type { MenProblem } from './squadCare';
import { isMate, mateEntry, shipOf } from './squadList';
import type { ShipState, World } from './types';

/** What stays with the number, that is with the man (his or hers); all the rest is the ship. */
const THE_MANS = [
  'id', 'team', 'nation', 'falseFlag', 'battleSkill', 'seamanship', 'haggle', 'cheer', 'repute', 'foes', 'patron', 'lanterns',
  'gold', 'debt', 'debtSeen', 'repairOwed', 'bounty', 'offender', 'offences', 'tollPaid', 'tollOwed', 'boardCooldown',
  'homeNation', 'homeClass', 'home', // the berth in the fleet
] as const satisfies readonly (keyof ShipState)[];

type Bag = Record<string, unknown>;

/** The two ships change numbers; each number keeps its man. */
function changeBodies(a: ShipState, b: ShipState): void {
  const [bagA, bagB] = [a as unknown as Bag, b as unknown as Bag];
  const [oldA, oldB] = [{ ...bagA }, { ...bagB }];
  const mans: ReadonlySet<string> = new Set(THE_MANS);
  for (const [bag, other] of [[bagA, oldB], [bagB, oldA]] as const) {
    for (const key of Object.keys(bag)) if (!mans.has(key)) delete bag[key];
    for (const [key, value] of Object.entries(other)) if (!mans.has(key)) bag[key] = value;
  }
}

export type SwapProblem = MenProblem | 'danger' | 'busy' | 'merchant' | 'lost';

/** May he change ships with her now? Null: yes. */
export function swapProblem(world: World, me: ShipState, mateId: number, p: SquadParams = SQUAD): SwapProblem | null {
  const mate = shipOf(world, mateId);
  if (world.career?.shipId !== me.id || me.sunk || !mate || !isMate(world, mateId) || mate.sunk || mate.struck || me.struck) return 'lost';
  if (SHIP_CLASSES[me.shipClass]?.trader) return 'merchant'; // (no merchant sails as a companion: sim/squad.ts keepOffer)
  const problem = menProblem(world, me, mate, p);
  if (problem) return problem;
  if (world.landings?.some((l) => l.shipId === me.id || l.defender === me.id) || world.treasure?.digs.some((d) => d.shipId === me.id)) return 'busy';
  const bot = world.bots.find((b) => b.shipId === mateId);
  return bot && dangerFor(world, mate, bot, p, p.mendDangerM) ? 'danger' : null;
}

/** A boat takes him over to her, and her master to his old ship. */
export function swapShips(world: World, me: ShipState, mateId: number, p: SquadParams = SQUAD): boolean {
  if (swapProblem(world, me, mateId, p)) return false;
  const mate = shipOf(world, mateId)!;
  changeBodies(me, mate);
  if (!mate.name) christen(world, mate); // (his first sloop bears no name; a companion needs one: she is called by it)
  settle(world, me, mate);
  const m = mateEntry(world, mateId)!;
  for (const key of ['told', 'farTicks'] as const) delete m[key];
  world.events.push({ type: 'squadNews', shipId: me.id, otherId: mateId, what: 'swapped' });
  return true;
}

/** After the change: old plans belong to the other ship. */
function settle(world: World, me: ShipState, mate: ShipState): void {
  world.routes = (world.routes ?? []).filter((r) => r.shipId !== me.id && r.shipId !== mate.id);
  world.pendingShots = world.pendingShots.filter((s) => s.shipId !== me.id && s.shipId !== mate.id);
  for (const s of [me, mate]) {
    s.rudder = 0;
    retellFlag(world, s);
  }
  const bot = world.bots.find((b) => b.shipId === mate.id);
  if (!bot) return;
  for (const key of ['route', 'unstickLeft', 'unstickHeadingRad', 'lastUnstick', 'lastGround', 'wasAground', 'progress', 'escape', 'dodge', 'aimSettle', 'aimRelRad', 'hitBy', 'fear'] as const) delete bot[key];
  bot.enemyId = -1;
  bot.mode = 'idle';
}

/** His ship is lost: may he go on aboard this companion? */
export function mayBoardMate(world: World, me: ShipState, mateId: number): boolean {
  const mate = shipOf(world, mateId);
  return world.career?.shipId === me.id && me.sunk && !!mate && isMate(world, mateId) && !mate.sunk && !mate.struck && !world.boardings?.some((b) => b.attackerId === mateId || b.defenderId === mateId);
}

/**
 * The boats of the lost ship find her: he commands her where she is, with half his gold. Unlike a new sloop she is known: his enemies, his strikes
 * and the witnesses stay. Her number goes down with the old hull and comes back one day as a stranger of the living sea.
 */
export function boardMate(world: World, me: ShipState, mateId: number): boolean {
  if (!mayBoardMate(world, me, mateId)) return false;
  const c = world.career!;
  const mate = shipOf(world, mateId)!;
  leaveBehind(world, me);
  changeBodies(me, mate);
  settle(world, me, mate);
  me.gold = c.purse ?? 0;
  for (const key of ['purse', 'hurt'] as const) delete c[key];
  for (const key of ['foes', 'patron'] as const) delete mate[key];
  c.squad = c.squad!.filter((m) => m.shipId !== mateId); // (first: she is not "lost with your men")
  world.bots = world.bots.filter((b) => b.shipId !== mateId);
  world.events.push({ type: 'squadNews', shipId: me.id, otherId: mateId, what: 'aboard' });
  return true;
}
