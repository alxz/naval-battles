import { contractOf } from '../sim/contracts';
import { captainOf } from '../sim/captains';
import { isOrder } from '../sim/governorJobs';
import { isMission } from '../sim/missions';
import { PORTS } from '../sim/port';
import type { ContractKind, SimEvent, World } from '../sim/types';
import { missionDone, missionTaken, orderLost } from './missionWords';
import { whereWords } from './placeWords';

/** A job with words of its own: a career mission or an order of the governor. */
export const isSpecial = (kind: ContractKind): boolean => isMission(kind) || isOrder(kind);

export type JobEvent = Extract<SimEvent, { type: 'contractAccepted' | 'contractDone' | 'contractFailed' }>;

export interface JobNews {
  title: string;
  line: string;
  good: boolean;
  /** The card in the middle of the screen (LS-7b). */
  card: { title: string; body: string; seconds: number };
}

const CARGO: Record<ContractKind, string> = { valuables: 'THE VALUABLES', spy: 'THE SPY', vip: 'THE VIP', agent: 'THE AGENT', scout: 'THE SCOUT', hunt: 'THE HUNT', blockade: 'THE CARGO', alive: 'THE CAPTAIN', relief: 'THE VILLAGE', warrant: 'THE HUNT', guard: 'THE MERCHANT', epicMap: 'THE PIRATES MAP', epicBeak: 'THE KRAKEN BEAK' };

/** Who was faster than you. */
export function rivalName(world: World, shipId: number | undefined): string {
  return (shipId === undefined ? undefined : captainOf(world, shipId)?.name) ?? 'ANOTHER CAPTAIN';
}

/** Where the ship you hunt is now. */
function huntWhere(world: World, myId: number): string {
  const targetId = contractOf(world, myId)?.targetId;
  const prey = targetId === undefined ? undefined : world.ships.find((s) => s.id === targetId);
  return prey ? whereWords(world.ships.find((s) => s.id === myId), prey).toUpperCase() : 'SOMEWHERE AT SEA';
}

function taken(e: Extract<JobEvent, { type: 'contractAccepted' }>, to: string, world: World, myId: number): JobNews {
  const { kind, pay } = e;
  let title = 'JOB';
  let line = `${CARGO[kind]} ABOARD: TO ${to}${kind === 'agent' ? ' (THE CENTRE CIRCLE)' : ''}${e.nightOnly ? ', AFTER DARK' : ''} FOR ${pay} GOLD`;
  if (isSpecial(kind)) [title, line] = ['SPECIAL JOB', missionTaken(kind, to, pay)];
  else if (kind === 'hunt') [title, line] = ['HUNT', `HUNT THE ${to} (SINK OR TAKE HER) FOR ${pay} GOLD. SHE IS ${huntWhere(world, myId)}`];
  else if (kind === 'epicMap') [title, line] = ['EPIC JOB', `FETCH THE PIRATES MAP AT ${to}, THEN HOME FOR ${pay} GOLD. THE PIRATES WILL HUNT YOU`];
  else if (kind === 'epicBeak') [title, line] = ['EPIC JOB', `SLAY THE KRAKEN IN THE FAR NORTH AND BRING THE BEAK HOME FOR ${pay} GOLD`];
  const card = isSpecial(kind) ? { title: 'SPECIAL JOB', body: line, seconds: 11 } : { title: 'JOB TAKEN', body: `${line}. DELIVER IT SAFE: IF YOUR SHIP SINKS OR THE TIME RUNS OUT, THE JOB IS LOST.`, seconds: 7 };
  return { title, line, good: true, card };
}

function done(e: Extract<JobEvent, { type: 'contractDone' }>, to: string): JobNews {
  const { kind } = e;
  const paid = `${e.gold} GOLD PAID${e.jobs ? ` (JOB ${e.jobs} DONE)` : ''}`;
  let line = `${CARGO[kind]} ${kind === 'scout' ? 'MET AT' : 'LANDED AT'} ${to}: ${paid}`;
  if (isSpecial(kind)) line = `${missionDone(kind, to)}: ${paid}`;
  else if (kind === 'hunt') line = `THE ${to} IS YOURS: ${paid}`;
  else if (kind === 'epicMap' || kind === 'epicBeak') line = `GREAT DEED! ${paid}`;
  return { title: 'JOB DONE', line, good: true, card: { title: 'JOB DONE! WELL SAILED, CAPTAIN!', body: `${line}. ${e.gold} GOLD IS IN YOUR CHEST. THE PORT REMEMBERS A CAPTAIN WHO KEEPS HIS WORD.`, seconds: 9 } };
}

function goneWords(kind: ContractKind): string {
  if (kind === 'alive') return 'NOBODY CAN TAKE HIM ALIVE NOW';
  if (kind === 'relief') return 'THERE IS NOTHING TO RELIEVE ANY MORE';
  return 'THE HUNTED SHIP IS GONE: SOMEBODY ELSE SANK HER';
}

function failedWords(e: Extract<JobEvent, { type: 'contractFailed' }>, world: World): string {
  switch (e.reason) {
    case 'taken':
      return `${rivalName(world, e.byShipId)} DID THE JOB FIRST: NO PAY FOR YOU`;
    case 'fallen':
      return 'THE VILLAGE HAS FALLEN';
    case 'held':
      return 'THE VILLAGE HELD OUT WITHOUT YOU: NO PAY';
    case 'gone':
      return goneWords(e.kind);
    case 'late':
      return `${CARGO[e.kind]} WAITED TOO LONG`;
    case 'lost':
      return `${CARGO[e.kind]} WENT DOWN WITH YOUR SHIP`;
    default:
      return 'YOU GAVE UP THE JOB';
  }
}

/** LS-6: a job of the quest board is taken, done or lost: the line of the messages and the card. */
export function jobWords(e: JobEvent, world: World, myId: number): JobNews {
  if (e.type === 'contractFailed') {
    const title = e.reason === 'abandoned' ? 'JOB GIVEN UP' : 'JOB LOST';
    const line = orderLost(e.kind, e.reason) ?? failedWords(e, world);
    return { title, line, good: false, card: { title, body: line, seconds: 7 } };
  }
  const to = (e.toName ?? PORTS[e.toPort]?.name ?? '?').toUpperCase();
  return e.type === 'contractAccepted' ? taken(e, to, world, myId) : done(e, to);
}
