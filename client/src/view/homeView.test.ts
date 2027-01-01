import { describe, expect, it } from 'vitest';
import { landOf } from '../sim/villageLand';
import { addCaptain } from '../sim/captains';
import { applyCommand } from '../sim/commands';
import type { World } from '../sim/types';
import { sideKey } from '../sim/villages';
import { createWorld } from '../sim/world';
import { AssaultFight } from './assaultFight';
import { heldStep, homeFacts, homeLayout, homeView, posted, watchBars, watchOfRoad } from './homeView';

function home(): World {
  const w = createWorld(11, 0);
  addCaptain(w, 1, 'ONE', true);
  const me = w.ships[0]!;
  const v = w.villages![0]!;
  Object.assign(me, { nation: 'france', crew: 40 });
  Object.assign(v, { owner: sideKey(w, me), men: 20, treasury: 120 });
  Object.assign(me, { x: v.pierX, y: v.pierY, speed: 0 });
  return w;
}

describe('VB-1e: your own village', () => {
  it('nothing at sea; ashore the garrison may move between what the ship holds and what the village holds', () => {
    const w = home();
    expect(homeView(w, 1)).toBeNull();
    applyCommand(w, { type: 'villageLand', shipId: 1, villageId: w.villages![0]!.id });
    const v = homeView(w, 1)!;
    expect(v.garrison).toBe(20);
    expect(v.least).toBe(Math.max(0, 20 - v.takeRoom));
    expect(v.most).toBeGreaterThan(20);
    expect(v.most).toBeLessThanOrEqual(v.room);
    expect(v.watch).toBe('auto');
    w.villages![0]!.look = 'garrison';
    applyCommand(w, { type: 'villageWatch', shipId: 1, villageId: v.villageId, watch: 'right' });
    expect(homeView(w, 1)).toMatchObject({ kind: 'garrison', watch: 'right', shares: [20, 20, 60] });
  });

  it('the guard: the posts, the bars of a button, the nearest kind, a tap on a road', () => {
    expect(posted(20, [60, 20, 20])).toEqual([12, 4, 4]);
    expect(watchBars('gate')).toEqual([1 / 3, 1, 1 / 3]);
    expect([0, 1, 2].map(watchOfRoad)).toEqual(['left', 'gate', 'right']);
    expect([heldStep(0.5), heldStep(2)]).toEqual([1, 3]);
    expect(homeFacts({ chest: 5, income: 11.5, land: landOf({ name: 'Gonave south' }) }, 90).slice(0, 2)).toEqual(['+90 GOLD CAME ABOARD', '+11.5 GOLD A MINUTE: FISH']);
    const facts = homeFacts({ chest: 5, income: 10, land: landOf({ name: 'Gonave south' }), pay: 45, unpaid: true }, 0); // ECO-1c
    expect(facts.slice(2)).toEqual(['NO PAY: NOBODY JOINS THE GUARD', 'A DAY: +120, GUARD -45']);
  });

  it('everything fits and nothing overlaps on a computer, a phone and a small phone', () => {
    for (const [w, h] of [[640, 360], [563, 260], [466, 215]] as const) {
      const l = homeLayout(w, h);
      const row = [l.minus, l.slide, l.plus, ...l.guards, l.done];
      for (const r of [l.armsPlate, ...l.arms]) expect(r.x >= 0 && r.x + r.w <= w && r.y + r.h <= l.panel.y).toBe(true);
      row.forEach((r, i) => {
        expect(r.x >= 0 && r.x + r.w <= w && r.y + r.h <= h && r.w >= 28).toBe(true);
        if (i > 0) expect(r.x).toBeGreaterThanOrEqual(row[i - 1]!.x + row[i - 1]!.w);
      });
    }
  });

  it('after a victory the men of the storm become the garrison; a village visited in peace starts clean', () => {
    const f = new AssaultFight();
    f.reset('garrison', 7);
    f.place([0, 0, 0, 10], [0, 0, 0, 0], 'square');
    f.broken[1] = true;
    f.settle(7, 'garrison');
    expect(f.men).toHaveLength(10);
    expect(f.men.every((m) => m.side === 'd')).toBe(true);
    expect(f.broken[1]).toBe(true); // the marks of the fight stay
    f.settle(7, 'garrison');
    expect(f.men).toHaveLength(0);
    expect(f.broken[1]).toBe(false);
  });
});
