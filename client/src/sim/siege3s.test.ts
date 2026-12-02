import { describe, expect, it } from 'vitest';
import { BOTS } from './data';
import { chooseTargets, createArenaWorld } from './arena';

describe('3s: a siege is given up', () => {
  it('the limits are set', () => {
    expect(BOTS.siegeSeconds).toBeGreaterThan(60);
    expect(BOTS.siegeIgnoreSeconds).toBeGreaterThan(BOTS.siegeSeconds);
  });
  it('a bot that gave up an enemy does not pick it again, and no one else is affected', () => {
    const w = createArenaWorld(3);
    const bot = w.bots[0]!;
    const other = w.ships.find((s) => s.id !== bot.shipId && !s.sunk)!;
    bot.enemyId = other.id;
    bot.ignore = { enemyId: other.id, seconds: 100 };
    w.ships.forEach((s) => (s.hull = s.hull)); // untouched
    chooseTargets(w);
    expect(bot.enemyId === other.id ? 'kept' : 'changed').toBe('changed');
    const another = w.bots[1]!;
    expect(another.ignore).toBeUndefined();
  });
});
