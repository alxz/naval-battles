import { describe, expect, it } from 'vitest';
import { BOTS } from './data';
import { arriveRadius } from './bot';
import { DAMAGE } from './data';
import { mapLand } from './data';
import { portsOf } from './port';

const islands = mapLand();
const ports = portsOf(islands);

describe('3ac: a route stop at a port counts as reached inside the safe water, not 300 m out', () => {
  it('a port anchorage uses portArriveM, open water uses traderArriveM', () => {
    const port = ports[0]!;
    expect(arriveRadius({ x: port.x, y: port.y }, islands)).toBe(BOTS.portArriveM);
    expect(arriveRadius({ x: port.x + 3000, y: port.y + 3000 }, islands)).toBe(BOTS.traderArriveM);
  });
  it('portArriveM is inside the safe water (so a trader that "arrives" really is protected)', () => {
    expect(BOTS.portArriveM).toBeLessThan(DAMAGE.port.safeRange);
    expect(BOTS.portArriveM).toBeLessThan(BOTS.traderArriveM);
  });
  it('the haven is a port too', () => {
    const haven = ports.find((p) => p.haven)!;
    expect(arriveRadius({ x: haven.x, y: haven.y }, islands)).toBe(BOTS.portArriveM);
  });
});
