// NET-1: what the host of a LAN game tells ONE captain about things that his page may not work out itself, because it holds only what he sees.
import type { Belief } from '../assaultBrain';
import type { ContractOffer, RumourKind } from './town';

/** A port near the captain, as he finds it when he comes in. */
export interface ToldPort {
  offers: ContractOffer[]; // the quest board
  sells: RumourKind[]; // what the people in the tavern could sell him
  visitors: { name: string; day: number }[]; // the gazette: who came in
  ships: { traders: number; loaded: number; warships: number; docked: number }; // who lies there now
  count: { traders: number; loaded: number; warships: number; offenders: number; offendersSunk: number }; // since the sea began
}

export interface Told {
  ports: Record<number, ToldPort>;
  news: string[]; // the gazette: fights at sea
  wanted: { name: string; price: number }[]; // the gazette: prices on heads
  /** His boats lie at a village: what he knows of it (`sim/villageBelief.ts`), and the defenders as he sees them. */
  belief?: Belief;
  theirs?: (number | null)[];
}
