import { describe, expect, it } from 'vitest';
import { createArenaWorld } from './arena';
import { Simulation } from './simulation';
import { STEP_SECONDS } from './step';

describe('E1-4b: a caravan keeps together (your arena 15 Dec: the traders ran off one by one)', () => {
  it('in ten minutes a follower that is not fleeing is seldom more than 2500 m from her leader', () => {
    const sim = new Simulation(createArenaWorld(5150));
    const w = sim.world;
    const per = Math.round(1 / STEP_SECONDS);
    let samples = 0;
    let far = 0;
    for (let sec = 1; sec <= 10 * 60; sec++) {
      for (let i = 0; i < per; i++) sim.update(STEP_SECONDS + 1e-9);
      sim.takeEvents();
      if (sec % 10 !== 0) continue;
      for (const b of w.bots) {
        if (b.caravanOf === undefined || b.wait || b.mode === 'flee') continue;
        const f = w.ships.find((s) => s.id === b.shipId);
        const l = w.ships.find((s) => s.id === b.caravanOf);
        if (!f || !l) continue;
        samples++;
        if (Math.hypot(f.x - l.x, f.y - l.y) > 2500) far++;
      }
    }
    expect(samples).toBeGreaterThan(20);
    expect(far / samples).toBeLessThan(0.08);
  }, 120000);
});
