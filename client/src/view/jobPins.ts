// JOB-1 (your wish 21 and 22 Dec): pins for your tasks on the chart, the minimap, the sea and the screen edge. A pin wears the number of its
// task in the GOALS scroll (1 the goal, 2 the quest board job). A hunted ship has no live mark: her pin stands where you saw her last, or
// where the port said she was. Pure: no Phaser.
import { AGENT_CENTRE_M } from '../sim/contracts';
import { LEGENDS } from '../sim/legends';
import { VILLAGES } from '../sim/villages';
import type { GoalState } from '../sim/goals';
import type { Contract, Rumour, World } from '../sim/types';

export interface TaskPin {
  /** The number of the task in the GOALS scroll. */
  no: number;
  /** CR-1: written on the pin in place of the number (a witness: !). */
  mark?: string;
  x: number;
  y: number;
  /** The circle you must be in (metres), when the place asks for one. */
  radiusM?: number;
  /** A short word under the pin of a ship: LAST SEEN, IN SIGHT, or the port's TIP. */
  note?: string;
}

interface Place {
  x: number;
  y: number;
}
interface Seen extends Place {
  shipId: number;
  inSight: boolean;
}

export interface PinInput {
  world: Pick<World, 'villages' | 'legends'>;
  goal: GoalState | null;
  job: Contract | undefined;
  /** TAV-1: the rumours you bought, numbered after the goal and the job. */
  rumours?: readonly Rumour[];
  ports: readonly Place[];
  sightings: readonly Seen[];
  me: Place;
  /** CR-3b: the merchant in your care: you always know where she is. */
  ward?: Place;
}

const portPin = (no: number, p: Place | undefined): TaskPin | null => (p ? { no, x: p.x, y: p.y } : null);

function shipPin(no: number, id: number | undefined, sightings: readonly Seen[], tip?: Place): TaskPin | null {
  const s = sightings.find((q) => q.shipId === id);
  if (s) return { no, x: s.x, y: s.y, note: s.inSight ? 'IN SIGHT' : 'LAST SEEN' };
  return tip ? { no, x: tip.x, y: tip.y, note: 'THE PORT\'S TIP' } : null;
}

function goalPin(no: number, i: PinInput): TaskPin | null {
  const s = i.goal;
  if (!s || s.status !== 'open') return null;
  const g = s.goal;
  if (g.kind === 'carry') return portPin(no, i.ports[s.loaded ? g.toPort : g.fromPort]);
  if (g.kind === 'reachPort') return portPin(no, i.ports[g.port]);
  if (g.kind === 'sinkPirate' || g.kind === 'sinkBiggest') return shipPin(no, g.targetId, i.sightings);
  return null;
}

function jobPin(no: number, i: PinInput): TaskPin | null {
  const c = i.job;
  if (!c) return null;
  const village = i.world.villages?.find((v) => v.id === c.toVillage);
  const pier: TaskPin | null = village ? { no, x: village.pierX, y: village.pierY, radiusM: VILLAGES.landRadiusM } : null;
  if (c.stage === 'deliver') return portPin(no, i.ports[c.fromPort]);
  if (c.kind === 'scout' || c.kind === 'epicMap' || c.kind === 'relief') return pier;
  if (c.kind === 'guard') return i.ward ? { no, x: i.ward.x, y: i.ward.y, note: 'YOUR MERCHANT' } : portPin(no, i.ports[c.toPort]);
  if (c.kind === 'warrant') {
    const p = shipPin(no, c.targetId, i.sightings, c.tipX !== undefined && c.tipY !== undefined ? { x: c.tipX, y: c.tipY } : undefined);
    return p && p.note === 'THE PORT\'S TIP' ? { ...p, note: 'LAST WORD OF HIM' } : p;
  }
  if (c.kind === 'hunt' || c.kind === 'alive') return shipPin(no, c.targetId, i.sightings, c.tipX !== undefined && c.tipY !== undefined ? { x: c.tipX, y: c.tipY } : undefined);
  if (c.kind === 'epicBeak') {
    const k = i.world.legends?.kraken;
    if (c.summoned && k) return { no, x: k.x, y: k.y };
    return { no, x: i.me.x, y: Math.min(i.me.y, LEGENDS.kraken.maxY), note: 'THE FAR NORTH' }; // due north of you
  }
  const p = portPin(no, i.ports[c.toPort]);
  return p && c.kind === 'agent' ? { ...p, radiusM: AGENT_CENTRE_M } : p;
}

/** The numbers of the tasks: the goal first, then the job (null = there is none). */
export function taskNumbers(hasGoal: boolean, hasJob: boolean): { goal: number | null; job: number | null } {
  return { goal: hasGoal ? 1 : null, job: hasJob ? (hasGoal ? 2 : 1) : null };
}

/** TAV-1: where a rumour points. A ship has her last sighting, or the place the tavern named. */
function rumourPin(no: number, r: Rumour, i: PinInput): TaskPin | null {
  if (r.kind === 'merchant' || r.kind === 'outlaw') {
    const p = shipPin(no, r.targetId, i.sightings, r);
    return p && p.note === 'THE PORT\'S TIP' ? { ...p, note: 'THE RUMOUR' } : p;
  }
  if (r.kind === 'village' || r.kind === 'informer') return { no, x: r.x, y: r.y, radiusM: VILLAGES.landRadiusM };
  return { no, x: r.x, y: r.y, note: 'THE CHART' };
}

export function taskPins(i: PinInput): TaskPin[] {
  const n = taskNumbers(i.goal !== null, i.job !== undefined);
  const first = (n.job ?? n.goal ?? 0) + 1; // the rumours come after them
  return [n.goal === null ? null : goalPin(n.goal, i), n.job === null ? null : jobPin(n.job, i), ...(i.rumours ?? []).map((r, k) => rumourPin(first + k, r, i))].filter((p): p is TaskPin => p !== null);
}
