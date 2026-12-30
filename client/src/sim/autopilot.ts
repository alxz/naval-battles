// D73: the player's route and the autopilot. The helmsman steers the ship through the route's points, one after
// another, with the rudder; the sails he sets once (full), and leaves them to you as soon as you touch them. When a leg lies in the no-go zone, at any moment
// (the wind shifts), it beats toward the point in tacks like a bot (steerWithTacks). It acts through commands (setRudder with auto: true), like a bot.
// M4g (D106): he goes round the land he knows (sim/helm.ts), turns to the other tack before a shore, and gives the helm
// back when he finds no way or runs aground (F13: an enemy warship in sight only slows him).
import { BOTS, AUTOPILOT, ISLANDS, SHIP_CLASSES } from './data';
import { helmStep } from './helm';
import { clearHeading } from './clearance';
import { stepManoeuvre } from './manoeuvre';
import { circlesFor, orderStep } from './orders';
import { lineIsOpen } from './path';
import { avoidLand, rudderFor, shoreGuard, fightHeading, windwardCourse } from './bot';
import { lureOf } from './sirens';
import { sailsTogether } from './squad';
import { STEP_SECONDS } from './time';
import type { AutopilotParams, AutoRoute, BotParams, Command, Island, World } from './types';

/** The route of this ship, if it has one. */
export function routeOf(world: World, shipId: number): AutoRoute | undefined {
  return world.routes?.find((r) => r.shipId === shipId);
}

/** Beating against the wind toward the next point right now (the HUD shows HEADWIND - TACKING). */
export function routeTacking(route: AutoRoute | undefined): boolean {
  return !!route && route.tack !== 0;
}

/** A route with one more point at the end: a fifth point wipes the oldest (D73). Pure, for the screen. */
export function withPoint(points: readonly { x: number; y: number }[], pt: { x: number; y: number }, p: AutopilotParams = AUTOPILOT): { x: number; y: number }[] {
  return [...points, { x: pt.x, y: pt.y }].slice(-p.maxPoints);
}

/** The helmsman's rudder commands for every ship with a route, every thinkEveryTicks steps. */
export function thinkAutopilot(world: World, p: AutopilotParams = AUTOPILOT, bp: BotParams = BOTS, islands: readonly Island[] = ISLANDS): Command[] {
  if (!world.routes || world.routes.length === 0) return [];
  if (world.tick % p.thinkEveryTicks !== 0) return [];
  const thinkSeconds = p.thinkEveryTicks * STEP_SECONDS;
  const commands: Command[] = [];
  const keep: AutoRoute[] = [];
  for (const route of world.routes) {
    const ship = world.ships.find((s) => s.id === route.shipId);
    const params = ship ? SHIP_CLASSES[ship.shipClass] : undefined;
    if (!ship || !params || ship.sunk) continue; // a sunk ship loses its route
    // Points reached are crossed off (a point within arriveM).
    while (route.points.length > 0 && Math.hypot(route.points[0]!.x - ship.x, route.points[0]!.y - ship.y) <= p.arriveM) {
      route.points.shift();
      route.tack = 0;
      route.tackSeconds = 0;
      world.events.push({ type: 'routePoint', shipId: ship.id, left: route.points.length });
    }
    // HC-1: a course by a click: hold the heading, beat to windward along it when it lies in the wind's eye; aground ends it
    // ST-3: a manoeuvre against one enemy goes before everything else; when it ends, the route goes on
    // FUN-2: the sirens sing: he steers for their rock and hears nobody
    const lure = world.sirens?.now ? lureOf(world, ship) : null;
    if (lure !== null) {
      commands.push({ type: 'setRudder', shipId: ship.id, value: ship.aground ? 0 : rudderFor(ship, params, lure, world.wind, bp), auto: true });
      keep.push(route);
      continue;
    }
    const ended = route.man !== undefined;
    const man = route.man ? stepManoeuvre(world, route, ship, islands, thinkSeconds) : null;
    if (!man && route.course !== undefined) {
      if (ship.aground) {
        world.events.push({ type: 'helm', shipId: ship.id, what: 'aground' });
        commands.push({ type: 'setRudder', shipId: ship.id, value: 0, auto: true });
        continue;
      }
      route.tackSeconds += thinkSeconds;
      const course = windwardCourse(route.course, ship, params, world, route, bp);
      const heading = clearHeading(world, ship, params, course, islands, route, undefined, p.clear)?.headingRad ?? course; // NAV-1: not into a ship
      commands.push({ type: 'setRudder', shipId: ship.id, value: rudderFor(ship, params, heading, world.wind, bp, true), auto: true }); // (NAV-2: true = he never wears: her bow may go through the wind)
      keep.push(route);
      continue;
    }
    const next = route.points[0];
    if (ended && !man && !next) {
      commands.push({ type: 'setRudder', shipId: ship.id, value: 0, auto: true }); // ST-3: the helm is yours again, under the sails she has
      continue;
    }
    if (!next && !man) {
      // QB-1 (your wish 21 Dec): the last point of a route: the ship stops there (the rudder amidships, the sails furled); the sails are yours again after
      commands.push({ type: 'setRudder', shipId: ship.id, value: 0, auto: true });
      if (ship.sailLevel > 0.01) commands.push({ type: 'setSails', shipId: ship.id, value: 0, auto: true });
      continue;
    }
    route.tackSeconds += thinkSeconds;
    // SO-1: your standing orders: who is there, and what he does about her.
    const order = man ?? orderStep(world, route, ship, islands, thinkSeconds);
    if (order.callFriends) commands.push({ type: 'callHelp', shipId: ship.id });
    if (order.act !== 'route') {
      let level = order.act === 'stop' ? 0 : order.act === 'attack' ? order.sails : p.sails; // (ST-3: a manoeuvre comes as an attack without shots, or as an evasion)
      let rudder = 0;
      if (order.act === 'attack' && order.fire) commands.push(order.fire);
      if (order.act === 'evade' || order.act === 'attack') {
        const beat = route.man ?? route.meet ?? route; // her own tacks: those of the route wait
        beat.tackSeconds += thinkSeconds;
        const foe = world.ships.find((s) => s.id === (route.man?.targetId ?? route.meet?.id));
        const reach = order.act === 'evade' || !foe ? 0 : Math.hypot(foe.x - ship.x, foe.y - ship.y); // (a heading to get away on is exact, too)
        let away = fightHeading(order.headingRad, reach, ship, params, world, beat, bp);
        away = avoidLand(ship, params, islands, away, bp) ?? away;
        away = shoreGuard(ship, params, islands, away, bp) ?? away;
        const clear = clearHeading(world, ship, params, away, islands, route, order.act === 'attack' && !man ? route.meet?.id : undefined, p.clear); // NAV-1
        if (clear) away = clear.headingRad;
        if (clear?.cornered) level = Math.min(level, p.clear.corneredSails);
        rudder = rudderFor(ship, params, away, world.wind, bp, true);
      }
      if (!route.handSails && Math.abs(ship.sailLevel - level) > 0.01) commands.push({ type: 'setSails', shipId: ship.id, value: level, auto: true });
      commands.push({ type: 'setRudder', shipId: ship.id, value: rudder, auto: true });
      keep.push(route);
      continue;
    }
    if (route.sailsBack !== undefined) {
      commands.push({ type: 'setSails', shipId: ship.id, value: route.sailsBack, auto: true });
      delete route.sailsBack;
    }
    // M4g: the helmsman's way round the land he knows; or he gives the helm back (an enemy, no way).
    if (!next) continue; // (never: a manoeuvre was dealt with above)
    const h = helmStep(world, route, ship, next, islands, thinkSeconds, p.helm, circlesFor(world, ship, route.points));
    if ('abort' in h) {
      commands.push({ type: 'setRudder', shipId: ship.id, value: 0, auto: true });
      if (!route.handSails && ship.sailLevel > p.helm.abortSails) commands.push({ type: 'setSails', shipId: ship.id, value: p.helm.abortSails, auto: true });
      continue; // the route is dropped
    }
    // M4b 5b-2: the helmsman sets sail too, until you do. F13: with an enemy warship in sight he keeps the route but sails slower.
    let wantSails = route.nearEnemy && !order.fullSails ? p.sails * p.helm.enemySailsFactor : p.sails;
    const setSails = (): void => {
      if (!route.handSails && Math.abs(ship.sailLevel - wantSails) > 0.01) commands.push({ type: 'setSails', shipId: ship.id, value: wantSails, auto: true });
    };
    if ('arrived' in h) {
      setSails();
      route.points.shift(); // as close to your point as the water goes
      delete route.legs;
      world.events.push({ type: 'routePoint', shipId: ship.id, left: route.points.length });
      keep.push(route);
      continue;
    }
    const goal = Math.atan2(h.target.y - ship.y, h.target.x - ship.x);
    let heading = windwardCourse(goal, ship, params, world, route, bp); // NAV-2
    // M4g: beating to windward, the tack must not run onto a shore he knows: look ahead along the heading, turn to the other tack.
    if (route.tack !== 0 && route.tackSeconds >= p.helm.flipHoldSeconds) {
      const reach = Math.max(p.helm.lookaheadMinM, params.length * p.helm.lookaheadLengths);
      const look = Math.min(Math.max(reach, ship.speed * p.helm.lookaheadSeconds), Math.hypot(h.target.x - ship.x, h.target.y - ship.y) + reach);
      const ahead = { x: ship.x + Math.cos(heading) * look, y: ship.y + Math.sin(heading) * look };
      if (!lineIsOpen(h.grid, ship, ahead, p.helm.skipM)) {
        const was = { tack: route.tack, tackSeconds: route.tackSeconds };
        route.tack = route.tack === 1 ? -1 : 1;
        route.tackSeconds = 0;
        const other = windwardCourse(goal, ship, params, world, route, bp);
        const ahead2 = { x: ship.x + Math.cos(other) * look, y: ship.y + Math.sin(other) * look };
        if (lineIsOpen(h.grid, ship, ahead2, p.helm.skipM)) heading = other; // go about
        else Object.assign(route, was); // both tacks run onto land: keep this one (the plan's legs bring it clear)
      }
    }
    const clear = clearHeading(world, ship, params, heading, islands, route, undefined, p.clear); // NAV-1: round the ships, too
    if (clear) heading = clear.headingRad;
    if (clear?.cornered) wantSails = Math.min(wantSails, p.clear.corneredSails);
    if (!route.nearEnemy) wantSails = sailsTogether(world, ship, params, heading, wantSails); // CR-4a: he waits for his companions (your own hand on the sails ends it)
    setSails();
    commands.push({ type: 'setRudder', shipId: ship.id, value: rudderFor(ship, params, heading, world.wind, bp, true), auto: true }); // (NAV-2: true = he never wears: her bow may go through the wind)
    keep.push(route);
  }
  world.routes = keep;
  return commands;
}
