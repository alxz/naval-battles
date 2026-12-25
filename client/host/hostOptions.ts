// AUD-1a: the options typed after `npm run serve --`. A value that makes no sense (`--bots abc`) is not used and is told in the log; it
// used to become NaN and went on into the world.

import { isSideChoice } from '../src/net/sideChoice';
import type { SideChoice } from '../src/net/sideChoice';
import { SIDES } from '../src/sim/sides';
import type { PlayerSide } from '../src/sim/sides';

export interface HostOptions {
  port: number;
  seed: number | null;
  side: Exclude<PlayerSide, 'free'> | null; // a career is Solo only
  nation: SideChoice | null;
  speed: number | null;
  snap: number | null; // MP-8: steps between two snapshots (1 = 30 a second, 2 = 15)
  bots: number | null;
  dist: string;
  dir: string;
  deflate: boolean; // D108: compress the snapshots on the wire (about 5 times smaller, a little more delay jitter); off on a LAN
  adminToken: string | null;
  /** MP-10: logs older than this many days are removed from `dir` (the newest 3 always stay). */
  keepDays: number;
  /** What was typed and could not be used. */
  problems: string[];
}

/** Read the command line. null = not typed (or not usable): the settings file or the default decides. */
export function hostOptions(argv: readonly string[]): HostOptions {
  const problems: string[] = [];
  const text = (name: string): string | null => {
    const i = argv.indexOf(`--${name}`);
    if (i < 0) return null;
    const value = argv[i + 1];
    if (value !== undefined && !value.startsWith('--')) return value;
    problems.push(`--${name} has no value`);
    return null;
  };
  const number = (name: string, ok: (n: number) => boolean, wanted: string): number | null => {
    const raw = text(name);
    if (raw === null) return null;
    const n = raw.trim() === '' ? NaN : Number(raw);
    if (Number.isFinite(n) && ok(n)) return n;
    problems.push(`--${name} ${raw}: ${wanted}`);
    return null;
  };
  const whole = (min: number, max: number) => (n: number): boolean => Number.isInteger(n) && n >= min && n <= max;
  const sideText = text('side'); // MP-6: the start side; the lobby leader may change it
  const side = SIDES.find((s) => s === sideText) ?? null;
  if (sideText !== null && side === null) problems.push(`--side ${sideText}: ${SIDES.join(', ')}`);
  const nationText = text('nation');
  const nation = isSideChoice(nationText) ? nationText : null;
  if (nationText !== null && nation === null) problems.push(`--nation ${nationText}: spain, france, england, pirate or renegade`);
  const snap = number('snap', (n) => n >= 1, 'a number from 1');
  return {
    port: number('port', whole(1, 65535), 'a whole number 1-65535') ?? 4200,
    seed: number('seed', whole(1, 2_000_000_000), 'a whole number 1-2000000000'),
    side,
    nation,
    speed: number('speed', (n) => n > 0, 'a number above 0'),
    snap: snap === null ? null : Math.round(snap),
    bots: number('bots', whole(0, 1000), 'a whole number from 0'),
    dist: text('dist') ?? 'dist',
    dir: text('dir') ?? 'host-logs',
    deflate: argv.includes('--deflate'),
    adminToken: text('admin-token'),
    keepDays: number('keep-days', (n) => n > 0, 'a number above 0') ?? 5,
    problems,
  };
}
