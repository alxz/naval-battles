// JOB-1 (your test 22 Dec: the goals card was poor and hard to read): the page of the GOALS scroll. On top only the current tasks, numbered,
// one short line each; under them the details of every task as a small table. Pure: no Phaser (scenes/GoalsScroll.ts draws it).
import { STEPS_PER_SECOND } from '../sim/time';
import { SHIP_CLASSES } from '../sim/data';
import type { GoalState } from '../sim/goals';
import type { Contract, Rumour } from '../sim/types';
import { taskNumbers } from './jobPins';

export interface TaskDetails {
  no: number;
  /** GOAL OF THE VOYAGE or JOB FROM THE BOARD. */
  head: string;
  rows: [label: string, value: string][];
  /** TAV-4: what gives this task up ('job' or 'rumour:<id>'); none: the goal of the voyage stays. */
  cancel?: string;
}
export interface GoalsPage {
  tasks: { no: number; text: string }[];
  details: TaskDetails[];
}

export interface GoalsInput {
  goal: GoalState | null;
  job: Contract | undefined;
  /** REP-1: what giving the job up costs now. */
  drop?: string;
  /** CR-3b: how the merchant in your care fares. */
  ward?: string;
  tick: number;
  nameOf: (id: number) => string;
  portName: (i: number) => string;
  /** Where the pin of a task is, in a seaman's words ('' = nowhere known). */
  where: (no: number) => string;
  /** TAV-1: the rumours you follow: the short line of each and the tavern. */
  rumours?: readonly { id: number; kind: Rumour['kind']; line: string; heardAt: string; left: number }[];
}

const WHAT = { valuables: 'THE VALUABLES', spy: 'THE SPY', vip: 'THE VIP' } as const;
const mmss = (s: number): string => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.ceil(Math.max(0, s)) % 60).padStart(2, '0')}`;

function goalTask(s: GoalState, i: GoalsInput): { text: string; rows: [string, string][] } {
  const g = s.goal;
  const rows: [string, string][] = [];
  let text = '';
  if (g.kind === 'sinkPirate') {
    text = `SINK OR TAKE THE PIRATE ${i.nameOf(g.targetId)}`;
    rows.push(['COUNTS', 'YOUR GUNS, YOUR RAM OR YOUR BOARDING']);
  } else if (g.kind === 'sinkBiggest') {
    text = `SINK OR TAKE THE ${i.nameOf(g.targetId)}`;
    rows.push(['WHY HER', 'THE BIGGEST ENEMY SHIP OF THESE WATERS']);
  } else if (g.kind === 'survive') {
    text = `STAY AFLOAT FOR ${g.minutes} MINUTES`;
    rows.push(['TIME LEFT', mmss(g.minutes * 60 - (s.clockS ?? 0))]);
  } else if (g.kind === 'carry') {
    const to = g.toName.toUpperCase();
    const from = g.fromName.toUpperCase();
    text = s.loaded ? `BRING ${WHAT[g.what]} TO ${to}` : g.what === 'valuables' ? `LOAD THE VALUABLES AT ${from}` : `MEET ${WHAT[g.what]} AT ${from}`;
    rows.push(s.loaded ? ['ABOARD SINCE', from] : ['THEN SAIL TO', to]);
    if (g.limitMin !== undefined) rows.push(['TIME', s.loaded ? `${mmss(g.limitMin * 60 - ((s.clockS ?? 0) - (s.loadedAtS ?? 0)))} LEFT` : `${g.limitMin} MIN ONCE HE IS ABOARD`]);
  } else if (g.kind === 'rescue') {
    text = 'RESCUE CASTAWAYS';
    rows.push(['DONE', `${Math.min(s.rescued ?? 0, g.count)} OF ${g.count}`]);
  } else if (g.kind === 'findTreasure') {
    text = 'FIND THE BURIED TREASURE';
    rows.push(['HOW|task', 'SAIL TO THE CIRCLE ON YOUR CHART, DIG AT THE X (KEY G)']);
  } else if (g.kind === 'takeVillage') {
    text = g.count === 1 ? 'STORM A VILLAGE' : `STORM ${g.count} VILLAGES`;
    rows.push(['DONE', `${Math.min(s.villages ?? 0, g.count)} OF ${g.count}`]);
  } else if (g.kind === 'captureShip') {
    text = 'TAKE A SHIP AS A PRIZE';
    rows.push(['HOW|task', 'BREAK HER CREW, COME ALONGSIDE, BOARD (KEY G)']);
  } else if (g.kind === 'earnGold') {
    text = `EARN ${g.amount} MORE GOLD`;
    rows.push(['EARNED', `${Math.min(s.gold ?? 0, g.amount)} OF ${g.amount}`], ['SINCE', 'THE MOMENT YOU GOT THIS GOAL'], ['COUNTS', 'PLUNDER, PRIZES, JOBS, BOUNTIES, FINDS']);
  } else if (g.kind === 'reachPort') {
    text = `REACH ${g.name.toUpperCase()}`;
  } else {
    text = `SINK ${g.count} SHIPS`;
    rows.push(['DONE', `${Math.min(s.sunk, g.count)} OF ${g.count}`]);
  }
  if (s.status !== 'open') return { text: `${text}: ${s.status === 'done' ? 'DONE' : 'LOST'}`, rows: [['NEXT', 'A NEW GOAL COMES SOON']] };
  rows.push(['PAY', 'NO GOLD: FOR HONOUR']); // FIX-2: the quest board pays, the goal does not
  return { text, rows };
}

function jobTask(c: Contract, i: GoalsInput): { text: string; rows: [string, string][] } {
  const from = i.portName(c.fromPort).toUpperCase();
  const to = (c.toName ?? i.portName(c.toPort)).toUpperCase();
  const rows: [string, string][] = [];
  let text = '';
  if (c.kind === 'hunt') {
    text = `HUNT THE ${to}`;
    rows.push(['COUNTS', 'SUNK OR TAKEN BY YOU OR A FRIEND']);
  } else if (c.kind === 'warrant') {
    text = `HUNT ${to}`;
    rows.push(['COUNTS', 'SUNK OR TAKEN BY YOU'], ['HOW|task', 'THE PIN MOVES WHEN THE GOVERNOR SENDS WORD']);
  } else if (c.kind === 'guard') {
    text = `GUARD THE MERCHANT TO ${to}`;
    rows.push(['SHE', i.ward ?? ''], ['HOW|task', 'KEEP BY HER, STOP THE RAIDERS']);
  } else if (c.kind === 'blockade') {
    text = `RUN THE BLOCKADE OF ${to}`;
    rows.push(['WATCHED BY', `${c.guards?.length ?? 0} WARSHIPS OFF THE PORT`], ['HOW|task', 'INTO THE SAFE WATER; DARK LANTERNS AT NIGHT, FOG, A FAST COURSE']);
  } else if (c.kind === 'alive') {
    text = `TAKE THE CAPTAIN OF THE ${to} ALIVE`;
    rows.push(['COUNTS', 'BOARD AND TAKE HER YOURSELF'], ['BEWARE', 'IF SHE SINKS, THE JOB IS LOST: CHAIN AND GRAPE']);
  } else if (c.kind === 'relief') {
    text = `RELIEVE ${to}`;
    rows.push(c.raidTick !== undefined && i.tick < c.raidTick ? ['THEY STORM IN', mmss((c.raidTick - i.tick) / STEPS_PER_SECOND)] : ['NOW', 'THE RAIDER GOES FOR THE PIER'], ['HOW|task', 'SINK HIM, TAKE HIM, OR LIE AT THE PIER AND COMMAND THE WALLS']);
  } else if (c.kind === 'epicMap') {
    text = c.stage === 'deliver' ? `BRING THE PIRATES MAP TO ${from}` : `FETCH THE PIRATES MAP AT ${to}`;
    rows.push(c.stage === 'deliver' ? ['BEWARE', 'EVERY PIRATE HUNTS YOU'] : ['HOW|task', 'COME SLOWLY TO THE VILLAGE PIER']);
  } else if (c.kind === 'epicBeak') {
    text = c.stage === 'deliver' ? `BRING THE KRAKEN BEAK TO ${from}` : 'SLAY THE KRAKEN IN THE FAR NORTH';
    if (c.stage !== 'deliver') rows.push(['THEN SAIL TO', from]);
  } else if (c.kind === 'agent') {
    text = `LAND THE AGENT AT ${to}`;
    rows.push(['HOW|task', `INTO THE CIRCLE AT THE PORT CENTRE${c.nightOnly ? ', ONLY AT NIGHT' : ''}`]);
  } else if (c.kind === 'scout') {
    text = `LAND THE SCOUT AT ${to}`;
    rows.push(['HOW|task', 'COME SLOWLY TO THE VILLAGE PIER']);
  } else {
    text = `BRING ${WHAT[c.kind as keyof typeof WHAT]} TO ${to}`;
    rows.push(['HOW|task', 'INTO THE SAFE WATER OF THE PORT']);
  }
  rows.push(['PAY', `${c.pay}${c.bonus ? `+${c.bonus}` : ''} GOLD FROM ${c.kind === 'guard' ? 'THE GUILD' : c.kind === 'warrant' ? 'THE CROWN' : from}`]);
  if (c.deadlineTick !== undefined) rows.push(['TIME LEFT', mmss((c.deadlineTick - i.tick) / STEPS_PER_SECOND)]);
  if (i.drop) rows.push(['IF YOU DROP IT', i.drop]);
  return { text, rows };
}

/** CR-3b: her hull, and how far she is. */
export function wardWords(ward: { x: number; y: number; hull: number; shipClass: string } | undefined, me: { x: number; y: number } | undefined): string {
  const full = ward ? (SHIP_CLASSES[ward.shipClass]?.hullPoints ?? 0) : 0;
  return ward && me && full > 0 ? `HULL ${Math.round((100 * ward.hull) / full)}%, ${Math.round(Math.hypot(ward.x - me.x, ward.y - me.y) / 10) * 10} M FROM YOU` : '';
}

export function goalsPage(i: GoalsInput): GoalsPage {
  const n = taskNumbers(i.goal !== null, i.job !== undefined);
  const page: GoalsPage = { tasks: [], details: [] };
  const add = (no: number, head: string, t: { text: string; rows: [string, string][] }, seek = false, cancel?: string): void => {
    const where = i.where(no);
    page.tasks.push({ no, text: t.text });
    page.details.push({ no, head, rows: where !== '' ? [...t.rows, ['WHERE', where]] : seek ? [...t.rows, ['WHERE', 'NOT SEEN YET: KEEP A LOOKOUT']] : t.rows, ...(cancel ? { cancel } : {}) });
  };
  if (n.goal !== null && i.goal) add(n.goal, 'GOAL OF THE VOYAGE', goalTask(i.goal, i), i.goal.status === 'open' && (i.goal.goal.kind === 'sinkPirate' || i.goal.goal.kind === 'sinkBiggest'));
  if (n.job !== null && i.job) add(n.job, i.job.kind === 'guard' ? 'JOB FROM THE DUTCH GUILD' : i.job.kind === 'warrant' ? 'JOB FROM THE GOVERNOR' : 'JOB FROM THE QUEST BOARD', jobTask(i.job, i), false, 'job');
  (i.rumours ?? []).forEach((r, k) => {
    const HOW = { treasure: 'SAIL TO THE CIRCLE ON YOUR CHART, DIG AT THE X (KEY G)', merchant: 'CATCH HER BEFORE SHE COMES IN', village: 'LAND AT HER PIER AND STORM THE VILLAGE', outlaw: 'SINK OR TAKE HER FOR THE PRICE', informer: 'LAND THERE: HE SHOWS YOU THE GUARD AND WHISPERS' }[r.kind];
    const rows: [string, string][] = [['HOW|task', HOW], ['HEARD AT', r.heardAt]];
    if (r.kind !== 'treasure') rows.push(['GOOD FOR', mmss(r.left)]);
    add((n.job ?? n.goal ?? 0) + 1 + k, 'RUMOUR FROM A TAVERN', { text: r.line, rows }, false, `rumour:${r.id}`);
  });
  return page;
}
