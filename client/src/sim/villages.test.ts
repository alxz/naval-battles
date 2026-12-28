import { describe, expect, it } from 'vitest';
import { incomeFactor } from './villageLand';
import { addCaptain } from './captains';
import { applyCommand } from './commands';
import { SHIP_CLASSES } from './data';
import { mapLand } from './data';
import mapJson from '../data/map.json';

const MAP_PORTS = mapJson.ports as unknown as Port[]; // Vitest runs the old test sea: the map's own ports for the village rules
import { isOpenWater } from './spawn';
import type { World } from './types';
import type { Port } from './port';
import { VILLAGES, VILLAGE_SITES, landAt, makeVillages, nearestPortIsHaven, minAboard, moveCrew, stepVillages, villageRoom, withdrawFrom } from './villages';
import { createWorld } from './world';

/** Solo world, your sloop (id 1, Spanish navy) lying still at the pier of village 1, which has `owner` and `men`. */
function atVillage(owner: string, men: number, flagUp = owner !== 'locals' && owner !== 'pirates'): World {
  const w = createWorld(7, 1);
  w.captainSide = 'navy';
  addCaptain(w, 1, 'TEST', false);
  const me = w.ships[0]!;
  me.nation = 'spain';
  me.team = 0;
  const v = w.villages![0]!;
  v.owner = owner;
  v.men = men;
  v.flagUp = flagUp;
  v.gunDownUntil = [1e9, 1e9, 1e9]; // VIL-7: these tests are about the storm itself (live guns: villageGuns.test.ts)
  me.x = v.pierX + 30;
  me.y = v.pierY;
  me.speed = 0;
  w.ships[1]!.x = v.pierX + 3000; // the bot far away
  return w;
}

describe('VIL-1: villages at the start', () => {
  it('every village of the map is there, its pier reachable by a sloop within the landing radius', () => {
    expect(VILLAGE_SITES.length).toBeGreaterThanOrEqual(20);
    const sloop = SHIP_CLASSES['sloop']!;
    const land = mapLand(); // the real map (the tests otherwise sail the old test sea)
    const bounds = { ...mapJson.bounds, reefWidth: 20 } as Parameters<typeof isOpenWater>[4];
    for (const s of VILLAGE_SITES) {
      let ok = false;
      for (let r = 0; r <= VILLAGES.landRadiusM - 20 && !ok; r += 10)
        for (let k = 0; k < 16 && !ok; k++) ok = isOpenWater(s.pierX + Math.cos((k / 16) * 2 * Math.PI) * r, s.pierY + Math.sin((k / 16) * 2 * Math.PI) * r, sloop, land, bounds, 5, 20);
      expect(ok, s.name).toBe(true);
    }
  });
  it('13c: the villages by the pirate haven are the pirates, flag up, for every seed; the others keep a port\'s distance', () => {
    const near = VILLAGE_SITES.filter((v) => nearestPortIsHaven(v.x, v.y, MAP_PORTS, VILLAGES.havenVillageM));
    expect(near.length).toBeGreaterThanOrEqual(2);
    for (const seed of [1, 2, 3]) for (const v of makeVillages(seed, VILLAGE_SITES, MAP_PORTS)) if (near.some((n) => n.name === v.name)) expect([v.owner, v.flagUp]).toEqual(['pirates', true]);
    for (const v of VILLAGE_SITES) for (const p of MAP_PORTS) expect(Math.hypot(p.x - v.x, p.y - v.y), `${v.name} / ${p.name}`).toBeGreaterThan(500);
  });
  it('by seed: about half locals without a flag, pirates without a flag, the rest a nation with its flag; the same seed the same villages', () => {
    const a = makeVillages(5, VILLAGE_SITES, MAP_PORTS);
    expect(makeVillages(5, VILLAGE_SITES, MAP_PORTS)).toEqual(a);
    const locals = a.filter((v) => v.owner === 'locals');
    expect(locals.length).toBeGreaterThan(a.length * 0.25);
    expect(a.some((v) => v.owner === 'pirates')).toBe(true);
    for (const v of a) {
      const haven = nearestPortIsHaven(v.x, v.y, MAP_PORTS, VILLAGES.havenVillageM);
      expect(v.flagUp).toBe(haven || (v.owner !== 'locals' && v.owner !== 'pirates'));
      if (haven) expect(v.owner).toBe('pirates');
      expect(v.room).toBe(villageRoom());
      if (v.owner === 'locals') expect(v.men).toBeLessThanOrEqual(VILLAGES.locals[1]);
    }
  });
});

describe('VIL-1: landing', () => {
  it('needs the pier near and a slow ship', () => {
    const w = atVillage('locals', 5);
    const me = w.ships[0]!;
    me.speed = 4;
    expect(landAt(w, me, 1)).toBe(false);
    me.speed = 0;
    me.x += 400;
    expect(landAt(w, me, 1)).toBe(false);
    me.x -= 400;
    expect(landAt(w, me, 1)).toBe(true);
    expect(w.events.some((e) => e.type === 'villageLanded' && e.relation === 'unknown' && e.shown === 'none')).toBe(true);
  });
  it('a hidden pirate village looks like locals; the guess is within 25%', () => {
    const w = atVillage('pirates', 24, false);
    landAt(w, w.ships[0]!, 1);
    const l = w.landings![0]!;
    expect(l.shown).toBe('none');
    expect(Math.abs(l.estimate - 24)).toBeLessThanOrEqual(Math.ceil(24 * VILLAGES.estimateError));
  });
  it('VIL-4b: your own village window lasts ownWindowSeconds and any APPLY restarts the clock', () => {
    const w = atVillage('spain', 20);
    const me = w.ships[0]!;
    me.crew = 30;
    landAt(w, me, 1);
    const l = w.landings![0]!;
    expect(l.untilTick - w.tick).toBe(Math.round(VILLAGES.ownWindowSeconds * 30));
    w.tick += 900;
    expect(moveCrew(w, me, 3)).toBe(true);
    expect(l.untilTick - w.tick).toBe(Math.round(VILLAGES.ownWindowSeconds * 30));
  });
  it('withdraw from a village not yours costs the fee; at your own village it is free and gives the treasury', () => {
    const w = atVillage('england', 30);
    const me = w.ships[0]!;
    me.gold = 100;
    landAt(w, me, 1);
    withdrawFrom(w, me);
    expect(me.gold).toBe(100 - VILLAGES.withdrawFee);
    const v = w.villages![0]!;
    v.owner = 'spain';
    v.treasury = 250;
    landAt(w, me, 1);
    expect(me.gold).toBe(100 - VILLAGES.withdrawFee + 250);
    expect(w.events.some((e) => e.type === 'villageLanded' && e.relation === 'own')).toBe(true);
  });
  it('at your own village: men ashore and back, never below the men that must stay aboard', () => {
    const w = atVillage('spain', 10);
    const me = w.ships[0]!;
    landAt(w, me, 1);
    expect(moveCrew(w, me, 1000)).toBe(true);
    expect(Math.floor(me.crew!)).toBe(minAboard(me));
    expect(moveCrew(w, me, -5)).toBe(true);
    expect(Math.floor(me.crew!)).toBe(minAboard(me) + 5);
  });
  it('the time runs out: a village not yours is withdrawn from; sailing off ends the landing', () => {
    const w = atVillage('england', 30);
    const me = w.ships[0]!;
    landAt(w, me, 1);
    w.tick = w.landings![0]!.untilTick;
    w.events = [];
    stepVillages(w);
    expect(w.events.some((e) => e.type === 'villageLeft' && e.reason === 'timeout')).toBe(true);
    landAt(w, me, 1);
    me.x += 500;
    w.events = [];
    stepVillages(w);
    expect(w.events.some((e) => e.type === 'villageLeft' && e.reason === 'moved')).toBe(true);
  });
});

describe('VIL-1: once a second', () => {
  it('a held village fills its treasury to the cap; a captain garrison grows a man every growSeconds; locals do neither', () => {
    const w = atVillage('spain', 10);
    const v = w.villages![0]!;
    const loc = w.villages![1]!;
    loc.owner = 'locals';
    for (let s = 0; s < VILLAGES.growSeconds; s++) {
      w.tick = (s + 1) * 30;
      stepVillages(w);
    }
    expect(v.men).toBe(11);
    expect(v.treasury).toBeCloseTo(Math.min(VILLAGES.treasuryCap, (VILLAGES.incomePerMinute * incomeFactor(v) * VILLAGES.growSeconds) / 60), 6);
    expect(loc.treasury).toBe(0);
  });
  it('a captain sailing past sees a raised flag (his side learns it); a village without a flag stays unknown', () => {
    const w = atVillage('england', 30);
    const v = w.villages![0]!;
    w.tick = 30;
    stepVillages(w);
    expect(w.villageIntel?.['spain']?.[v.id]?.shown).toBe('england');
    v.flagUp = false;
    v.owner = 'pirates';
    w.tick = 60;
    stepVillages(w);
    expect(w.villageIntel?.['spain']?.[v.id]?.shown).toBe('england'); // what was learned stays until a new look shows a flag
  });
  it('commands go through applyCommand', () => {
    const w = atVillage('locals', 3);
    applyCommand(w, { type: 'villageLand', shipId: 1, villageId: 1 });
    expect(w.landings?.length).toBe(1);
    applyCommand(w, { type: 'villageWithdraw', shipId: 1 });
    expect(w.landings?.length).toBe(0);
  });
});
