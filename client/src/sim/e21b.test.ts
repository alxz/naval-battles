// E2-1b: bots sail as fast as their caravan can.
import { describe, expect, it } from 'vitest';
import { createArenaWorld } from './arena';
import { BOTS, SHIP_CLASSES } from './data';
import { caravanPace } from './bot';
import { targetSpeed } from './step';

describe('E2-1b: the pace of a caravan', () => {
  it('a lone trader cruises under full sail', () => {
    expect(BOTS.traderCruiseSails).toBe(1);
  });

  it('no follower: no limit; with followers: the slowest one under full sail on that course', () => {
    const w = createArenaWorld(5150, 20);
    const traders = w.ships.filter((s) => SHIP_CLASSES[s.shipClass]?.trader);
    const [leader, a, b] = [traders[0]!, traders[1]!, traders[2]!];
    for (const bot of w.bots) delete bot.caravanOf;
    expect(caravanPace(w, leader.id, 0)).toBe(Infinity);
    w.bots.find((x) => x.shipId === a.id)!.caravanOf = leader.id;
    w.bots.find((x) => x.shipId === b.id)!.caravanOf = leader.id;
    const full = (s: typeof a): number => targetSpeed({ ...s, headingRad: 1, sailLevel: 1 }, SHIP_CLASSES[s.shipClass]!, w.wind);
    expect(caravanPace(w, leader.id, 1)).toBeCloseTo(Math.min(full(a), full(b)));
  });
});
