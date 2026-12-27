// FUN-1: life on board on a LAN: every captain has his own incidents and his own game; a page never gets what the sailors hold.
import { describe, expect, it } from 'vitest';
import { applyCommand } from '../sim/commands';
import { gameOf } from '../sim/dice';
import type { World } from '../sim/types';
import { HostCore, slimWorld } from './lanBattle';

function game(): { host: HostCore; anna: number; bob: number } {
  const host = new HostCore({ seed: 5, side: 'navy', nation: 'spain', bots: 2 });
  const ids = ['ANNA', 'BOB'].map((n, i) => {
    const r = host.join(i + 1, n);
    if (!r.ok) throw new Error(r.reason);
    return r.shipId;
  });
  for (const s of host.world.ships) if (!ids.includes(s.id)) s.sunk = true;
  return { host, anna: ids[0]!, bob: ids[1]! };
}
const wire = (w: World): World => JSON.parse(JSON.stringify(slimWorld(w, false))) as World;

describe('FUN-1 on a LAN', () => {
  it('the dice of the sailors stay on the host until the cups go up', () => {
    const { host, anna, bob } = game();
    host.world.ships.find((s) => s.id === anna)!.gold = 100;
    expect(host.command(1, { type: 'diceStart', shipId: anna })).toBeNull();
    host.step();
    const g = gameOf(host.world, anna)!;
    expect(g.seats[3]!.dice).toHaveLength(5);
    const sent = gameOf(wire(host.world), anna)!;
    expect(sent.seats.map((s) => s.dice.length)).toEqual([5, 0, 0, 0]);
    expect(sent.rngState).toBe(0);
    expect(gameOf(host.world, bob)).toBeUndefined();
    Object.assign(g, { turn: 0, bid: { count: 9, face: 6, by: 3 } });
    applyCommand(host.world, { type: 'diceCall', shipId: anna });
    expect(gameOf(wire(host.world), anna)!.seats[3]!.dice).toHaveLength(5);
  });

  it('a captain answers only for his own ship, and only with a word of the game', () => {
    const { host, anna, bob } = game();
    host.world.aboard = { [anna]: { nextTick: 1e9, last: {}, card: { kind: 'rat', untilTick: 1e9 } } };
    expect(host.command(2, { type: 'incident', shipId: anna, answer: 'laugh' })).not.toBeNull();
    expect(host.command(1, { type: 'incident', shipId: anna, answer: 'sink' })).not.toBeNull();
    expect(host.command(2, { type: 'incident', shipId: bob, answer: 'laugh' })).toBeNull();
    host.step();
    expect(wire(host.world).aboard![anna]!.card?.kind).toBe('rat');
    host.command(1, { type: 'incident', shipId: anna, answer: 'laugh' });
    host.step();
    expect(host.world.aboard![anna]!.card).toBeUndefined();
    expect(host.world.ships.find((s) => s.id === anna)!.cheer).toEqual({ guns: true, mend: true });
  });

  it('a captain who goes away leaves the table', () => {
    const { host, anna } = game();
    host.command(1, { type: 'diceStart', shipId: anna });
    host.step();
    expect(host.world.dice).toHaveLength(1);
    host.leave(1);
    host.step();
    expect(host.world.dice).toBeUndefined();
  });
});
