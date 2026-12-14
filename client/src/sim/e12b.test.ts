import { describe, expect, it } from 'vitest';
import { createArenaWorld } from './arena';
import { CONVOY, stepConvoys } from './convoy';
import { openVoyage, stepVoyagePay } from './convoyReward';
import { SHIP_CLASSES, ISLANDS } from './data';
import { newEconomy } from './economy';
import { PORTS } from './port';
import { battleClasses } from './world';

describe('E1-2b: two traders for every warship', () => {
  it('the arena of 30 has 20 traders and 10 warships', () => {
    const w = createArenaWorld(5, 30);
    expect(w.ships.filter((s) => SHIP_CLASSES[s.shipClass]!.trader)).toHaveLength(20);
  });
  it('a Solo battle keeps the ratio and never has fewer than two warships', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const armed = (n: number): number => battleClasses(seed, n, 'mix').filter((c) => !SHIP_CLASSES[c]!.trader).length;
      expect(armed(12)).toBe(4);
      expect(armed(4)).toBe(2);
      expect(armed(1)).toBe(1);
    }
  });
});

describe('E1-2b: the port pays the escort', () => {
  it('pays from the treasury of the port she loaded at, no more than it has', () => {
    const w = createArenaWorld(5, 6);
    w.economy = newEconomy(PORTS.length);
    const [trader, guard] = [w.ships[0]!, w.ships[1]!];
    const port = PORTS[0]!;
    for (const s of [trader, guard]) Object.assign(s, { x: port.x, y: port.y, gold: 0 });
    w.economy.ports[0]!.treasury = 100;
    openVoyage(w, port, trader, [], [guard], CONVOY, 0);
    stepVoyagePay(w);
    expect(guard.gold).toBe(100);
    expect(w.economy.ports[0]!.treasury).toBe(0);
    expect(w.economy.ports[0]!.guards).toBe(100);
  });
  it('hires a warship of another flag when her own nation has none free', () => {
    const w = createArenaWorld(5, 6);
    w.economy = newEconomy(PORTS.length);
    const port = PORTS.find((p) => !p.haven)!;
    for (const s of w.ships) Object.assign(s, { x: 9000, y: 9000, nation: 'pirates' });
    const [trader, guard] = [w.ships[0]!, w.ships[1]!];
    Object.assign(trader, { shipClass: 'fluyt', nation: 'spain', x: port.x, y: port.y, consign: { from: PORTS.indexOf(port), to: 1, good: 'guns' } });
    Object.assign(guard, { shipClass: 'sloop', nation: 'france', x: port.x + 500, y: port.y });
    guard.hull = SHIP_CLASSES['sloop']!.hullPoints;
    for (const b of w.bots) {
      delete b.escortOf; // (the arena pairs some at the start)
      delete b.caravanOf;
      delete b.wait;
      b.enemyId = -1;
      b.mode = 'trade';
    }
    w.events = [];
    stepConvoys(w, ISLANDS);
    stepConvoys(w, ISLANDS);
    expect(w.bots.find((b) => b.shipId === guard.id)!.escortOf).toBe(trader.id);
    expect(w.events.some((e) => e.type === 'convoyNote' && !!e.text?.startsWith('is hired by'))).toBe(true);
  });
});
