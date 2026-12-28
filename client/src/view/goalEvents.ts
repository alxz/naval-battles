import { ABANDONED } from '../sim/causes';
import type { SimEvent, World } from '../sim/types';
import { goldOfEvent, noteCaptured, noteDug, noteGold, noteLost, noteRescue, noteSunk, noteVillage, type GoalState } from './goal';

/** How long the goal line shows its news, in seconds. */
export const GOAL_FLASH_S = 8;

/** AU2-5: does this event move the goal of the battle? True: something changed (the goal line shows for some seconds). */
export function noteGoalEvent(goal: GoalState, e: SimEvent, world: World, myId: number, renegade: boolean): boolean {
  const mine = 'shipId' in e && e.shipId === myId;
  const ship = (id: number): World['ships'][number] | undefined => world.ships.find((s) => s.id === id);
  const myTeam = ship(myId)?.team ?? 0;
  let moved = false;
  const did = (answer: GoalState['status'] | boolean | null): void => {
    if (answer) moved = true;
  };
  if (e.type === 'treasureDug' && mine) did(noteDug(goal, e.empty ? 0 : e.gold)); // LS-4: "find the treasure"
  if (e.type === 'prizeChoice' && e.byShipId === myId && (e.choice === 'prize' || e.choice === 'take')) {
    // M4-4: a ship you take (as a prize or as your new ship) counts like a ship you sank; a sunk one is counted by its `sunk` event.
    const afloat = world.ships.filter((s) => s.id !== myId && s.id !== e.shipId && !s.sunk && s.team !== myTeam).length;
    // M4c-1: a ship of your own side that you took (not likely) is no goal; "take a prize" is done by any enemy prize.
    if (ship(e.shipId)?.prizeOf?.team !== myTeam) did(noteCaptured(goal) || noteSunk(goal, e.shipId, myId, myId, afloat));
  }
  if (e.type === 'sunk' && !mine && e.byShipId !== ABANDONED) {
    const afloat = world.ships.filter((s) => s.id !== myId && !s.sunk && (renegade || s.team !== myTeam)).length;
    const wasFriend = !renegade && ship(e.shipId)?.team === myTeam; // M4c-1: a friend that went down is no kill
    if (!wasFriend) did(noteSunk(goal, e.shipId, e.byShipId, myId, afloat));
  }
  if (e.type === 'sunk' && mine) did(noteLost(goal)); // M4g-6: "survive" lost
  if (e.type === 'villageStormed' && e.won && mine) did(noteVillage(goal)); // MP-13: "take villages"
  if (e.type === 'happeningTaken' && e.kind === 'castaways' && e.men > 0 && mine) did(noteRescue(goal)); // LS-1: "rescue castaways"
  did(noteGold(goal, goldOfEvent(e, myId))); // M4g-3 (D99): "earn gold"
  return moved;
}
