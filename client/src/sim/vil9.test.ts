// VIL-9: the escort's rules, the village chest, the garrison cap.
import { describe, expect, it } from 'vitest';
import { createArenaWorld } from './arena';
import { CONVOY, escortSpares, recallEscort, releaseEscort } from './convoy';
import { isPirate } from './nation';
import { SHIP_CLASSES } from './data';
import { chestTarget } from './villageBots';
import { VILLAGES, villageRoom } from './villages';
import type { BotState, ShipState, World } from './types';

/** An arena world with its first escort, the trader it guards, and another merchant and warship of a far nation. */
function scene(): { w: World; bot: BotState; e: ShipState; ward: ShipState; other: ShipState; foe: ShipState } {
  const w = createArenaWorld(77, 12);
  const bot = w.bots.find((b) => b.escortOf !== undefined)!;
  const e = w.ships.find((s) => s.id === bot.shipId)!;
  const ward = w.ships.find((s) => s.id === bot.escortOf)!;
  const other = w.ships.find((s) => s.id !== ward.id && SHIP_CLASSES[s.shipClass]?.trader && s.team !== e.team)!;
  const foe = w.ships.find((s) => s.id !== e.id && !SHIP_CLASSES[s.shipClass]?.trader && s.team !== e.team)!;
  Object.assign(other, { nation: 'netherlands' });
  Object.assign(ward, { x: 0, y: 0 });
  Object.assign(e, { x: 100, y: 0, hull: SHIP_CLASSES[e.shipClass]!.hullPoints });
  Object.assign(foe, { x: 1500, y: 0, struck: undefined, hull: SHIP_CLASSES[foe.shipClass]!.hullPoints });
  return { w, bot, e, ward, other, foe };
}

describe('VIL-9: an escort on duty', () => {
  it('leaves other merchants alone, but not pirates; off duty the usual rules', () => {
    const { w, bot, e, other, foe } = scene();
    expect(escortSpares(w, e, bot, other)).toBe(true);
    expect(escortSpares(w, e, bot, foe)).toBe(false); // a warship
    other.nation = 'pirates';
    expect(isPirate(other)).toBe(true);
    expect(escortSpares(w, e, bot, other)).toBe(false);
    other.nation = 'netherlands';
    releaseEscort(w, bot);
    expect(escortSpares(w, e, bot, other)).toBe(false);
  });

  it('sails back when it is too far from its caravan, until it is close again', () => {
    const { w, bot, e, foe } = scene();
    expect(recallEscort(w, e, bot, foe)).toBe(false);
    e.x = CONVOY.leashM + 50;
    expect(recallEscort(w, e, bot, foe)).toBe(true);
    e.x = (CONVOY.leashM + CONVOY.returnM) / 2; // between the two: still on the way back
    expect(recallEscort(w, e, bot, foe)).toBe(true);
    e.x = CONVOY.returnM - 50;
    expect(recallEscort(w, e, bot, foe)).toBe(false);
  });

  it('finishes a nearly beaten enemy close by, but never past twice the leash', () => {
    const { w, bot, e, foe } = scene();
    e.x = CONVOY.leashM + 100;
    Object.assign(foe, { x: e.x + CONVOY.finishRangeM - 50, hull: 1 });
    expect(recallEscort(w, e, bot, foe)).toBe(false);
    e.x = CONVOY.leashM * 2 + 100;
    foe.x = e.x + 100;
    expect(recallEscort(w, e, bot, foe)).toBe(true);
  });

  it('defends itself against the enemy that hits it close by', () => {
    const { w, bot, e, foe } = scene();
    e.x = CONVOY.leashM + 100;
    foe.x = e.x + CONVOY.defendM - 20;
    bot.hitBy = { id: foe.id } as BotState['hitBy'];
    expect(recallEscort(w, e, bot, foe)).toBe(false);
  });
});

describe('VIL-9: villages', () => {
  it('a garrison holds fewer men than the biggest ship carries', () => {
    const most = Math.max(...Object.values(SHIP_CLASSES).map((c) => c.crew));
    expect(villageRoom()).toBe(VILLAGES.roomMen);
    expect(villageRoom()).toBeLessThan(most);
  });

  it('a warship of the holder calls for a full chest, not for a poor one', () => {
    const w = createArenaWorld(5150, 12);
    const ship = w.ships.find((s) => !SHIP_CLASSES[s.shipClass]?.trader && s.nation !== 'pirates')!;
    const bot = w.bots.find((b) => b.shipId === ship.id)!;
    delete bot.escortOf;
    const v = w.villages![0]!;
    for (const o of w.villages!) o.treasury = 0;
    Object.assign(v, { owner: ship.nation!, treasury: VILLAGES.toll.collectMinGold - 1 });
    Object.assign(ship, { x: v.pierX + 500, y: v.pierY, offender: undefined, prizeOf: undefined });
    expect(chestTarget(w, bot, ship)).toBeUndefined();
    v.treasury = VILLAGES.toll.collectMinGold;
    expect(chestTarget(w, bot, ship)?.id).toBe(v.id);
  });
});
