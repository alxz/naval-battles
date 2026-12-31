// CR-0: the free captain (docs/solo-career-plan). He serves nobody: his flag is the neutral Dutch one, every port is open to him and nobody
// hunts him, until he makes enemies himself.
//   - an offence: he boards a ship of a side (a nation, the Dutch, the Brotherhood of pirates), or hits its ships `strikes` times (a stray ball
//     is forgiven). The side becomes his enemy only when it HEARS of it: from a witness who came home (CR-1, sim/witnesses.ts), from a port or a
//     village that saw it, or when he brings the prize to an auction. A village he storms knows him at once;
//   - who fires on him first may be answered: self-defence costs nothing, nor does the ship his job names;
//   - another ship clears his name with every side that has nobody near enough to see the change; a lost ship clears it with all;
//   - a lost ship costs half the gold; the career goes on in a new sloop from the nearest port.
// The enemies are written on the ship (`ShipState.foes`), because ports, guns and lookouts judge the ship. Pure: no Phaser, no Math.random.
import careerJson from '../data/career.json';
import { applySkills, stepCaptain } from './captain';
import { applyCommand } from './commands';
import { loseLetter, noteCaught, rewardFor } from './governor';
import { SHIP_CLASSES } from './data';
import { refillAmmo } from './ammo';
import { setAgainst } from './missions';
import { PORTS } from './port';
import { stepShares } from './shares';
import { stepUpkeep } from './upkeep';
import { doerOf, isMate, stepSquad } from './squad';
import { STANDING, addStanding } from './standing';
import { carriesNews, forgetWitnesses, saw, stepWitnesses } from './witnesses';
import type { Port } from './port';
import type { CareerState, ShipState, World } from './types';

export type CareerParams = typeof careerJson;
export const CAREER: CareerParams = careerJson;

/** The sides that can think well or ill of a free captain. */
export const FACTIONS = ['england', 'spain', 'france', 'netherlands', 'pirates'] as const;
export type Faction = (typeof FACTIONS)[number];
/** The flag of a free captain: the one that every nation leaves in peace. */
export const FREE_FLAG = 'netherlands';

const isFaction = (x: string | undefined): x is Faction => (FACTIONS as readonly string[]).includes(x ?? '');

/** Is this the ship of a free captain? */
export function isFree(world: World, shipId: number): boolean {
  return world.career?.shipId === shipId;
}

/**
 * Whose ship this is for the free captain: her true flag. A prize belongs to those who sail her now (your log 25 Dec: a Spanish fluyt taken by
 * a pirate still counted as Spanish). A renegade belongs to nobody: hit him as you like.
 */
export function factionOf(world: World, ship: ShipState): Faction | undefined {
  if (world.bots.some((b) => b.shipId === ship.id && b.renegade)) return undefined;
  return isFaction(ship.nation) ? ship.nation : undefined;
}

export function atPeace(ship: Pick<ShipState, 'foes'>, faction: string | undefined): boolean {
  return faction === undefined || !ship.foes?.includes(faction);
}

/** Does this ship mean the free captain no harm now? (False for an enemy side, a renegade, and any ship that goes for him.) */
export function neutralTo(world: World, me: ShipState, other: ShipState): boolean {
  if (!isFree(world, me.id) || other.id === me.id) return false;
  const bot = world.bots.find((b) => b.shipId === other.id);
  if (!bot || bot.renegade || bot.enemyId === me.id || setAgainst(world, other.id, me.id) || carriesNews(world, other.id)) return false;
  return atPeace(me, factionOf(world, other));
}

/** Begin a career on this ship: the flag, the purse, half a crew. */
export function startCareer(world: World, ship: ShipState, p: CareerParams = CAREER): void {
  world.captainSide = 'free';
  world.career = { shipId: ship.id, strikes: {}, struckBy: [], sunk: 0, taken: 0, villages: 0, lost: 0, bestGold: p.startGold, xp: 0 };
  ship.nation = FREE_FLAG;
  ship.team = 0;
  ship.gold = p.startGold;
  ship.crew = Math.max(SHIP_CLASSES[ship.shipClass]?.sailCrew ?? 1, Math.round((SHIP_CLASSES[ship.shipClass]?.crew ?? 10) * p.startCrewShare));
  delete ship.foes;
  applySkills(world.career, ship);
}

function makeEnemy(world: World, me: ShipState, c: CareerState, faction: Faction): void {
  if (me.foes?.includes(faction)) return;
  me.foes = [...(me.foes ?? []), faction];
  addStanding(world, me, faction, STANDING.deeds.attack, 'attack'); // REP-1
  delete c.strikes[faction];
  forgetWitnesses(world, c, (w) => w.faction === faction); // the news is out
  if (c.letter?.from === faction) loseLetter(world, me, c, 'lost'); // CR-3a: he bit the hand that signed it
  world.events.push({ type: 'standing', shipId: me.id, faction, state: 'enemy' });
}

/** His job names this ship, or her captor: what he does to her is the business of the port that hired him. */
function hired(world: World, me: ShipState, target: ShipState): boolean {
  const ids = [target.id, ...(target.prizeOf ? [target.prizeOf.captorId] : [])];
  return (world.contracts ?? []).some((c) => c.shipId === me.id && ids.some((id) => c.targetId === id || !!c.guards?.includes(id)));
}

/** After the world's step: what the free captain did, and who holds it against him. */
export function stepCareer(world: World, p: CareerParams = CAREER): void {
  const c = world.career;
  const me = c && world.ships.find((s) => s.id === c.shipId);
  if (!c || !me) return;
  for (const e of world.events) if (c.letter && e.type === 'prizeSold' && e.byShipId === me.id && e.crown) c.letter.share = (c.letter.share ?? 0) + e.crown; // REP-1
  if (c.letter) me.patron = c.letter.from;
  else delete me.patron;
  if (!me.sunk) c.bestGold = Math.max(c.bestGold, Math.floor(me.gold ?? 0));
  const offend = (target: ShipState | undefined, how: 'hit' | 'boarding', doer: ShipState = me): void => {
    if (!target || doerOf(world, target.id) === me.id || target.prizeOf?.captorId === me.id || c.struckBy.includes(target.id)) return;
    const faction = factionOf(world, target);
    if (!faction || hired(world, me, target)) {
      c.struckBy.push(target.id); // fair game, at the auction too
      return;
    }
    if (me.foes?.includes(faction)) return;
    const n = (c.strikes[faction] = how === 'boarding' ? p.strikes : (c.strikes[faction] ?? 0) + 1);
    if (n >= p.strikes) {
      if (saw(world, c, me, target, faction, p.witness, doer)) makeEnemy(world, me, c, faction); // under the eyes of a port or a village
    } else if (n === 1) world.events.push({ type: 'standing', shipId: me.id, faction, state: 'warned' });
  };
  const ship = (id: number): ShipState | undefined => world.ships.find((s) => s.id === id);
  for (const e of [...world.events]) {
    if (e.type === 'hit') {
      if (doerOf(world, e.byShipId) === me.id) offend(ship(e.shipId), 'hit', ship(e.byShipId)); // CR-4a: one account
      else if (doerOf(world, e.shipId) === me.id && !c.struckBy.includes(e.byShipId)) c.struckBy.push(e.byShipId);
    } else if (e.type === 'boarding') {
      if (e.shipId === me.id) {
        const target = ship(e.targetId);
        offend(target, 'boarding');
        if (target?.prizeOf && target.prizeOf.captorId !== me.id && !c.struckBy.includes(target.id)) c.struckBy.push(target.id); // retaken from her captor: her first owner does not mind who sells her
      }
      else if (doerOf(world, e.targetId) === me.id && !c.struckBy.includes(e.shipId)) c.struckBy.push(e.shipId);
    } else if (e.type === 'villageRound' && e.shipId === me.id) {
      const owner = world.villages?.find((v) => v.id === e.villageId)?.owner;
      if (e.end !== 'won' && e.end !== 'terms' && isFaction(owner)) makeEnemy(world, me, c, owner);
    } else if (e.type === 'villageStormed' && e.shipId === me.id) {
      if (isFaction(e.ownerBefore) && e.men > 0) makeEnemy(world, me, c, e.ownerBefore);
      if (e.won) c.villages += 1;
    } else if (e.type === 'captured') {
      if (e.byShipId === me.id && !e.retaken) noteCaught(world, c, ship(e.shipId)); // CR-3a
    } else if (e.type === 'sunk') {
      if (doerOf(world, e.byShipId) === me.id && doerOf(world, e.shipId) !== me.id) {
        rewardFor(world, me, c, e.shipId, true);
        c.sunk += 1;
      }
      if (e.shipId === me.id) {
        c.lost += 1;
        c.purse = Math.floor((me.gold ?? 0) * (world.easy ? 1 : p.lossGoldShare)); // EASY-1
      }
    } else if (e.type === 'prizeChoice' && e.byShipId === me.id && e.choice === 'release') {
      delete c.caught?.[e.shipId]; // let go: no reward
    } else if (e.type === 'prizeChoice' && e.byShipId === me.id) {
      rewardFor(world, me, c, e.shipId, false);
      c.taken += 1;
      if (e.choice === 'take') changeShip(world, me, ship(e.shipId), p);
    } else if (e.type === 'auction' && e.byShipId === me.id) {
      const nation = ship(e.shipId)?.prizeOf?.nation; // CR-1: all the harbour sees whose ship is sold
      if (isFaction(nation) && !c.struckBy.includes(e.shipId)) makeEnemy(world, me, c, nation);
    } else if (e.type === 'respawn') c.struckBy = c.struckBy.filter((id) => id !== e.shipId); // a new ship under an old number
  }
  for (const f of stepWitnesses(world, c, me, p.witness)) if (isFaction(f)) makeEnemy(world, me, c, f);
  stepCaptain(world, c, me);
  stepShares(world, c, me); // ECO-1b: last: what he haggled off a prize is plunder too
  stepUpkeep(world, c, me); // ECO-1a
  stepSquad(world, c, me); // CR-4a: last: who is lost now was still his when the deeds were counted
}

/** He moved to a prize: the old hull took the bad name with it, but for the sides that had a ship near enough to see him change. */
function changeShip(world: World, me: ShipState, old: ShipState | undefined, p: CareerParams): void {
  const before = old?.foes ?? [];
  if (old) {
    delete old.foes;
    delete old.haggle;
    delete old.patron;
  }
  const near = (f: string): boolean => world.ships.some((s) => s.id !== me.id && s.id !== old?.id && !isMate(world, s.id) && !s.sunk && !s.prizeOf && factionOf(world, s) === f && Math.hypot(s.x - me.x, s.y - me.y) <= p.cleanSlateM);
  const still = before.filter(near);
  if (still.length > 0) me.foes = still;
  else delete me.foes;
  // CR-1: whoever carries news of the old ship and did not see him change, looks for the wrong ship now
  const c = world.career!;
  const lost = new Set((c.witnesses ?? []).map((w) => w.faction).filter((f) => !near(f)));
  forgetWitnesses(world, c, (w) => lost.has(w.faction));
  for (const f of Object.keys(c.strikes)) if (!near(f)) delete c.strikes[f];
  for (const faction of lost) world.events.push({ type: 'standing', shipId: me.id, faction, state: 'unseen' });
  for (const f of before) if (!still.includes(f) && isFaction(f)) world.events.push({ type: 'standing', shipId: me.id, faction: f, state: 'peace' });
}

/** The port where a new life begins: the nearest to the loss that is no pirate haven. */
export function newLifePort(at: { x: number; y: number }, ports: readonly Port[] = PORTS): Port | undefined {
  return [...ports].filter((q) => !q.haven).sort((a, b) => Math.hypot(a.x - at.x, a.y - at.y) - Math.hypot(b.x - at.x, b.y - at.y))[0];
}

/** The command `newLife`: the lost captain is back in a new sloop with half his gold; nobody knows the ship. */
export function newLife(world: World, ship: ShipState, headingRad = 0, p: CareerParams = CAREER): boolean {
  const c = world.career;
  if (!c || c.shipId !== ship.id || !ship.sunk) return false;
  const port = newLifePort(ship);
  const spot = port ?? ship;
  applyCommand(world, { type: 'placeShip', shipId: ship.id, x: spot.x, y: spot.y, headingRad, shipClass: 'sloop' });
  ship.sailLevel = 0;
  ship.gold = c.purse ?? 0;
  ship.crew = Math.max(SHIP_CLASSES['sloop']?.sailCrew ?? 1, Math.round((SHIP_CLASSES['sloop']?.crew ?? 10) * p.startCrewShare));
  refillAmmo(ship);
  delete ship.foes;
  delete ship.offender;
  delete ship.cargo;
  delete c.purse;
  delete c.hurt;
  delete c.caught;
  c.strikes = {};
  c.struckBy = [];
  forgetWitnesses(world, c, () => true);
  for (const b of world.bots) if (b.enemyId === ship.id) b.enemyId = -1;
  return true;
}

/** CR-1: what the ports call him: it follows from who is his enemy. */
export function reputation(me: Pick<ShipState, 'foes' | 'patron'>): string {
  const pirates = !!me.foes?.includes('pirates');
  const nations = (me.foes ?? []).filter((f) => f !== 'pirates').length;
  if (pirates) return nations > 0 ? 'OUTCAST' : 'PIRATE HUNTER';
  if (me.patron && nations <= 1) return 'PRIVATEER'; // CR-3a
  return nations === 0 ? 'FREE CAPTAIN' : nations === 1 ? 'RAIDER' : 'PIRATE';
}

/** How each side stands to him, in order. */
export function standings(me: Pick<ShipState, 'foes'>): { faction: Faction; enemy: boolean }[] {
  return FACTIONS.map((faction) => ({ faction, enemy: !!me.foes?.includes(faction) }));
}
