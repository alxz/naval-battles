// LS-5b (your test 18 Dec): the player has no coordinate grid, so a message says WHERE in a seaman's words:
// the distance and direction from your ship, and the nearest named place on the chart (a port, or an island by its name).
import { ISLANDS } from '../sim/data';
import { distanceToLand } from '../sim/land';
import { PORTS } from '../sim/port';
import { relativeWords } from './finds';
import type { Island } from '../sim/types';

const COMPASS = ['NORTH', 'NORTH-EAST', 'EAST', 'SOUTH-EAST', 'SOUTH', 'SOUTH-WEST', 'WEST', 'NORTH-WEST'];

/** The compass word of the direction from a to b (x east, y south: north is -y). */
export function compassWords(from: { x: number; y: number }, to: { x: number; y: number }): string {
  const deg = (Math.atan2(to.x - from.x, -(to.y - from.y)) * 180) / Math.PI; // 0 = north, clockwise
  return COMPASS[Math.round((((deg % 360) + 360) % 360) / 45) % 8]!;
}

/** The nearest named place to a point: "NEAR PORT ROYAL", "2 KM SOUTH-EAST OF ISLET 25" (metres rounded to 100). */
export function nearName(at: { x: number; y: number }, islands: readonly Island[] = ISLANDS): string {
  let port: { name: string; d: number; x: number; y: number } | null = null;
  for (const p of PORTS) {
    const d = Math.hypot(p.x - at.x, p.y - at.y);
    if (!port || d < port.d) port = { name: p.name, d, x: p.x, y: p.y };
  }
  if (port && port.d <= 3500) return port.d < 600 ? `NEAR ${port.name.toUpperCase()}` : `${roundM(port.d)} M ${compassWords(port, at)} OF ${port.name.toUpperCase()}`;
  const land = distanceToLand(at.x, at.y, islands);
  const isl = islands.find((i) => i.name === land.name && i.kind !== 'structure');
  if (!isl || !Number.isFinite(land.distance)) return port ? `${roundM(port.d)} M ${compassWords(port, at)} OF ${port.name.toUpperCase()}` : 'IN OPEN WATER';
  if (land.distance < 700) return `OFF ${land.name.toUpperCase()}`;
  let best = isl.points[0]!;
  for (const q of isl.points) if (Math.hypot(q.x - at.x, q.y - at.y) < Math.hypot(best.x - at.x, best.y - at.y)) best = q;
  return `${roundM(land.distance)} M ${compassWords(best, at)} OF ${land.name.toUpperCase()}`;
}

function roundM(d: number): string {
  const step = d >= 2000 ? 500 : 100;
  const v = Math.max(step, Math.round(d / step) * step);
  return v >= 1000 ? `${(v / 1000).toFixed(v % 1000 === 0 ? 0 : 1)} K` : `${v}`;
}

/** "ABOUT 1500 M ON THE STARBOARD BOW, NEAR PORT ROYAL" (from the ship), or only the near-name without a ship. */
export function whereWords(me: { x: number; y: number; headingRad: number } | undefined, at: { x: number; y: number }, islands: readonly Island[] = ISLANDS): string {
  const near = nearName(at, islands);
  if (!me) return near;
  const d = Math.round(Math.hypot(at.x - me.x, at.y - me.y) / 100) * 100;
  return `ABOUT ${d} M ${relativeWords(me, at)}, ${near}`;
}
