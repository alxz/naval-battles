// VB-1f: one battle at a time without a trap, an empty village, the elder and the arms.
import { describe, expect, it } from 'vitest';
import { assaultView } from '../view/assaultView';
import { ASSAULT, armsFactor, meansAgainst } from './assault';
import { addCaptain } from './captains';
import { applyCommand } from './commands';
import { SHIP_CLASSES } from './data';
import { Simulation } from './simulation';
import type { World } from './types';
import { battleAt, elderPlan, watchOf } from './villageAssault';
import { landProblem, landingOf } from './villages';
import { createWorld } from './world';

/** You (1, France) and another ship (2, a bot of England) lie at the same village of the locals. */
function two(): World {
  const w = createWorld(11, 0);
  addCaptain(w, 1, 'YOU', true);
  addCaptain(w, 2, 'OTHER', false);
  const v = w.villages![0]!;
  Object.assign(v, { owner: 'locals', men: 12, gunDownUntil: [1e9, 1e9, 1e9] });
  w.ships.forEach((s, i) => Object.assign(s, { nation: i === 0 ? 'france' : 'england', shipClass: 'brigantine', crew: SHIP_CLASSES['brigantine']!.crew, gold: 500, x: v.pierX + 20 * i, y: v.pierY, speed: 0 }));
  return w;
}
const land = (w: World, id: number): void => {
  applyCommand(w, { type: 'villageLand', shipId: id, villageId: w.villages![0]!.id });
  for (const l of w.landings ?? []) l.since = -9999;
};
const storm = (w: World, id: number): void => applyCommand(w, { type: 'villageAttack', shipId: id, men: [5, 5, 5], means: ['axes', 'axes', 'axes'] });

describe('VB-1f: the storm that could not start (iPad, 24 Dec)', () => {
  it('another ship fights there: spy and storm are refused, and the screen is told who it is', () => {
    const w = two();
    land(w, 1);
    land(w, 2);
    expect(assaultView(w, 1)!.blockedBy).toBe('');
    storm(w, 2);
    applyCommand(w, { type: 'villageDeed', shipId: 1, deed: 'spy' });
    storm(w, 1);
    expect(landingOf(w, 1)!.assault).toBeUndefined();
    expect(w.ships[0]!.gold).toBe(500);
    expect(battleAt(w, w.villages![0]!.id, 1)).toBe(2);
    expect(assaultView(w, 1)!.blockedBy).toBe('BRIGANTINE 2');
  });

  it('the time of the one who waits does not run out, and when the other has gone he can storm', () => {
    const w = two();
    land(w, 1);
    land(w, 2);
    storm(w, 2);
    landingOf(w, 1)!.untilTick = w.tick + 1;
    const sim = new Simulation(w);
    for (let i = 0; i < 5; i++) sim.update(1 / 30);
    expect(landingOf(w, 1)).toBeDefined();
    w.landings = w.landings!.filter((l) => l.shipId === 1);
    expect(assaultView(w, 1)!.blockedBy).toBe('');
    storm(w, 1);
    expect(landingOf(w, 1)!.assault).toBeDefined();
  });

  it('no boats go ashore into the battle of somebody else', () => {
    const w = two();
    land(w, 2);
    storm(w, 2);
    expect(landProblem(w, w.ships[0]!, w.villages![0])).toContain('battle');
  });

  it('a village with nobody in it is taken without a fight', () => {
    const w = two();
    w.villages![0]!.men = 0;
    land(w, 1);
    storm(w, 1);
    expect(w.villages![0]!.owner).toBe('france');
    expect(w.villages![0]!.men).toBe(15);
  });
});

describe('VB-1f: the elder and the arms', () => {
  const v = { id: 3, men: 20 };
  const axes = ['axes', 'axes', 'axes'] as const;
  it('when he sees them he guards the road most of them take; else he does as always', () => {
    const left = elderPlan(v, [24, 2, 2], axes, () => 0).shares; // AI-1: he tries every guard in his head
    const right = elderPlan(v, [2, 2, 24], axes, () => 0).shares;
    expect(left).not.toEqual(ASSAULT.watches.right);
    expect(right).not.toEqual(ASSAULT.watches.left);
    expect(elderPlan(v, [14, 3, 3], axes, () => 0.99).shares).toEqual(watchOf(v));
  });
  it('fire seen: water; many attackers: pikes; few: muskets; what the captain ordered stays', () => {
    expect(['water', 'pikes', 'muskets']).toContain(elderPlan(v, [10, 10, 10], ['fire', 'axes', 'axes'], () => 0).arms);
    expect(elderPlan(v, [10, 10, 10], axes, () => 0.99).arms).toBe('pikes');
    expect(elderPlan(v, [4, 4, 4], axes, () => 0.99).arms).toBe('muskets');
    expect(elderPlan({ ...v, watch: 'gate', arms: 'muskets' }, [14, 3, 3], ['fire', 'axes', 'axes'], () => 0)).toMatchObject({ shares: ASSAULT.watches.gate, arms: 'muskets' });
  });
  it('pikes tell against a rush, muskets in a volley, water puts out fire and grenades', () => {
    expect(armsFactor('pikes', 'rush', 'hold')).toBe(ASSAULT.armsBonus);
    expect(armsFactor('pikes', 'volley', 'hold')).toBe(1);
    expect(armsFactor('muskets', 'hold', 'volley')).toBe(ASSAULT.armsBonus);
    expect(armsFactor(undefined, 'rush', 'volley')).toBe(1);
    expect([meansAgainst('fire', 'water'), meansAgainst('grenades', 'water'), meansAgainst('powder', 'water'), meansAgainst('fire', 'pikes')]).toEqual(['axes', 'axes', 'powder', 'fire']);
  });
  it('only the holder gives arms, and only before the fight', () => {
    const w = two();
    w.villages![0]!.owner = 'france';
    land(w, 2);
    const id = w.villages![0]!.id;
    applyCommand(w, { type: 'villageArms', shipId: 2, villageId: id, arms: 'pikes' });
    expect(w.villages![0]!.arms).toBeUndefined();
    applyCommand(w, { type: 'villageArms', shipId: 1, villageId: id, arms: 'pikes' });
    expect(w.villages![0]!.arms).toBe('pikes');
    storm(w, 2);
    expect(landingOf(w, 2)!.assault!.arms).toBe('pikes');
    applyCommand(w, { type: 'villageArms', shipId: 1, villageId: id, arms: 'auto' });
    expect(w.villages![0]!.arms).toBe('pikes');
  });
});
