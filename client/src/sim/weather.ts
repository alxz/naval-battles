// LS-3 (D110, docs/living-sea-plan-en.md section 4): weather. Cells of rain or squall (snow in the Christmas season in the north)
// drift down the wind like the fog banks. Inside a cell: the eyes reach less far, the powder is damp (slower reload); in a squall
// the wind blows harder and swings in gusts, and a ship under too much sail may split her canvas in a gust. A strong squall may
// raise a waterspout that wanders and mauls a ship it touches. Cells are born upwind of a captain so they drift onto him.
// Own seeded dice (`world.weather.rngState`). Pure: no Phaser. Numbers: data/weather.json.
import { STEPS_PER_SECOND } from './time';
import weatherJson from '../data/weather.json';
import { humanIds } from './captains';
import { BY_WATERSPOUT } from './causes';
import { damageHull } from './damage';
import { crewOf } from './condition';
import { DAMAGE, SHIP_CLASSES, WORLD } from './data';
import { PORTS } from './port';
import { boatGap } from './lifeboat';
import { nextRandom } from './random';
import type { ShipState, WeatherCell, WeatherState, Waterspout, WindNow, World } from './types';

export interface WeatherParams {
  everyTicks: number;
  maxCells: number;
  perHour: number;
  squallShare: number;
  lifeMinS: number;
  lifeMaxS: number;
  radiusMinM: number;
  radiusMaxM: number;
  edgeShare: number;
  bornUpwindMinM: number;
  bornUpwindMaxM: number;
  driftBaseMps: number;
  driftPerWindMps: number;
  rainVisibility: number;
  squallVisibility: number;
  snowVisibility: number;
  wetReload: number;
  squallWindAdd: number;
  gustDeg: number;
  gustPeriodS: number;
  splitEverySeconds: number;
  splitSailsAbove: number;
  splitChance: number;
  splitMin: number;
  splitMax: number;
  botSquallSails: number;
  spoutChance: number;
  spoutStrength: number;
  spoutRadiusM: number;
  spoutSpeedMin: number;
  spoutSpeedMax: number;
  spoutLifeMinS: number;
  spoutLifeMaxS: number;
  spoutSeeM: number;
  spoutSails: number;
  spoutHull: number;
  /** LS-8: the share of a spout's damage that reaches a ship in a port's safe water (0 = none: a harbour is shelter). */
  harbourShelter: number;
  spoutCrewMin: number;
  spoutCrewMax: number;
  spoutSpinDeg: number;
  spoutAvoidM: number;
  snowNorthOfY: number;
  /** LS-5b: the speed a ship keeps inside a cell (wet sails in rain, the gale in a squall, ice in snow), full in the core. */
  rainSpeed: number;
  squallSpeed: number;
  snowSpeed: number;
  /** Reload time x this in snow (ice on the guns, cold hands). */
  snowReload: number;
  /** Share of the rain and squall cells that are dropped when born in the north (they belong to the south there). */
  northRainSkip: number;
  /** More snow births (x) and more cells allowed (+) while the captain is in the north in the snow season. */
  snowBirthFactor: number;
  snowExtraCells: number;
}

export const WEATHER: WeatherParams = weatherJson;

/** Turn the weather on for a new world (`snow`: the Christmas season: cells in the north fall as snow). */
export function startWeather(world: World, seed: number, snow = false): void {
  world.weather = { cells: [], spouts: [], seq: 0, rngState: (seed ^ 0x1b873593) | 0, ...(snow ? { snow: true } : {}) };
}

function between(w: WeatherState, a: number, b: number): number {
  return a + nextRandom(w) * (b - a);
}

/** How deep this point lies in the cell: 1 inside the core, falling to 0 over the outer edge (edgeShare of the radius). */
export function cellDepth(cell: WeatherCell, x: number, y: number, p: WeatherParams = WEATHER): number {
  const d = Math.hypot(x - cell.x, y - cell.y);
  const edge = cell.radiusM * p.edgeShare;
  if (d >= cell.radiusM) return 0;
  if (d <= cell.radiusM - edge) return 1;
  return (cell.radiusM - d) / edge;
}

/** The deepest cell at this point (and how deep), or null. */
export function cellAt(world: World, x: number, y: number, p: WeatherParams = WEATHER): { cell: WeatherCell; depth: number } | null {
  let best: { cell: WeatherCell; depth: number } | null = null;
  for (const cell of world.weather?.cells ?? []) {
    const depth = cellDepth(cell, x, y, p);
    if (depth > 0 && (!best || depth > best.depth || (depth === best.depth && cell.kind === 'squall'))) best = { cell, depth };
  }
  return best;
}

/** How far eyes reach at this point (1 = clear): rain 0.7, squall 0.5, snow 0.4 inside, eased over the edge. */
export function weatherVisibility(world: World, x: number, y: number, p: WeatherParams = WEATHER): number {
  const at = cellAt(world, x, y, p);
  if (!at) return 1;
  const v = at.cell.kind === 'squall' ? p.squallVisibility : at.cell.kind === 'snow' ? p.snowVisibility : p.rainVisibility;
  return 1 - (1 - v) * at.depth;
}

/** The gust of a squall now, in radians (a smooth swing, the same for everybody in it): offset of the wind's direction. */
export function gustRad(cell: WeatherCell, tick: number, p: WeatherParams = WEATHER): number {
  const t = tick / STEPS_PER_SECOND / p.gustPeriodS;
  return ((p.gustDeg * Math.PI) / 180) * (0.7 * Math.sin(t * 2 * Math.PI + cell.id * 1.7) + 0.3 * Math.sin(t * 5.3 + cell.id));
}

/** The wind a ship feels here: in a squall harder and swinging in gusts; elsewhere the sea's wind. */
export function windAt(world: World, x: number, y: number, p: WeatherParams = WEATHER): WindNow {
  const at = cellAt(world, x, y, p);
  if (!at || at.cell.kind === 'rain') return world.wind;
  const k = at.depth * at.cell.strength;
  return { fromRad: world.wind.fromRad + gustRad(at.cell, world.tick, p) * k, strength: Math.min(1, world.wind.strength + p.squallWindAdd * k) };
}

/** Reload time x this for a ship here (damp powder in rain and squalls; in snow ice on the guns, LS-5b). */
export function reloadWeatherFactor(world: World, x: number, y: number, p: WeatherParams = WEATHER): number {
  const at = cellAt(world, x, y, p);
  if (!at) return 1;
  return 1 + ((at.cell.kind === 'snow' ? p.snowReload : p.wetReload) - 1) * at.depth;
}

/** LS-5b: the share of her speed a ship keeps here: wet sails in rain, a hard gale in a squall, floes and ice in snow (1 outside cells). */
export function weatherSpeedFactor(world: World, x: number, y: number, p: WeatherParams = WEATHER): number {
  const at = cellAt(world, x, y, p);
  if (!at) return 1;
  const keep = at.cell.kind === 'snow' ? p.snowSpeed : at.cell.kind === 'squall' ? p.squallSpeed : p.rainSpeed;
  return 1 - (1 - keep) * at.depth;
}

/** Is this ship in a squall (deep enough to feel the gusts)? Bots shorten sail there. */
export function inSquall(world: World, ship: { x: number; y: number }, p: WeatherParams = WEATHER): boolean {
  const at = cellAt(world, ship.x, ship.y, p);
  return !!at && at.cell.kind === 'squall' && at.depth > 0.3;
}

/** Who a new cell is born near: a living captain by lot, else (the arena) any ship afloat. */
function anchor(world: World, w: WeatherState): ShipState | undefined {
  const humans = humanIds(world).map((id) => world.ships.find((s) => s.id === id)).filter((s): s is ShipState => !!s && !s.sunk);
  const pool = humans.length > 0 ? humans : world.ships.filter((s) => !s.sunk);
  return pool.length > 0 ? pool[Math.floor(nextRandom(w) * pool.length)] : undefined;
}

/** A new cell upwind of `near` (so the wind brings it to him). */
export function makeCell(world: World, near: { x: number; y: number }, p: WeatherParams = WEATHER): WeatherCell {
  const w = world.weather!;
  w.seq += 1;
  const up = world.wind.fromRad + (nextRandom(w) - 0.5) * 1.2; // roughly where the wind comes from
  const d = between(w, p.bornUpwindMinM, p.bornUpwindMaxM);
  const x = Math.max(WORLD.minX, Math.min(WORLD.maxX, near.x + Math.cos(up) * d));
  const y = Math.max(WORLD.minY, Math.min(WORLD.maxY, near.y + Math.sin(up) * d));
  const squall = nextRandom(w) < p.squallShare;
  const snow = !!w.snow && y < p.snowNorthOfY;
  return {
    id: w.seq,
    kind: snow ? 'snow' : squall ? 'squall' : 'rain',
    x,
    y,
    radiusM: between(w, p.radiusMinM, p.radiusMaxM),
    strength: squall || snow ? between(w, 0.5, 1) : between(w, 0.3, 0.6),
    bornTick: world.tick,
    untilTick: world.tick + Math.round(between(w, p.lifeMinS, p.lifeMaxS) * STEPS_PER_SECOND),
    speed: between(w, 0.7, 1.3),
  };
}

/** LS-8 (your test 19 Dec): a ship in a port's safe water (the harbour) is sheltered from the weather: 1 outside, `harbourShelter` inside. */
export function shelterFactor(ship: ShipState, p: WeatherParams): number {
  return PORTS.some((port) => Math.hypot(port.x - ship.x, port.y - ship.y) <= DAMAGE.port.safeRange) ? p.harbourShelter : 1;
}

function hit(world: World, ship: ShipState, spout: Waterspout, p: WeatherParams): void {
  const params = SHIP_CLASSES[ship.shipClass];
  if (!params) return;
  const w = world.weather!;
  const sailsLost = Math.min(ship.sails ?? params.sailPoints, params.sailPoints * p.spoutSails);
  ship.sails = (ship.sails ?? params.sailPoints) - sailsLost;
  const hullLost = Math.min(ship.hull, params.hullPoints * p.spoutHull);
  const men = Math.min(crewOf(ship), Math.round(between(w, p.spoutCrewMin, p.spoutCrewMax)));
  ship.crew = crewOf(ship) - men;
  const spin = ((nextRandom(w) < 0.5 ? -1 : 1) * between(w, 0.5, 1) * p.spoutSpinDeg * Math.PI) / 180;
  ship.headingRad += spin;
  spout.touched.push(ship.id);
  world.events.push({ type: 'spoutHit', shipId: ship.id, spoutId: spout.id, sails: Math.round(sailsLost), hull: Math.round(hullLost), men });
  damageHull(world, ship, hullLost, BY_WATERSPOUT, PORTS, true); // AUD-1b: the one door for hull damage: at 0 she sinks (she used to sail on with no hull)
}

/**
 * Every step: spouts wander and touch ships. Once a second: cells drift and age, new cells are born, gusts may split
 * sails, strong squalls may raise a spout. Events: weatherBorn, weatherGone, sailsSplit, spoutBorn, spoutHit, spoutGone.
 */
export function stepWeather(world: World, dt: number, p: WeatherParams = WEATHER): void {
  const w = world.weather;
  if (!w) return;
  // spouts: every step
  for (let i = w.spouts.length - 1; i >= 0; i--) {
    const s = w.spouts[i]!;
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    if (world.tick >= s.untilTick) {
      w.spouts.splice(i, 1);
      world.events.push({ type: 'spoutGone', spoutId: s.id });
      continue;
    }
    for (const ship of world.ships) {
      if (ship.sunk || s.touched.includes(ship.id)) continue;
      if (Math.abs(ship.x - s.x) > 120 || Math.abs(ship.y - s.y) > 120) continue;
      if (boatGap(ship, s.x, s.y) <= s.radiusM && shelterFactor(ship, p) > 0) hit(world, ship, s, p);
    }
  }
  if (world.tick % p.everyTicks !== 0) return;
  const seconds = p.everyTicks / STEPS_PER_SECOND;
  // spouts change course a little
  for (const s of w.spouts) {
    const a = Math.atan2(s.vy, s.vx) + (nextRandom(w) - 0.5) * 0.6;
    const v = Math.hypot(s.vx, s.vy);
    s.vx = Math.cos(a) * v;
    s.vy = Math.sin(a) * v;
  }
  // cells drift and age
  const to = world.wind.fromRad + Math.PI;
  const drift = p.driftBaseMps + p.driftPerWindMps * world.wind.strength;
  for (let i = w.cells.length - 1; i >= 0; i--) {
    const c = w.cells[i]!;
    c.x += Math.cos(to) * drift * c.speed * seconds;
    c.y += Math.sin(to) * drift * c.speed * seconds;
    if (world.tick >= c.untilTick) {
      w.cells.splice(i, 1);
      world.events.push({ type: 'weatherGone', cellId: c.id, kind: c.kind });
    }
  }
  // gusts split sails of ships under too much canvas in a squall
  if (world.tick % Math.round(p.splitEverySeconds * STEPS_PER_SECOND) === 0) {
    for (const ship of world.ships) {
      if (ship.sunk || ship.sailLevel <= p.splitSailsAbove || !inSquall(world, ship, p)) continue;
      const params = SHIP_CLASSES[ship.shipClass];
      if (!params || nextRandom(w) >= p.splitChance) continue;
      const lost = Math.min(ship.sails ?? params.sailPoints, params.sailPoints * between(w, p.splitMin, p.splitMax));
      ship.sails = (ship.sails ?? params.sailPoints) - lost;
      world.events.push({ type: 'sailsSplit', shipId: ship.id, sails: Math.round(lost) });
    }
  }
  // births
  const probe = anchor(world, w);
  const northSnow = !!w.snow && !!probe && probe.y < p.snowNorthOfY + 2500; // LS-5b: the captain is in the snow country in the snow season
  if (w.cells.length < p.maxCells + (northSnow ? p.snowExtraCells : 0) && nextRandom(w) < ((p.perHour * (northSnow ? p.snowBirthFactor : 1)) / 3600) * seconds) {
    const near = probe;
    if (near) {
      const c = makeCell(world, near, p);
      // LS-5b: rain and squalls belong to the south; in the north (out of the snow) most of them are never born
      if (c.kind !== 'snow' && c.y < p.snowNorthOfY && nextRandom(w) < p.northRainSkip) return;
      w.cells.push(c);
      world.events.push({ type: 'weatherBorn', cellId: c.id, kind: c.kind, x: Math.round(c.x), y: Math.round(c.y), radiusM: Math.round(c.radiusM) });
      if (c.kind === 'squall' && c.strength >= p.spoutStrength && nextRandom(w) < p.spoutChance) {
        const a = nextRandom(w) * Math.PI * 2;
        const v = between(w, p.spoutSpeedMin, p.spoutSpeedMax);
        w.seq += 1;
        const s: Waterspout = { id: w.seq, x: c.x, y: c.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, radiusM: p.spoutRadiusM, untilTick: world.tick + Math.round(between(w, p.spoutLifeMinS, p.spoutLifeMaxS) * STEPS_PER_SECOND), touched: [] };
        w.spouts.push(s);
        world.events.push({ type: 'spoutBorn', spoutId: s.id, x: Math.round(s.x), y: Math.round(s.y) });
      }
    }
  }
}

/** A waterspout this ship can see (they are tall: spoutSeeM in clear air) within `within` metres, the nearest; null if none. */
export function spoutNear(world: World, ship: { x: number; y: number }, within: number): Waterspout | null {
  let best: Waterspout | null = null;
  let bestD = within;
  for (const s of world.weather?.spouts ?? []) {
    const d = Math.hypot(s.x - ship.x, s.y - ship.y);
    if (d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}
