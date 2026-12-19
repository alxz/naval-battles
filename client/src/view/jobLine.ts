// LS-7 (your note 18 Dec): the quest board job (LS-6) in the free place of the GOALS scroll. Pure: no Phaser.
import type { Contract } from '../sim/types';

const NOUN = { valuables: 'THE VALUABLES', spy: 'THE SPY', vip: 'THE VIP' } as const;

/** One line for the scroll: what you carry, where, for how much, and the time left of a VIP. `portName(i)` names a port. */
export function jobLine(c: Contract, tick: number, portName: (i: number) => string): string {
  const to = portName(c.toPort).toUpperCase();
  const left = c.deadlineTick !== undefined ? Math.max(0, Math.ceil((c.deadlineTick - tick) / 30)) : -1;
  const time = left >= 0 ? `, ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} LEFT` : '';
  return `JOB: ${NOUN[c.kind]} FROM ${portName(c.fromPort).toUpperCase()} TO ${to} FOR ${c.pay} GOLD${time}`;
}

/** The ship the goal names (the scroll lists only it among the foes), or null for a goal that names none. */
export function goalShipId(goal: { kind: string; targetId?: number } | undefined): number | null {
  return goal && (goal.kind === 'sinkPirate' || goal.kind === 'sinkBiggest') && goal.targetId !== undefined ? goal.targetId : null;
}
