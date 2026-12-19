import { describe, expect, it } from 'vitest';
import { goalShipId, jobLine } from './jobLine';

describe('the job line of the GOALS scroll (LS-7)', () => {
  const name = (i: number): string => ['Port A', 'Port B'][i] ?? '?';
  it('names the load, the ports, the pay and the VIP clock', () => {
    expect(jobLine({ shipId: 1, kind: 'valuables', fromPort: 0, toPort: 1, pay: 120, acceptedTick: 0 }, 0, name)).toBe('JOB: THE VALUABLES FROM PORT A TO PORT B FOR 120 GOLD');
    expect(jobLine({ shipId: 1, kind: 'vip', fromPort: 0, toPort: 1, pay: 200, acceptedTick: 0, deadlineTick: 30 * 125 }, 30 * 5, name)).toBe('JOB: THE VIP FROM PORT A TO PORT B FOR 200 GOLD, 2:00 LEFT');
  });
  it('lists only the ship a goal names among the foes', () => {
    expect(goalShipId({ kind: 'sinkBiggest', targetId: 7 })).toBe(7);
    expect(goalShipId({ kind: 'sinkPirate', targetId: 3 })).toBe(3);
    expect(goalShipId({ kind: 'sinkShips' })).toBeNull();
    expect(goalShipId(undefined)).toBeNull();
  });
});
