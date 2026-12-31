import { startManoeuvre } from '../manoeuvre';
import { newLife } from '../career';
import { boardMate } from '../changeShip';
import { callForHelp } from '../friends';
import { callBoats } from '../towFree';
import { normalizeAngle } from '../angles';
import { refitShip, rollCargo } from '../condition';
import { leaveBehind } from '../leaveBehind';
import { nextRandom } from '../random';
import { AUTOPILOT, ISLANDS, SHIP_CLASSES, WORLD, BOTS } from '../data';
import { clamp } from '../math';
import { cleanOrders } from '../orders';
import { nearestOpenWater } from '../spawn';
import type { CommandHandlers } from './handlers';

/** The helm, the sails, the route, and the ship herself: placed, lightened, a new one. */
export const helmCommands = {
  setRudder: (world, ship, command) => {
    ship.rudder = clamp(command.value, -1, 1);
    if (!command.auto && world.routes) world.routes = world.routes.filter((r) => r.shipId !== ship.id); // D73: your hand on the helm ends the autopilot
  },
  setRoute: (world, ship, command) => {
    const points = command.points.slice(-AUTOPILOT.maxPoints).map((pt) => ({ x: pt.x, y: pt.y }));
    // M4g: the helmsman keeps what he knows (your chart, and what his lookout saw on the old route).
    const old = world.routes?.find((r) => r.shipId === ship.id);
    const known = [...new Set([...(old?.known ?? []), ...(command.known ?? [])])];
    world.routes = (world.routes ?? []).filter((r) => r.shipId !== ship.id);
    if (points.length > 0) world.routes.push({ shipId: ship.id, points, tack: 0, tackSeconds: 0, known });
  },
  setOrders: (world, ship, command) => {
    world.orders = [...(world.orders ?? []).filter((o) => o.shipId !== ship.id), { shipId: ship.id, ...cleanOrders(command.orders) }]; // SO-1
  },
  setCourse: (world, ship, command) => {
    // HC-1 (your idea 20 Dec): a click on the sea sets a course; it replaces a route, keeps what the helmsman knew, leaves the sails to you
    if (!Number.isFinite(command.headingRad)) return;
    const old = world.routes?.find((r) => r.shipId === ship.id);
    world.routes = (world.routes ?? []).filter((r) => r.shipId !== ship.id);
    world.routes.push({ shipId: ship.id, points: [], tack: 0, tackSeconds: 0, handSails: true, course: normalizeAngle(command.headingRad), known: old?.known ?? [] });
  },
  manoeuvre: (world, ship, command) => startManoeuvre(world, ship, command.order, command.targetId),
  clearRoute: (world, ship) => {
    if (world.routes) world.routes = world.routes.filter((r) => r.shipId !== ship.id);
  },
  setLanterns: (world, ship, command) => {
    if ((ship.lanterns !== false) !== command.on) {
      ship.lanterns = command.on;
      world.events.push({ type: 'lanterns', shipId: ship.id, on: command.on });
    }
  },
  setSails: (world, ship, command) => {
    ship.sailLevel = clamp(command.value, 0, 1);
    if (!command.auto) for (const r of world.routes ?? []) if (r.shipId === ship.id) r.handSails = true;
  },
  placeShip: (world, ship, command) => {
    // Never on land: if the asked place is land (or the reef), the nearest open water is used;
    // if there is none within 800 m the command is ignored and the ship stays where it is.
    const kind = command.shipClass !== undefined && SHIP_CLASSES[command.shipClass] ? command.shipClass : ship.shipClass;
    const params = SHIP_CLASSES[kind];
    const spot = params ? nearestOpenWater(command.x, command.y, params, ISLANDS, WORLD) : { x: command.x, y: command.y };
    if (!spot) return;
    leaveBehind(world, ship);
    ship.x = spot.x;
    ship.y = spot.y;
    ship.headingRad = command.headingRad;
    ship.speed = 0;
    ship.aground = false;
    if (command.shipClass !== undefined && SHIP_CLASSES[command.shipClass]) {
      ship.shipClass = command.shipClass;
    }
    // A placed ship starts fresh: full hull, afloat (the test target comes back this way).
    ship.hull = SHIP_CLASSES[ship.shipClass]?.hullPoints ?? ship.hull;
    ship.sunk = false;
    refitShip(ship);
    // A trader (M3 step 7b) comes with a load in its hold.
    const load = SHIP_CLASSES[ship.shipClass]?.cargoMax !== undefined ? rollCargo(SHIP_CLASSES[ship.shipClass]!, nextRandom(world)) : undefined;
    if (load !== undefined) ship.cargo = load;
  },
  jettison: (world, ship) => {
    // M3 step 7b: a trader throws its cargo over the side to run faster (the hold is empty afterwards).
    if ((ship.cargo ?? 0) > 0) {
      // M4-3: a part of what is left goes over the side each time (all of it when little is left), in barrels and crates you can see.
      const now = ship.cargo ?? 0;
      const thrown = now <= BOTS.jettisonMinCargo * 2 ? now : now * BOTS.jettisonShare;
      ship.cargo = Math.max(0, now - thrown);
      world.events.push({ type: 'jettison', shipId: ship.id, cargo: thrown, left: ship.cargo, x: ship.x, y: ship.y });
    }
  },
  /** 13c: friends you see come to your fight */
  callHelp: (world, ship) => world.events.push(callForHelp(world, ship)),
  /** AG-1 */
  callBoats: (world, ship) => callBoats(world, ship),
  newLife: (world, ship, command) => command.aboard === undefined ? newLife(world, ship, command.headingRad) : boardMate(world, ship, command.aboard),
} satisfies Partial<CommandHandlers>;
