// FUN-2 (docs/rep-myths-plan 3.2): St Elmo's fire. In the heart of a squall blue fire may sit on a ship's mastheads. It is a sign, and it burns nobody.
//   - two lights: the storm goes away within a minute, and the gunners are cheerful for some minutes (a captain's ship);
//   - one light: lightning in 30 seconds. With the sails furled, or out of the squall by then, it strikes the water; else her mast or a fire.
// One roll of its own dice for each ship and squall. The bots know the sign too and furl their sails for the last seconds (sim/bot.ts).
// Pure: no Phaser, no Math.random.
import mythsJson from '../data/myths.json';
import { cheerCrew } from './aboard';
import { humanIds } from './captains';
import { nextRandom } from './random';
import type { ElmoFire, ElmoState, ShipState, World } from './types';
import { WEATHER, cellAt, shelterFactor } from './weather';
import { wound } from './wounds';

export const ELMO = mythsJson.elmo;
const TPS = 30;

export function elmoOf(world: World): ElmoState {
  return (world.elmo ??= { rngState: (world.rngState ^ 0x6c078965) | 0, fires: [], asked: {}, nextTick: {} });
}

/** The fire on this ship's masts now. */
export const fireOn = (world: Pick<World, 'elmo'>, shipId: number): ElmoFire | undefined => world.elmo?.fires.find((f) => f.shipId === shipId);

/** Seconds until the lightning strikes this ship (whole seconds, rounded up); null: no such sign on her. */
export function strikeIn(world: Pick<World, 'elmo' | 'tick'>, shipId: number): number | null {
  const f = fireOn(world, shipId);
  return f?.lights === 1 ? Math.max(0, Math.ceil((f.dueTick - world.tick) / TPS)) : null;
}

/** Are her sails furled well enough? */
export const furled = (ship: Pick<ShipState, 'sailLevel'>): boolean => ship.sailLevel <= ELMO.furledBelow;

/** A bot under one light furls her sails for the last seconds. */
export function botFurls(world: Pick<World, 'elmo' | 'tick'>, shipId: number): boolean {
  const left = strikeIn(world, shipId);
  return left !== null && left <= ELMO.botFurlSeconds;
}

function strike(world: World, st: ElmoState, ship: ShipState): void {
  const at = cellAt(world, ship.x, ship.y);
  const where = { shipId: ship.id, x: Math.round(ship.x), y: Math.round(ship.y) };
  if (!at || at.cell.kind !== 'squall' || shelterFactor(ship, WEATHER) <= 0) return void world.events.push({ type: 'lightning', ...where, hit: 'gone' });
  if (furled(ship)) return void world.events.push({ type: 'lightning', ...where, hit: 'sea' });
  const kind = nextRandom(st) < ELMO.fireShare ? 'fire' : 'mast';
  wound(world, ship, kind, ship.woundedBy ?? ship.id);
  world.events.push({ type: 'lightning', ...where, hit: kind });
}

/** Every step. */
export function stepElmo(world: World): void {
  const w = world.weather;
  if (!w) return;
  if (world.elmo && world.elmo.fires.length > 0) {
    const st = world.elmo;
    const due = st.fires.filter((f) => world.tick >= f.dueTick);
    st.fires = st.fires.filter((f) => world.tick < f.dueTick && world.ships.some((s) => s.id === f.shipId && !s.sunk));
    for (const f of due) {
      const ship = world.ships.find((s) => s.id === f.shipId && !s.sunk);
      if (ship && f.lights === 1) strike(world, st, ship);
    }
  }
  if (world.tick % ELMO.everyTicks !== 0 || !w.cells.some((c) => c.kind === 'squall')) return;
  const st = elmoOf(world);
  const mine = humanIds(world);
  for (const ship of world.ships) {
    if (ship.sunk || ship.struck || ship.abandoned || (st.nextTick[ship.id] ?? 0) > world.tick) continue;
    const at = cellAt(world, ship.x, ship.y);
    if (!at || at.cell.kind !== 'squall' || at.depth < ELMO.depth || st.asked[ship.id] === at.cell.id || shelterFactor(ship, WEATHER) <= 0) continue;
    st.asked[ship.id] = at.cell.id;
    const captain = mine.includes(ship.id);
    if (nextRandom(st) >= (captain ? ELMO.chance : ELMO.chanceBots)) continue;
    const lights = nextRandom(st) < ELMO.twoShare ? 2 : 1;
    st.nextTick[ship.id] = world.tick + ELMO.gapSeconds * TPS;
    st.fires.push({ shipId: ship.id, lights, bornTick: world.tick, dueTick: world.tick + (lights === 2 ? ELMO.twoSeconds : ELMO.oneSeconds) * TPS });
    world.events.push({ type: 'elmo', shipId: ship.id, lights });
    if (lights === 1) continue;
    at.cell.untilTick = Math.min(at.cell.untilTick, world.tick + ELMO.stormLeavesSeconds * TPS);
    if (captain && !world.arena) cheerCrew(world, ship, ELMO.cheerSeconds);
  }
}
