// UI 3 (your test 10 Dec): no ransom with an empty purse, men always rounded down, caravan traders keep course, a pirate escort leaves.
import { describe, expect, it } from 'vitest';
import { canPayRansom, startBoarding } from './boarding';
import { goldOf } from './purse';
import { newBot } from './bot';
import { applyCommand } from './commands';
import { wholeCrew } from './condition';
import { inCaravan, stepConvoys } from './convoy';
import { SHIP_CLASSES } from './data';
import type { ShipState, World } from './types';
import { addCaptain } from './captains';

function ship(id: number, shipClass: string, y = 3500): ShipState {
  return { id, shipClass, x: 0, y, headingRad: 0, speed: 0, rudder: 0, sailLevel: 0, aground: false, elevationDeg: 5, reloadPort: 0, reloadStarboard: 0, hull: SHIP_CLASSES[shipClass]!.hullPoints, sunk: false, battleSkill: 4, team: id, repairing: false };
}
function world(): World {
  const w: World = { tick: 1, rngState: 7, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 }, ships: [ship(1, 'sloop'), ship(2, 'fluyt', 3500 + 30)], balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [] };
  w.bots.push(newBot(1, 2, w), newBot(2, 1, w));
  return w;
}

describe('UI 3 ransom needs gold', () => {
  it('canPayRansom: no gold, no ransom; whole gold only', () => {
    const w = world();
    w.ships[1]!.gold = 0;
    expect(canPayRansom(w, w.ships[1]!, 0.5)).toBe(false);
    w.ships[1]!.gold = 1;
    expect(canPayRansom(w, w.ships[1]!, 0.25)).toBe(false); // rounds to 0
    w.ships[1]!.gold = 40;
    expect(canPayRansom(w, w.ships[1]!, 0.5)).toBe(true);
  });
  it('a defender with 0 gold: the demand is not made, an accept does nothing, gold never goes below 0', () => {
    const w = world();
    addCaptain(w, 2, 'YOU', true);
    w.bots = w.bots.filter((b) => b.shipId !== 2);
    w.ships[1]!.gold = 0;
    startBoarding(w, w.ships[0]!, w.ships[1]!);
    applyCommand(w, { type: 'boardParley', shipId: 1, share: 0.5 });
    expect(w.boardings?.[0]?.parley).toBeUndefined();
    expect(goldOf(w, w.ships[1]!)).toBe(0);
    applyCommand(w, { type: 'boardParley', shipId: 2, share: 0.5 }); // no offer either
    expect(w.boardings?.[0]?.parley).toBeUndefined();
    expect(w.events.some((e) => e.type === 'ransom')).toBe(false);
  });
});

describe('UI 3 whole men', () => {
  it('wholeCrew rounds down', () => {
    const s = ship(1, 'sloop');
    s.crew = 38.9;
    expect(wholeCrew(s)).toBe(38);
    s.crew = 38;
    expect(wholeCrew(s)).toBe(38);
    s.crew = 0.4;
    expect(wholeCrew(s)).toBe(0);
  });
});

describe('UI 3 caravans', () => {
  it('inCaravan: a follower, a leader with a follower or an escort; a lone trader is not', () => {
    const w = world();
    expect(inCaravan(w, w.bots[1]!, 2)).toBe(false);
    w.bots[0]!.escortOf = 2;
    expect(inCaravan(w, w.bots[1]!, 2)).toBe(true);
    delete w.bots[0]!.escortOf;
    w.bots[0]!.caravanOf = 2;
    expect(inCaravan(w, w.bots[0]!, 1)).toBe(true);
    expect(inCaravan(w, w.bots[1]!, 2)).toBe(true);
  });
  it('an escort that turned pirate leaves its caravan', () => {
    const w = world();
    w.ships[0]!.shipClass = 'brigantine';
    w.bots[0]!.escortOf = 2;
    w.ships[0]!.nation = 'pirates';
    w.ships[0]!.falseFlag = 'france';
    stepConvoys(w, []);
    expect(w.bots[0]!.escortOf).toBeUndefined();
  });
});
