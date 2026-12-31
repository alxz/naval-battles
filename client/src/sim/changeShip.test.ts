// CR-4c: he and his companion change ships; and he goes on aboard her when his ship is lost (docs/dev-log-cr-4c.md).
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import { newBot } from './bot';
import { addCaptain } from './captains';
import { startCareer, stepCareer } from './career';
import { boardMate, mayBoardMate, swapProblem, swapShips } from './changeShip';
import { applyCommand } from './commands';
import { stepPerception } from './perception';
import { SQUAD } from './squad';
import type { ShipState, World } from './types';
import { createWorld } from './world';

interface Sea { w: World; me: ShipState; her: ShipState; foe: ShipState }
function sea(): Sea {
  const w = createWorld(5, 3);
  addCaptain(w, 1, 'YOU', true);
  const [me, her, foe] = w.ships as [ShipState, ShipState, ShipState];
  Object.assign(me, { shipClass: 'sloop', hull: 100, x: 5900, y: -3000, headingRad: 0, speed: 0 });
  startCareer(w, me);
  Object.assign(me, { crew: 30, gold: 500, foes: ['spain'], battleSkill: 7, refit: { hull: 1 } });
  Object.assign(her, { name: 'HOPE', nation: 'netherlands', team: 0, shipClass: 'brigantine', hull: 300, crew: 60, x: 5800, y: -3000, speed: 0, headingRad: 1, battleSkill: 3, homeNation: 'england', homeClass: 'brigantine' });
  Object.assign(foe, { nation: 'spain', team: 2, shipClass: 'sloop', x: 9000, y: -3000 });
  w.bots = [newBot(2, 3, w), newBot(3, -1, w)];
  w.career!.squad = [{ shipId: 2, temper: 'guard' }];
  w.events = [];
  return { w, me, her, foe };
}
const spy = (w: World): void => {
  for (let i = 0; i < 12; i++) {
    w.tick++;
    stepPerception(w);
  }
};

describe('CR-4c: changing ships', () => {
  it('the ships change hands; each man keeps what is his', () => {
    const { w, me, her } = sea();
    applyCommand(w, { type: 'squadSwap', shipId: 1, mateId: 2 });
    expect(me).toMatchObject({ id: 1, shipClass: 'brigantine', name: 'HOPE', hull: 300, crew: 60, x: 5800, headingRad: 1, gold: 500, foes: ['spain'], battleSkill: 7, team: 0 });
    expect(me.refit).toBeUndefined();
    expect(me.homeNation).toBeUndefined();
    expect(her).toMatchObject({ id: 2, shipClass: 'sloop', hull: 100, crew: 30, x: 5900, refit: { hull: 1 }, battleSkill: 3, homeNation: 'england', homeClass: 'brigantine' });
    expect(her.gold ?? 0).toBe(0);
    expect(w.career!.squad).toEqual([{ shipId: 2, temper: 'guard' }]);
    expect(w.bots[0]).toMatchObject({ enemyId: -1, mode: 'idle' });
    expect(w.events).toContainEqual({ type: 'squadNews', shipId: 1, otherId: 2, what: 'swapped' });
  });

  it('there and back again: both as before', () => {
    const { w, me, her } = sea();
    const before = structuredClone([me, her]);
    swapShips(w, me, 2);
    swapShips(w, me, 2);
    expect([me, her]).toEqual(before);
  });

  it('says why not', () => {
    const why = (change: (s: Sea) => void): string | null => {
      const s = sea();
      change(s);
      return swapProblem(s.w, s.me, 2);
    };
    expect(why(() => {})).toBeNull();
    expect(why((s) => (s.her.x -= SQUAD.besideM))).toBe('far');
    expect(why((s) => (s.her.speed = 6))).toBe('fast');
    expect(why((s) => (s.me.shipClass = 'fluyt'))).toBe('merchant');
    expect(why((s) => (s.her.struck = { byShipId: 3, seconds: 0, aloneSeconds: 0 }))).toBe('lost');
    expect(why((s) => (s.me.sunk = true))).toBe('lost');
    expect(why((s) => (s.w.career!.squad = []))).toBe('lost');
    expect(why((s) => {
      s.foe.x = 6200;
      spy(s.w);
    })).toBe('danger');
    const { w, me } = sea();
    expect(swapProblem(w, me, 3)).toBe('lost');
    expect(swapProblem(w, me, 99)).toBe('lost');
  });
});

describe('CR-4c: his ship is lost', () => {
  const sink = (s: Sea): void => {
    Object.assign(s.me, { sunk: true, hull: 0 });
    s.w.events = [{ type: 'sunk', shipId: 1, byShipId: 3, x: s.me.x, y: s.me.y }];
    stepCareer(s.w);
    s.w.events = [];
  };

  it('he goes on aboard his companion: half the gold, her crew, the old enemies, no companion any more', () => {
    const s = sea();
    expect(mayBoardMate(s.w, s.me, 2)).toBe(false); // afloat
    sink(s);
    applyCommand(s.w, { type: 'newLife', shipId: 1, headingRad: 0, aboard: 2 });
    expect(s.me).toMatchObject({ id: 1, sunk: false, shipClass: 'brigantine', name: 'HOPE', crew: 60, x: 5800, gold: 250, foes: ['spain'] });
    expect(s.her).toMatchObject({ id: 2, sunk: true, shipClass: 'sloop' });
    expect(s.w.career!.squad).toEqual([]);
    expect(s.w.bots.map((b) => b.shipId)).toEqual([3]);
    stepCareer(s.w); // she was not "lost with your men"
    expect(s.w.events.flatMap((e) => (e.type === 'squadNews' ? [e.what] : []))).toEqual(['aboard']);
    expect(s.w.career!.lost).toBe(1);
  });

  it('not aboard one that is lost, struck or in a boarding; the sloop is always there', () => {
    const s = sea();
    sink(s);
    s.her.struck = { byShipId: 3, seconds: 0, aloneSeconds: 0 };
    expect(boardMate(s.w, s.me, 2)).toBe(false);
    expect(boardMate(s.w, s.me, 3)).toBe(false);
    applyCommand(s.w, { type: 'newLife', shipId: 1, headingRad: 0 });
    expect(s.me).toMatchObject({ sunk: false, shipClass: 'sloop', gold: 250 });
    expect(s.me.foes).toBeUndefined();
    expect(s.w.career!.squad).toHaveLength(1);
  });
});
