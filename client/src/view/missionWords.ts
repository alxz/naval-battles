// MIS-1: the words of the special jobs (cards and messages). Pure.
import type { ContractKind } from '../sim/types';

export function missionTaken(kind: ContractKind, goal: string, pay: number): string {
  if (kind === 'blockade') return `SLIP INTO ${goal} FOR ${pay} GOLD. TWO WARSHIPS WATCH THE PORT. USE NIGHT WITHOUT LANTERNS, FOG, OR THE WIND BEHIND YOU`;
  if (kind === 'alive') return `TAKE THE CAPTAIN OF THE ${goal} ALIVE FOR ${pay} GOLD. BOARD HER YOURSELF: CHAIN AND GRAPE FIRST. IF SHE SINKS, NO PAY`;
  return `SAVE ${goal} FOR ${pay} GOLD. A RAIDER WILL STORM IT SOON. FIGHT HIM AT SEA, OR LIE AT THE PIER AND COMMAND THE WALLS`;
}

export function missionDone(kind: ContractKind, goal: string): string {
  return kind === 'blockade' ? `YOU RAN THE BLOCKADE OF ${goal}` : kind === 'alive' ? `THE CAPTAIN OF THE ${goal} IS IN IRONS` : `${goal} IS SAVED`;
}
