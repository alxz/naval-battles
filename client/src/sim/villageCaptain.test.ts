// LAN-4: whose village it is, who gives the orders there, two attackers at once, and the captain on the walls.
import { describe, expect, it } from 'vitest';
import { ASSAULT } from './assault';
import { addCaptain, removeCaptain } from './captains';
import { applyCommand } from './commands';
import { SHIP_CLASSES } from './data';
import type { Landing, ShipState, Village, World } from './types';
import { holderOf, stepTerms, toArmsLeft } from './villageAssault';
import { landingOf, stepVillages } from './villages';
import { createWorld } from './world';

const AXES = ['axes', 'axes', 'axes'] as const;

/** Captains: 1 France; 2 and 3 Spain; 4 England. Village 0 belongs to 2, who sails 3 km away; 3 is nearer. */
function sea(): { w: World; v: Village; ship: (id: number) => ShipState } {
  const w = createWorld(11, 3);
  const nations = ['france', 'spain', 'spain', 'england'] as const;
  const v = w.villages![0]!;
  nations.forEach((n, i) => {
    addCaptain(w, i + 1, `CAP${i + 1}`, true, { side: 'navy', navy: n });
    Object.assign(w.ships[i]!, { nation: n, team: i === 2 ? 2 : i + 1, shipClass: 'brigantine', crew: SHIP_CLASSES['brigantine']!.crew, gold: 500, speed: 0, x: v.pierX + 3000 - i * 500, y: v.pierY });
  });
  w.bots = [];
  Object.assign(v, { owner: 'spain', men: 20, treasury: 200, flagUp: true, captain: 2, gunDownUntil: [1e9, 1e9, 1e9] });
  return { w, v, ship: (id) => w.ships.find((s) => s.id === id)! };
}
const at = (s: ShipState, v: Village): void => void Object.assign(s, { x: v.pierX + 20, y: v.pierY, speed: 0 });
function land(w: World, s: ShipState, v: Village, wait = true): Landing {
  at(s, v);
  applyCommand(w, { type: 'villageLand', shipId: s.id, villageId: v.id });
  if (wait) w.tick += ASSAULT.toArmsSeconds * 30;
  return landingOf(w, s.id)!;
}

describe('LAN-4: whose village it is', () => {
  it('the one who took it commands it, not the friend who sails nearer', () => {
    const { w, v, ship } = sea();
    land(w, ship(1), v);
    expect(holderOf(w, v, 1)?.id).toBe(2);
    applyCommand(w, { type: 'villageWatch', shipId: 3, villageId: v.id, watch: 'left' });
    expect(v.watch).toBeUndefined();
    applyCommand(w, { type: 'villageWatch', shipId: 2, villageId: v.id, watch: 'gate' });
    expect(v.watch).toBe('gate');
  });

  it('a friend stands in while he is sunk, away or under another flag; then it is his again', () => {
    const { w, v, ship } = sea();
    ship(2).sunk = true;
    expect(holderOf(w, v, 1)?.id).toBe(3);
    ship(2).sunk = false;
    removeCaptain(w, 2);
    expect(holderOf(w, v, 1)?.id).toBe(3);
    addCaptain(w, 2, 'CAP2', true, { side: 'navy', navy: 'spain' });
    expect(holderOf(w, v, 1)?.id).toBe(2);
    ship(2).nation = 'england';
    expect(holderOf(w, v, 1)?.id).toBe(3);
  });

  it('the winner of the storm is the new captain of the village', () => {
    const { w, v, ship } = sea();
    v.men = 1;
    land(w, ship(1), v);
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [0, 30, 0], means: [...AXES] });
    for (let i = 0; i < 9 && v.owner !== 'france'; i++) applyCommand(w, { type: 'villageRound', shipId: 1, style: 'rush', citadel: 'storm' });
    expect(v).toMatchObject({ owner: 'france', captain: 1 });
    expect(holderOf(w, v, 4)?.id).toBe(1);
  });

  it('a friend may land and add men, but the chest and the garrison are the captain s', () => {
    const { w, v, ship } = sea();
    land(w, ship(3), v);
    expect(v.treasury).toBe(200);
    applyCommand(w, { type: 'villageCrew', shipId: 3, ashore: -5 });
    expect(v.men).toBe(20);
    applyCommand(w, { type: 'villageCrew', shipId: 3, ashore: 4 });
    expect(v.men).toBe(24);
    land(w, ship(2), v);
    expect(v.treasury).toBe(0);
    expect(ship(2).gold).toBe(700);
  });

  it('nobody storms before the men stand to arms, and gold does not go round their captain', () => {
    const { w, v, ship } = sea();
    const l = land(w, ship(1), v, false);
    expect(toArmsLeft(w, l, v)).toBe(ASSAULT.toArmsSeconds);
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [5, 5, 5], means: [...AXES] });
    expect(l.assault).toBeUndefined();
    applyCommand(w, { type: 'villageDeed', shipId: 1, deed: 'buy' });
    expect(l.deeds).toBeUndefined();
    w.tick += ASSAULT.toArmsSeconds * 30;
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [5, 5, 5], means: [...AXES] });
    expect(l.assault).toBeDefined();
  });

  it('two attackers at once: the first storms, the second waits; then he faces the winner', () => {
    const { w, v, ship } = sea();
    v.men = 1;
    land(w, ship(1), v);
    const second = land(w, ship(4), v);
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [0, 30, 0], means: [...AXES] });
    applyCommand(w, { type: 'villageAttack', shipId: 4, men: [0, 30, 0], means: [...AXES] });
    expect(second.assault).toBeUndefined();
    for (let i = 0; i < 9 && v.owner !== 'france'; i++) applyCommand(w, { type: 'villageRound', shipId: 1, style: 'rush', citadel: 'storm' });
    expect(v.owner).toBe('france');
    expect(holderOf(w, v, 4)?.id).toBe(1);
    applyCommand(w, { type: 'villageAttack', shipId: 4, men: [0, 30, 0], means: [...AXES] });
    expect(second.assault).toBeDefined();
  });
});

describe('LAN-4: the captain on the walls', () => {
  function walls(): ReturnType<typeof sea> & { l: Landing } {
    const s = sea();
    at(s.ship(2), s.v);
    const l = land(s.w, s.ship(1), s.v);
    applyCommand(s.w, { type: 'villageCommand', shipId: 2, villageId: s.v.id, on: true });
    return { ...s, l };
  }

  it('only the captain of the village, and only at his pier', () => {
    const { w, v, ship } = sea();
    const l = land(w, ship(1), v);
    applyCommand(w, { type: 'villageCommand', shipId: 2, villageId: v.id, on: true });
    expect(l.defender).toBeUndefined();
    at(ship(3), v);
    applyCommand(w, { type: 'villageCommand', shipId: 3, villageId: v.id, on: true });
    expect(l.defender).toBeUndefined();
    at(ship(2), v);
    applyCommand(w, { type: 'villageCommand', shipId: 2, villageId: v.id, on: true });
    expect(l.defender).toBe(2);
  });

  it('his men stand where he posted them, and the round waits for his order', () => {
    const { w, v, l } = walls();
    applyCommand(w, { type: 'villagePosts', shipId: 2, villageId: v.id, men: [15, 0, 5] });
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [8, 8, 8], means: [...AXES] });
    const s = l.assault!;
    expect(s.roads.map((r) => r.d)).toEqual([15, 0, 5]);
    applyCommand(w, { type: 'villageRound', shipId: 1, style: 'rush' });
    expect(s.round).toBe(0);
    expect(s.waiting).toBeDefined();
    w.events = [];
    applyCommand(w, { type: 'villageDefend', shipId: 2, villageId: v.id, style: 'hold' });
    expect(w.events.find((e) => e.type === 'villageRound')).toMatchObject({ aStyle: 'rush', dStyle: 'hold' });
  });

  it('his order may come first; silent or gone, the elder orders', () => {
    const { w, v, l, ship } = walls();
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [8, 8, 8], means: [...AXES] });
    const s = l.assault!;
    applyCommand(w, { type: 'villageDefend', shipId: 2, villageId: v.id, style: 'volley' });
    expect(s.round).toBe(0);
    applyCommand(w, { type: 'villageRound', shipId: 1, style: 'hold' });
    expect(s.round).toBe(1);
    applyCommand(w, { type: 'villageRound', shipId: 1, style: 'hold' });
    for (let i = 0; i <= ASSAULT.orderSeconds * 30 && l.assault && s.round === 1; i++) {
      w.tick++;
      stepTerms(w);
      stepVillages(w);
    }
    if (l.assault) expect(s.round).toBe(2);
    if (l.assault) {
      ship(2).x += 2000;
      applyCommand(w, { type: 'villageRound', shipId: 1, style: 'hold' });
      expect(s.waiting).toBeUndefined();
    }
  });

  it('MIS-1: he brings men of his ship; the survivors go back aboard, whatever the end', () => {
    const { w, v, l, ship } = walls();
    const crew = ship(2).crew!;
    applyCommand(w, { type: 'villageHelp', shipId: 3, villageId: v.id, men: 5 });
    applyCommand(w, { type: 'villageHelp', shipId: 2, villageId: v.id, men: 10 });
    expect(v.men).toBe(30);
    expect(ship(2).crew).toBe(crew - 10);
    applyCommand(w, { type: 'villageWithdraw', shipId: 1 });
    expect(v.men).toBe(20);
    expect(ship(2).crew).toBe(crew);
    expect(l.helpers).toBeUndefined();
    const m = land(w, ship(1), v);
    applyCommand(w, { type: 'villageCommand', shipId: 2, villageId: v.id, on: true });
    applyCommand(w, { type: 'villageHelp', shipId: 2, villageId: v.id, men: 10 });
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [0, 12, 0], means: [...AXES] });
    for (let i = 0; i < 9 && m.assault; i++) {
      applyCommand(w, { type: 'villageDefend', shipId: 2, villageId: v.id, style: 'hold' });
      applyCommand(w, { type: 'villageRound', shipId: 1, style: 'rush' });
    }
    expect(v.owner).toBe('spain');
    expect(ship(2).crew!).toBeGreaterThan(crew - 10);
    expect(ship(2).crew!).toBeLessThanOrEqual(crew);
  });
});
