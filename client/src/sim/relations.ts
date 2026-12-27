// E1-4 (your idea 15 Dec): how a port treats a ship by her flag. Pure: no Phaser.
//  - own: the port's own nation: dues are halved;
//  - friend: the Dutch (friends of every nation, as the guilds trade with all): the plain dues;
//  - neutral: a nation that is not at war with the port's: dues one and a half times (no such pair yet: all three nations
//    are at war in `data/relations.json`, a treaty can change that later);
//  - enemy: a nation at war with the port's, and pirates in a nation's port: three times the dues, the hull and the sails are
//    mended but no powder and no new hands.
// A pirate haven treats pirates as its own and everybody else as neutral (they come to smuggle). A port without an owner
// (a test sea) treats everybody as a friend.

import relationsJson from '../data/relations.json';
import type { Port } from './port';
import type { ShipState } from './types';

export type Relation = 'own' | 'friend' | 'neutral' | 'enemy';
export type Service = 'ammo' | 'crew';

interface RelationParams {
  war: string[][];
  dues: Record<Relation, number>;
  refuse: Partial<Record<Relation, Service[]>>;
  classFee: Record<string, number>;
}

export const RELATIONS: RelationParams = relationsJson as RelationParams;

/** Are these two nations at war (the table in data/relations.json)? */
export function atWar(a: string, b: string, p: RelationParams = RELATIONS): boolean {
  return p.war.some(([x, y]) => (x === a && y === b) || (x === b && y === a));
}

/** The port's view of this ship (by her own flag: inside the safe water nobody hides it). */
export function relationOf(ship: Pick<ShipState, 'nation' | 'foes' | 'patron'>, port: Pick<Port, 'owner'>, p: RelationParams = RELATIONS): Relation {
  const owner = port.owner;
  const flag = ship.nation;
  if (!owner || !flag) return 'friend';
  if (ship.foes?.includes(owner)) return 'enemy'; // CR-0: a free captain who attacked this side
  if (owner === flag || owner === ship.patron) return 'own'; // CR-3a: a letter of marque
  if (owner === 'pirates') return 'neutral';
  if (flag === 'netherlands') return 'friend';
  if (flag === 'pirates') return 'enemy';
  return atWar(owner, flag, p) ? 'enemy' : 'neutral';
}

/** The port's dues for this ship: the base fee, by her class, times the relation's factor (rounded to whole gold). */
export function feeFor(ship: Pick<ShipState, 'nation' | 'shipClass' | 'foes' | 'patron'>, port: Pick<Port, 'owner'>, baseFee: number, p: RelationParams = RELATIONS): number {
  return Math.round(baseFee * (p.classFee[ship.shipClass] ?? 1) * p.dues[relationOf(ship, port, p)]);
}

/** Does the port sell her this (powder and ball, new hands)? */
export function serves(ship: Pick<ShipState, 'nation' | 'foes' | 'patron'>, port: Pick<Port, 'owner'>, service: Service, p: RelationParams = RELATIONS): boolean {
  return !(p.refuse[relationOf(ship, port, p)] ?? []).includes(service);
}
