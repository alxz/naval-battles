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

  it('LAN-2: each for himself: every captain has a team of his own; in a navy all share one', () => {
    expect(isSideChoice('renegade')).toBe(true);
    expect(choiceLabel('renegade')).toBe('RIVALS');
    const teams = (choice: 'renegade' | 'spain'): number[] => {
      const { side, nation } = sideOfChoice(choice);
      const core = new HostCore({ seed: 5150, side, bots: 6, nation });
      const ids = [1, 2, 3].map((n) => core.join(n, `C${n}`)).map((r) => (r.ok ? r.shipId : -1));
      const own = ids.map((id) => core.world.ships.find((x) => x.id === id)!.team);
      if (choice === 'renegade') for (const bot of core.world.ships.filter((x) => !ids.includes(x.id))) expect(own).not.toContain(bot.team);
      return own;
    };
    expect(new Set(teams('renegade')).size).toBe(3);
    expect(teams('spain')).toEqual([0, 0, 0]);
  });
});
