// MP-12 (developer's decisions of 11 Dec): winning points for a sinking go to everybody who hurt the ship, by how much
// they hurt it (hull + sails + crew, each as a share of what the ship had), and the last ball adds a small bonus.
// No gold for a sinking (gold comes from contracts, later). A capture by boarding is worth a whole point to the boarder.
// Pure rules: no random draw. The ledger is plain JSON in `world.credit`.

import { ABANDONED } from './causes';
import { SHIP_CLASSES } from './data';
import { allied } from './fireLine';
import type { CreditParams, ShipState, World } from './types';
import creditJson from '../data/credit.json';

export const CREDIT: CreditParams = creditJson;

/** What a hit is worth in the ledger: the shares of hull, sails and crew it took, each times its weight. */
export function hitWeight(ship: ShipState, hullLost: number, sailsLost: number, crewLost: number, p: CreditParams = CREDIT): number {
  const params = SHIP_CLASSES[ship.shipClass];
  if (!params) return 0;
  const part = (lost: number, full: number): number => (full > 0 ? lost / full : 0);
  return p.hullWeight * part(hullLost, params.hullPoints) + p.sailWeight * part(sailsLost, params.sailPoints) + p.crewWeight * part(crewLost, params.crew);
}

/**
 * The shares of one sinking: contributions of the enemy ships that hurt it, scaled to 1 - lastBallShare, and the last ball's
 * shooter gets lastBallShare on top. A killer that is no enemy (a friend, the shore, an abandoned hull) gets no bonus: then the
 * contributions share the whole point. Nothing to share (nobody hurt it, no enemy killer): an empty list.
 */
export function sinkShares(ledger: Readonly<Record<number, number>>, killerId: number | undefined, p: CreditParams = CREDIT): { id: number; share: number }[] {
  const ids = Object.keys(ledger).map(Number).sort((a, b) => a - b);
  const total = ids.reduce((sum, id) => sum + (ledger[id] ?? 0), 0);
  const bonus = killerId !== undefined ? p.lastBallShare : 0;
  const shares = new Map<number, number>();
  if (total > 0) for (const id of ids) shares.set(id, ((ledger[id] ?? 0) / total) * (1 - bonus));
  if (killerId !== undefined) shares.set(killerId, (shares.get(killerId) ?? 0) + (total > 0 ? bonus : 1));
  else if (total > 0) for (const id of ids) shares.set(id, (shares.get(id) ?? 0) / (1 - bonus || 1));
  return [...shares.entries()].map(([id, share]) => ({ id, share })).sort((a, b) => b.share - a.share || a.id - b.id);
}

function enemies(world: World, aId: number, bId: number): boolean {
  const a = world.ships.find((s) => s.id === aId);
  const b = world.ships.find((s) => s.id === bId);
  return !!a && !!b && !allied(world, a, b);
}

/** One step, after stepWorld: fills the ledger from hits, and on a sinking pushes a `credit` event and adds the points. */
export function stepCredit(world: World, p: CreditParams = CREDIT): void {
  const c = (world.credit ??= { damage: {}, points: {}, sinks: {} });
  for (const e of [...world.events]) {
    if (e.type === 'hit') {
      if (e.byShipId < 0 || e.byShipId === e.shipId || !enemies(world, e.byShipId, e.shipId)) continue;
      const victim = world.ships.find((s) => s.id === e.shipId);
      if (!victim) continue;
      const w = hitWeight(victim, e.hullLost, e.sailsLost, e.crewLost, p);
      if (w <= 0) continue;
      const ledger = (c.damage[e.shipId] ??= {});
      ledger[e.byShipId] = (ledger[e.byShipId] ?? 0) + w;
    } else if (e.type === 'sunk') {
      const ledger = c.damage[e.shipId] ?? {};
      delete c.damage[e.shipId];
      if (e.byShipId === ABANDONED) continue; // an abandoned hull (the player took a ship): no win
      const killer = e.byShipId >= 0 && e.byShipId !== e.shipId && enemies(world, e.byShipId, e.shipId) ? e.byShipId : undefined;
      const shares = sinkShares(ledger, killer, p);
      if (shares.length === 0) continue;
      for (const s of shares) c.points[s.id] = (c.points[s.id] ?? 0) + s.share * p.sinkPoints;
      const topId = shares[0]!.id;
      c.sinks[topId] = (c.sinks[topId] ?? 0) + 1;
      world.events.push({ type: 'credit', shipId: e.shipId, topId, shares });
    } else if (e.type === 'captured') {
      delete c.damage[e.shipId];
      c.points[e.byShipId] = (c.points[e.byShipId] ?? 0) + p.capturePoints;
    } else if (e.type === 'prizeSold' || e.type === 'prizeLost' || e.type === 'escaped') {
      delete c.damage[e.shipId];
    }
  }
}
