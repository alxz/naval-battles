// REP-1: in a LAN game every captain has a name of his own with the five sides; it is kept by his ship while he is away and when he loses her.
import { describe, expect, it } from 'vitest';
import { addStanding, standingOf } from '../sim/standing';
import { takeShip } from '../sim/prize';
import type { ShipState } from '../sim/types';
import { HostCore, slimWorld } from './lanBattle';

function game(): { host: HostCore; anna: ShipState; bob: ShipState } {
  const host = new HostCore({ seed: 5, side: 'navy', nation: 'spain', bots: 4 });
  const ids = ['ANNA', 'BOB'].map((n, i) => {
    const r = host.join(i + 1, n);
    if (!r.ok) throw new Error(r.reason);
    return r.shipId;
  });
  const ship = (id: number): ShipState => host.world.ships.find((s) => s.id === id)!;
  return { host, anna: ship(ids[0]!), bob: ship(ids[1]!) };
}

describe('REP-1: names on a LAN', () => {
  it('each has his own; the page gets it; he finds it again when he comes back', () => {
    const { host, anna, bob } = game();
    addStanding(host.world, anna, 'spain', 4, 'job');
    expect(standingOf(bob, 'spain')).toBe(0);
    expect(standingOf(slimWorld(host.world, false).ships.find((s) => s.id === anna.id)!, 'spain')).toBe(4);
    host.leave(1);
    for (let i = 0; i < 90; i++) host.step();
    const back = host.join(3, 'ANNA');
    expect(back).toMatchObject({ ok: true, shipId: anna.id });
    expect(standingOf(host.world.ships.find((s) => s.id === anna.id)!, 'spain')).toBe(4);
  });

  it('who takes the ship of another captain does not take his name', () => {
    const { host, anna, bob } = game();
    addStanding(host.world, anna, 'spain', 4, 'job');
    addStanding(host.world, bob, 'spain', -4, 'dropped');
    expect(takeShip(host.world, anna, bob)).toBe(true);
    expect([standingOf(anna, 'spain'), standingOf(bob, 'spain')]).toEqual([4, -4]);
  });

  it('a page may pay for a better name, only with a side of the game', () => {
    const { host } = game();
    expect(host.command(1, { type: 'mendName', shipId: 1, side: 'spain' })).toBeNull();
    expect(host.command(1, { type: 'mendName', shipId: 1, side: 'moon' })).not.toBeNull();
  });
});
