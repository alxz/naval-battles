import { describe, expect, it } from 'vitest';
import { choiceLabel, isSideChoice, nextChoice, SIDE_CHOICES, sideOfChoice } from './sideChoice';
import { HostCore } from './lanBattle';

describe('side choice (MP-6)', () => {
  it('cycles through every choice and back', () => {
    let c = SIDE_CHOICES[0]!;
    const seen = new Set<string>();
    for (let i = 0; i < SIDE_CHOICES.length; i++) {
      seen.add(c);
      c = nextChoice(c);
    }
    expect(seen.size).toBe(SIDE_CHOICES.length);
    expect(c).toBe(SIDE_CHOICES[0]);
  });

  it('knows its words', () => {
    expect(isSideChoice('spain')).toBe(true);
    expect(isSideChoice('netherlands')).toBe(false);
    expect(isSideChoice(3)).toBe(false);
    expect(sideOfChoice('pirate')).toEqual({ side: 'pirate', nation: undefined });
    expect(sideOfChoice('france')).toEqual({ side: 'navy', nation: 'france' });
    expect(choiceLabel('spain')).toBe('SPANISH NAVY');
  });

  it('a navy of the chosen nation: the humans fly its flag and start in its ports', () => {
    for (const choice of ['spain', 'france', 'england'] as const) {
      const { side, nation } = sideOfChoice(choice);
      const core = new HostCore({ seed: 521813, side, bots: 0, nation });
      expect(core.navyNation).toBe(choice);
      const a = core.join(1, 'ANNA');
      const b = core.join(2, 'BOB');
      if (!a.ok || !b.ok) throw new Error('join');
      const me = core.world.ships.find((s) => s.id === b.shipId)!;
      expect(me.nation).toBe(choice);
      expect(me.team).toBe(0);
    }
  });
});
