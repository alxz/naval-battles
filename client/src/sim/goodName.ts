// REP-1: how a captain mends or betters his name (sim/standing.ts) apart from jobs:
//   - gold: in a port that deals with him, one point at a time, up to 0 (the command `mendName`). Without it a cheat could never come back,
//     for nobody gives him work;
//   - deeds at sea that the Brotherhood of pirates likes: a warship taken, a prize sold in its haven, a ransom taken and the word kept; and one
//     that the Dutch guild likes: a merchant of theirs taken back from pirates.
// For living captains only, in every mode. Pure: no Phaser, no Math.random.
import { goldOf } from './boarding';
import { isHuman } from './captains';
import { isFree } from './career';
import { SHIP_CLASSES } from './data';
import { GUILD, crownOf, purseAt } from './economy';
import { hostsOf } from './governor';
import { isOffenderOf, safePortIndex } from './law';
import { PORTS } from './port';
import type { Port } from './port';
import { STANDING, addStanding, levelWith, standingOf } from './standing';
import type { ShipState, World } from './types';

export type MendRefusal = 'port' | 'here' | 'foe' | 'fine' | 'gold';

/** Gold for the next point with this side (0: his name is not bad). */
export const mendPrice = (ship: Pick<ShipState, 'repute'>, side: string): number => (standingOf(ship, side) < 0 ? levelWith(ship, side).mendGold : 0);

/** May he pay for his name here and now? Null: yes. */
export function mendProblem(world: World, me: ShipState, side: string, ports: readonly Port[] = PORTS): MendRefusal | null {
  const at = safePortIndex(me.x, me.y, ports);
  if (me.sunk || at < 0) return 'port';
  if (!hostsOf(ports[at]).some((h) => h === side)) return 'here';
  if (me.foes?.includes(side) || isOffenderOf(me, at)) return 'foe';
  if (standingOf(me, side) >= 0) return 'fine';
  return goldOf(world, me) < mendPrice(me, side) ? 'gold' : null;
}

/** The command `mendName`. */
export function mendName(world: World, me: ShipState, side: string, ports: readonly Port[] = PORTS): MendRefusal | null {
  const problem = mendProblem(world, me, side, ports);
  if (problem) return problem;
  const gold = mendPrice(me, side);
  me.gold = goldOf(world, me) - gold;
  const purse = side === 'netherlands' ? purseAt(world, GUILD) : crownOf(world, side);
  if (purse) purse.treasury += gold;
  addStanding(world, me, side, 1, 'gold');
  return null;
}

/** After the world's step: what the captains did that somebody likes. */
export function stepGoodName(world: World, ports: readonly Port[] = PORTS): void {
  if (world.arena) return;
  const d = STANDING.deeds;
  const captain = (id: number): ShipState | undefined => (isHuman(world, id) || isFree(world, id) ? world.ships.find((s) => s.id === id && !s.sunk) : undefined);
  for (const e of [...world.events]) {
    if (e.type === 'captured') {
      const me = captain(e.byShipId);
      const ship = me && world.ships.find((s) => s.id === e.shipId);
      if (!me || !ship) continue;
      const trader = !!SHIP_CLASSES[ship.shipClass]?.trader;
      if (e.retaken) {
        if (trader && ship.prizeOf?.nation === 'netherlands' && ship.nation === 'pirates') addStanding(world, me, 'netherlands', d.dutchSaved, 'dutchSaved');
      } else if (!trader && ship.nation !== 'pirates') addStanding(world, me, 'pirates', d.warship, 'warship');
    } else if (e.type === 'prizeSold') {
      const me = e.own || !ports[e.port]?.haven ? undefined : captain(e.byShipId);
      if (me) addStanding(world, me, 'pirates', d.havenSale, 'havenSale');
    } else if (e.type === 'ransom' && e.gold > 0) {
      const me = captain(e.shipId);
      if (me) addStanding(world, me, 'pirates', d.ransom, 'ransom');
    }
  }
}
