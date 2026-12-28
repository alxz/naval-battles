// FUN-1: life on board: the small incidents and the dice of the crew. Plain data types (see ../types.ts).

/** FUN-2: what a peaceful ship asks of him when they meet. */
export type AskKind = 'water' | 'letter' | 'brother';
export type IncidentKind = 'stowaway' | 'rat' | 'parrot' | AskKind;
/** Every answer of every incident, and 'none': the card was put away. */
export type IncidentAnswer = 'stay' | 'ashore' | 'cook' | 'laugh' | 'food' | 'keep' | 'tom' | 'pierre' | 'ship' | 'give' | 'sell' | 'take' | 'look' | 'no' | 'none';

/** What goes on aboard one captain's ship (sim/aboard.ts). It belongs to the captain: he takes it along to a prize. */
export interface Aboard {
  nextTick: number; // no incident before this step
  last: Partial<Record<IncidentKind, number>>; // when each kind was last seen
  card?: { kind: IncidentKind; untilTick: number; from?: number; side?: string; port?: number; x?: number; y?: number }; // the incident that waits for his answer; FUN-2: the ship that asks, her side, the port of her letter, the beach of the brother
  askTick?: number; // FUN-2: no ship asks him for anything before this step
  errand?: Errand; // what he has promised to one of them
  guest?: boolean; // the boy who is to be put ashore at the next port
  ratTick?: number; // when the ship's rat brings something shiny
  guns?: number; // the crew is cheerful until these steps: the gunners, and those who mend
  mend?: number;
}

/** FUN-2: a small promise: a letter for a port, or a man to be found on a beach. No job: it can only bring something, and it ends by itself. */
export interface Errand {
  kind: 'letter' | 'brother';
  side: string; // who will thank him
  untilTick: number;
  port?: number;
  findId?: number; // the castaways the brother is with
  taken?: boolean; // they are aboard
  x: number;
  y: number;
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
