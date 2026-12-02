import { describe, expect, it } from 'vitest';
import { ARENA, createArenaWorld } from '../sim/arena';
import { LABEL_SLOTS } from './labelSlots';

describe('label slots (3r)', () => {
  it('cover the biggest arena, so every ship gets a name (ships #13-#20 had none)', () => {
    expect(LABEL_SLOTS).toBeGreaterThanOrEqual(ARENA.maxBots);
    expect(LABEL_SLOTS).toBeGreaterThanOrEqual(ARENA.bots);
  });
  it('cover the ship list of a real arena world', () => {
    const world = createArenaWorld(1, ARENA.bots);
    expect(world.ships.length).toBeLessThanOrEqual(LABEL_SLOTS);
  });
});
