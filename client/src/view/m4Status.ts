/**
 * M4-3 (your note 3 Dec): boarding, surrender, prizes and cargo in the statistics screens:
 *  - `shipM4Tag`: a short state for one ship (debug text H: your ship and every bot),
 *  - `M4Tally`: counters of this game's surrenders, boardings, prizes and cargo thrown (H, Solo and Arena).
 * Pure screen logic.
 */
import { SHIP_CLASSES } from '../sim/data';
import type { ShipState, SimEvent, World } from '../sim/types';

/** "STRUCK", "BOARDING #5 r2", "PRIZE of #3 40s", then crew, gold and the hold. */
export function shipM4Tag(world: World, ship: ShipState): string {
  const parts: string[] = [];
  if (ship.struck) parts.push(`STRUCK to ${ship.struck.byShipId}`);
  const b = world.boardings?.find((x) => x.attackerId === ship.id || x.defenderId === ship.id);
  if (b) parts.push(`BOARDING ${b.attackerId === ship.id ? `-> ${b.defenderId}` : `<- ${b.attackerId}`} r${b.round}`);
  if (ship.prizeOf) parts.push(`PRIZE of ${ship.prizeOf.captorId} ${Math.round(ship.prizeOf.seconds)}s`);
  if ((ship.boardCooldown ?? 0) > 0) parts.push(`repelled ${Math.ceil(ship.boardCooldown ?? 0)}s`);
  const params = SHIP_CLASSES[ship.shipClass];
  if (params) parts.push(`crew ${Math.round(ship.crew ?? params.crew)}/${params.crew}`);
  if (ship.gold !== undefined) parts.push(`gold ${ship.gold}`);
  if (params?.trader) parts.push(`hold ${Math.round((ship.cargo ?? 0) * 100)}%`);
  return parts.join(' ');
}

export interface M4Tally {
  struck: number;
  rehoisted: number;
  boardings: number;
  captures: number;
  repelled: number;
  prizes: number;
  sold: number;
  soldGold: number;
  scuttled: number;
  released: number;
  retaken: number;
  plunderGold: number;
  jettisons: number;
  myCaptures: number; // by the ship you sail or follow
  myGold: number;
}

export function newM4Tally(): M4Tally {
  return { struck: 0, rehoisted: 0, boardings: 0, captures: 0, repelled: 0, prizes: 0, sold: 0, soldGold: 0, scuttled: 0, released: 0, retaken: 0, plunderGold: 0, jettisons: 0, myCaptures: 0, myGold: 0 };
}

/** Count this step's events; `myId` = the ship you sail (Solo) or follow (Arena). */
export function tallyM4(t: M4Tally, events: readonly SimEvent[], myId: number): void {
  for (const e of events) {
    if (e.type === 'struck') t.struck++;
    else if (e.type === 'rehoisted') t.rehoisted++;
    else if (e.type === 'boarding') t.boardings++;
    else if (e.type === 'repelled') t.repelled++;
    else if (e.type === 'jettison') t.jettisons++;
    else if (e.type === 'captured') {
      t.captures++;
      t.plunderGold += e.gold;
      if (e.retaken) t.retaken++;
      if (e.byShipId === myId) {
        t.myCaptures++;
        t.myGold += e.gold;
      }
    } else if (e.type === 'prizeChoice') {
      if (e.choice === 'prize') t.prizes++;
      else if (e.choice === 'sink') t.scuttled++;
      else if (e.choice === 'release') t.released++;
    } else if (e.type === 'prizeSold') {
      t.sold++;
      t.soldGold += e.gold;
      if (e.byShipId === myId) t.myGold += e.gold;
    }
  }
}

/** Short lines (at most 38 characters) for the debug box. */
export function m4TallyLines(t: M4Tally): string[] {
  return [
    `struck ${t.struck} (again ${t.rehoisted})  cargo over ${t.jettisons}`,
    `boarded ${t.boardings}: taken ${t.captures}, repelled ${t.repelled}`,
    `prizes ${t.prizes} sold ${t.sold} (${t.soldGold}g) retaken ${t.retaken}`,
    `scuttled ${t.scuttled} released ${t.released} plunder ${t.plunderGold}g`,
  ];
}
