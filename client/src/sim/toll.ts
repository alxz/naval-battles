// VIL-8 (your yes 14 Dec): village toll posts. A village that flies a flag and has a working gun takes a toll from a foreign
// merchant that passes within its guns' reach, once a voyage. The port she loaded at pays; a port of the village's nation
// gets the gold. A port with no gold cannot pay: the guns fire at her (sim/villageGuns.ts). Pure rules, no random numbers;
// numbers in data/villages.json `toll`.

import { isHuman } from './captains';
import { SHIP_CLASSES } from './data';
import { PORTS, type Port } from './port';
import type { ShipState, Village, VillageParams, World } from './types';
import { villageBears, villageGunSpots } from './villageGuns';
import { VILLAGES, sideKey, villageGunCount } from './villages';

/** Is she within reach of a working gun of this village? */
export function underGuns(world: World, v: Village, ship: ShipState, p: VillageParams = VILLAGES): boolean {
  if (Math.hypot(ship.x - v.pierX, ship.y - v.pierY) > p.guns.rangeM + 200) return false;
  const spots = villageGunSpots(v, p);
  for (let i = 0; i < villageGunCount(v, p); i++) {
    const spot = spots[i];
    if (spot && (v.gunDownUntil?.[i] ?? 0) <= world.tick && villageBears(v, spot, ship, p)) return true;
  }
  return false;
}

/** Does this village ask this ship for a toll at all: a bot merchant on a voyage, not of the holder's side, not yet asked. */
export function tollAsked(world: World, v: Village, ship: ShipState): boolean {
  if (ship.sunk || ship.struck || ship.prizeOf || !ship.consign || isHuman(world, ship.id)) return false;
  if (!SHIP_CLASSES[ship.shipClass]?.trader || v.owner === 'locals') return false;
  if (ship.tollPaid?.includes(v.id) || ship.tollOwed?.includes(v.id)) return false;
  return sideKey(world, ship) !== v.owner;
}

/** The port of the village's holder that gets the toll: its nation's (or a pirate haven) nearest to the village, or -1. */
export function tollPort(v: Village, ports: readonly Port[] = PORTS): number {
  let best = -1;
  let bestD = Infinity;
  ports.forEach((port, k) => {
    if (port.owner !== v.owner) return;
    const d = Math.hypot(port.x - v.x, port.y - v.y);
    if (d < bestD) {
      bestD = d;
      best = k;
    }
  });
  return best;
}

/** The gold goes to the holder: a port of its nation, a renegade's own purse, else the village's chest. */
function give(world: World, v: Village, gold: number, p: VillageParams): number {
  const at = tollPort(v);
  const money = world.economy?.ports[at];
  if (money) {
    money.treasury += gold;
    money.tolls = (money.tolls ?? 0) + gold;
    return at;
  }
  const renegade = v.owner.startsWith('renegade:') ? world.ships.find((s) => `renegade:${s.id}` === v.owner) : undefined;
  if (renegade) renegade.gold = (renegade.gold ?? 0) + gold;
  else v.treasury = Math.min(p.treasuryCap, v.treasury + gold);
  return -1;
}

/** Once a second: every merchant that has come under a foreign village's guns pays, or is marked to be fired at. */
export function stepTolls(world: World, p: VillageParams = VILLAGES): void {
  const eco = world.economy;
  if (!world.villages || !eco || world.tick % 30 !== 0) return;
  const armed = world.villages.filter((v) => villageGunCount(v, p) > 0);
  for (const ship of world.ships) {
    for (const v of armed) {
      if (!tollAsked(world, v, ship) || !underGuns(world, v, ship, p)) continue;
      const from = ship.consign!.from;
      const payer = eco.ports[from];
      if (!payer) continue;
      if (payer.treasury >= p.toll.gold) {
        payer.treasury -= p.toll.gold;
        payer.tollsPaid = (payer.tollsPaid ?? 0) + p.toll.gold;
        (ship.tollPaid ??= []).push(v.id);
        const toPort = give(world, v, p.toll.gold, p);
        world.events.push({ type: 'toll', shipId: ship.id, villageId: v.id, port: from, toPort, gold: p.toll.gold });
      } else {
        (ship.tollOwed ??= []).push(v.id);
        world.events.push({ type: 'tollRefused', shipId: ship.id, villageId: v.id, port: from });
      }
    }
  }
}
