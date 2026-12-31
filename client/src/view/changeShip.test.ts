import { describe, expect, it } from 'vitest';
import { startCareer } from '../sim/career';
import type { ShipState } from '../sim/types';
import { createWorld } from '../sim/world';
import { SWAP_REFUSALS, lossChoice } from './changeShip';

describe('CR-4c: the choice after a lost ship', () => {
  it('two ways while a companion is afloat, else only the sloop', () => {
    const w = createWorld(5, 2);
    const [me, her] = w.ships as [ShipState, ShipState];
    startCareer(w, me);
    Object.assign(her, { name: 'Hope', shipClass: 'sloop', hull: 132, crew: 20 });
    w.career!.squad = [{ shipId: her.id }];
    expect(lossChoice(w, me)).toBeNull(); // his ship is afloat
    me.sunk = true;
    expect(lossChoice(w, me)).toMatchObject({ mateId: her.id, mate: { words: 'ABOARD: HOPE', notes: ['SLOOP 50%, 20 MEN', 'YOUR ENEMIES KNOW YOU', 'NO COMPANION ANY MORE'] } });
    her.sunk = true;
    expect(lossChoice(w, me)).toBeNull();
  });

  it('every refusal has its words', () => {
    expect(new Set(Object.values(SWAP_REFUSALS)).size).toBe(7);
  });
});
