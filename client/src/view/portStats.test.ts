import { describe, expect, it } from 'vitest';
import { createArenaWorld } from '../sim/arena';
import { SHIP_CLASSES } from '../sim/data';
import { PortStats } from './portStats';

describe('3t: port counters', () => {
  it('counts traders (and those with cargo), warships, offenders and offenders sunk, per port', () => {
    const w = createArenaWorld(1);
    const trader = w.ships.find((s) => SHIP_CLASSES[s.shipClass]?.trader)!;
    const warship = w.ships.find((s) => !SHIP_CLASSES[s.shipClass]?.trader)!;
    const stats = new PortStats(2);
    trader.cargo = 0.6;
    stats.enter(trader, 0);
    trader.cargo = 0;
    stats.enter(trader, 0);
    stats.enter(warship, 1);
    expect(stats.counts[0]).toMatchObject({ traders: 2, loaded: 1, warships: 0 });
    expect(stats.counts[1]).toMatchObject({ traders: 0, warships: 1 });
    warship.offender = { port: 1, forgiveLeft: 10 };
    stats.record([{ type: 'offender', shipId: warship.id, port: 1, reason: 'fired' }], w.ships);
    warship.sunk = true;
    stats.record([{ type: 'sunk', shipId: warship.id, byShipId: -1 } as never], w.ships);
    expect(stats.counts[1]).toMatchObject({ offenders: 1, offendersSunk: 1 });
    expect(stats.counts[0]).toMatchObject({ offenders: 0, offendersSunk: 0 });
    expect(stats.label(1)).toBe('Trade-ships: 0 (0 loaded)\nBattle-ships: 1\nRenegades: 1 (1 sunk)');
  });
  it('ignores a port index that does not exist', () => {
    const w = createArenaWorld(1);
    const stats = new PortStats(1);
    stats.enter(w.ships[0]!, 5);
    stats.record([{ type: 'offender', shipId: 1, port: 9, reason: 'hit' }], w.ships);
    expect(stats.counts).toHaveLength(1);
  });
});
