import { dayNumber } from '../../sim/daylight';
import { headingRadToBearingDeg, twaDeg } from '../../sim/angles';
import { DAMAGE, SHIP_CLASSES, ISLANDS } from '../../sim/data';
import { touchesLand } from '../../sim/land';
import { PORTS } from '../../sim/port';
import type { World } from '../../sim/types';
import { who, calledShip, placeText, windText } from './words';
import type { ArenaLog } from '../arenaLog';

/** 3r: the ring round a port in which ships are counted as crowding it (the safe water and the approach). */
const CROWD_M = 700;

/** M3b 3j: a grounding this soon after the ship's last one counts as a repeat of the same trap. */
const REPEAT_AGROUND_SECONDS = 60;

/** A ship aground longer than this is "stuck": it gets a line of its own. */
export const STUCK_SECONDS = 20;

/** What this chapter takes from the book. */
type Book = Pick<
  ArenaLog,
  'add' | 'portStats' | 'tally' | 'warn'
>;

/** AU2-12: what is looked at once a second: ships aground or on land, ships in port, the wind. */
export class WatchChapter {
  private readonly log: Book;

  constructor(log: Book) {
    this.log = log;
  }

  private agroundSince = new Map<number, number>();
  private lastAgroundAt = new Map<number, number>();
  private stuckWarned = new Set<number>();
  private onLandWarned = new Set<number>();
  private nextWatch = 0;
  private lastWind: { fromRad: number; strength: number } | null = null;
  private inPort = new Map<number, number>();
  private portVisits: number[] = [];
  private portCrowdSeconds: number[] = []; // ship-seconds spent within CROWD_M of the port (safe water included)
  private portCrowdMax: number[] = [];

  /**
   * 3r (your log 2 Dec: Havana got 6 lines in 2 h): a line `PORT:` when a ship comes into a port's safe water and when it
   * leaves, and a count of the ships round each port (within CROWD_M) for the summary: seconds and the most at one time.
   */
  private watchPorts(world: World, now: number): void {
    const near: number[] = PORTS.map(() => 0);
    for (const ship of world.ships) {
      const was = this.inPort.get(ship.id);
      if (ship.sunk) {
        if (was !== undefined) this.inPort.delete(ship.id);
        continue;
      }
      let at: number | undefined;
      PORTS.forEach((port, k) => {
        const d = Math.hypot(port.x - ship.x, port.y - ship.y);
        if (d <= CROWD_M) near[k]!++;
        // Inside the safe water; leaving needs 20 m more, so that a ship on the edge does not flicker.
        if (d <= DAMAGE.port.safeRange + (was === k ? 20 : 0)) at = k;
      });
      if (at !== was) {
        if (was !== undefined) this.log.add(now, `PORT: ${who(world, ship.id)} leaves the safe water of ${PORTS[was]?.name ?? '?'}`);
        if (at !== undefined) {
          this.portVisits[at] = (this.portVisits[at] ?? 0) + 1;
          this.log.portStats.enter(ship, at, calledShip(world, ship.id), dayNumber(world));
          this.log.add(now, `PORT: ${who(world, ship.id)} comes into the safe water of ${PORTS[at]?.name ?? '?'}`);
          this.inPort.set(ship.id, at);
        } else this.inPort.delete(ship.id);
      }
    }
    near.forEach((n, k) => {
      this.portCrowdSeconds[k] = (this.portCrowdSeconds[k] ?? 0) + n; // watch() runs once a second
      if (n > (this.portCrowdMax[k] ?? 0)) this.portCrowdMax[k] = n;
    });
  }

  /** Aground and on-land checks, and the wind, once a second of game time. */
  watch(world: World, now: number): void {
    if (now < this.nextWatch) return;
    this.nextWatch = now + 1;
    this.watchPorts(world, now);
    for (const ship of world.ships) {
      if (ship.sunk) {
        this.endAground(now, ship.id, false, world);
        continue;
      }
      if (ship.aground && !this.agroundSince.has(ship.id)) {
        this.agroundSince.set(ship.id, now);
        this.log.tally(ship.shipClass).agroundCount++;
        const lastAt = this.lastAgroundAt.get(ship.id);
        if (lastAt !== undefined && now - lastAt <= REPEAT_AGROUND_SECONDS) this.log.tally(ship.shipClass).agroundRepeats++;
        this.lastAgroundAt.set(ship.id, now);
        const bot = world.bots.find((b) => b.shipId === ship.id);
        const how = bot ? ` [mode ${bot.mode}, heading ${Math.round((ship.headingRad * 180) / Math.PI + 360) % 360}°, ${bot.route ? 'on a route' : 'no route'}]` : '';
        this.log.add(now, `${who(world, ship.id)} runs aground at ${placeText(ship.x, ship.y)}${how}`);
      } else if (!ship.aground) this.endAground(now, ship.id, true, world);
      const since = this.agroundSince.get(ship.id);
      if (since !== undefined && now - since > STUCK_SECONDS && !this.stuckWarned.has(ship.id)) {
        this.stuckWarned.add(ship.id);
        this.log.tally(ship.shipClass).stuck++;
        const mode = world.bots.find((b) => b.shipId === ship.id)?.mode ?? '?';
        this.log.warn(now, `${who(world, ship.id)} is stuck aground for over ${STUCK_SECONDS} s (mode ${mode}, hull ${Math.round(ship.hull)}) at ${placeText(ship.x, ship.y)}`);
      }
      // A ship whose hull touches land without being "aground": it was put there (a spawn) or the collision test missed it.
      const params = SHIP_CLASSES[ship.shipClass];
      const onLand = !!params && !ship.aground && touchesLand(ship, params, ISLANDS);
      if (onLand && !this.onLandWarned.has(ship.id)) {
        this.onLandWarned.add(ship.id);
        this.log.warn(now, `${who(world, ship.id)} is ON LAND, not aground, at ${placeText(ship.x, ship.y)}, heading ${Math.round(headingRadToBearingDeg(ship.headingRad))}\u00b0`);
      } else if (!onLand) this.onLandWarned.delete(ship.id);
    }
    // The wind: a line when it has turned 15 degrees or changed by 0.1 since the last line.
    const w = world.wind;
    const last = this.lastWind;
    if (!last || Math.abs(twaDeg(w.fromRad, last.fromRad)) >= 15 || Math.abs(w.strength - last.strength) >= 0.1) {
      this.lastWind = { fromRad: w.fromRad, strength: w.strength };
      this.log.add(now, `wind now ${windText(w.fromRad, w.strength)}`);
    }
  }

  endAground(now: number, shipId: number, floated: boolean, world?: World): void {
    const since = this.agroundSince.get(shipId);
    if (since === undefined) return;
    this.agroundSince.delete(shipId);
    this.stuckWarned.delete(shipId);
    const kind = world?.ships.find((s) => s.id === shipId)?.shipClass;
    const seconds = now - since;
    if (kind) this.log.tally(kind).agroundSeconds += seconds;
    if (floated && world && seconds >= 3) this.log.add(now, `${who(world, shipId)} floats free after ${Math.round(seconds)} s aground`);
  }

  /** 3r: visits and crowding per port. */
  sumPorts(): string[] {
    const out: string[] = [];
    out.push(`   ports (visits into the safe water / ship-minutes within ${CROWD_M} m / most ships there at once): ${PORTS.map((p, k) => `${p.name} ${this.portVisits[k] ?? 0} / ${Math.round((this.portCrowdSeconds[k] ?? 0) / 60)} / ${this.portCrowdMax[k] ?? 0}`).join('; ')}`);
    out.push(`   port service since the start (traders, of them loaded / warships / offenders, of them sunk): ${PORTS.map((p, k) => { const c = this.log.portStats.counts[k]; return `${p.name} ${c?.traders ?? 0} (${c?.loaded ?? 0}) / ${c?.warships ?? 0} / ${c?.offenders ?? 0} (${c?.offendersSunk ?? 0})`; }).join('; ')}`);
    return out;
  }
}
