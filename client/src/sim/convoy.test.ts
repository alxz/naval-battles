import { describe, expect, it } from 'vitest';
import { createArenaWorld } from './arena';
import { CONVOY, assignConvoys, escortNear, escorteeOf, guardBonus, releaseEscort, releaseEscortsOf, stationPoint } from './convoy';
import { ISLANDS, SHIP_CLASSES } from './data';

const traderIds = (w: ReturnType<typeof createArenaWorld>): number[] => w.ships.filter((s) => SHIP_CLASSES[s.shipClass]?.trader).map((s) => s.id);

describe('convoys (Squadrons 1)', () => {
  it('an arena starts with escorts: a free warship near each convoyed trader, on her side and under her flag', () => {
    const w = createArenaWorld(77, 8);
    const escorts = w.bots.filter((b) => b.escortOf !== undefined);
    expect(escorts.length).toBeGreaterThan(0);
    for (const b of escorts) {
      const e = w.ships.find((s) => s.id === b.shipId)!;
      const t = w.ships.find((s) => s.id === b.escortOf)!;
      expect(SHIP_CLASSES[e.shipClass]?.trader).toBeFalsy();
      expect(e.nation).not.toBe('pirates');
      expect(e.team).toBe(t.team);
      expect(e.nation).toBe(t.nation);
      expect(Math.hypot(e.x - t.x, e.y - t.y)).toBeLessThan(CONVOY.startGapM + 400);
    }
    expect(new Set(escorts.map((b) => b.escortOf)).size).toBe(escorts.length); // one escort per trader
  });

  it('about `share` of the traders are convoyed, no random numbers are used', () => {
    const w = createArenaWorld(5, 8);
    const before = w.rngState;
    const made = assignConvoys(w, ISLANDS, { ...CONVOY, share: 1 });
    expect(w.rngState).toBe(before);
    expect(made.length).toBeLessThanOrEqual(traderIds(w).length);
    const none = assignConvoys(createArenaWorld(5, 8), ISLANDS, { ...CONVOY, share: 0 });
    expect(none).toHaveLength(0);
  });

  it('the pair breaks when the trader is sunk, struck or taken; the escort has its own side again', () => {
    const w = createArenaWorld(77, 8);
    const bot = w.bots.find((b) => b.escortOf !== undefined)!;
    const e = w.ships.find((s) => s.id === bot.shipId)!;
    const t = w.ships.find((s) => s.id === bot.escortOf)!;
    expect(escorteeOf(w, bot)).toBe(t);
    t.struck = { byShipId: 999, seconds: 0, aloneSeconds: 0 };
    expect(escorteeOf(w, bot)).toBeUndefined();
    expect(bot.escortOf).toBeUndefined();
    expect(e.team).toBe(e.id);
  });

  it('releaseEscortsOf: a new life of the trader ends the convoy', () => {
    const w = createArenaWorld(77, 8);
    const bot = w.bots.find((b) => b.escortOf !== undefined)!;
    releaseEscortsOf(w, bot.escortOf!);
    expect(bot.escortOf).toBeUndefined();
    releaseEscort(w, bot); // harmless twice
  });

  it('stationPoint lies astern of the trader at about stationM', () => {
    const t = { x: 100, y: 100, headingRad: 0 } as never;
    const s = stationPoint(t, 2);
    expect(s.x).toBeLessThan(100);
    expect(Math.hypot(s.x - 100, s.y - 100)).toBeGreaterThan(CONVOY.stationM * 0.9);
    expect(Math.hypot(s.x - 100, s.y - 100)).toBeLessThan(CONVOY.stationM * 1.2);
  });

  it('guardBonus: an enemy close to the trader is worth more to the escort, a far one nothing', () => {
    const w = createArenaWorld(77, 8);
    const bot = w.bots.find((b) => b.escortOf !== undefined)!;
    const t = w.ships.find((s) => s.id === bot.escortOf)!;
    expect(guardBonus(w, bot, { x: t.x + 300, y: t.y })).toBe(CONVOY.guardBonusM);
    expect(guardBonus(w, bot, { x: t.x + CONVOY.guardRangeM + 500, y: t.y })).toBe(0);
    const lone = w.bots.find((b) => b.escortOf === undefined)!;
    expect(guardBonus(w, lone, { x: t.x, y: t.y })).toBe(0);
  });

  it('escortNear: only an escort within stayM counts', () => {
    const w = createArenaWorld(77, 8);
    const bot = w.bots.find((b) => b.escortOf !== undefined)!;
    const e = w.ships.find((s) => s.id === bot.shipId)!;
    const t = w.ships.find((s) => s.id === bot.escortOf)!;
    e.x = t.x + 100;
    e.y = t.y;
    expect(escortNear(w, t.id)).toBe(true);
    e.x = t.x + CONVOY.stayM + 300;
    expect(escortNear(w, t.id)).toBe(false);
  });
});
