// M4c-6 (your note 7 Dec: "friendly bots do not help me in attacks"): a friend acts only on what it has seen itself (M4b),
// so it sailed its own route while you fought. Now, every few seconds, the enemy you see close by (your fight) is told to every
// warship friend near enough that is not busy with an enemy of its own in view: it gets the contact (the place you saw it at)
// and the enemy as its target, so its usual search mode brings it to the fight, and its own eyes take over there.
// Pure and deterministic: no random numbers. Only in a battle with a player; the arena has none.
import { boardingOf } from './boarding';
import { FRIENDS, SHIP_CLASSES } from './data';
import type { FriendParams } from './data';
import { contactOf, sightOf } from './perception';
import { STEP_SECONDS } from './step';
import type { ShipState, World } from './types';

/** The enemy that is your fight now: the nearest enemy you see within `fightRangeM` (null when none). */
export function fightOf(world: World, me: ShipState, p: FriendParams = FRIENDS): ShipState | null {
  let best: ShipState | null = null;
  let bestD = Infinity;
  for (const o of world.ships) {
    if (o.id === me.id || o.sunk || o.team === me.team || o.prizeOf) continue;
    const d = Math.hypot(o.x - me.x, o.y - me.y);
    if (d > p.fightRangeM || d >= bestD) continue;
    if (!contactOf(world, me.id, o.id)?.visible) continue;
    best = o;
    bestD = d;
  }
  return best;
}

/** Can this ship come (a warship of your side, afloat, hull enough, not locked in a boarding, not a prize)? */
export function canCome(world: World, f: ShipState, me: ShipState, p: FriendParams = FRIENDS): boolean {
  const params = SHIP_CLASSES[f.shipClass];
  if (!params || params.trader || f.id === me.id || f.sunk || f.prizeOf || f.team !== me.team) return false;
  if (f.hull < params.hullPoints * p.minHullShare) return false;
  if (boardingOf(world, f.id)) return false;
  return Math.hypot(f.x - me.x, f.y - me.y) <= p.callRangeM;
}

/** Announce your fight to the friends who can come. Returns how many were called (0 off the beat). */
export function callFriends(world: World, playerId: number, p: FriendParams = FRIENDS): number {
  if (world.tick % Math.round(p.everySeconds / STEP_SECONDS) !== 0 || !world.sight) return 0;
  const me = world.ships.find((s) => s.id === playerId);
  if (!me || me.sunk) return 0;
  const foe = fightOf(world, me, p);
  if (!foe) return 0;
  let called = 0;
  for (const f of world.ships) {
    if (!canCome(world, f, me, p)) continue;
    const bot = world.bots.find((b) => b.shipId === f.id);
    const sight = sightOf(world, f.id);
    if (!bot || !sight) continue;
    const own = contactOf(world, f.id, bot.enemyId);
    if (own?.visible && bot.enemyId !== foe.id) continue; // it has an enemy of its own in view: it fights that one
    bot.enemyId = foe.id;
    const c = sight.contacts.find((q) => q.id === foe.id);
    if (c) {
      if (!c.visible) {
        c.x = foe.x;
        c.y = foe.y;
        c.seenTick = world.tick;
      }
    } else {
      sight.contacts.push({ id: foe.id, level: 1, levelNow: 1, visible: false, x: foe.x, y: foe.y, seenTick: world.tick, firstTick: world.tick });
    }
    called++;
  }
  return called;
}
