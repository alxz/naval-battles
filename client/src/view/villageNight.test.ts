// VB-2c: the words and buttons of the night, the ambush and the fire; what the report says about them.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});

import { addCaptain } from '../sim/captains';
import { applyCommand } from '../sim/commands';
import { landingOf } from '../sim/villages';
import { createWorld } from '../sim/world';
import { assaultLayout } from './assaultView';
import { fightText } from './battleReport';
import { TRICK_WORDS, trickBoxes, trickHelp, trickRow, wallsLayout } from './wallsView';

const apart = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

describe('VB-2c: the screens', () => {
  it('the buttons keep clear of the others on PC, phone and iPad', () => {
    for (const [w, h] of [[640, 360], [422, 195], [590, 410]] as const) {
      const a = assaultLayout(w, h);
      expect(apart(a.tricks[0]!, a.tricks[1]!)).toBe(true);
      for (const t of a.tricks) for (const o of [a.leave, a.ready, a.header]) expect(apart(t, o)).toBe(true);
      const l = wallsLayout(w, h);
      expect(apart(l.tricksPlate, l.armsPlate)).toBe(true);
      // VB-2d: the guns of the ship at the left, and five things to prepare
      for (const o of [a.leave, a.tricks[0]!, a.tricks[1]!, a.header, a.panel]) expect(apart(a.salvo, o)).toBe(true);
      const five = trickRow(l, ['none', 'ambush', 'fire', 'burn', 'grape']);
      for (let i = 1; i < 5; i++) expect(apart(five[i - 1]!, five[i]!)).toBe(true);
      expect(five[4]!.x + five[4]!.w).toBeLessThanOrEqual(l.tricksPlate.x + l.tricksPlate.w);
      expect(five[2]!.w).toBeGreaterThan(five[0]!.w);
      for (const n of [2, 3, 4]) {
        const b = trickBoxes(l, n);
        expect(b).toHaveLength(n);
        expect(b[n - 1]!.x + b[n - 1]!.w).toBeLessThanOrEqual(l.tricksPlate.x + l.tricksPlate.w);
      }
    }
  });

  it('says from the wall whom the smoke will blind', () => {
    expect(Object.values(TRICK_WORDS)).toHaveLength(5);
    expect(trickHelp('burn', 'village')).toContain('BAD');
    expect(trickHelp('burn', 'beach')).toContain('GOOD');
    expect(trickHelp('ambush', null)).toContain('BUSHES');
  });
});

describe('VB-2c: the report of a storm', () => {
  it('tells of lights, bonfire, fire in the field and ambush; the fallen of the ambush are counted once', () => {
    const w = createWorld(11, 0);
    addCaptain(w, 1, 'TEST', true);
    const v = w.villages!.find((x) => x.name === 'Monte Cristi')!;
    Object.assign(v, { owner: 'pirates', men: 24, room: 90, gunDownUntil: [1e9, 1e9, 1e9] });
    Object.assign(w.ships[0]!, { nation: 'france', shipClass: 'brigantine', crew: 90, x: v.pierX, y: v.pierY, speed: 0 });
    w.wind.fromRad = Math.atan2(v.y - v.pierY, v.x - v.pierX) - Math.PI;
    w.wind.strength = 0.5;
    w.daylight = { startS: 500 }; // night
    applyCommand(w, { type: 'villageLand', shipId: 1, villageId: v.id });
    landingOf(w, 1)!.trick = 'ambush';
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [0, 20, 30], means: ['axes', 'axes', 'axes'], torches: true, burn: true });
    for (let i = 0; i < 12 && landingOf(w, 1)?.assault; i++) applyCommand(w, { type: 'villageRound', shipId: 1, style: 'rush', citadel: 'storm' });
    const r = w.events.flatMap((e) => (e.type === 'battleReport' ? [e.report] : []))[0]!;
    expect(r.village).toMatchObject({ torches: true, burn: { smoke: 'village', by: 'a' }, ambush: { road: 2 } });
    expect(r.rounds[0]!.ambush!.lost).toBeGreaterThan(0);
    expect(r.lostA).toBe(r.rounds.reduce((n, x) => n + x.lostA, 0));
    const text = fightText(r, 1, { att: 'A', def: 'D' });
    for (const s of ['with TORCHES', 'the field BURNS (set alight by the attackers): smoke over the village', 'AMBUSH: ', 'the AMBUSH breaks out']) expect(text).toContain(s);
  });
});
