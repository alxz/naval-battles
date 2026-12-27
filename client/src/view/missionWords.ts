// MIS-1: the words of the special jobs (cards and messages). Pure.
import type { ContractKind, SimEvent } from '../sim/types';

export function missionTaken(kind: ContractKind, goal: string, pay: number): string {
  if (kind === 'blockade') return `SLIP INTO ${goal} FOR ${pay} GOLD. TWO WARSHIPS WATCH THE PORT. USE NIGHT WITHOUT LANTERNS, FOG, OR THE WIND BEHIND YOU`;
  if (kind === 'warrant') return `SINK OR TAKE ${goal} FOR ${pay} GOLD. THE SPIES OF THE GOVERNOR SEND WORD WHERE HE WAS SEEN: LOOK FOR THE PIN ON YOUR CHART`;
  if (kind === 'guard') return `BRING THE DUTCH MERCHANT SAFELY TO ${goal} FOR ${pay} GOLD. SHE PUTS TO SEA NOW: KEEP BY HER, PIRATES LIE ON HER WAY`;
  if (kind === 'alive') return `TAKE THE CAPTAIN OF THE ${goal} ALIVE FOR ${pay} GOLD. BOARD HER YOURSELF: CHAIN AND GRAPE FIRST. IF SHE SINKS, NO PAY`;
  return `SAVE ${goal} FOR ${pay} GOLD. A RAIDER WILL STORM IT SOON. FIGHT HIM AT SEA, OR LIE AT THE PIER AND COMMAND THE WALLS`;
}

export function missionDone(kind: ContractKind, goal: string): string {
  if (kind === 'warrant') return `${goal} IS NO MORE A DANGER`;
  if (kind === 'guard') return `THE MERCHANT IS SAFE IN ${goal}`;
  return kind === 'blockade' ? `YOU RAN THE BLOCKADE OF ${goal}` : kind === 'alive' ? `THE CAPTAIN OF THE ${goal} IS IN IRONS` : `${goal} IS SAVED`;
}

/** CR-3b: why there is no pay. */
export function orderLost(kind: ContractKind, reason: string): string | null {
  if (kind === 'guard') return reason === 'gone' ? 'THE MERCHANT IS LOST' : reason === 'held' ? 'YOU LEFT THE MERCHANT ALONE: SHE SAILED ON WITHOUT YOU' : null;
  return kind === 'warrant' && reason === 'gone' ? 'SOMEBODY ELSE WAS FASTER: NO PAY' : null;
}

/** CR-3b: news on the way. `where`: the bearing and way to the ship it is about. */
export function jobNews(e: Extract<SimEvent, { type: 'jobNews' }>, where: string): { title: string; line: string; good: boolean } {
  const goal = e.toName.toUpperCase();
  if (e.what === 'tip') return { title: 'WORD FROM THE GOVERNOR', line: `${goal} WAS SEEN ${where}`, good: true };
  if (e.what === 'raider') return { title: 'A RAIDER COMES OUT!', line: `HE IS AFTER YOUR MERCHANT, ${where}`, good: false };
  if (e.what === 'far') return { title: 'THE MERCHANT IS ALONE', line: `GO BACK TO HER, ${where}, OR SHE SAILS ON WITHOUT YOU`, good: false };
  return { title: 'ANOTHER PORT', line: `YOUR MERCHANT CANNOT GET IN AND MAKES FOR ${goal}`, good: true };
}
