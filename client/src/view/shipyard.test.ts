// SH-1: the words, the numbers and the picture of the shipyard.
import { describe, expect, it } from 'vitest';
import { PORTS } from '../sim/port';
import { REFIT_PLACES } from '../sim/refit';
import { createWorld } from '../sim/world';
import { percent, refitEffects, refitMessage, shipyardView } from './shipyard';
import { shipCard } from './shipConsole';
import { YARD_H, YARD_W, yardPicture } from './shipyardPicture';

describe('SH-1: the shipyard window', () => {
  it('says percents as a change', () => {
    expect([percent(0.88), percent(1.12), percent(0.97)]).toEqual(['-12%', '+12%', '-3%']);
  });

  it('every level gives something and takes something', () => {
    for (const place of REFIT_PLACES) {
      expect(refitEffects(place, 0)).toEqual([]);
      for (const level of [1, 2]) expect(refitEffects(place, level).map((e) => e.good)).toEqual([true, false]);
    }
  });

  it('three rows: the price, what may be bought and why not', () => {
    const w = createWorld(5, 1);
    const me = w.ships[0]!;
    Object.assign(me, { x: PORTS[0]!.x, y: PORTS[0]!.y, gold: 0, refit: { sails: 2, guns: 1 } });
    const poor = shipyardView(w, me, 0);
    expect(poor.rows.map((r) => [r.key, r.level, r.canBuy, r.note])).toEqual([['hull', 0, false, 'NOT ENOUGH GOLD'], ['guns', 1, false, 'NOT ENOUGH GOLD'], ['sails', 2, false, 'THE BEST THERE IS']]);
    me.gold = 100000;
    const rich = shipyardView(w, me, 0);
    expect(rich.rows.map((r) => r.canBuy)).toEqual([true, true, false]);
    expect(rich.rows[0]!.now).toEqual([]);
    expect(rich.rows[2]!.next).toEqual([]);
    expect(rich.rows[1]!.button).toMatch(/^[1-9][0-9]* GOLD$/);
  });

  it('the ship card shows the work, only when there is some', () => {
    const w = createWorld(5, 1);
    const me = w.ships[0]!;
    const cells = (): string[] => shipCard(w, me).sections.find((s) => s.title === 'FROM THE SHIPYARD')?.cells.map((c) => `${c.label} ${c.value}`) ?? [];
    expect(cells()).toEqual([]);
    me.refit = { guns: 2 };
    expect(cells()).toEqual(['HEAVY GUNS LEVEL II']);
  });

  it('tells only the captain who paid', () => {
    const e = { type: 'refitted', shipId: 1, place: 'guns', level: 2, gold: 700, port: 3 } as const;
    expect(refitMessage(e, 1, () => 'Havana')!.line).toBe('HEAVY GUNS II AT HAVANA: 700 GOLD');
    expect(refitMessage(e, 2, () => 'Havana')).toBeNull();
  });

  it('every level changes the picture, and the picture is whole', () => {
    const at = (hull: number, guns: number, sails: number): string => yardPicture({ hull, guns, sails }).rgba.join();
    expect(new Set([at(0, 0, 0), at(1, 0, 0), at(2, 0, 0), at(0, 1, 0), at(0, 2, 0), at(0, 0, 1), at(0, 0, 2)]).size).toBe(7);
    const pic = yardPicture({ hull: 2, guns: 2, sails: 2 });
    expect(pic.rgba).toHaveLength(YARD_W * YARD_H * 4);
    for (let i = 3; i < pic.rgba.length; i += 4) expect(pic.rgba[i]).toBe(255);
  });
});
