// ECO-1b: the words of the shared plunder (sim/shares.ts): the card, what is told after it, the button of the port card. What stands on a button
// comes from the numbers of data/shares.json, so it is always what happens. Pure: no Phaser, no page.
import { ABOARD } from '../sim/aboard';
import { SHARES, heapOf, shareGold } from '../sim/shares';
import { UPKEEP } from '../sim/upkeep';
import type { Heap, ShareAnswer, ShipState, SimEvent, World } from '../sim/types';
import type { AskView } from './aboard';

const FASTER = Math.round((1 - ABOARD.cheerReload) * 100);
const SLOWER = Math.round((UPKEEP.angryReload - 1) * 100);

/** Where the gold came from, and what the port and the Crown took of it before. */
function heapWords(h: Heap): string {
  const prize = (h.prize ?? 0) + (h.duty ?? 0) + (h.crown ?? 0);
  return [
    prize > 0 ? `PRIZES ${prize} GOLD` : '',
    h.duty ? `OF IT TO THE PORT ${h.duty}` : '',
    h.crown ? `OF IT TO THE CROWN ${h.crown}` : '',
    h.hold ? `FROM HOLDS ${h.hold} GOLD` : '',
    h.ransom ? `RANSOMS ${h.ransom} GOLD` : '',
    h.chest ? `TREASURE ${h.chest} GOLD` : '',
  ].filter((x) => x !== '').join('. ');
}

/** The card that waits for the captain, or null. */
export function shareView(world: World, me: ShipState): AskView<ShareAnswer> | null {
  const s = world.career?.shipId === me.id ? world.career.shares : undefined;
  if (!s?.card || !s.heap) return null;
  const last = (s.greed ?? 0) + 1 >= SHARES.mutinyAfter;
  const gives = (how: 'brothers' | 'fair'): number => shareGold(world, me, s.heap, how);
  return {
    title: `THE PLUNDER: ${heapOf(s.heap)} GOLD`,
    story: heapWords(s.heap),
    speech: 'WE CAN COUNT TOO, CAPTAIN. UP TO TEN. BUT TOGETHER WE HAVE MANY FINGERS.',
    face: 'tom',
    answers: [
      { key: 'brothers', label: `LIKE BROTHERS: ${gives('brothers')} GOLD TO THE CREW`, does: `GUNS LOAD ${FASTER}% FASTER, REPAIRS TOO, FOR ${SHARES.cheerDays} DAYS. THE BROTHERHOOD HEARS OF IT`, on: true },
      { key: 'fair', label: `BY THE CUSTOM: ${gives('fair')} GOLD TO THE CREW`, does: 'AS IT SHOULD BE. NOTHING FOLLOWS', on: true },
      { key: 'mine', label: 'ALL MINE', does: last ? 'THE CREW IS AT THE END OF ITS PATIENCE: MEN WILL LEAVE IN THE NEXT PORT' : `THE CREW IS ANGRY: GUNS LOAD ${SLOWER}% SLOWER FOR A DAY`, on: true },
      { key: 'always', label: 'ALWAYS BY THE CUSTOM', does: 'DO NOT ASK AGAIN. (A PORT, REPAIR: ASK AGAIN)', on: true },
    ],
  };
}

/** What the captain hears. */
export function shareMessage(e: SimEvent, myId: number): { title: string; line: string; good: boolean; toast: boolean } | null {
  if (e.type === 'mutiny' && e.shipId === myId) return { title: `MUTINY: ${e.men === 1 ? '1 MAN' : `${e.men} MEN`} GONE`, line: 'YOU KEPT ALL THE PLUNDER THREE TIMES. THEY FOUND A CAPTAIN WHO CAN DIVIDE', good: false, toast: true };
  if (e.type !== 'shareOut' || e.shipId !== myId) return null;
  if (e.how === 'mine') return { title: 'ALL THE PLUNDER IS YOURS', line: e.mutiny ? 'NOBODY SAYS A WORD. SOME PACK THEIR SEA CHESTS' : `THE CREW IS ANGRY AND LOADS ${SLOWER}% SLOWER FOR A DAY`, good: false, toast: true };
  if (e.how === 'brothers') return { title: `SHARED: ${e.gold} GOLD TO THE CREW`, line: `THEY SING, LOUD AND WRONG. GUNS LOAD ${FASTER}% FASTER, REPAIRS TOO, FOR ${SHARES.cheerDays} DAYS`, good: true, toast: true };
  return { title: `SHARED: ${e.gold} GOLD TO THE CREW`, line: 'A QUARTER, BY THE CUSTOM OF THE SEA', good: true, toast: !e.auto };
}

/** The button of the port card, page of repair: is he asked? */
export function shareAction(world: World, me: ShipState): { id: string; label: string; enabled: boolean } | null {
  const c = world.career;
  if (c?.shipId !== me.id || world.easy) return null;
  return c.shares?.always ? { id: 'share:ask', label: 'PLUNDER: A QUARTER', enabled: true } : { id: 'share:always', label: 'PLUNDER: ASK ME', enabled: true };
}
