// CR-5a (the developer's idea, 1 Jan 2027): one target for the captain and his companion. Besides ships there are targets that are no ships:
// the guns of a village, the Flying Dutchman, the cursed ghost, the kraken, the hydra. Here each has a number and a place, as the standing
// orders count them (sim/orders.ts): a legend is -1 - id, a village is -1000 - id. Pure: no Phaser, no randomness. Numbers: data/squad.json.
import squadJson from '../data/squad.json';
import { nearestHead } from './hydra';
import { mateEntry, shipOf } from './squadList';
import { STEPS_PER_SECOND } from './time';
import { gunsWorking, villageGunCount } from './villages';
import { mayWreck, seawardRad, villageGunSpots, villageHostile } from './villageGuns';
import type { ShipState, Village, World } from './types';

export interface Mark {
  id: number;
  kind: 'legend' | 'village';
  name: string;
  x: number; // where the guns are laid
  y: number;
  vx: number; // her way, m/s
  vy: number;
  outRad?: number; // a village: the way to seaward
}

const VILLAGE_BASE = 1000;
const far = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

/** The legends that can be hurt now, as this ship sees them: her nearest head, its nearest arm. */
function legendMarks(world: World, me: { x: number; y: number }): Mark[] {
  const lg = world.legends;
  if (!lg) return [];
  const out: Mark[] = [];
  const add = (id: number, name: string, at: { x: number; y: number } | undefined, sails?: { headingRad: number; speed: number }): void => {
    if (at) out.push({ id: -1 - id, kind: 'legend', name, x: at.x, y: at.y, vx: sails ? Math.cos(sails.headingRad) * sails.speed : 0, vy: sails ? Math.sin(sails.headingRad) * sails.speed : 0 });
  };
  if (lg.dutchman) add(lg.dutchman.id, 'THE FLYING DUTCHMAN', lg.dutchman, lg.dutchman);
  if (lg.ghost?.kind === 'cursed') add(lg.ghost.id, 'THE GHOST SHIP', lg.ghost, lg.ghost);
  if (lg.kraken && world.tick >= lg.kraken.activeTick) add(lg.kraken.id, 'THE KRAKEN', lg.kraken.tentacles.filter((t) => !t.cut).sort((a, b) => far(a, me) - far(b, me))[0]);
  if (lg.hydra) add(lg.hydra.id, 'THE HYDRA', nearestHead(lg.hydra, me));
  return out;
}

/** The first gun of the village that still works (null: all are silent, or his balls may not harm them). */
function gunMark(world: World, v: Village, me: ShipState): Mark | null {
  if (gunsWorking(v, world.tick) === 0 || !mayWreck(world, v, me)) return null;
  const spot = villageGunSpots(v).slice(0, villageGunCount(v)).find((_, i) => (v.gunDownUntil?.[i] ?? 0) <= world.tick);
  return spot ? { id: -VILLAGE_BASE - v.id, kind: 'village', name: `THE GUNS OF ${v.name.toUpperCase()}`, x: spot.x, y: spot.y, vx: 0, vy: 0, outRad: seawardRad(v) } : null;
}

/** The target of this number as it is now; null: gone, silent, or nothing to be hurt. */
export function markOf(world: World, me: ShipState, id: number): Mark | null {
  if (id > -VILLAGE_BASE) return legendMarks(world, me).find((m) => m.id === id) ?? null;
  const v = world.villages?.find((q) => q.id === -VILLAGE_BASE - id);
  return v ? gunMark(world, v, me) : null;
}

/** What he points at: a legend, or a village with a gun near the point. */
export function markAt(world: World, me: ShipState, at: { x: number; y: number }, p = squadJson): Mark | null {
  const legend = legendMarks(world, me).filter((m) => far(m, at) <= p.markLegendM).sort((a, b) => far(a, at) - far(b, at))[0];
  if (legend) return legend;
  for (const v of world.villages ?? []) {
    if (far(v, at) > 400) continue;
    const m = gunMark(world, v, me);
    if (m && villageGunSpots(v).slice(0, villageGunCount(v)).some((s, i) => (v.gunDownUntil?.[i] ?? 0) <= world.tick && far(s, at) <= p.markGunM)) return m;
  }
  return null;
}

/** The free captain fires at a point: if something stands there that is no ship, his companions know what he is at. */
export function noteFire(world: World, ship: ShipState, at: { x: number; y: number }): void {
  const c = world.career;
  if (c?.shipId !== ship.id || !c.squad?.length) return;
  const m = markAt(world, ship, at);
  if (m) c.mark = { id: m.id, untilTick: world.tick + squadJson.markSeconds * STEPS_PER_SECOND };
}

/** What he has fired at lately (null: nothing, or it is done with). */
export function firedAt(world: World, me: ShipState): Mark | null {
  const k = world.career?.mark;
  return k && k.untilTick > world.tick ? markOf(world, me, k.id) : null;
}

/** A legend he can see, or the guns of a village that is his enemy, near enough to be meant when he says ATTACK. */
export function markNear(world: World, me: ShipState, p = squadJson): Mark | null {
  const near = (list: Mark[], m: number): Mark | undefined => list.filter((q) => far(q, me) <= m).sort((a, b) => far(a, me) - far(b, me))[0];
  const legend = near(legendMarks(world, me), p.markSeeM);
  if (legend) return legend;
  const guns = (world.villages ?? []).flatMap((v) => (far(v, me) <= p.markVillageM + 200 && villageHostile(world, v, me) ? (gunMark(world, v, me) ?? []) : []));
  return near(guns, p.markVillageM) ?? null;
}

/**
 * What a companion is to fire at that is no ship; null: nothing. By his order; or, a GUARD or a HUNTER with no order, what he fires at
 * himself, near him. Not with a hull too weak for a fight (`weakHull`, points).
 */
export function taskOf(world: World, ship: ShipState, weakHull: number, p = squadJson): Mark | null {
  const mine = mateEntry(world, ship.id);
  const me = shipOf(world, world.career?.shipId ?? -1);
  if (!mine || !me || me.sunk || ship.hull < weakHull) return null;
  if (mine.order === 'attack') return mine.targetId !== undefined && mine.targetId < 0 ? markOf(world, ship, mine.targetId) : null;
  if (mine.order || (mine.temper ?? 'peaceful') === 'peaceful') return null;
  const m = firedAt(world, me);
  return m && far(m, me) <= p.markHelpM ? markOf(world, ship, m.id) : null;
}
