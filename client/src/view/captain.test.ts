// CR-2: the captain's window and his messages.
import { describe, expect, it } from 'vitest';
import { CAPTAIN, CAPTAIN_SKILLS } from '../sim/captain';
import { startCareer } from '../sim/career';
import { createWorld } from '../sim/world';
import { captainMessage, captainView, skillEffects } from './captain';
import { CABIN_H, CABIN_W, captainPicture } from './captainPicture';

describe('CR-2: the captain on the screen', () => {
  it('every point of every skill says more than the one before', () => {
    for (const s of CAPTAIN_SKILLS) {
      expect(skillEffects(s, 0)).toEqual([]);
      for (let n = 2; n <= CAPTAIN.maxPerSkill; n++) expect(skillEffects(s, n)).not.toEqual(skillEffects(s, n - 1));
    }
    expect(skillEffects('navigation', 1)[0]!.text).toBe('+3% SPEED, +2% TURN');
    expect(skillEffects('trade', 5)[0]!.text).toBe('-25% YARD, REPAIR');
  });

  it('shows the level, the points and what can be learned; nothing outside a career', () => {
    const w = createWorld(5, 1);
    const me = w.ships[0]!;
    expect(captainView(w, me)).toBeNull();
    startCareer(w, me);
    expect(captainView(w, me)!.rows.every((r) => !r.canBuy)).toBe(true);
    Object.assign(w.career!, { xp: 130, skills: { trade: 1 } });
    const v = captainView(w, me)!;
    expect(v.title).toBe('FREE CAPTAIN, LEVEL 3');
    expect(v.line).toBe('FAME 130 OF 210   1 POINT TO SPEND');
    expect(v.rows.map((r) => [r.key, r.level, r.canBuy])).toEqual([['combat', 0, true], ['navigation', 0, true], ['trade', 1, true], ['surgeon', 0, true]]);
  });

  it('speaks to the captain only', () => {
    expect(captainMessage({ type: 'captainLevel', shipId: 1, level: 3 }, 1)).toMatchObject({ title: 'LEVEL 3!', toast: true });
    expect(captainMessage({ type: 'captainLevel', shipId: 1, level: 3 }, 2)).toBeNull();
    expect(captainMessage({ type: 'surgeon', shipId: 1, men: 1 }, 1)!.line).toBe('1 MAN IS ON HIS FEET AGAIN');
  });

  it('every point and level changes the portrait, and the picture is whole', () => {
    const none = { combat: 0, navigation: 0, trade: 0, surgeon: 0 };
    const base = captainPicture(none, 1).rgba.join();
    for (const s of CAPTAIN_SKILLS) expect(captainPicture({ ...none, [s]: 1 }, 1).rgba.join()).not.toBe(base);
    expect(captainPicture(none, 4).rgba.join()).not.toBe(base);
    const pic = captainPicture({ combat: 5, navigation: 5, trade: 5, surgeon: 5 }, 10);
    expect(pic.rgba).toHaveLength(CABIN_W * CABIN_H * 4);
    for (let i = 3; i < pic.rgba.length; i += 4) expect(pic.rgba[i]).toBe(255);
  });
});
