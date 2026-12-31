import { describe, expect, it } from 'vitest';
import { addCaptain } from '../sim/captains';
import { PORTS } from '../sim/port';
import { createWorld } from '../sim/world';
import { RULES_KEY, RULES_ROWS, keepRules, lastRules } from './easyMode';
import { portCardView } from './portCard';
import { inside, sideLayout } from './titleLayout';

describe('EASY-1: the question before a new game', () => {
  it('the last answer stands first; a browser that keeps nothing asks for the captain', () => {
    const kept = new Map<string, string>();
    const store = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
    expect(lastRules(store)).toBe('captain');
    keepRules('easy', store);
    expect([lastRules(store), kept.get(RULES_KEY)]).toEqual(['easy', 'easy']);
    expect(lastRules(null)).toBe('captain');
  });

  it('two rows and BACK fit every screen', () => {
    for (const [w, h] of [[640, 360], [563, 260], [379, 214], [590, 410]] as const) {
      const l = sideLayout(w, h, RULES_ROWS);
      expect(l.rows).toHaveLength(2);
      for (const r of l.rows) {
        expect(Math.max(r.button.y + r.button.h, r.textY + r.lines.length * 11)).toBeLessThanOrEqual(h);
        expect(inside(l.back, r.button.x, r.button.y)).toBe(false);
      }
    }
  });

  it('the port card says that all is free', () => {
    const w = createWorld(5, 1);
    addCaptain(w, 1, 'YOU', true);
    const rows = (): string[] => portCardView({ world: w, ports: PORTS, index: 0, viewer: w.ships[0]!, finance: false }).tabs.find((t) => t.id === 'services')!.rows.map((r) => r.value);
    expect(rows()).not.toContain('free');
    w.easy = true;
    expect(rows().filter((v) => v === 'free').length).toBeGreaterThanOrEqual(3);
  });
});
