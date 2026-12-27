// CR-2: the captain's window and his messages.
import { describe, expect, it } from 'vitest';
import { CAPTAIN, CAPTAIN_SKILLS } from '../sim/captain';
import { sideKey } from '../sim/villages';
import { startCareer } from '../sim/career';
import { createWorld } from '../sim/world';
import { captainMessage, captainView, skillEffects } from './captain';
import { CABIN_H, CABIN_W, captainPicture } from './captainPicture';
import { pictureHeight } from './levels';
import { MASTS, YARD_H, yardPicture } from './shipyardPicture';
import { SHIP_CLASSES } from '../sim/data';

describe('CR-2: the captain on the screen', () => {
  it('every point of every skill says more than the one before', () => {
    for (const s of CAPTAIN_SKILLS) {
      expect(skillEffects(s, 0)).toEqual([]);
      for (let n = 2; n <= CAPTAIN.maxPerSkill; n++) expect(skillEffects(s, n)).not.toEqual(skillEffects(s, n - 1));
    }
    expect(skillEffects('navigation', 1)[0]!.text).toBe('+3% SPEED, +2% TURN');
    expect(skillEffects('trade', 5)[0]!.text).toBe('-25% YARD, REPAIR');
  });

  it('shows the level, the points and what can be learned; only his name outside a career', () => {
    const w = createWorld(5, 1);
    const me = w.ships[0]!;
    expect(captainView(w, me)).toMatchObject({ rows: [] }); // REP-1
    expect(captainView(w, me).scales).toHaveLength(5);
    startCareer(w, me);
    expect(captainView(w, me)!.rows.every((r) => !r.canBuy)).toBe(true);
    Object.assign(w.career!, { xp: 130, skills: { trade: 1 } });
    Object.assign(me, { x: 9e4, y: 9e4 });
    expect(captainView(w, me)!.rows.map((r) => [r.canBuy, r.note])).toEqual(Array(4).fill([false, 'IN A PORT OR YOUR VILLAGE'])); // UI-10: at sea he may only look
    const home = w.villages![0]!; // a village of his own side
    home.owner = sideKey(w, me);
    Object.assign(me, { x: home.pierX, y: home.pierY });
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
    for (let l = 2; l <= 9; l++) if (l !== 8) expect(captainPicture(none, l).rgba.join()).not.toBe(captainPicture(none, l - 1).rgba.join());
    const pic = captainPicture({ combat: 5, navigation: 5, trade: 5, surgeon: 5 }, 10);
    expect(pic.rgba).toHaveLength(CABIN_W * CABIN_H * 4);
    for (let i = 3; i < pic.rgba.length; i += 4) expect(pic.rgba[i]).toBe(255);
  });

  it('UI-10: a picture takes the shape of its frame and is whole at every height; every class has its masts', () => {
    expect(pictureHeight(168, 262, 400, 400)).toBe(262); // a wide frame: the least height, a little is cut
    expect(pictureHeight(168, 262, 300, 600)).toBe(336);
    expect(pictureHeight(168, 262, 100, 900)).toBe(419);
    expect(pictureHeight(168, 262, 0, 0)).toBe(262);
    const none = { combat: 0, navigation: 0, trade: 0, surgeon: 0 };
    for (const pic of [captainPicture(none, 1, 336), yardPicture({ hull: 2, guns: 2, sails: 2 }, 'frigate', 380)]) {
      expect(pic.rgba).toHaveLength(pic.width * pic.height * 4);
      expect(pic.rgba.filter((_, i) => i % 4 === 3).every((a) => a === 255)).toBe(true);
    }
    for (const c of Object.keys(SHIP_CLASSES)) expect(MASTS[c]).toBeDefined();
    const hull = { hull: 0, guns: 0, sails: 0 };
    expect(yardPicture(hull, 'sloop', YARD_H).rgba.join()).not.toBe(yardPicture(hull, 'brigantine', YARD_H).rgba.join());
  });
});
