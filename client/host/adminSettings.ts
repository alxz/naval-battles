// E1-5a: the admin page of the running LAN host (`/admin`). Pure helpers (no sockets), so the tests can drive them:
// what the page may change, how a request is checked, how the settings are kept in a file between two starts.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { isSideChoice } from '../src/net/sideChoice';
import type { SideChoice } from '../src/net/sideChoice';

/** What the admin changes without ending the program. They work from the next new sea. */
export interface HostSettings {
  bots: number; // bots of the sea (0 = none: only the captains)
  speed: number | null; // ship speed factor (null = data/net.json speedScale)
  snap: number | null; // steps between two snapshots (null = data/net.json; 1 = 30 a second)
  seed: number | null; // null = a new random seed at every new sea
  choice: SideChoice; // the start side of the humans (the lobby leader may change it)
  mode: HostMode; // E1-5b: a battle with captains, or a bots-only arena that people only watch
  rate: number; // E2-1b: the arena's time speed 1 / 2 / 4 / 8 (at once, no new sea)
  finance: boolean; // UI-6: the captains of a battle may see the money of the ports on the port card (debug; at once)
}

export type HostMode = 'battle' | 'arena';

export const LIMITS = { bots: { min: 0, max: 40 }, speed: { min: 0.5, max: 4 }, snap: { min: 1, max: 6 } } as const;

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : null);
const blank = (v: unknown): boolean => v === null || v === undefined || (typeof v === 'string' && v.trim() === '');

export type ParseResult = { ok: true; settings: HostSettings } | { ok: false; reason: string };

/** Check a request body from the page; fields left out keep their value, an empty speed / snap / seed means "default" / "random". */
export function parseSettings(body: unknown, current: HostSettings): ParseResult {
  if (typeof body !== 'object' || body === null) return { ok: false, reason: 'no settings' };
  const b = body as Record<string, unknown>;
  const next: HostSettings = { ...current };
  if ('bots' in b) {
    const n = num(b.bots);
    if (n === null || !Number.isInteger(n) || n < LIMITS.bots.min || n > LIMITS.bots.max) return { ok: false, reason: `bots: a whole number ${LIMITS.bots.min}-${LIMITS.bots.max}` };
    next.bots = n;
  }
  if ('speed' in b) {
    if (blank(b.speed)) next.speed = null;
    else {
      const n = num(b.speed);
      if (n === null || n < LIMITS.speed.min || n > LIMITS.speed.max) return { ok: false, reason: `speed: ${LIMITS.speed.min}-${LIMITS.speed.max}` };
      next.speed = n;
    }
  }
  if ('snap' in b) {
    if (blank(b.snap)) next.snap = null;
    else {
      const n = num(b.snap);
      if (n === null || !Number.isInteger(n) || n < LIMITS.snap.min || n > LIMITS.snap.max) return { ok: false, reason: `snap: a whole number ${LIMITS.snap.min}-${LIMITS.snap.max}` };
      next.snap = n;
    }
  }
  if ('seed' in b) {
    if (blank(b.seed)) next.seed = null;
    else {
      const n = num(b.seed);
      if (n === null || !Number.isInteger(n) || n < 1 || n > 2_000_000_000) return { ok: false, reason: 'seed: a whole number 1-2000000000, or empty for a random one' };
      next.seed = n;
    }
  }
  if ('rate' in b) {
    if (![1, 2, 4, 8].includes(b.rate as number)) return { ok: false, reason: 'rate: 1, 2, 4 or 8' };
    next.rate = b.rate as number;
  }
  if ('finance' in b) {
    if (typeof b.finance !== 'boolean') return { ok: false, reason: 'finance: true or false' };
    next.finance = b.finance;
  }
  if ('mode' in b) {
    if (b.mode !== 'battle' && b.mode !== 'arena') return { ok: false, reason: 'mode: battle or arena' };
    next.mode = b.mode;
  }
  if ('choice' in b) {
    if (!isSideChoice(b.choice)) return { ok: false, reason: 'side: pirate, spain, france, england or renegade' };
    next.choice = b.choice;
  }
  return { ok: true, settings: next };
}

/** The address of a request from this computer itself. */
export function isLoopback(address: string | undefined): boolean {
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
}

/** The admin API answers to this computer, and to anybody who knows the token (printed at the start, kept in a file). */
export function adminAllowed(address: string | undefined, given: string | null | undefined, token: string): boolean {
  if (isLoopback(address)) return true;
  return token.length >= 8 && typeof given === 'string' && given === token;
}

const DEFAULTS: HostSettings = { bots: 0, speed: null, snap: null, seed: null, choice: 'spain', mode: 'battle', rate: 1, finance: false };

/**
 * The settings of the last run (file in the log folder), so a restart keeps them: nothing to type at the start any more.
 * AUD-1a: every field is read by itself: one bad value is left out and told to `onProblem`; it used to throw all the others away.
 */
export function loadSettings(file: string, onProblem: (why: string) => void = () => undefined): Partial<HostSettings> {
  if (!existsSync(file)) return {};
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8')) as unknown;
    if (typeof raw !== 'object' || raw === null) return {};
    const o = raw as Record<string, unknown>;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(DEFAULTS) as (keyof HostSettings)[]) {
      if (!(k in o)) continue;
      const r = parseSettings({ [k]: o[k] }, DEFAULTS);
      if (r.ok) out[k] = r.settings[k];
      else onProblem(r.reason);
    }
    return out as Partial<HostSettings>;
  } catch {
    onProblem('not a JSON file');
    return {};
  }
}

export function saveSettings(file: string, s: HostSettings): void {
  writeFileSync(file, JSON.stringify(s, null, 2) + '\n');
}
