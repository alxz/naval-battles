// CR-2: the free captain learns: fame, levels, points, four skills.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean';
});
import { CAPTAIN, CAPTAIN_SKILLS, combatSkill, freePoints, haggleFor, learningPlace, learnSkill, levelOf, nextLevelAt, seamanshipFor, stepCaptain } from './captain';
import { addCaptain } from './captains';
import { sideKey } from './villages';
import { startCareer } from './career';
import { applyCommand } from './commands';
import { SHIP_CLASSES } from './data';
import { reloadSecondsOf } from './guns';
import { PORTS } from './port';
import { refitPrice } from './shipyard';
import { targetSpeed } from './step';
import type { ShipState, World } from './types';
import { createWorld } from './world';

function sea(): { w: World; me: ShipState } {
  const w = createWorld(5, 2);
  addCaptain(w, 1, 'YOU', true);
  const me = w.ships.find((s) => s.id === 1)!;
  startCareer(w, me);
  return { w, me };
}
const step = (w: World, me: ShipState, ...events: World['events']): void => {
  w.events = events;
  stepCaptain(w, w.career!, me);
};
const sunk = (byShipId: number): World['events'][number] => ({ type: 'sunk', shipId: 2, byShipId, x: 0, y: 0 });
const hit = (crewLost: number): World['events'][number] => ({ type: 'hit', shipId: 1, byShipId: 2, zone: 'hull', x: 0, y: 0, z: 0, ammo: 'grape', hullLost: 0, sailsLost: 0, crewLost });
const L = CAPTAIN.levels;

describe('CR-2: fame and levels', () => {
  it('ten levels, each needs more than the one before', () => {
    expect(L).toHaveLength(10);
    for (let i = 2; i < L.length; i++) expect(L[i]! - L[i - 1]!).toBeGreaterThan(L[i - 1]! - L[i - 2]!);
    expect([levelOf(0), levelOf(L[1]! - 1), levelOf(L[1]!), levelOf(1e9)]).toEqual([1, 1, 2, 10]);
    expect([nextLevelAt(0), nextLevelAt(1e9)]).toEqual([L[1], null]);
  });

  it('not all skills can be filled: he must choose', () => {
    expect(L.length - 1).toBeLessThan(CAPTAIN_SKILLS.length * CAPTAIN.maxPerSkill);
  });

  it('deeds bring fame, his own only; a level is told once', () => {
    const { w, me } = sea();
    step(w, me, sunk(1), sunk(2), { type: 'villageStormed', shipId: 1, villageId: 1, men: 20, items: 0, chance: 1, won: true, lostAttackers: 0, lostDefenders: 0, ownerBefore: 'france', gold: 0 });
    expect(w.career!.xp).toBe(CAPTAIN.xp.sunk + CAPTAIN.xp.village);
    expect(w.events.filter((e) => e.type === 'captainLevel')).toEqual([{ type: 'captainLevel', shipId: 1, level: 2 }]);
    step(w, me);
    expect(w.events).toEqual([]);
    expect(freePoints(w.career!)).toBe(1);
  });

  it('a career older than CR-2 gets the fame of what is already done', () => {
    const { w, me } = sea();
    delete w.career!.xp;
    Object.assign(w.career!, { sunk: 4, taken: 2, villages: 1 });
    w.jobBook = { done: { 1: 3 }, taken: {} };
    step(w, me);
    expect(w.career!.xp).toBe(4 * CAPTAIN.xp.sunk + 2 * CAPTAIN.xp.prize + CAPTAIN.xp.village + 3 * CAPTAIN.xp.job);
    expect(w.events).toContainEqual({ type: 'captainLevel', shipId: 1, level: levelOf(w.career!.xp!) });
  });
});

describe('UI-10: where he spends a point', () => {
  it('in a port that deals with him or a village of his side; not at sea', () => {
    const { w, me } = sea();
    w.career!.xp = L[3]!;
    Object.assign(me, { x: 9e4, y: 9e4 });
    expect(learningPlace(w, me)).toBeNull();
    expect(learnSkill(w, me, 'combat')).toBe(false);
    expect(freePoints(w.career!)).toBe(3); // nothing is lost: the point waits
    const v = w.villages![0]!;
    Object.assign(me, { x: v.pierX, y: v.pierY });
    v.owner = 'pirates';
    expect(learningPlace(w, me)).toBeNull();
    v.owner = sideKey(w, me);
    expect(learningPlace(w, me)).toBe('village');
    expect(learnSkill(w, me, 'combat')).toBe(true);
    const i = PORTS.findIndex((p) => p.owner);
    me.nation = PORTS[i]!.owner!;
    Object.assign(me, { x: PORTS[i]!.x, y: PORTS[i]!.y });
    expect(learningPlace(w, me)).toBe('port');
    me.offender = { port: i, forgiveLeft: 100 };
    expect(learnSkill(w, me, 'combat')).toBe(false); // the port he fired on does not let him in
  });
});

describe('CR-2: skills', () => {
  it('a point is spent once, never more than five in one skill, never without a point', () => {
    const { w, me } = sea();
    const home = PORTS.find((p) => p.owner)!;
    me.nation = home.owner!;
    Object.assign(me, { x: home.x, y: home.y });
    expect(learnSkill(w, me, 'combat')).toBe(false);
    w.career!.xp = L[9]!;
    for (let i = 0; i < 5; i++) expect(learnSkill(w, me, 'combat')).toBe(true);
    expect(learnSkill(w, me, 'combat')).toBe(false);
    expect(freePoints(w.career!)).toBe(4);
    applyCommand(w, { type: 'learnSkill', shipId: 1, skill: 'trade' });
    expect(w.career!.skills).toEqual({ combat: 5, trade: 1 });
    expect(learnSkill(w, w.ships.find((s) => s.id === 2)!, 'trade')).toBe(false);
  });

  it('with no points he sails and fires as before CR-2', () => {
    const { me } = sea();
    expect([me.battleSkill, me.seamanship, me.haggle]).toEqual([4, 1, 1]);
  });

  it('combat loads faster, navigation sails faster, and both stay in the range of the best bots', () => {
    const { w, me } = sea();
    const params = SHIP_CLASSES[me.shipClass]!;
    Object.assign(me, { sailLevel: 1, headingRad: Math.PI / 2 });
    const wind = { fromRad: 0, strength: 1 };
    const [reload, speed] = [reloadSecondsOf(me), targetSpeed(me, params, wind)];
    w.career!.skills = { combat: 5, navigation: 5 };
    step(w, me);
    expect(reloadSecondsOf(me)).toBeLessThan(reload);
    expect(targetSpeed(me, params, wind)).toBeCloseTo(speed * seamanshipFor(5));
    expect(combatSkill(5)).toBeLessThanOrEqual(8);
    expect(seamanshipFor(5)).toBeLessThanOrEqual(1.2);
  });

  it('trade: the yard is cheaper, a prize and a job bring more, out of the treasury and never more than it has', () => {
    const { w, me } = sea();
    const port = PORTS[0]!;
    const before = refitPrice(me, 'hull', port);
    w.career!.skills = { trade: 2 };
    step(w, me);
    expect(refitPrice(me, 'hull', port)).toBe(Math.round(before * haggleFor(2)));
    w.economy = { ports: PORTS.map(() => ({ treasury: 1000 })), calls: {} } as unknown as NonNullable<World['economy']>;
    me.gold = 0;
    step(w, me, { type: 'prizeSold', shipId: 2, byShipId: 1, gold: 500, port: 0 });
    expect(me.gold).toBe(50);
    expect(w.economy.ports[0]!.treasury).toBe(950);
    step(w, me, { type: 'contractDone', shipId: 1, kind: 'hunt', toPort: -1, gold: 300, payPort: 1 });
    expect(me.gold).toBe(80);
    w.economy.ports[2]!.treasury = 7;
    step(w, me, { type: 'prizeSold', shipId: 2, byShipId: 1, gold: 500, port: 2 });
    expect(me.gold).toBe(87);
  });

  it('the surgeon: a part of the lost comes back when the fight is over, never more than there is room for', () => {
    const { w, me } = sea();
    w.career!.skills = { surgeon: 5 };
    me.crew = 40;
    step(w, me, hit(6), hit(4));
    w.tick += CAPTAIN.surgeon.calmSeconds * 30 - 1;
    step(w, me, hit(0)); // still under fire: the time starts again
    w.tick += CAPTAIN.surgeon.calmSeconds * 30 - 1;
    step(w, me);
    expect(me.crew).toBe(40);
    w.tick += 1;
    step(w, me);
    expect(me.crew).toBe(45);
    expect(w.events).toContainEqual({ type: 'surgeon', shipId: 1, men: 5 });
    step(w, me);
    expect(me.crew).toBe(45);
    me.crew = SHIP_CLASSES[me.shipClass]!.crew - 1;
    step(w, me, hit(20));
    w.tick += CAPTAIN.surgeon.calmSeconds * 30;
    step(w, me);
    expect(me.crew).toBe(SHIP_CLASSES[me.shipClass]!.crew);
  });

  it('without a surgeon the lost are lost', () => {
    const { w, me } = sea();
    me.crew = 40;
    step(w, me, hit(10));
    w.tick += CAPTAIN.surgeon.calmSeconds * 30;
    step(w, me);
    expect(me.crew).toBe(40);
    expect(w.career!.hurt).toBeUndefined();
  });

  it('what he knows stays when the ship is lost', () => {
    const { w, me } = sea();
    Object.assign(w.career!, { xp: L[4]!, skills: { combat: 2, navigation: 1 } });
    step(w, me);
    me.sunk = true;
    applyCommand(w, { type: 'newLife', shipId: 1, headingRad: 0 });
    step(w, me);
    expect(me.sunk).toBe(false);
    expect([me.battleSkill, me.seamanship]).toEqual([combatSkill(2), seamanshipFor(1)]);
    expect(freePoints(w.career!)).toBe(1);
  });
});
