import { describe, expect, it } from 'vitest';
import { addCaptain } from '../sim/captains';
import { applyCommand } from '../sim/commands';
import { SHIP_CLASSES } from '../sim/data';
import type { World } from '../sim/types';
import { landingOf } from '../sim/villages';
import { createWorld } from '../sim/world';
import { defenceLayout, defenceView } from './defenceView';

function siege(): World {
  const w = createWorld(11, 0);
  addCaptain(w, 1, 'ONE', true);
  addCaptain(w, 2, 'TWO', true);
  w.ships[0]!.nation = 'france';
  w.ships[1]!.nation = 'spain';
  w.ships[0]!.shipClass = 'brigantine';
  w.ships[0]!.crew = SHIP_CLASSES['brigantine']!.crew;
  const v = w.villages![0]!;
  Object.assign(v, { owner: 'spain', men: 20, treasury: 200, gunDownUntil: [1e9, 1e9, 1e9] });
  Object.assign(w.ships[0]!, { x: v.pierX, y: v.pierY, speed: 0 });
  return w;
}

describe('VB-1d: the card of an attack on your village', () => {
  it('nothing in peace; an alarm, then the fight, then the terms; the attacker sees none of it', () => {
    const w = siege();
    expect(defenceView(w, 2)).toBeNull();
    applyCommand(w, { type: 'villageLand', shipId: 1, villageId: w.villages![0]!.id });
    w.landings![0]!.since = -9999;
    expect(defenceView(w, 2)).toMatchObject({ stage: 'alarm', men: 20, watch: 'auto', arms: 'auto', foes: null });
    expect(defenceView(w, 1)).toBeNull();
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [5, 5, 5], means: ['axes', 'axes', 'axes'] });
    expect(defenceView(w, 2)!.line).toBe('AT THE BARRICADES: YOURS 20, THEIRS 15');
    landingOf(w, 1)!.assault!.asked = { untilTick: w.tick + 450, style: 'rush' };
    expect(defenceView(w, 2)).toMatchObject({ stage: 'terms', secondsLeft: 15, keepGold: 50 });
  });

  it('the card fits a computer and a phone', () => {
    for (const [w, h] of [[640, 360], [563, 260], [466, 215]] as const) {
      for (const stage of ['alarm', 'fight', 'terms'] as const) {
        const l = defenceLayout(w, h, stage);
        for (const r of [l.card, l.map, ...l.watch, ...l.arms, ...l.answers]) expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h).toBe(true);
      }
    }
  });
});
