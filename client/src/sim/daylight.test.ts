// LS-2 (D110): night and day: the clock, the light, the sight at night, lanterns, lit places, bots' lanterns.
import { describe, expect, it } from 'vitest';
import { DAYLIGHT, dayClockS, lanternLevel, lightAt, lightNow, litPlace, phaseAt, phaseChange, revealFactor, startDaylight, visibilityAt, visibilityForLight } from './daylight';
import { botWantsLanterns } from './lanterns';
import { applyCommand } from './commands';
import { stepPerception } from './perception';
import { PORTS } from './port';
import { createWorld } from './world';
import type { BotState, World } from './types';

const D = DAYLIGHT.dayLengthS;
const NIGHT_S = D * 0.8; // deep in the night
const NOON_S = D * 0.3;

function atClock(w: World, clockS: number): void {
  w.daylight = { startS: 0 };
  w.tick = Math.round(clockS * 30);
}

describe('LS-2: night and day', () => {
  it('the parts of the day and the light', () => {
    expect(phaseAt(D * 0.05)).toBe('morning');
    expect(phaseAt(NOON_S)).toBe('day');
    expect(phaseAt(D * 0.6)).toBe('evening');
    expect(phaseAt(NIGHT_S)).toBe('night');
    expect(lightAt(NOON_S)).toBe(1);
    expect(lightAt(NIGHT_S)).toBe(DAYLIGHT.nightLight);
    const dusk = lightAt(D * 0.6);
    expect(dusk).toBeGreaterThan(DAYLIGHT.nightLight);
    expect(dusk).toBeLessThan(1);
    // the light never jumps: one second apart it changes little
    for (let t = 0; t < D; t += 1) expect(Math.abs(lightAt(t + 1) - lightAt(t))).toBeLessThan(0.05);
  });

  it('a world without daylight is always day; a new world starts in the morning or by day, by its seed', () => {
    const w = createWorld(3);
    expect(lightNow(w)).toBe(1);
    for (const seed of [1, 2, 3, 99, 5150, 777]) {
      startDaylight(w, seed);
      w.tick = 0;
      expect(['morning', 'day']).toContain(phaseAt(dayClockS(w)));
    }
    const a = createWorld(1);
    const b = createWorld(1);
    startDaylight(a, 42);
    startDaylight(b, 42);
    expect(a.daylight).toEqual(b.daylight);
  });

  it('the sight at night is nightVisibility of the day, except in a lit place', () => {
    expect(visibilityForLight(1)).toBe(1);
    expect(visibilityForLight(DAYLIGHT.nightLight)).toBeCloseTo(DAYLIGHT.nightVisibility);
    const port = PORTS[0]!;
    expect(litPlace(port.x, port.y)).toBe(true);
    expect(visibilityAt(DAYLIGHT.nightLight, port.x, port.y)).toBe(DAYLIGHT.litPlaceVisibility);
    expect(revealFactor(1)).toBe(1);
    expect(revealFactor(DAYLIGHT.nightLight)).toBeCloseTo(DAYLIGHT.nightRevealFactor);
  });

  it('lanterns: a light far off, a lit deck nearer, nothing by day, less in fog', () => {
    const n = DAYLIGHT.nightLight;
    expect(lanternLevel(1000, n, 1)).toBe(1);
    expect(lanternLevel(400, n, 1)).toBe(2);
    expect(lanternLevel(1700, n, 1)).toBe(0); // LS-3b: the range grew to 1500 m
    expect(lanternLevel(400, 1, 1)).toBe(0);
    expect(lanternLevel(1000, n, 0.35)).toBe(0); // fog swallows the light
  });

  it('a dark ship slips past at 600 m by night, a lit one is seen; by day both are seen', () => {
    const run = (clockS: number, lit: boolean): number => {
      const w = createWorld(11);
      for (const s of w.ships.slice(2)) s.sunk = true;
      const [a, b] = w.ships as [typeof w.ships[0], typeof w.ships[0]];
      Object.assign(a, { x: 0, y: 0 });
      Object.assign(b, { x: 600, y: 0, lanterns: lit });
      delete w.fog;
      atClock(w, clockS);
      w.tick -= w.tick % 10; // a perception tick
      w.events = [];
      stepPerception(w, []);
      return w.sight?.find((s) => s.shipId === a.id)?.contacts.find((c) => c.id === b.id)?.levelNow ?? 0;
    };
    expect(run(NIGHT_S, false)).toBe(0);
    expect(run(NIGHT_S, true)).toBeGreaterThanOrEqual(1);
    expect(run(NOON_S, false)).toBeGreaterThanOrEqual(2);
  });

  it('the lanterns command, and its event', () => {
    const w = createWorld(1);
    w.events = [];
    const me = w.ships[0]!;
    applyCommand(w, { type: 'setLanterns', shipId: me.id, on: false });
    expect(me.lanterns).toBe(false);
    expect(w.events.some((e) => e.type === 'lanterns' && !e.on)).toBe(true);
    w.events = [];
    applyCommand(w, { type: 'setLanterns', shipId: me.id, on: false });
    expect(w.events).toHaveLength(0); // no change, no event
  });

  it('night falls and dawn breaks once each in a day', () => {
    const w = createWorld(1);
    w.daylight = { startS: 0 };
    const seen: string[] = [];
    for (w.tick = 1; w.tick < D * 30; w.tick += 1) {
      const p = phaseChange(w);
      if (p) seen.push(p);
    }
    expect(seen).toEqual(['day', 'evening', 'night']);
  });

  it('bots: lit by day; at night traders and navy keep them lit, runners and most pirates go dark', () => {
    const w = createWorld(1, 3);
    const ship = w.ships[1]!;
    const bot = { shipId: ship.id, mode: 'idle' } as unknown as BotState;
    atClock(w, NOON_S);
    expect(botWantsLanterns(w, bot, ship)).toBe(true);
    atClock(w, NIGHT_S);
    ship.nation = 'spain';
    bot.mode = 'idle';
    expect(botWantsLanterns(w, bot, ship)).toBe(true);
    bot.mode = 'flee';
    expect(botWantsLanterns(w, bot, ship)).toBe(false);
    // SO-1: dark costs speed, so a runner in plain view keeps them lit; out of sight she puts them out
    bot.enemyId = w.ships[0]!.id;
    // AUD-1b: he judges by his own lookout: he sees her 150 m away, so she sees him
    w.sight = [{ shipId: ship.id, contacts: [{ id: bot.enemyId, level: 2, levelNow: 2, visible: true, x: ship.x + 150, y: ship.y, seenTick: 0, firstTick: 0 }] }] as unknown as NonNullable<typeof w.sight>;
    expect(botWantsLanterns(w, bot, ship)).toBe(true);
    w.sight[0]!.contacts[0]!.x = ship.x + 5000; // a light far away: she cannot make him out
    expect(botWantsLanterns(w, bot, ship)).toBe(false);
    w.sight[0]!.contacts[0]!.x = ship.x + 150;
    w.sight[0]!.contacts[0]!.visible = false;
    expect(botWantsLanterns(w, bot, ship)).toBe(false);
    // what only the OTHER ship knows does not reach him
    w.sight.push({ shipId: bot.enemyId, contacts: [{ id: ship.id, level: 2, levelNow: 2, visible: true, x: 0, y: 0, seenTick: 0, firstTick: 0 }] } as unknown as (typeof w.sight)[number]);
    expect(botWantsLanterns(w, bot, ship)).toBe(false);
    bot.mode = 'chase';
    ship.nation = 'pirates';
    let dark = 0;
    for (let id = 1; id <= 100; id++) if (!botWantsLanterns(w, bot, { ...ship, id })) dark++;
    expect(dark).toBeGreaterThan(50);
    expect(dark).toBeLessThan(90);
  });
});
