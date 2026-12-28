import type { SimEvent } from '../sim/types';

/** The counters of your own ship in this battle (AU2-5: they stood as eight fields of SeaScene). */
export interface BattleCounters {
  ballsFired: number; // your balls since the last reset by hand (the panel)
  hullHits: number; // ... and their hits
  enemyBalls: number;
  enemyHullHits: number; // on you
  myDuelHullHits: number; // your hits in this battle (never reset by hand)
  sunkBy: number; // the ship that sank you (for the banner)
  capturedBy: number; // the ship that took yours by boarding
  lastPlunder: { gold: number; cargoT: number; joined: number } | null; // for the window PLUNDER
}

export function newCounters(): BattleCounters {
  return { ballsFired: 0, hullHits: 0, enemyBalls: 0, enemyHullHits: 0, myDuelHullHits: 0, sunkBy: 0, capturedBy: 0, lastPlunder: null };
}

export function countEvent(c: BattleCounters, e: SimEvent, myId: number): void {
  if (e.type === 'gunFired') {
    if (e.shipId === myId) c.ballsFired++;
    else c.enemyBalls++;
  }
  if (e.type === 'hit' && e.zone === 'hull') {
    if (e.byShipId === myId) {
      c.hullHits++;
      c.myDuelHullHits++;
    } else if (e.shipId === myId) c.enemyHullHits++;
  }
  if (e.type === 'sunk' && e.shipId === myId) c.sunkBy = e.byShipId;
  if (e.type === 'captured') {
    if (e.byShipId === myId) c.lastPlunder = { gold: e.gold, cargoT: e.cargoT, joined: e.joined };
    if (e.shipId === myId) c.capturedBy = e.byShipId;
  }
}
