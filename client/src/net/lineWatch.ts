// MOB-4: the line to the LAN host when a phone sleeps, loses the Wi-Fi and comes back. A socket does not say that it is dead: a phone that woke up
// may hold one that looks open for minutes. So the page listens: the host speaks 30 times a second, a few seconds of silence mean the line is gone.
// Pure rules (the numbers: data/lanLine.json); net/lanClient.ts keeps the clocks, scenes/SeaScene.ts acts.
import lineJson from '../data/lanLine.json';
import type { LanStatus } from './lanClient';

export const LINE = lineJson;

export interface LineNow {
  status: LanStatus;
  /** Seconds since the host was last heard. */
  silent: number;
  /** Seconds since the last try to connect began. */
  sinceTry: number;
  /** Tries since the line was lost. */
  tries: number;
}

/** `fine`: play on; `wait`: the line is gone, the next try comes later; `connect`: try now. */
export type LineStep = 'fine' | 'wait' | 'connect';

/** How long to wait before try number `tries` (0 = the first one). */
export function retryAfter(tries: number): number {
  return LINE.retrySeconds[Math.min(tries, LINE.retrySeconds.length - 1)]!;
}

export function lineStep(n: LineNow): LineStep {
  if (n.status === 'idle') return 'fine';
  if (n.status === 'joined' || n.status === 'lobby') return n.silent > LINE.silentSeconds ? 'connect' : 'fine';
  if (n.status === 'connecting') return n.sinceTry > LINE.trySeconds ? 'connect' : 'wait'; // (a Wi-Fi that is not up yet swallows the first try)
  return n.sinceTry >= retryAfter(n.tries) ? 'connect' : 'wait';
}

export interface Berth {
  seed: number;
  shipId: number;
  tick: number;
}

/** Back on the line: is it the same game and the same ship, so that the screen may simply go on? Else the page loads again. */
export function sameBerth(before: Berth, now: Berth): boolean {
  return before.seed === now.seed && before.shipId === now.shipId && now.tick >= before.tick;
}

/** The message for a captain who was away (hull in %; `course`: the ship still follows his course). `short`: the few words over the sea; the rest is in the log. */
export function backWords(awaySeconds: number, hullBefore: number, hullNow: number, course: boolean): { title: string; line: string; good: boolean; short: string } {
  const s = Math.max(0, Math.round(awaySeconds));
  const time = s < 90 ? `${s} s` : `${Math.round(s / 60)} min`;
  const hurt = Math.round(hullBefore) - Math.round(hullNow);
  return { title: 'BACK ABOARD', line: `Away ${time}. ${hurt > 0 ? `Hull -${hurt}%` : 'No damage'}${course ? '' : '. Set your course again'}`, good: hurt <= 0, short: `BACK ABOARD${hurt > 0 ? `. HULL -${hurt}%` : course ? '' : '. SET YOUR COURSE'}` };
}

export interface MarkStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const MARK = 'naval.lanAway';

/** The page goes to sleep aboard a ship of `host`: if the phone throws the page away, the next page goes straight back. */
export function markAway(store: MarkStore | null, host: string, now: number): void {
  try {
    store?.setItem(MARK, JSON.stringify({ host, at: now }));
  } catch {
    // storage may be refused: the name is asked again
  }
}

export function clearAway(store: MarkStore | null): void {
  try {
    store?.removeItem(MARK);
  } catch {
    // as above
  }
}

/** Was this page asleep aboard a ship of this host a short time ago? The mark is used once. */
export function takeAway(store: MarkStore | null, host: string, now: number): boolean {
  try {
    const text = store?.getItem(MARK);
    if (!text) return false;
    clearAway(store);
    const m = JSON.parse(text) as { host?: unknown; at?: unknown };
    return m.host === host && typeof m.at === 'number' && now >= m.at && now - m.at < LINE.returnMinutes * 60000;
  } catch {
    return false;
  }
}
