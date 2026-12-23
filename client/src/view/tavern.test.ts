import { describe, expect, it } from 'vitest';
import mapJson from '../data/map.json';
import { PORTS } from '../sim/port';
import { createWorld } from '../sim/world';
import { TAVERN } from '../sim/tavern';
import { rumourText, sceneText, talkFor, tavernView } from './tavern';
import type { Rumour, World } from '../sim/types';

const input = (w: World, phase = 'day', docked = 0) => ({ world: w, ports: PORTS, index: 0, me: w.ships[0]!, phase, day: 0, docked });

describe('TAV-1: the words of the tavern', () => {
  it('every port of the map has a house with two people', () => {
    for (const p of (mapJson as { ports: { name: string }[] }).ports) expect(TAVERN.houses[p.name]?.sellers, p.name).toHaveLength(2);
  });
  it('the room: day and night, a full and an empty house', () => {
    const w = createWorld(5150, 1);
    expect(sceneText(input(w, 'night'))).toContain('It is night');
    expect(sceneText(input(w, 'day', 6))).toContain('Every bench is taken');
    expect(sceneText(input(w, 'day', 0))).toContain('stretch your legs');
    expect(tavernView(input(w)).name).toBe(TAVERN.houses[PORTS[0]!.name]?.name ?? 'The Anchor');
  });
  it('four lines of free talk, the same all day, others tomorrow', () => {
    expect(talkFor(0, 3)).toHaveLength(TAVERN.talkPerDay);
    expect(new Set(talkFor(0, 3)).size).toBe(TAVERN.talkPerDay);
    expect(talkFor(0, 3)).toEqual(talkFor(0, 3));
    expect(talkFor(0, 3)).not.toEqual(talkFor(0, 4));
  });
  it('every kind of rumour has its words', () => {
    const w = createWorld(5150, 2);
    const base: Rumour = { id: 1, shipId: 1, kind: 'village', port: 0, seller: 0, price: 100, x: PORTS[0]!.x + 2000, y: PORTS[0]!.y, boughtTick: 0, expireTick: 99, gold: 250, men: 14, place: 'Cayo', targetId: w.ships[1]!.id, good: 'sugar', fromPort: 1, toPort: 2 };
    for (const kind of ['treasure', 'merchant', 'village', 'outlaw'] as const) {
      const t = rumourText(w, { ...base, kind }, PORTS);
      expect(t.paragraphs.length).toBeGreaterThan(1);
      expect(t.line).toBe(t.line.toUpperCase());
    }
    expect(rumourText(w, base, PORTS).paragraphs[1]).toContain('2.0 km to the east');
  });
});
