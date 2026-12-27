// FUN-1: life on board: the small incidents and the dice of the crew. Plain data types (see ../types.ts).

export type IncidentKind = 'stowaway' | 'rat' | 'parrot';
/** Every answer of every incident, and 'none': the card was put away. */
export type IncidentAnswer = 'stay' | 'ashore' | 'cook' | 'laugh' | 'food' | 'keep' | 'tom' | 'pierre' | 'ship' | 'none';

/** What goes on aboard one captain's ship (sim/aboard.ts). It belongs to the captain: he takes it along to a prize. */
export interface Aboard {
  nextTick: number; // no incident before this step
  last: Partial<Record<IncidentKind, number>>; // when each kind was last seen
  card?: { kind: IncidentKind; untilTick: number }; // the incident that waits for his answer
  guest?: boolean; // the boy who is to be put ashore at the next port
  ratTick?: number; // when the ship's rat brings something shiny
  guns?: number; // the crew is cheerful until these steps: the gunners, and those who mend
  mend?: number;
}

export type DiceSeatKey = 'captain' | 'tom' | 'pierre' | 'jack';
export type SailorKey = Exclude<DiceSeatKey, 'captain'>;
/** "Five fours": at least so many dice under all the cups show this face (or a one). */
export interface DiceBid {
  count: number;
  face: number; // 2..6
}
export interface DiceSeat {
  key: DiceSeatKey;
  dice: number[]; // under his cup (a page of the LAN gets those of the sailors only when the cups are up)
  left: number; // how many he has
  said?: DiceBid; // his last word in this round
}
export interface DiceGame {
  shipId: number;
  stake: number;
  round: number;
  seats: DiceSeat[]; // the captain is the first
  turn: number;
  phase: 'bid' | 'show' | 'over';
  dueTick: number; // the sailor speaks, or the cups go down again, at this step; on a LAN the captain must have spoken by it
  since: number; // when this turn or phase began
  bid?: DiceBid & { by: number };
  show?: { caller: number; count: number; loser: number };
  winner?: number; // over: his seat; -1: the captain is out, the crew plays on without him
  rngState: number;
}
