// LS-3 (D110): weather: cells, sight, gusts, damp powder, split sails, waterspouts, snow, bots' seamanship.
import { describe, expect, it } from 'vitest';
import { weatherSpeedFactor, WEATHER, cellDepth, gustRad, inSquall, makeCell, reloadWeatherFactor, spoutNear, startWeather, stepWeather, weatherVisibility, windAt } from './weather';
import { weatherSeamanship } from './bot';
import { SHIP_CLASSES } from './data';
import { createWorld } from './world';
import { PORTS } from './port';
import type { WeatherCell, World } from './types';

function world(): World {
  const w = createWorld(9);
  startWeather(w, 9);
  w.events = [];
  return w;
}

function cell(over: Partial<WeatherCell> = {}): WeatherCell {
  return { id: 1, kind: 'squall', x: 0, y: 0, radiusM: 500, strength: 1, bornTick: 0, untilTick: 99999, speed: 1, ...over };
}

describe('LS-3: weather', () => {
  it('a cell: full inside the core, easing over the edge, nothing outside', () => {
    const c = cell();
    expect(cellDepth(c, 0, 0)).toBe(1);
    expect(cellDepth(c, 0, 500 - WEATHER.edgeShare * 500 / 2)).toBeCloseTo(0.5);
    expect(cellDepth(c, 0, 600)).toBe(0);
  });

  it('sight: rain 0.7, squall 0.5, snow 0.4; clear outside', () => {
    const w = world();
    w.weather!.cells = [cell({ kind: 'rain' })];
    expect(weatherVisibility(w, 0, 0)).toBeCloseTo(WEATHER.rainVisibility);
    w.weather!.cells = [cell({ kind: 'squall' })];
    expect(weatherVisibility(w, 0, 0)).toBeCloseTo(WEATHER.squallVisibility);
    w.weather!.cells = [cell({ kind: 'snow' })];
    expect(weatherVisibility(w, 0, 0)).toBeCloseTo(WEATHER.snowVisibility);
    expect(weatherVisibility(w, 2000, 0)).toBe(1);
  });

  it('a squall: harder wind that swings in gusts; rain does not change the wind', () => {
    const w = world();
    w.wind.strength = 0.5;
    w.weather!.cells = [cell()];
    expect(windAt(w, 0, 0).strength).toBeCloseTo(0.5 + WEATHER.squallWindAdd);
    let swing = 0;
    for (let t = 0; t < 30 * 30; t += 30) swing = Math.max(swing, Math.abs(gustRad(w.weather!.cells[0]!, t)));
    expect(swing).toBeGreaterThan(0.2);
    expect(swing).toBeLessThanOrEqual((WEATHER.gustDeg * Math.PI) / 180 + 1e-9);
    w.weather!.cells = [cell({ kind: 'rain' })];
    expect(windAt(w, 0, 0)).toBe(w.wind);
  });

  it('damp powder: slower reload in rain and squalls, not in snow', () => {
    const w = world();
    w.weather!.cells = [cell({ kind: 'rain' })];
    expect(reloadWeatherFactor(w, 0, 0)).toBeCloseTo(WEATHER.wetReload);
    w.weather!.cells = [cell({ kind: 'snow' })];
    expect(reloadWeatherFactor(w, 0, 0)).toBeCloseTo(WEATHER.snowReload, 5); // LS-5b: ice on the guns
  });

  it('a gust splits the sails of a ship under too much canvas in a squall (and only then)', () => {
    const w = world();
    const me = w.ships[0]!;
    Object.assign(me, { x: 0, y: 0, sailLevel: 1 });
    w.weather!.cells = [cell()];
    const full = SHIP_CLASSES[me.shipClass]!.sailPoints;
    let splits = 0;
    for (let i = 1; i <= 40; i++) {
      w.tick = i * WEATHER.splitEverySeconds * 30;
      w.events = [];
      stepWeather(w, 1 / 30);
      splits += w.events.filter((e) => e.type === 'sailsSplit').length;
    }
    expect(splits).toBeGreaterThan(3);
    expect(me.sails!).toBeLessThan(full);
    // under shortened sail: no split
    const before = me.sails!;
    me.sailLevel = 0.6;
    for (let i = 41; i <= 80; i++) {
      w.tick = i * WEATHER.splitEverySeconds * 30;
      stepWeather(w, 1 / 30);
    }
    expect(me.sails).toBe(before);
  });

  it('LS-8: a ship in a port harbour is sheltered from a waterspout', () => {
    const w = world();
    const me = w.ships[0]!;
    const port = PORTS[0]!;
    Object.assign(me, { x: port.x, y: port.y });
    const hull = me.hull;
    w.weather!.spouts = [{ id: 7, x: port.x + 5, y: port.y, vx: 0, vy: 0, radiusM: 25, untilTick: 99999, touched: [] }];
    stepWeather(w, 1 / 30);
    expect(me.hull).toBe(hull);
    expect(w.events.some((e) => e.type === 'spoutHit')).toBe(false);
    Object.assign(me, { x: port.x + 5000, y: port.y });
    w.weather!.spouts = [{ id: 8, x: me.x + 5, y: me.y, vx: 0, vy: 0, radiusM: 25, untilTick: 99999, touched: [] }];
    stepWeather(w, 1 / 30);
    expect(me.hull).toBeLessThan(hull);
  });

  it('a waterspout mauls a ship it touches, once', () => {
    const w = world();
    const me = w.ships[0]!;
    Object.assign(me, { x: 0, y: 0 });
    const hull = me.hull;
    w.weather!.spouts = [{ id: 7, x: 5, y: 0, vx: 0, vy: 0, radiusM: 25, untilTick: 99999, touched: [] }];
    stepWeather(w, 1 / 30);
    expect(me.hull).toBeLessThan(hull);
    expect(w.events.some((e) => e.type === 'spoutHit' && e.shipId === me.id)).toBe(true);
    const after = me.hull;
    w.events = [];
    stepWeather(w, 1 / 30);
    expect(me.hull).toBe(after);
    expect(spoutNear(w, me, 100)?.id).toBe(7);
  });

  it('new cells are born upwind of a captain; snow only in the season and in the north', () => {
    const w = world();
    const me = w.ships[0]!;
    const c = makeCell(w, me);
    const toCell = Math.atan2(c.y - me.y, c.x - me.x);
    const off = Math.atan2(Math.sin(toCell - w.wind.fromRad), Math.cos(toCell - w.wind.fromRad));
    expect(Math.abs(off)).toBeLessThan(0.65);
    const north = createWorld(9);
    startWeather(north, 9, true);
    const snowy = makeCell(north, { x: 0, y: WEATHER.snowNorthOfY - 3000 });
    if (snowy.y < WEATHER.snowNorthOfY) expect(snowy.kind).toBe('snow');
    const south = makeCell(north, { x: 0, y: 9000 });
    expect(south.kind).not.toBe('snow');
  });

  it('cells drift down the wind and blow over', () => {
    const w = world();
    w.wind.fromRad = 0; // from the east: blows west
    w.weather!.cells = [cell({ untilTick: 60 })];
    w.tick = 30;
    stepWeather(w, 1 / 30);
    expect(w.weather!.cells[0]!.x).toBeLessThan(0);
    w.tick = 60;
    stepWeather(w, 1 / 30);
    expect(w.weather!.cells).toHaveLength(0);
  });

  it('bots: shorten sail in a squall, steer away from a waterspout ahead', () => {
    const w = world();
    const bot = w.ships[1]!;
    Object.assign(bot, { x: 0, y: 0, headingRad: 0 });
    w.weather!.cells = [cell()];
    expect(inSquall(w, bot)).toBe(true);
    const [sails] = weatherSeamanship(w, [{ type: 'setSails', shipId: bot.id, value: 1 }]);
    expect(sails).toEqual({ type: 'setSails', shipId: bot.id, value: WEATHER.botSquallSails });
    w.weather!.cells = [];
    w.weather!.spouts = [{ id: 3, x: 100, y: 20, vx: 0, vy: 0, radiusM: 25, untilTick: 99999, touched: [] }]; // ahead, a little to starboard
    const [rudder] = weatherSeamanship(w, [{ type: 'setRudder', shipId: bot.id, value: 1 }]);
    expect(rudder).toEqual({ type: 'setRudder', shipId: bot.id, value: -1 });
  });
});

describe('LS-5b weather: speed, ice, south rain', () => {
  const mk = (kind: 'rain' | 'squall' | 'snow') => {
    const w = world();
    w.weather!.cells = [cell({ kind, radiusM: 1000 })];
    return w;
  };
  it('a ship keeps less speed in rain, a squall and above all snow; none outside', () => {
    expect(weatherSpeedFactor(mk('rain'), 0, 0)).toBeCloseTo(WEATHER.rainSpeed, 5);
    expect(weatherSpeedFactor(mk('squall'), 0, 0)).toBeCloseTo(WEATHER.squallSpeed, 5);
    expect(weatherSpeedFactor(mk('snow'), 0, 0)).toBeCloseTo(WEATHER.snowSpeed, 5);
    expect(weatherSpeedFactor(mk('snow'), 5000, 0)).toBe(1);
    expect(WEATHER.snowSpeed).toBeLessThan(WEATHER.rainSpeed);
  });
  it('guns reload slower in snow too', () => {
    expect(reloadWeatherFactor(mk('snow'), 0, 0)).toBeCloseTo(WEATHER.snowReload, 5);
    expect(reloadWeatherFactor(mk('rain'), 0, 0)).toBeCloseTo(WEATHER.wetReload, 5);
  });
});
