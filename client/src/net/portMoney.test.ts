// UI-6: the money of the ports is the host's to show: kept back from the captains of a battle unless the admin lets it out.
import { describe, expect, it } from 'vitest';
import { ECONOMY, newEconomy } from '../sim/economy';
import { createWorld } from '../sim/world';
import { hideMoney, slimWorld } from './lanBattle';

function rich() {
  const w = createWorld();
  w.economy = newEconomy(3);
  w.economy.ports[0]!.treasury = 9000;
  w.economy.ports[1]!.treasury = 10;
  return w;
}

describe('UI-6: the money of the ports on the wire', () => {
  it('a battle gets no numbers, only whether a port is poor', () => {
    const slim = slimWorld(rich(), false);
    expect(slim.economy?.hidden).toBe(true);
    expect(slim.economy?.crowns).toBeUndefined();
    expect(slim.economy?.ports.map((m) => m.treasury)).toEqual([0, 0, 0]);
    expect(slim.economy?.ports.map((m) => m.poor)).toEqual([false, true, false]);
    expect(JSON.stringify(slim)).not.toContain('9000');
  });

  it('the host world itself is not touched', () => {
    const w = rich();
    slimWorld(w, false);
    expect(w.economy?.ports[0]?.treasury).toBe(9000);
    expect(w.economy?.hidden).toBeUndefined();
  });

  it('with the admin switch on the money goes out, marked as open', () => {
    const slim = slimWorld(rich(), false, true);
    expect(slim.economy?.hidden).toBeUndefined();
    expect(slim.economy?.open).toBe(true);
    expect(slim.economy?.ports[0]?.treasury).toBe(9000);
  });

  it('an arena shows everything to its watchers', () => {
    const w = rich();
    w.arena = { pilots: [], totalWins: 0, peace: false, respawns: [], retargetSeconds: 0 };
    const slim = slimWorld(w, false);
    expect(slim.economy?.hidden).toBeUndefined();
    expect(slim.economy?.ports[0]?.treasury).toBe(9000);
  });

  it('the poor line is the economy\'s', () => {
    const w = rich();
    w.economy!.ports[2]!.treasury = (ECONOMY.poorBelow ?? 0) - 1;
    expect(hideMoney(w.economy!).ports[2]?.poor).toBe(true);
  });
});
