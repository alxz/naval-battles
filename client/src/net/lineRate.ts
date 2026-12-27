// MOB-5: how fast one player's line can take the snapshots. The internet line of a phone is sometimes narrow; when the host sends more than fits, the
// rest waits in a queue and the picture falls seconds behind (the "lag" of an online game). So the page tells what it has got (`got`, 4 times a second),
// and the host looks how far that is behind what it sent: too far = send nothing until the queue is empty, and less often afterwards.
// Nothing is lost: the next patch holds all that changed since the last one. Pure; the numbers: data/lanLine.json.
import { LINE } from './lineWatch';

export class LineRate {
  /** Steps between two snapshots now (1 = 30 a second). */
  every: number;
  holding = false;
  /** Times the line was too full (for the log). */
  holds = 0;
  private readonly fastest: number;
  private usual = Infinity; // the least delay seen: the way there and back of this line
  private calm = 0;
  private sinceHold = Infinity;
  private needCalm = LINE.calmSeconds;

  constructor(fastest: number) {
    this.fastest = fastest;
    this.every = fastest;
  }

  /** `behind`: seconds between the newest snapshot sent and the newest one the page has told about; `dt`: seconds since the last look. */
  look(behind: number, dt: number): void {
    if (this.holding) {
      if (behind > Math.min(this.usual, 0.5) + LINE.releaseSeconds) return;
      this.holding = false;
      this.calm = 0;
      return;
    }
    this.sinceHold += dt;
    this.usual = Math.min(this.usual + 0.01 * dt, behind); // (rises slowly: a phone that went from Wi-Fi to mobile has a longer way)
    const extra = behind - this.usual;
    if (extra > LINE.holdSeconds) {
      this.holding = true;
      this.holds += 1;
      // One stop alone (the Wi-Fi blinked, the phone was busy loading) is no narrow line: only a second one soon after slows the pace.
      if (this.sinceHold < LINE.againSeconds) {
        if (this.every > this.fastest) this.needCalm = Math.min(60, this.needCalm * 2); // it was too fast before too: wait longer before the next try
        this.every = Math.min(Math.max(LINE.slowestEvery, this.fastest), this.every + 1);
      }
      this.sinceHold = 0;
      return;
    }
    this.calm = extra < LINE.holdSeconds / 2 ? this.calm + dt : 0;
    if (this.calm >= this.needCalm && this.every > this.fastest) {
      this.every -= 1;
      this.calm = 0;
    }
  }
}
