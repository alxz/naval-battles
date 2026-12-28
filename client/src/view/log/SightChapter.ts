import { lightNow } from '../../sim/daylight';
import type { SimEvent, World } from '../../sim/types';
import { sightedLine, lostSightLine } from './words';
import type { ArenaLog } from '../arenaLog';

/** What this chapter takes from the book. */
type Book = Pick<
  ArenaLog,
  'sea' | 'add'
>;

/** AU2-12: who saw whom (M4b): counted; a line only when a ship comes into view or is lost. */
export class SightChapter {
  private readonly log: Book;

  constructor(log: Book) {
    this.log = log;
  }

  private sightSamples = 0; // how many updates of the lists were counted
  private sightVisible = 0; // ... and how many ships were in view in all of them
  // M4b step 1 (perception): how often ships saw, lost and forgot each other (counted, not written line by line).
  private sightFirst = 0;
  private sightBetter = 0;
  private sightAgain = 0; // M4b step 4: back in view after it was lost
  private sightLost = 0;
  private sightForgotten = 0;

  /** How many ships are in view, for the average. */
  sample(world: World): void {
    for (const s of world.sight ?? []) {
      this.sightSamples++;
      this.sightVisible += s.contacts.filter((c) => c.visible).length;
    }
  }

  /** Who saw whom (M4b). */
  tell(e: SimEvent, now: number, world: World): void {
    if (e.type === 'sighted') {
      if (e.first) this.sightFirst++;
      else if (e.again) this.sightAgain++;
      else this.sightBetter++;
      // M4b step 4: a line when a ship comes into view (first time or again), not for a better level.
      const dark = lightNow(world) < 0.5; // LS-2: sightings at night are marked and counted
      if ((e.first || e.again) && dark) this.log.sea.nightSightings.push(e.distance);
      if (e.first || e.again) this.log.add(now, sightedLine(world, e.shipId, e.otherId, e.levelNow ?? e.level, e.distance, !e.first, e.heard) + (dark ? ' (night)' : ''));
    }
    if (e.type === 'lostSight') {
      this.sightLost++;
      this.log.add(now, lostSightLine(world, e.shipId, e.otherId, e.x, e.y, e.distance, e.why));
    }
    if (e.type === 'forgotten') this.sightForgotten++;
  }

  /** Who saw whom. */
  sumSight(): string[] {
    const out: string[] = [];
    out.push(`   sight (M4b): ships sighted ${this.sightFirst}x (a better level ${this.sightBetter}x, back in view ${this.sightAgain}x), lost from view ${this.sightLost}x, forgotten ${this.sightForgotten}x; a ship had on average ${(this.sightSamples > 0 ? this.sightVisible / this.sightSamples : 0).toFixed(1)} others in view`);
    return out;
  }
}
