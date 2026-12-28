import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadSettings, saveSettings, type HostSettings } from './adminSettings';
import { hostOptions } from './hostOptions';
import { isInvite, newInvite } from './invite';

const two = (n: number): string => String(n).padStart(2, '0');

/** AU2-13: what the host knows at the start: the typed options, and what stands in its folder (settings, the admin token, the invite code). */
export class HostConfig {
  readonly startedAt = new Date();
  readonly port: number;
  readonly dist: string; // the built game
  readonly dir: string; // logs, settings, token, invite
  readonly deflate: boolean;
  readonly keepDays: number;
  readonly settings: HostSettings;
  readonly problems: string[]; // AUD-1a: typed or kept values that could not be used
  readonly token: string;
  readonly logFile: string;
  invite: string; // MOB-5: the code for guests from the internet
  private readonly settingsFile: string;
  private readonly inviteFile: string;

  constructor(argv: readonly string[]) {
    const opt = hostOptions(argv);
    this.port = opt.port;
    this.dist = resolve(opt.dist);
    this.dir = resolve(opt.dir);
    this.deflate = opt.deflate;
    this.keepDays = opt.keepDays;
    if (!existsSync(this.dir)) mkdirSync(this.dir, { recursive: true });
    const d = this.startedAt;
    this.logFile = join(this.dir, `naval-host-log-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}.txt`);

    // E1-5a: the settings: the file of the last run, then the typed options on top; the admin page changes them while the host runs.
    this.settingsFile = join(this.dir, 'host-settings.json');
    this.problems = [...opt.problems];
    const saved = loadSettings(this.settingsFile, (why) => this.problems.push(`${this.settingsFile}: ${why}`));
    this.settings = {
      bots: opt.bots ?? saved.bots ?? 0,
      speed: opt.speed ?? saved.speed ?? null,
      snap: opt.snap ?? saved.snap ?? null,
      seed: opt.seed ?? saved.seed ?? null,
      mode: saved.mode ?? 'battle',
      rate: saved.rate ?? 1,
      finance: saved.finance ?? false,
      choice: opt.nation ?? (opt.side !== null ? (opt.side === 'navy' ? 'spain' : opt.side) : (saved.choice ?? 'spain')),
    };

    // The token of the admin page: typed, or the one in the file (made at the first start), so a bookmark keeps working.
    const tokenFile = join(this.dir, 'admin-token.txt');
    const adminToken = opt.adminToken ?? kept(tokenFile);
    this.token = adminToken.length >= 8 ? adminToken : randomBytes(8).toString('hex');
    if (this.token !== adminToken && opt.adminToken === null) writeFileSync(tokenFile, this.token + '\n');

    this.inviteFile = join(this.dir, 'invite-code.txt');
    const keptInvite = kept(this.inviteFile);
    this.invite = isInvite(keptInvite) ? keptInvite : newInvite();
    if (this.invite !== keptInvite) writeFileSync(this.inviteFile, this.invite + '\n');
  }

  /** The admin page changed the settings. */
  change(settings: HostSettings): void {
    Object.assign(this.settings, settings);
    saveSettings(this.settingsFile, this.settings);
  }

  /** A new invite code: the old links do not work any more. */
  renewInvite(): string {
    this.invite = newInvite();
    writeFileSync(this.inviteFile, this.invite + '\n');
    return this.invite;
  }
}

function kept(file: string): string {
  return existsSync(file) ? readFileSync(file, 'utf8').trim() : '';
}
