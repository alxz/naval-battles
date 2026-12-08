// M4c-8 (your test 8 Dec): where a new ship appears after yours was lost. Not at the place of the wreck (a port's shore guns
// shot the new ship again), but in the centre of the nearest port of your side: a pirate in a pirate haven, a Navy captain in a
// port of his nation. A renegade has no friends: the open sea, out of reach of any port's guns. Pure: no Phaser, no randomness.
import type { PlayerSide } from '../sim/sides';

export interface RespawnPort {
  name: string;
  owner?: string | null;
  haven?: boolean;
  x: number;
  y: number;
}

export interface Respawn {
  x: number;
  y: number;
  port: string | null; // the port the ship starts in (null: open sea)
}

/** How far from a port a renegade starts: outside the reach of its shore guns (about 450 m, data/damage.json). */
export const RENEGADE_CLEAR_M = 700;

/** Is this port a friend of your side? */
export function friendlyPort(side: PlayerSide, navyNation: string, p: RespawnPort): boolean {
  if (side === 'renegade') return false;
  if (side === 'pirate') return p.haven === true || p.owner === 'pirates';
  return p.owner === navyNation;
}

function nearest<T extends { x: number; y: number }>(list: readonly T[], from: { x: number; y: number }): T | null {
  let best: T | null = null;
  let bestD = Infinity;
  for (const p of list) {
    const d = Math.hypot(p.x - from.x, p.y - from.y);
    if (d < bestD) {
      best = p;
      bestD = d;
    }
  }
  return best;
}

export function respawnSpot(side: PlayerSide, navyNation: string, from: { x: number; y: number }, ports: readonly RespawnPort[]): Respawn {
  const mine = nearest(ports.filter((p) => friendlyPort(side, navyNation, p)), from);
  if (mine) return { x: mine.x, y: mine.y, port: mine.name };
  // No friendly port (a renegade; or a map with none): the open sea, clear of the nearest port.
  const near = nearest(ports, from);
  if (!near) return { x: from.x, y: from.y, port: null };
  const d = Math.hypot(from.x - near.x, from.y - near.y);
  if (d >= RENEGADE_CLEAR_M) return { x: from.x, y: from.y, port: null };
  const a = d > 1 ? Math.atan2(from.y - near.y, from.x - near.x) : 0;
  return { x: near.x + Math.cos(a) * RENEGADE_CLEAR_M, y: near.y + Math.sin(a) * RENEGADE_CLEAR_M, port: null };
}

/** The heading with the longest free water ahead (16 directions, steps of 25 m up to 800 m); `blocked` tells land or the edge. */
export function seaHeading(x: number, y: number, blocked: (x: number, y: number) => boolean): number {
  let best = 0;
  let bestRun = -1;
  for (let k = 0; k < 16; k++) {
    const h = (k * Math.PI) / 8;
    let run = 0;
    while (run < 800 && !blocked(x + Math.cos(h) * (run + 25), y + Math.sin(h) * (run + 25))) run += 25;
    if (run > bestRun) {
      bestRun = run;
      best = h;
    }
  }
  return best;
}
