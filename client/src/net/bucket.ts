// MOB-5: a limit for the messages of one line ("token bucket"): the bucket holds `burst` tokens and gets `perSecond` new ones; a message takes one.
// A captain in a hot fight sends some 10-20 a second; a script that sends thousands gets nowhere. Pure.
export class Bucket {
  private left: number;
  private atMs: number;
  /** Messages refused so far. */
  refused = 0;
  private readonly perSecond: number;
  private readonly burst: number;

  constructor(perSecond: number, burst: number, nowMs: number) {
    this.perSecond = perSecond;
    this.burst = burst;
    this.left = burst;
    this.atMs = nowMs;
  }

  take(nowMs: number): boolean {
    this.left = Math.min(this.burst, this.left + (Math.max(0, nowMs - this.atMs) / 1000) * this.perSecond);
    this.atMs = nowMs;
    if (this.left < 1) {
      this.refused += 1;
      return false;
    }
    this.left -= 1;
    return true;
  }
}
