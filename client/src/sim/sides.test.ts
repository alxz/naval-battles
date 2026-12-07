import { describe, expect, it } from 'vitest';
import { createWorld } from './world';
import { applySide, friendEnemyFor, isFriendOf, navyNationFor, playerNationFor, sideLine } from './sides';

describe('sides (M4c-1, D97)', () => {
  it('the navy nation is honest and the same for the same seed', () => {
    for (let s = 1; s < 200; s++) {
      expect(navyNationFor(s)).not.toBe('pirates');
      expect(navyNationFor(s)).toBe(navyNationFor(s));
    }
    expect(new Set(Array.from({ length: 200 }, (_, s) => navyNationFor(s + 1))).size).toBeGreaterThan(1);
  });

  it('your flag: black for pirate and renegade, the nation for navy', () => {
    expect(playerNationFor('pirate', 'spain')).toBe('pirates');
    expect(playerNationFor('renegade', 'spain')).toBe('pirates');
    expect(playerNationFor('navy', 'spain')).toBe('spain');
  });

  it('friends: pirates for pirate, own nation for navy, nobody for renegade', () => {
    expect(isFriendOf('pirate', 'spain', { nation: 'pirates' })).toBe(true);
    expect(isFriendOf('pirate', 'spain', { nation: 'spain' })).toBe(false);
    expect(isFriendOf('navy', 'spain', { nation: 'spain' })).toBe(true);
    expect(isFriendOf('navy', 'spain', { nation: 'pirates' })).toBe(false);
    expect(isFriendOf('navy', 'spain', { nation: 'england' })).toBe(false);
    expect(isFriendOf('renegade', 'spain', { nation: 'pirates' })).toBe(false);
  });

  it('applySide sets teams; renegade leaves everybody an enemy', () => {
    const w = createWorld(42, 5);
    const n = applySide(w.ships, 1, 'renegade', 'england', 42);
    expect(n).toBe(5);
    expect(w.ships.slice(1).every((s) => s.team === 1)).toBe(true);
    expect(w.ships[0]!.team).toBe(0);
  });

  it('navy: own-nation bots are friends, pirates are enemies, there is always an enemy', () => {
    for (let seed = 1; seed < 60; seed++) {
      const w = createWorld(seed, 4);
      const nation = navyNationFor(seed);
      const enemies = applySide(w.ships, 1, 'navy', nation, seed);
      expect(w.ships[0]!.nation).toBe(nation);
      expect(enemies).toBeGreaterThan(0);
      for (const b of w.ships.slice(1)) expect(b.team).toBe(b.nation === nation ? 0 : 1);
      expect(w.ships.some((s) => s.id !== 1 && s.nation === 'pirates' && s.team === 1)).toBe(true);
    }
  });

  it('pirate: pirate bots are friends, and one honest ship is left to fight', () => {
    for (let seed = 1; seed < 60; seed++) {
      const w = createWorld(seed, 1); // one bot: always a pirate
      const enemies = applySide(w.ships, 1, 'pirate', 'england', seed);
      expect(enemies).toBe(1);
      expect(w.ships[1]!.nation).not.toBe('pirates');
      expect(w.ships[1]!.team).toBe(1);
    }
    const w = createWorld(7, 5);
    applySide(w.ships, 1, 'pirate', 'england', 7);
    for (const b of w.ships.slice(1)) expect(b.team).toBe(b.nation === 'pirates' ? 0 : 1);
  });

  it('a friend goes for the nearest afloat enemy; none left: null', () => {
    const w = createWorld(9, 3);
    applySide(w.ships, 1, 'renegade', 'england', 9);
    const friend = { ...w.ships[0]!, id: 50, team: 0, x: 0, y: 0 };
    const near = { ...w.ships[1]!, id: 51, team: 1, x: 100, y: 0, sunk: false };
    const far = { ...w.ships[2]!, id: 52, team: 1, x: 900, y: 0, sunk: false };
    expect(friendEnemyFor([friend, far, near], friend)).toBe(51);
    near.sunk = true;
    expect(friendEnemyFor([friend, far, near], friend)).toBe(52);
    far.sunk = true;
    expect(friendEnemyFor([friend, far, near], friend)).toBeNull();
  });

  it('sideLine names the nation of a navy captain', () => {
    expect(sideLine('navy', 'spain').title).toBe('YOU SERVE SPAIN');
    expect(sideLine('pirate', 'spain').title).toContain('PIRATE');
  });
});
