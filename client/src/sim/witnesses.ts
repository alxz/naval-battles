// CR-1 (docs/solo-career-plan, section 3): a side learns what the free captain did only when a witness comes home to his own.
//   - a witness: the ship he attacked, and every ship of her side that sees his ship well enough at that moment (night, fog and an island hide
//     him: the lookouts of sim/perception.ts decide);
//   - she runs for the nearest port or village of her side; there, or after `maxSeconds` at the latest, the side knows;
//   - sunk, taken or struck she tells nobody. The men in her lifeboat do, if a coast with people is near (`boatShoreM`) or another ship takes
//     them up; if he takes them up himself they are silent;
//   - a port or a village of the side within `placeM` (less in the dark) sees it with its own eyes: no witness is needed.
// Pure: no Phaser, no Math.random.
import { STEPS_PER_SECOND } from './time';
import type careerJson from '../data/career.json';
import { lightNow, visibilityForLight } from './daylight';
import { LIFEBOAT } from './data';
import { contactOf } from './perception';
import { PORTS } from './port';
import { doerOf, isMate } from './squad';
import type { CareerState, ShipState, Witness, World } from './types';

export type WitnessParams = (typeof careerJson)['witness'];
interface Place {
  x: number;
  y: number;
}

/** Does this ship carry news of the free captain to her own side? Then he is her enemy, whatever her side knows. */
export function carriesNews(world: World, shipId: number): boolean {
  return !!world.career?.witnesses?.some((w) => !w.boat && !w.guest && w.shipId === shipId);
}

const homesOf = (world: World, faction: string): Place[] => [...PORTS.filter((p) => p.owner === faction), ...(world.villages ?? []).filter((v) => v.owner === faction).map((v) => ({ x: v.pierX, y: v.pierY }))];

const nearest = (at: Place, places: readonly Place[]): Place | undefined => places.reduce<Place | undefined>((b, q) => (!b || Math.hypot(q.x - at.x, q.y - at.y) < Math.hypot(b.x - at.x, b.y - at.y) ? q : b), undefined);
const dist = (a: Place, b: Place): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Is a port or a village of this side near enough to see him now? */
export function seenFromShore(world: World, me: Place, faction: string, p: WitnessParams): boolean {
  const reach = p.placeM * visibilityForLight(lightNow(world));
  return homesOf(world, faction).some((q) => dist(q, me) <= reach);
}

/** Would she tell? Not his own prize, not a ship that is gone, and only while her own people sail her. */
const free = (s: ShipState | undefined, myId: number): s is ShipState => !!s && !s.sunk && !s.abandoned && s.prizeOf?.captorId !== myId;

/** This ship has the news now: when she will tell it, and she turns for home (unless she sails under orders: a raid, a watch, a caravan). */
function giveNews(world: World, s: ShipState, faction: string, p: WitnessParams, guest: boolean): Witness {
  const home = nearest(s, homesOf(world, faction)) ?? nearest(s, PORTS.filter((q) => !q.haven));
  const bot = world.bots.find((b) => b.shipId === s.id);
  if (home && bot && !guest && !s.prizeOf && bot.villageId === undefined && !bot.beat && bot.escortOf === undefined) {
    bot.tells = { x: home.x, y: home.y };
    bot.tradeTo = { ...bot.tells };
  }
  return { shipId: s.id, faction, tellTick: world.tick + tellTicks(home ? dist(s, home) : Infinity, p), ...(guest ? { guest: true } : {}), ...(home ? { home: { x: home.x, y: home.y } } : {}) };
}

/** Survivors in a boat: they tell when a ship takes them up or the boat comes ashore. */
const boatNews = (world: World, sunkId: number, faction: string): Witness => ({ shipId: sunkId, boat: true, faction, tellTick: world.tick + Math.round(LIFEBOAT.seconds * STEPS_PER_SECOND) });

/** The free captain attacked `target`: who saw it. True: the shore saw it, the side knows at once. `doer`: the ship that did it (CR-4a: a companion may; who sees only her has seen enough). */
export function saw(world: World, c: CareerState, me: ShipState, target: ShipState, faction: string, p: WitnessParams, doer: ShipState = me): boolean {
  if (seenFromShore(world, doer, faction, p)) return true;
  const list = (c.witnesses ??= []);
  const before = list.length;
  for (const s of world.ships) {
    if (s.id === me.id || isMate(world, s.id) || !free(s, me.id) || s.nation !== faction || list.some((w) => !w.boat && w.shipId === s.id)) continue;
    const bot = world.bots.find((b) => b.shipId === s.id);
    if (!bot || bot.renegade) continue;
    const seen = contactOf(world, s.id, doer.id);
    if (s.id !== target.id && !(seen?.visible && seen.levelNow >= p.seeLevel)) continue;
    list.push(giveNews(world, s, faction, p, false));
  }
  // the same broadside sank her: only her boat can tell
  if (target.sunk && world.lifeboats?.some((b) => b.fromId === target.id) && !list.some((w) => w.boat && w.shipId === target.id)) list.push(boatNews(world, target.id, faction));
  if (list.length > before) world.events.push(news(world, me.id, faction, list));
  else if (!list.some((w) => w.faction === faction)) {
    delete c.strikes[faction];
    world.events.push({ type: 'standing', shipId: me.id, faction, state: 'unseen' });
  }
  return false;
}

/** Ticks till the news is home from this far. */
export function tellTicks(metres: number, p: WitnessParams): number {
  return Math.round(Math.max(p.minSeconds, Math.min(p.maxSeconds, metres / p.tellMps)) * STEPS_PER_SECOND);
}

function news(world: World, myId: number, faction: string, list: readonly Witness[]): World['events'][number] {
  const of = list.filter((w) => w.faction === faction);
  return { type: 'standing', shipId: myId, faction, state: 'seen', ships: of.filter((w) => !w.boat).length, ...(of.some((w) => w.boat) ? { boat: true } : {}), seconds: secondsLeft(world, of) };
}

/** Whole seconds till the first of these is home. */
export function secondsLeft(world: Pick<World, 'tick'>, list: readonly Witness[]): number {
  return Math.max(0, Math.ceil((Math.min(...list.map((w) => w.tellTick)) - world.tick) / STEPS_PER_SECOND));
}

/** Drop the witnesses for whom `gone` holds; their ships go back to their own business. */
export function forgetWitnesses(world: World, c: CareerState, gone: (w: Witness) => boolean): void {
  if (!c.witnesses) return;
  c.witnesses = c.witnesses.filter((w) => !gone(w));
  for (const bot of world.bots) {
    if (!bot.tells || c.witnesses.some((w) => !w.boat && w.shipId === bot.shipId)) continue;
    delete bot.tells;
    delete bot.tradeTo;
  }
}

/** One step: who came home, who will never tell. Returns the sides that know it now. */
export function stepWitnesses(world: World, c: CareerState, me: ShipState, p: WitnessParams): string[] {
  const list = c.witnesses;
  if (!list || list.length === 0) return [];
  const told = new Set<string>();
  const sides = new Set(list.map((w) => w.faction));
  const add: Witness[] = [];
  for (const e of world.events) {
    if (e.type === 'lifeboat') {
      // her men row away: they carry it now
      const w = list.find((q) => !q.boat && q.shipId === e.shipId);
      if (w && !list.some((q) => q.boat && q.shipId === e.shipId)) add.push(boatNews(world, e.shipId, w.faction));
    } else if (e.type === 'rescued') {
      const w = [...list, ...add].find((q) => q.boat && q.shipId === e.shipId);
      if (!w) continue;
      w.shipId = -1; // the boat is empty
      const s = doerOf(world, e.byShipId) === me.id ? undefined : world.ships.find((q) => q.id === e.byShipId);
      if (s && !list.some((q) => !q.boat && q.shipId === s.id && q.faction === w.faction)) add.push(giveNews(world, s, w.faction, p, s.nation !== w.faction));
    } else if (e.type === 'lifeboatLost') {
      const w = list.find((q) => q.boat && q.shipId === e.shipId);
      if (!w) continue;
      w.shipId = -1;
      if ([...PORTS, ...(world.villages ?? [])].some((q) => dist(q, e) <= p.boatShoreM)) told.add(w.faction);
    } else if (e.type === 'prizeChoice' && e.byShipId === me.id && e.choice === 'release') {
      const w = list.find((q) => !q.boat && q.shipId === e.shipId);
      if (w) w.tellTick = Math.max(w.tellTick, world.tick + p.minSeconds * STEPS_PER_SECOND);
    }
  }
  forgetWitnesses(world, c, (w) => {
    if (w.boat) return w.shipId < 0;
    const s = world.ships.find((q) => q.id === w.shipId);
    return !free(s, me.id) || (!w.guest && s.nation !== w.faction); // (taken by others: her men are prisoners)
  });
  c.witnesses = [...(c.witnesses ?? []), ...add.filter((w) => w.shipId >= 0)];
  for (const w of c.witnesses) {
    const s = w.boat ? undefined : world.ships.find((q) => q.id === w.shipId);
    if (!s || s.struck) continue; // (a boat tells when it is taken up or comes ashore; a beaten ship waits for your word)
    if (world.tick >= w.tellTick || (w.home && dist(s, w.home) <= p.homeM)) told.add(w.faction);
  }
  for (const f of sides) {
    const left = c.witnesses.filter((w) => w.faction === f);
    if (told.has(f)) continue;
    if (left.length === 0) {
      delete c.strikes[f];
      world.events.push({ type: 'standing', shipId: me.id, faction: f, state: 'unseen' });
    } else if (add.some((w) => w.boat && w.shipId >= 0 && w.faction === f)) world.events.push(news(world, me.id, f, left));
  }
  return [...told];
}
