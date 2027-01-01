/**
 * NET-1: which of the things that happen in the world reach the page of one captain. `EARS` has a line for EVERY event: a new one without a
 * line does not compile. Before, every page heard everything: who fired on the other side of the map, what every bot decided and why.
 * The whole story is written by the host (its log of the sea, /logs/sea). Pure.
 */
import { sideKey } from '../sim/villages';
import type { ShipState, SimEvent, World } from '../sim/types';
import { LINE } from './lineWatch';

/**
 * all: told to everybody. own: only the ship it is about (`shipId`). mine: his ship has any part in it. near: mine, or a ship he sees has a
 * part in it, or it happens so near that he hears it. beast: near, but the big ones are heard farther. village: mine, near, or it is about a village of his side. host: for the log of the host.
 */
export type Ears = 'all' | 'own' | 'mine' | 'near' | 'beast' | 'village' | 'host';

export const EARS: Readonly<Record<SimEvent['type'], Ears>> = {
  daylight: 'all', weatherBorn: 'all', weatherGone: 'all', goalDone: 'all', goalFailed: 'all', peace: 'all', respawn: 'all',
  // the beasts of the sea: an alarm for everybody, the rest for those who are there
  whirlpoolBorn: 'all', whirlpoolGone: 'all', krakenBorn: 'all', krakenSlain: 'all', krakenGone: 'all', ghostBorn: 'all', ghostGone: 'all', ghostDestroyed: 'all', ghostFaded: 'own',
  dutchmanBorn: 'all', dutchmanSunk: 'all', dutchmanGone: 'all', sirensBorn: 'beast', sirensGone: 'beast', sirensSong: 'own', hydraBorn: 'beast', hydraRises: 'beast', hydraGone: 'beast', hydraSlain: 'all',
  whirlpoolHit: 'near', krakenGrab: 'near', krakenHit: 'near', ghostCry: 'own', ghostSalvo: 'near', ghostLeap: 'own', dutchmanMet: 'own', dutchmanHit: 'near', dutchmanCurse: 'own', curseEnded: 'own',
  hydraSpit: 'near', hydraFire: 'near', hydraHit: 'near', hydraGrown: 'near', elmo: 'near', lightning: 'near', spoutBorn: 'near', spoutHit: 'near', spoutGone: 'all',
  // the fight
  gunFired: 'near', splash: 'near', landHit: 'near', hit: 'near', wound: 'near', shoreFired: 'near', collision: 'near', sunk: 'near', struck: 'near', rehoisted: 'near', sailsSplit: 'near', jettison: 'near',
  lifeboat: 'near', lifeboatLost: 'near', rescued: 'near', holdFire: 'own', credit: 'mine', lanterns: 'near', offender: 'near', pardoned: 'own', towedFree: 'near', boatsCalled: 'own',
  boarding: 'near', boardWave: 'near', repelled: 'near', parted: 'near', withdrew: 'near', ransom: 'near', yielded: 'near', parleyRefused: 'mine', parleyCounter: 'mine', boardCry: 'mine', battleReport: 'mine', netTimeout: 'mine',
  captured: 'near', prizeAsk: 'mine', prizeChoice: 'near', prizeSold: 'near', prizeLost: 'mine', auction: 'near', salvage: 'mine', oldShipSold: 'mine', oldShipSent: 'mine', oldShipScuttled: 'mine',
  // villages
  villageAlarm: 'village', villageStormed: 'village', villageSiege: 'village', villageRound: 'village', villageTerms: 'village', villageLeft: 'village', villageFired: 'near', villageGunHit: 'near', villageGunBack: 'near',
  villageLanded: 'own', villageWithdraw: 'own', villageDeed: 'own', villageCounter: 'own', villageCrew: 'own', reliefHour: 'village',
  // his own papers, purse and people
  portFee: 'own', portUnpaid: 'own', cargoSold: 'own', debt: 'own', debtPaid: 'own', patched: 'own', bounty: 'mine', bountyRaised: 'own', prizeMoney: 'mine', convoyReward: 'own', toll: 'own', tollRefused: 'own',
  contractAccepted: 'own', contractDone: 'own', contractStage: 'own', contractWait: 'own', contractFailed: 'own', jobNews: 'own', rumourBought: 'own', rumourOver: 'own', refitted: 'own', repute: 'own', bargain: 'own', helpCalled: 'own',
  incident: 'own', incidentDone: 'own', aboardNews: 'own', dice: 'own', captainLevel: 'own', learned: 'own', squadNews: 'own', upkeep: 'own', guardPay: 'own', shareOut: 'own', mutiny: 'own', surgeon: 'own', letter: 'own', peaceBought: 'own', standing: 'own',
  happeningSeen: 'own', happeningTaken: 'own', rumour: 'own', treasureMap: 'own', treasureX: 'own', treasureDug: 'own', digStart: 'own', digStop: 'own', secretFound: 'own', salvaged: 'own', coveRepair: 'own',
  helm: 'own', manoeuvre: 'own', routePoint: 'own', routePlanned: 'own', sighted: 'own', lostSight: 'own', forgotten: 'own',
  // what the others do and think
  cargoLoaded: 'host', tradeDone: 'host', crownAid: 'host', crownTax: 'host', insurance: 'host', rehomed: 'host', happeningBorn: 'host', happeningLost: 'host', postOrder: 'host', pirateTurn: 'host', skills: 'host', targetChosen: 'host',
  convoy: 'host', convoyNote: 'host', escaped: 'host', botLeaves: 'host', botUnstick: 'host', finishDecision: 'host', berthWait: 'host', siegeEnded: 'host', portBlocked: 'host', ramDecision: 'host', rammerLearned: 'host',
};

const SHIP_FIELDS = ['shipId', 'byShipId', 'targetId', 'otherId', 'enemyId', 'friendId', 'victimId', 'ownerId', 'topId', 'shipA', 'shipB'] as const;

/** So far a captain hears the sirens and the hydra (a little more than their own numbers say: the screen asks those). */
export const BEAST_M = 2700;

/** The ships that have a part in it. */
function shipsOf(e: SimEvent): number[] {
  const f = e as unknown as Record<string, unknown>;
  const ids = SHIP_FIELDS.map((k) => f[k]).filter((v): v is number => typeof v === 'number');
  return e.type === 'battleReport' && e.report.defId !== undefined ? [...ids, e.report.defId] : ids;
}

function ofHisVillages(world: World, e: SimEvent, me: ShipState): boolean {
  if (!('villageId' in e)) return false;
  const key = sideKey(world, me);
  if (e.type === 'villageStormed' && e.ownerBefore === key) return true;
  return world.villages?.find((v) => v.id === e.villageId)?.owner === key || !!world.contracts?.some((c) => c.shipId === me.id && c.toVillage === e.villageId);
}

/** What this captain hears of the news, in the same order. `world`: the real one, on the host. */
export function heardBy(world: World, shipId: number, news: readonly SimEvent[]): SimEvent[] {
  const me = world.ships.find((s) => s.id === shipId);
  if (!me) return [...news];
  const inSight = new Set((world.sight?.find((s) => s.shipId === shipId)?.contacts ?? []).filter((c) => c.visible).map((c) => c.id));
  for (const s of world.ships) if (s.prizeOf?.captorId === shipId) inSight.add(s.id); // his prizes write to him
  const out: SimEvent[] = [];
  for (const e of news) {
    const ears = EARS[e.type];
    if (ears === 'host') continue;
    if (ears === 'own' && !('shipId' in e && e.shipId === shipId)) continue;
    if (ears === 'mine' || ears === 'near' || ears === 'beast' || ears === 'village') {
      const part = shipsOf(e);
      const near = (): boolean => part.some((id) => inSight.has(id)) || ('x' in e && 'y' in e && Math.hypot(e.x - me.x, e.y - me.y) <= (ears === 'beast' ? BEAST_M : LINE.nearM));
      if (!part.includes(shipId) && !(ears !== 'mine' && near()) && !(ears === 'village' && ofHisVillages(world, e, me))) continue;
    }
    // A new ship sails for a lost one: that is news for all (the page forgets the old one), but not from where.
    out.push(e.type === 'respawn' && e.shipId !== shipId && !inSight.has(e.shipId) ? { type: 'respawn', shipId: e.shipId, x: 0, y: 0 } : e);
  }
  return out;
}
