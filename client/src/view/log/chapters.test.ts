import { describe, expect, it } from 'vitest';
import { createArenaWorld } from '../../sim/arena';
import { addCaptain } from '../../sim/captains';
import { SHIP_CLASSES } from '../../sim/data';
import { ArenaLog } from '../arenaLog';

describe('the chapters of the log (AU2-12)', () => {
  const world = createArenaWorld(5150, 4);
  const [a, b] = world.ships.map((s) => s.id) as [number, number];

  it('one event writes one line, whatever chapter it belongs to', () => {
    const log = new ArenaLog();
    const lines = (): number => log.exportLines().filter((l) => !l.includes('wind now')).length;
    log.record(world, []);
    const before = lines();
    log.record(world, [
      { type: 'rehoisted', shipId: a, byShipId: b },
      { type: 'siegeEnded', shipId: a, enemyId: b },
      { type: 'elmo', shipId: a, lights: 1 },
      { type: 'pardoned', shipId: a, port: 0 },
    ]);
    expect(lines() - before).toBe(4);
  });

  it('FIX-3: a wound of the captain is told with the guns he has left; one of a bot only counts', () => {
    const w = createArenaWorld(5150, 4);
    addCaptain(w, a, 'YOU', true);
    const me = w.ships.find((s) => s.id === a)!;
    const n = SHIP_CLASSES[me.shipClass]!.gunsPerSide;
    me.gunsOut = [{ side: 'port', gun: 1 }];
    const log = new ArenaLog();
    log.record(w, [
      { type: 'wound', shipId: a, byShipId: b, kind: 'gun', stage: 'hit', side: 'port' },
      { type: 'wound', shipId: a, byShipId: b, kind: 'leak', stage: 'mended' },
      { type: 'wound', shipId: b, byShipId: a, kind: 'fire', stage: 'hit' },
    ]);
    const told = log.exportLines().filter((l) => l.includes('WOUND: '));
    expect(told).toHaveLength(2);
    expect(told[0]).toContain(`gun of the port side (${n - 1} of ${n} whole) by `);
    expect(told[1]).toContain('leak MENDED');
  });

  it('the counts of every chapter come into the summary', () => {
    const log = new ArenaLog();
    log.record(world, [
      { type: 'rehoisted', shipId: a, byShipId: b },
      { type: 'siegeEnded', shipId: a, enemyId: b },
      { type: 'daylight', phase: 'night' },
      { type: 'forgotten', shipId: a, otherId: b, x: 0, y: 0 },
    ]);
    const text = log.classSummary(world).join('\n');
    for (const words of ['1 hoisted them again', 'sieges given up: 1', '1 nights fell', 'forgotten 1x']) expect(text).toContain(words);
  });
});
