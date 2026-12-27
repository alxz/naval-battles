import { describe, expect, it } from 'vitest';
import { HostCore } from './lanBattle';
import { LINE } from './lineWatch';
import { parseClientMessage } from './protocol';
import { signShip } from './signs';

describe('MOB-5: the signs of the captains', () => {
  const core = new HostCore({ seed: 5150, side: 'navy', nation: 'spain', bots: 8 });
  const ship = (r: ReturnType<HostCore['join']>): number => (r.ok ? r.shipId : -1);
  const a = ship(core.join(1, 'ANNA', 'spain'));
  const b = ship(core.join(2, 'BOB', 'spain'));
  const c = ship(core.join(3, 'CARL', 'pirate'));
  const steps = (n: number): void => {
    for (let i = 0; i < n; i++) core.step();
  };
  steps(1);

  it('reach the captains of the same side only, and the one who gave it', () => {
    const r = core.sign(1, 'help');
    expect(r).toMatchObject({ to: [2, 1], sign: { from: a, name: 'ANNA', sign: 'help' } });
    expect(core.sign(3, 'help')).toBe('nobody to see it');
  });
  it('not twice at once', () => {
    expect(core.sign(1, 'follow')).toBe('too soon');
    steps(LINE.signGapSeconds * 30);
    expect(core.sign(1, 'follow')).toMatchObject({ to: [2, 1] });
  });
  it('HIT HER needs an enemy', () => {
    steps(LINE.signGapSeconds * 30);
    expect(core.sign(1, 'hit', b)).toBe('no enemy to hit');
    expect(core.sign(1, 'hit')).toBe('no enemy to hit');
    const r = core.sign(1, 'hit', c);
    expect(typeof r === 'string' ? r : signShip(r.sign)).toBe(c);
  });
  it('the host reads only the three words', () => {
    expect(parseClientMessage('{"t":"sign","sign":"hit","targetId":4}')).toEqual({ ok: true, message: { t: 'sign', sign: 'hit', targetId: 4 } });
    expect(parseClientMessage('{"t":"sign","sign":"<b>"}').ok).toBe(false);
  });
});
