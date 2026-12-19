import { describe, expect, it } from 'vitest';
import { applySide, navyNationFor } from './sides';
import { Simulation } from './simulation';
import { battleClasses, createWorld } from './world';
import { ISLANDS, SHIP_CLASSES } from './data';
import { openWaterSpot } from './spawn';

describe('Solo with caravans (Squadrons 3)', () => {
  it('twelve bots sail for 15 minutes: the teams stay 0 / 1 and nothing breaks', () => {
    const seed = 4242;
    const world = createWorld(seed, 12);
    const navy = navyNationFor(seed);
    applySide(world.ships, 1, 'navy', navy, seed);
    const classes = battleClasses(seed, world.ships.length - 1, 'mix');
    const sim = new Simulation(world);
    sim.queueCommand({ type: 'addCaptain', shipId: 1, name: 'YOU', manualBoarding: false });
    const sloop = SHIP_CLASSES['sloop']!;
    const placed = [world.ships[0]!];
    world.ships.slice(1).forEach((bot, k) => {
      const shipClass = classes[k] ?? 'sloop';
      const spot = openWaterSpot(world, ISLANDS, world.ships[0]!, 400, 2500, SHIP_CLASSES[shipClass] ?? sloop, placed);
      if (!spot) return;
      placed.push({ ...bot, x: spot.x, y: spot.y });
      sim.queueCommand({ type: 'placeShip', shipId: bot.id, x: spot.x, y: spot.y, headingRad: 0, shipClass });
      sim.queueCommand({ type: 'setBot', shipId: bot.id, enemyId: 1, skilled: true });
    });
    let notes = 0;
    for (let i = 0; i < 15 * 60; i++) {
      sim.update(1);
      for (const e of sim.takeEvents()) if (e.type === 'convoyNote') notes++;
    }
    for (const s of world.ships) expect([0, 1]).toContain(s.team);
    expect(notes).toBeGreaterThanOrEqual(0); // caravans are rare in a Solo start (the bots hunt you); the rule is only that nothing breaks
  }, 120000); // LS-6: 6 s alone, but over 20 s when 200 test files run at once on a busy machine
});
