import { describe, expect, it } from 'vitest';
import { slimWorld } from '../net/lanBattle';
import { addCaptain } from '../sim/captains';
import { applyCommand } from '../sim/commands';
import { SHIP_CLASSES } from '../sim/data';
import { VILLAGES, landingOf } from '../sim/villages';
import { createWorld } from '../sim/world';
import type { World } from '../sim/types';
import {
  MEANS_ORDER, assaultLayout, assaultResult, assaultView, cryLine, defaultParty, defaultSplit, fieldCamera, figures, movedMen, nextMeans, stylesWithTerms, tagPlaces,
} from './assaultView';
import type { Rect } from './boardingLayout';

function ashore(human: boolean, owner = 'locals'): World {
  const w = createWorld(11, 0);
  addCaptain(w, 1, 'TEST', human);
  const me = w.ships[0]!;
  me.nation = 'france';
  me.shipClass = 'brigantine';
  me.crew = SHIP_CLASSES['brigantine']!.crew;
  me.gold = 1000;
  const v = w.villages![0]!;
  v.name = 'Plain'; // VB-2b: a land with nothing special: bushes at both sides
  v.owner = owner;
  v.men = 10;
  v.gunDownUntil = [1e9, 1e9, 1e9];
  me.x = v.pierX + 30;
  me.y = v.pierY;
  me.speed = 0;
  applyCommand(w, { type: 'villageLand', shipId: 1, villageId: v.id });
  return w;
}

describe('VB-1b: the numbers of the battle screen', () => {
  it('nothing without a landing; after landing the party, the guess and the deeds', () => {
    expect(assaultView(createWorld(1, 0), 1)).toBeNull();
    const v = assaultView(ashore(false), 1)!;
    expect(v.stage).toBe('landed');
    expect(v.kind).toBe('hamlet');
    expect(v.enemy).toContain('LOCALS');
    expect(v.theirs.map((n) => n === null)).toEqual([true, false, true, false]); // the gate is in the open, bushes at the sides
    expect(v.deeds.map((d) => d.deed)).toEqual(['spy', 'bribe', 'gate', 'buy']);
    expect(v.deeds[2]!.open).toBe(false);
  });

  it('a plan sent without a style shows their shout first; a human captain has the long window', () => {
    const w = ashore(true);
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [5, 8, 5], means: ['axes', 'axes', 'axes'] });
    const l = landingOf(w, 1)!;
    expect(l.assault!.round).toBe(0);
    expect(l.untilTick - w.tick).toBe(VILLAGES.ownWindowSeconds * 30);
    const v = assaultView(w, 1)!;
    expect(v.stage).toBe('fight');
    expect(v.cry).not.toBe('');
    expect(v.yours).toEqual([5, 8, 5, 0]);
    // The defenders' choice never goes over the net.
    expect(l.assault!.nextD).toBeDefined();
    expect(slimWorld(w, true).landings![0]!.assault!.nextD).toBeUndefined();
  });

  it('the shout is one of the lines for that style, the same every time', () => {
    expect(cryLine('rush', 5, 2, 1)).toBe(cryLine('rush', 5, 2, 1));
    expect(cryLine('hold', 5, 2, 1)).not.toBe('');
  });

  it('the first plan: by the gate the most; a small party all by the gate; about 1.6 of the guess', () => {
    expect(defaultSplit(40)).toEqual([12, 16, 12]);
    expect(defaultSplit(6)).toEqual([0, 6, 0]);
    expect(defaultParty(10, 75)).toBe(16);
    expect(defaultParty(100, 75)).toBe(75);
  });

  it('+ and - stay within the men that may land', () => {
    expect(movedMen([10, 10, 10], 0, 1, 30)).toEqual([10, 10, 10]);
    expect(movedMen([10, 10, 10], 0, 1, 60)).toEqual([12, 10, 10]);
    expect(movedMen([1, 0, 0], 0, -1, 60)).toEqual([0, 0, 0]);
  });

  it('a road gets a means only while items are left', () => {
    expect(nextMeans(['axes', 'axes', 'axes'], 0, 2)[0]).toBe(MEANS_ORDER[1]);
    expect(nextMeans(['fire', 'fire', 'axes'], 2, 2)[2]).toBe('axes');
    expect(nextMeans(['axes', 'axes', 'axes'], 1, 0)).toEqual(['axes', 'axes', 'axes']);
  });

  it('everything fits the screen on a computer and on a phone', () => {
    for (const [w, h] of [[640, 360], [563, 260]] as const) {
      const l = assaultLayout(w, h);
      const inside = (r: Rect): boolean => r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;
      const all = [l.field, l.panel, l.ready, l.onward, ...l.cards, ...l.styles, ...stylesWithTerms(l), l.terms, ...l.helps, l.leave, l.quick, l.bosun, l.cry, l.line, ...l.roads.flatMap((r) => [r.minus, r.count, r.plus, r.means])];
      expect(all.every(inside)).toBe(true);
      // The camera shows the fighting: the barricades (y 160-240) on the roads, the square (y 90-160) later.
      const roads = fieldCamera(l.field, 'roads');
      expect(roads.y).toBeLessThan(140);
      expect(roads.y + l.field.h).toBeGreaterThan(260);
      const square = fieldCamera(l.field, 'square');
      expect(square.y).toBeLessThan(40);
      expect(square.y + l.field.h).toBeGreaterThan(165);
      expect(tagPlaces('roads', 'garrison', false).yours).toHaveLength(4);
    }
  });

  it('a few little men stand for many; the end card says how it went', () => {
    expect(figures(0, 12)).toBe(0);
    expect(figures(5, 12)).toBe(5);
    expect(figures(80, 12)).toBe(12);
    const e = { won: true, lostAttackers: 4, lostDefenders: 9, gold: 100, men: 20 };
    expect(assaultResult('X', e, false).title).toBe('X TAKEN');
    expect(assaultResult('X', e, true).title).toBe('THEY ACCEPT THE TERMS');
    expect(assaultResult('X', { ...e, won: false }, false).good).toBe(false);
    expect(assaultResult('X', { ...e, men: 0, lostAttackers: 0 }, false).lines[0]).toBe('BOUGHT WITHOUT A SHOT');
  });
});
