import { describe, expect, it } from 'vitest';
import { addCaptain } from './captains';
import { applyCommand } from './commands';
import { boardStock, goldOf } from './boarding';
import { crewOf } from './condition';
import { SHIP_CLASSES } from './data';
import { isNight, kindOf, watchOf } from './villageAssault';
import { VILLAGES, landingOf, stepVillages } from './villages';
import { createWorld } from './world';
import type { Command, World } from './types';

function ashore(men = 30, owner = 'locals'): World {
  const w = createWorld(11, 0);
  addCaptain(w, 1, 'TEST', false);
  const me = w.ships[0]!;
  me.nation = 'france';
  me.shipClass = 'brigantine';
  me.crew = SHIP_CLASSES['brigantine']!.crew;
  me.gold = 1000;
  const v = w.villages![0]!;
  v.name = 'Plain'; // VB-2b: a land with nothing special: bushes at both sides
  v.owner = owner;
  v.men = men;
  v.treasury = 200;
  v.gunDownUntil = [1e9, 1e9, 1e9];
  me.x = v.pierX + 30;
  me.y = v.pierY;
  me.speed = 0;
  applyCommand(w, { type: 'villageLand', shipId: 1, villageId: v.id });
  return w;
}

const attack = (men: number[]): Command => ({ type: 'villageAttack', shipId: 1, men, means: ['fire', 'powder', 'axes'], style: 'rush' });
const round: Command = { type: 'villageRound', shipId: 1, style: 'rush', help: [true, true, true], citadel: 'storm' };
const all = (w: World): number => {
  const l = landingOf(w, 1);
  const s = l?.assault;
  const out = s ? s.inBoats + s.square.a + s.roads.reduce((n, r) => n + r.a, 0) + s.coming.reduce((n, g) => n + g.men, 0) : 0;
  return crewOf(w.ships[0]!) + out;
};
function toTheEnd(w: World): void {
  for (let i = 0; i < 10 && landingOf(w, 1)?.assault; i++) applyCommand(w, round);
}

describe('VB-1a: the battle in the world', () => {
  it('who holds the village says what it is; its watch is posted the same way all game', () => {
    const w = ashore();
    const v = w.villages![0]!;
    expect(kindOf(v, new Set())).toBe('hamlet');
    expect(kindOf({ ...v, owner: 'pirates' }, new Set())).toBe('stockade');
    expect(kindOf({ ...v, owner: 'spain' }, new Set())).toBe('garrison');
    expect(watchOf(v)).toEqual(watchOf(v));
    expect(isNight(w)).toBe(false);
  });

  it('a strong party takes a small hamlet: flag, chest (less the fire), no man lost from the count', () => {
    const w = ashore(9);
    const me = w.ships[0]!;
    const before = crewOf(me);
    const items = boardStock(me).items;
    applyCommand(w, attack([10, 14, 10]));
    expect(boardStock(me).items).toBe(items - Math.min(2, items));
    toTheEnd(w);
    const v = w.villages![0]!;
    expect(v.owner).toBe('france');
    expect(goldOf(w, me)).toBeGreaterThan(1000);
    expect(goldOf(w, me)).toBeLessThanOrEqual(1200);
    const e = w.events.filter((x) => x.type === 'villageStormed').at(-1)!;
    expect(e.type === 'villageStormed' && e.won).toBe(true);
    if (e.type === 'villageStormed') expect(crewOf(me) + v.men).toBe(before - e.lostAttackers);
  });

  it('a handful against many is thrown back, and the living come home', () => {
    const w = ashore(40, 'spain');
    const me = w.ships[0]!;
    const before = crewOf(me);
    applyCommand(w, attack([2, 3, 2]));
    toTheEnd(w);
    expect(landingOf(w, 1)).toBeUndefined();
    expect(w.villages![0]!.owner).toBe('spain');
    const e = w.events.filter((x) => x.type === 'villageStormed').at(-1)!;
    if (e.type === 'villageStormed') expect(crewOf(me)).toBe(before - e.lostAttackers);
  });

  it('calling the boats back in the middle of a battle brings the men aboard', () => {
    const w = ashore(40, 'pirates');
    const before = crewOf(w.ships[0]!);
    applyCommand(w, attack([8, 10, 8]));
    const living = all(w);
    expect(living).toBeLessThanOrEqual(before);
    applyCommand(w, { type: 'villageWithdraw', shipId: 1 });
    expect(crewOf(w.ships[0]!)).toBe(living);
  });

  it('the old one-crowd storm and the new battle do not mix', () => {
    const w = ashore(40, 'pirates');
    applyCommand(w, attack([8, 10, 8]));
    const crew = crewOf(w.ships[0]!);
    applyCommand(w, { type: 'villageAssault', shipId: 1, men: 10, items: 0 });
    applyCommand(w, attack([8, 10, 8]));
    expect(crewOf(w.ships[0]!)).toBe(crew);
  });

  it('time up in a battle: the boats come back by themselves', () => {
    const w = ashore(40, 'pirates');
    applyCommand(w, attack([8, 10, 8]));
    w.tick = landingOf(w, 1)!.untilTick + 1;
    stepVillages(w);
    expect(landingOf(w, 1)).toBeUndefined();
  });

  it('secret deeds: paid, each once, two at most, a failure raises the village', () => {
    const w = ashore(20, 'pirates');
    const me = w.ships[0]!;
    applyCommand(w, { type: 'villageDeed', shipId: 1, deed: 'gate' }); // by day no peasant dares
    expect(goldOf(w, me)).toBe(1000);
    applyCommand(w, { type: 'villageDeed', shipId: 1, deed: 'spy' });
    expect(goldOf(w, me)).toBe(960);
    const d = landingOf(w, 1)!.deeds!;
    applyCommand(w, { type: 'villageDeed', shipId: 1, deed: 'spy' });
    expect(goldOf(w, me)).toBe(960);
    expect(d.spied !== d.alarmed).toBe(true);
    const gold = goldOf(w, me);
    applyCommand(w, { type: 'villageDeed', shipId: 1, deed: 'bribe', road: 0 });
    expect(goldOf(w, me)).toBe(d.done.includes('bribe') ? gold - 80 : gold);
    expect(d.done.length).toBeLessThanOrEqual(2);
  });

  it('buying the village: the price is per defender; success hands it over with no fight', () => {
    let bought = false;
    for (let seed = 0; seed < 8 && !bought; seed++) {
      const w = ashore(9);
      w.rngState = 1000 + seed * 7919;
      applyCommand(w, { type: 'villageDeed', shipId: 1, deed: 'buy' });
      expect(goldOf(w, w.ships[0]!)).toBeLessThan(1000 + 200);
      bought = w.villages![0]!.owner === 'france';
    }
    expect(bought).toBe(true);
  });

  it('the hamlets are now 9 to 15 strong', () => {
    expect(VILLAGES.locals).toEqual([9, 15]);
  });
});
