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
import { priceWith } from './standing';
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

type Asked = Pick<ShipState, 'nation' | 'foes' | 'patron' | 'repute' | 'haggle'>;

/** REP-1: what this port asks of her captain, times the price list: her flag, what the port thinks of him, and what he haggles off (yards and repair). */
export function priceFactor(ship: Asked, port: Pick<Port, 'owner'>, haggles = false, p: RelationParams = RELATIONS): number {
  return priceWith(p.dues[relationOf(ship, port, p)] ?? 1, ship, port.owner, haggles ? (ship.haggle ?? 1) : 1);
}

/** The port's dues for this ship: the base fee, by her class, times the port's factor for her (whole gold; what has a price costs at least 1). */
export function feeFor(ship: Asked & Pick<ShipState, 'shipClass'>, port: Pick<Port, 'owner'>, baseFee: number, p: RelationParams = RELATIONS): number {
  return Math.max(baseFee > 0 ? 1 : 0, Math.round(baseFee * (p.classFee[ship.shipClass] ?? 1) * priceFactor(ship, port, false, p)));
}

/** Does the port sell her this (powder and ball, new hands)? */
export function serves(ship: Pick<ShipState, 'nation' | 'foes' | 'patron'>, port: Pick<Port, 'owner'>, service: Service, p: RelationParams = RELATIONS): boolean {
  return !(p.refuse[relationOf(ship, port, p)] ?? []).includes(service);
}
