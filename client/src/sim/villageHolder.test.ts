// VB-1d: a living captain holds the village: he posts the guard, hears the alarm and answers the terms.
import { describe, expect, it } from 'vitest';
import { ASSAULT } from './assault';
import { goldOf } from './purse';
import { addCaptain } from './captains';
import { applyCommand } from './commands';
import { crewOf } from './condition';
import { SHIP_CLASSES } from './data';
import type { World } from './types';
import { answerTerms, holderOf, stepTerms, watchOf } from './villageAssault';
import { landingOf, stepVillages } from './villages';
import { createWorld } from './world';

/** Captain 1 (France) lies at a village of captain 2 (Spain); village 1 is Spain's too. */
function siege(): World {
  const w = createWorld(11, 0);
  addCaptain(w, 1, 'ONE', true);
  addCaptain(w, 2, 'TWO', true);
  const [a, b] = [w.ships[0]!, w.ships[1]!];
  a.nation = 'france';
  b.nation = 'spain';
  a.shipClass = 'brigantine';
  a.crew = SHIP_CLASSES['brigantine']!.crew;
  a.gold = 500;
  b.gold = 100;
  const v = w.villages![0]!;
  Object.assign(v, { name: 'Plain', owner: 'spain', men: 20, treasury: 200, gunDownUntil: [1e9, 1e9, 1e9] });
  Object.assign(w.villages![1]!, { owner: 'spain', men: 10, room: 60 });
  for (const x of w.villages!.slice(2)) x.owner = 'locals';
  Object.assign(a, { x: v.pierX + 30, y: v.pierY, speed: 0 });
  Object.assign(b, { x: v.pierX + 3000, y: v.pierY, speed: 0 });
  applyCommand(w, { type: 'villageLand', shipId: 1, villageId: v.id });
  landingOf(w, 1)!.since = -9999; // LAN-4: the men have had time to stand to arms
  return w;
}

/** The same, the last 8 defenders already in the strong house. */
function lastStand(): World {
  const w = siege();
  applyCommand(w, { type: 'villageAttack', shipId: 1, men: [10, 15, 10], means: ['axes', 'axes', 'axes'] });
  const s = landingOf(w, 1)!.assault!;
  s.phase = 'citadel';
  s.roads.forEach((r) => Object.assign(r, { a: 0, d: 0 }));
  s.square = { a: 30, d: 8 };
  w.villages![0]!.men = 8;
  applyCommand(w, { type: 'villageRound', shipId: 1, style: 'rush', citadel: 'terms' });
  return w;
}

describe('VB-1d: a living captain holds the village', () => {
  it('he posts the guard when the alarm is up, not once the fight is on; nobody else may', () => {
    const w = siege();
    const v = w.villages![0]!;
    expect(holderOf(w, v, 1)?.id).toBe(2);
    applyCommand(w, { type: 'villageWatch', shipId: 1, villageId: v.id, watch: 'left' });
    expect(v.watch).toBeUndefined();
    applyCommand(w, { type: 'villageWatch', shipId: 2, villageId: v.id, watch: 'left' });
    expect(watchOf(v)).toEqual(ASSAULT.watches.left);
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [5, 5, 5], means: ['axes', 'axes', 'axes'] });
    expect(landingOf(w, 1)!.assault!.roads.map((r) => r.d)).toEqual([12, 4, 4]);
    applyCommand(w, { type: 'villageWatch', shipId: 2, villageId: v.id, watch: 'gate' });
    expect(v.watch).toBe('left');
  });

  it('from far away and with no alarm the guard cannot be changed', () => {
    const w = siege();
    applyCommand(w, { type: 'villageWatch', shipId: 2, villageId: w.villages![1]!.id, watch: 'gate' });
    expect(w.villages![1]!.watch).toBeUndefined();
  });

  it('the terms wait for his answer; the attacker cannot storm meanwhile', () => {
    const w = lastStand();
    const l = landingOf(w, 1)!;
    expect(l.assault!.asked).toBeDefined();
    applyCommand(w, { type: 'villageRound', shipId: 1, style: 'rush', citadel: 'storm' });
    expect(landingOf(w, 1)!.assault!.asked).toBeDefined();
    expect(w.events.some((e) => e.type === 'villageTerms' && e.state === 'asked' && e.ownerId === 2)).toBe(true);
  });

  it('yes: the village falls, his men walk to his next village, a quarter of the chest is his', () => {
    const w = lastStand();
    const crew = crewOf(w.ships[0]!);
    applyCommand(w, { type: 'villageAnswer', shipId: 2, villageId: 0 + w.villages![0]!.id, accept: true });
    expect(w.villages![0]!.owner).toBe('france');
    expect(w.villages![0]!.watch).toBeUndefined();
    expect(w.villages![0]!.men + crewOf(w.ships[0]!) - crew).toBe(30); // nobody lost
    expect(w.villages![1]!.men).toBe(18);
    expect(goldOf(w, w.ships[1]!)).toBe(150);
    expect(goldOf(w, w.ships[0]!)).toBe(650);
  });

  it('no: the storm goes in; silence for 20 seconds takes the terms (FIX-2)', () => {
    const no = lastStand();
    applyCommand(no, { type: 'villageAnswer', shipId: 2, villageId: no.villages![0]!.id, accept: false });
    expect(no.events.some((e) => e.type === 'villageStormed')).toBe(true);
    expect(no.villages![1]!.men).toBe(10);
    const w = lastStand();
    const until = landingOf(w, 1)!.assault!.asked!.untilTick;
    expect(until - w.tick).toBe(ASSAULT.termsSeconds * 30);
    w.tick = until - 1;
    stepTerms(w);
    stepVillages(w);
    expect(landingOf(w, 1)!.assault!.asked).toBeDefined();
    w.tick = until;
    stepTerms(w);
    expect(w.events.find((e) => e.type === 'villageTerms' && e.state !== 'asked')).toMatchObject({ state: 'accepted', late: true, ownerId: 2 });
    expect(w.villages![0]!.owner).toBe('france');
    expect(w.villages![1]!.men).toBe(18); // his men are alive, as with a yes
  });

  it('a stranger cannot answer; a holder who left the game is not waited for longer', () => {
    const w = lastStand();
    expect(answerTerms(w, w.ships[0]!, w.villages![0]!.id, true)).toBe(false);
    w.ships[1]!.sunk = true;
    w.tick = landingOf(w, 1)!.assault!.asked!.untilTick;
    stepTerms(w);
    expect(w.events.some((e) => e.type === 'villageStormed')).toBe(true);
  });
});
