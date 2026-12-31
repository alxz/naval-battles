// M4c-6 (your note 7 Dec: "friendly bots do not help me in attacks"): a friend acts only on what it has seen itself (M4b),
// so it sailed its own route while you fought. Now, every few seconds, the enemy you see close by (your fight) is told to every
// warship friend near enough that is not busy with an enemy of its own in view: it gets the contact (the place you saw it at)
// and the enemy as its target, so its usual search mode brings it to the fight, and its own eyes take over there.
// Pure and deterministic: no random numbers. Only in a battle with a player; the arena has none.
import { boardingOf } from './boarding';
import { FRIENDS, SHIP_CLASSES } from './data';
import type { FriendParams } from './data';
import { contactOf, sightOf } from './perception';
import { isFree, neutralTo } from './career';
import { isMate, mateEntry, pointAt, temperOf } from './squad';
import { STEP_SECONDS } from './time';
import type { ShipState, SimEvent, World } from './types';

/** The enemy that is your fight now: the nearest enemy you see within `fightRangeM` (null when none). */
export function fightOf(world: World, me: ShipState, p: FriendParams = FRIENDS): ShipState | null {
  let best: ShipState | null = null;
  let bestD = Infinity;
  for (const o of world.ships) {
    if (o.id === me.id || o.sunk || o.team === me.team || o.prizeOf) continue;
    if (isFree(world, me.id) && neutralTo(world, me, o)) continue; // CR-4a: a ship at peace with the free captain is no fight of his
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

/** Tell one friend about the enemy: its target, and the place you saw it at when it cannot see it itself. */
export function tellFriend(world: World, bot: { enemyId: number }, shipId: number, foe: ShipState): boolean {
  const sight = sightOf(world, shipId);
  if (!sight) return false;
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
  return true;
}

/**
 * 13c (your wish 12 Dec: "when several enemies fall on me"): the CALL FOR HELP. Every warship friend within helpRangeM that you see
 * is sent against your fight, even one busy with a foe of its own. One call every helpCooldownSeconds. Returns the event to tell.
 */
export function callForHelp(world: World, me: ShipState, p: FriendParams = FRIENDS): SimEvent {
  const last = world.helpCalls?.[me.id];
  const waitTicks = last === undefined ? 0 : last + Math.round(p.helpCooldownSeconds / STEP_SECONDS) - world.tick;
  if (waitTicks > 0) return { type: 'helpCalled', shipId: me.id, called: 0, refused: 'cooldown', wait: Math.ceil(waitTicks * STEP_SECONDS) };
  const foe = fightOf(world, me, p);
  if (!foe) return { type: 'helpCalled', shipId: me.id, called: 0, refused: 'noFoe' };
  pointAt(world, foe.id); // CR-4a: his companions take her for an enemy now
  let called = 0;
  for (const f of helpersOf(world, me, p)) {
    const bot = world.bots.find((b) => b.shipId === f.id);
    if (bot && tellFriend(world, bot, f.id, foe)) called++;
  }
  if (called === 0) return { type: 'helpCalled', shipId: me.id, called: 0, refused: 'noFriend' };
  (world.helpCalls ??= {})[me.id] = world.tick;
  return { type: 'helpCalled', shipId: me.id, called };
}

/** The friends a call for help would reach now: able to come, close enough, seen by you. */
export function helpersOf(world: World, me: ShipState, p: FriendParams = FRIENDS): ShipState[] {
  return world.ships.filter((f) => !(isMate(world, f.id) && temperOf(mateEntry(world, f.id)) === 'peaceful') && canCome(world, f, me, { ...p, callRangeM: p.helpRangeM }) && (!world.sight || !!contactOf(world, me.id, f.id)?.visible) && world.bots.some((b) => b.shipId === f.id) && !!sightOf(world, f.id));
}

/** Would a call send anyone now (the wait is over, a fight in view, a friend to reach)? The helmsman asks before he calls. */
export function helpWouldCome(world: World, me: ShipState, p: FriendParams = FRIENDS): boolean {
  const last = world.helpCalls?.[me.id];
  if (last !== undefined && world.tick < last + Math.round(p.helpCooldownSeconds / STEP_SECONDS)) return false;
  return fightOf(world, me, p) !== null && helpersOf(world, me, p).length > 0;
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
    if (isMate(world, f.id) || !canCome(world, f, me, p)) continue; // CR-4a: a companion needs no telling: she judges by herself (mateFights)
    const bot = world.bots.find((b) => b.shipId === f.id);
    if (!bot || !sightOf(world, f.id)) continue;
    const own = contactOf(world, f.id, bot.enemyId);
    if (own?.visible && bot.enemyId !== foe.id) continue; // it has an enemy of its own in view: it fights that one
    tellFriend(world, bot, f.id, foe);
    called++;
  }
  return called;
}
