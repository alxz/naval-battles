// CR-2 (docs/solo-career-plan, section 4): the free captain himself: his fame, his level and his skills. They belong to the man, not to the
// ship: a lost ship does not cost him what he knows.
//   - fame (xp) comes from deeds: a job done, a ship sunk or taken, a village stormed, a treasure dug up. Each level gives one point;
//   - combat and navigation use the rules the bots have had since M3: `battleSkill` (aim, loading, boarding) and `seamanship` (speed, helm,
//     sailing against the wind). They are written on his ship every step, so that a new ship has them at once;
//   - trade: the yard and the repairs cost him less, a port pays more for his prizes and jobs (out of its own treasury);
//   - the surgeon: when a fight at sea is over, a part of the men lost in it comes back (they were only hurt).
// Pure: no Phaser, no Math.random.
import { STEPS_PER_SECOND } from './time';
import { addGold } from './purse';
import careerJson from '../data/career.json';
import { crewOf } from './condition';
import { SHIP_CLASSES } from './data';
import { isOffenderOf, safePortIndex } from './law';
import { PORTS } from './port';
import { serves } from './relations';
import { sideKey, villageNear } from './villages';
import { doerOf } from './squad';
import type { CaptainSkill, CareerState, ShipState, World } from './types';

export type CaptainParams = (typeof careerJson)['captain'];
export const CAPTAIN: CaptainParams = careerJson.captain;
export const CAPTAIN_SKILLS = ['combat', 'navigation', 'trade', 'surgeon'] as const satisfies readonly CaptainSkill[];

/** The level for this much fame: 1 at the start. */
export function levelOf(xp: number, p: CaptainParams = CAPTAIN): number {
  return Math.max(1, p.levels.filter((need) => xp >= need).length);
}

/** The fame the next level needs (null: he is at the top). */
export function nextLevelAt(xp: number, p: CaptainParams = CAPTAIN): number | null {
  return p.levels[levelOf(xp, p)] ?? null;
}

export function skillPoints(c: Pick<CareerState, 'skills'>, skill: CaptainSkill): number {
  return c.skills?.[skill] ?? 0;
}

/** Points he has not spent: one for every level above the first. */
export function freePoints(c: Pick<CareerState, 'skills' | 'xp'>, p: CaptainParams = CAPTAIN): number {
  return levelOf(c.xp ?? 0, p) - 1 - CAPTAIN_SKILLS.reduce((n, s) => n + skillPoints(c, s), 0);
}

export const combatSkill = (points: number, p: CaptainParams = CAPTAIN): number => p.combat.base + p.combat.perPoint * points;
export const seamanshipFor = (points: number, p: CaptainParams = CAPTAIN): number => 1 + p.navigation.perPoint * points;
export const haggleFor = (points: number, p: CaptainParams = CAPTAIN): number => 1 - p.trade.pricePerPoint * points;

/** Write what he knows on the ship he sails. */
export function applySkills(c: Pick<CareerState, 'skills'>, me: ShipState, p: CaptainParams = CAPTAIN): void {
  me.battleSkill = combatSkill(skillPoints(c, 'combat'), p);
  me.seamanship = seamanshipFor(skillPoints(c, 'navigation'), p);
  me.haggle = haggleFor(skillPoints(c, 'trade'), p);
}

/** UI-10 (your wish 25 Dec): he thinks over what he has learned ashore: in a port that deals with him, or in a village of his own side. */
export function learningPlace(world: World, me: ShipState): 'port' | 'village' | null {
  const port = safePortIndex(me.x, me.y);
  if (port >= 0 && !isOffenderOf(me, port) && serves(me, PORTS[port]!, 'ammo')) return 'port';
  const v = villageNear(world, me);
  return v && v.owner === sideKey(world, me) ? 'village' : null;
}

/** The command `learnSkill`. */
export function learnSkill(world: World, me: ShipState, skill: CaptainSkill, p: CaptainParams = CAPTAIN): boolean {
  const c = world.career;
  if (!c || c.shipId !== me.id || freePoints(c, p) <= 0 || skillPoints(c, skill) >= p.maxPerSkill || learningPlace(world, me) === null) return false;
  c.skills = { ...c.skills, [skill]: skillPoints(c, skill) + 1 };
  applySkills(c, me, p);
  world.events.push({ type: 'learned', shipId: me.id, skill, points: skillPoints(c, skill) });
  return true;
}

/** Fame for the deeds of this step. */
function fameOf(world: World, me: ShipState, p: CaptainParams): number {
  let n = 0;
  for (const e of world.events) {
    if (e.type === 'contractDone' && e.shipId === me.id) n += p.xp.job;
    else if (e.type === 'sunk' && doerOf(world, e.byShipId) === me.id && doerOf(world, e.shipId) !== me.id) n += p.xp.sunk;
    else if (e.type === 'prizeChoice' && e.byShipId === me.id && e.choice !== 'release') n += p.xp.prize;
    else if (e.type === 'villageStormed' && e.shipId === me.id && e.won) n += p.xp.village;
    else if (e.type === 'treasureDug' && e.shipId === me.id && !e.empty) n += p.xp.treasure;
  }
  return n;
}

/** Men he lost at sea in this step (the wounded of a boarding come back by themselves: they are not counted). */
function menLost(world: World, me: ShipState): number {
  let n = 0;
  for (const e of world.events) {
    if (e.type === 'hit' && e.shipId === me.id) n += e.crewLost;
    else if (e.type === 'boardWave' && e.shipId === me.id) n += Math.max(0, e.lostAttackers - (e.report?.woundedA ?? 0));
    else if (e.type === 'boardWave' && e.targetId === me.id) n += Math.max(0, e.lostDefenders - (e.report?.woundedD ?? 0));
  }
  return n;
}

/** A port pays him a part more: out of its treasury, never more than it has. */
function bargain(world: World, me: ShipState, gold: number, port: number, of: 'job' | 'prize', share: number): void {
  const money = world.economy?.ports[port];
  const more = Math.min(Math.round(gold * share), money ? Math.floor(money.treasury) : 0);
  if (more <= 0) return;
  money!.treasury -= more;
  addGold(world, me, more);
  world.events.push({ type: 'bargain', shipId: me.id, gold: more, port, of });
}

/** One step of the captain's own life (called at the end of stepCareer). */
export function stepCaptain(world: World, c: CareerState, me: ShipState, p: CaptainParams = CAPTAIN): void {
  // a career that began before CR-2: what he has done already counts
  const past = c.xp ?? (world.jobBook?.done[me.id] ?? 0) * p.xp.job + c.sunk * p.xp.sunk + c.taken * p.xp.prize + c.villages * p.xp.village;
  const before = c.xp === undefined ? 1 : levelOf(c.xp, p);
  c.xp = c.xp === undefined ? past : past + fameOf(world, me, p);
  const level = levelOf(c.xp, p);
  if (level > before) world.events.push({ type: 'captainLevel', shipId: me.id, level });
  applySkills(c, me, p);

  const share = p.trade.bonusPerPoint * skillPoints(c, 'trade');
  if (share > 0) {
    for (const e of [...world.events]) {
      if (e.type === 'contractDone' && e.shipId === me.id) bargain(world, me, e.gold, e.payPort ?? e.toPort, 'job', share);
      else if (e.type === 'prizeSold' && e.byShipId === me.id) bargain(world, me, e.gold, e.port, 'prize', share);
    }
  }

  if (me.sunk) {
    delete c.hurt;
    return;
  }
  const lost = menLost(world, me);
  const fighting = (world.boardings ?? []).some((b) => b.attackerId === me.id || b.defenderId === me.id) || world.events.some((e) => e.type === 'hit' && e.shipId === me.id);
  if (lost > 0) c.hurt = { men: (c.hurt?.men ?? 0) + lost, tick: world.tick };
  else if (c.hurt && fighting) c.hurt.tick = world.tick;
  if (!c.hurt || world.tick - c.hurt.tick < p.surgeon.calmSeconds * STEPS_PER_SECOND) return;
  const room = Math.floor((SHIP_CLASSES[me.shipClass]?.crew ?? 0) - crewOf(me));
  const back = Math.min(room, Math.round(c.hurt.men * p.surgeon.sharePerPoint * skillPoints(c, 'surgeon')));
  delete c.hurt;
  if (back <= 0) return;
  me.crew = crewOf(me) + back;
  world.events.push({ type: 'surgeon', shipId: me.id, men: back });
}
