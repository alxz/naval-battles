// AUD-1a: the ONE place where the host makes a sea from its settings. It was done in three places (the start, NEW SEA, START after another
// side was chosen) and two of them forgot the switch "port money".

import { HostCore } from '../src/net/lanBattle';
import { sideOfChoice } from '../src/net/sideChoice';
import type { SideChoice } from '../src/net/sideChoice';
import type { HostSettings } from './adminSettings';

export function makeGame(settings: HostSettings, seed: number, choice: SideChoice, log: (line: string) => void): HostCore {
  const { side, nation } = sideOfChoice(choice);
  const core = new HostCore({ seed, side, bots: settings.bots, nation, speedScale: settings.speed ?? undefined, snapEverySteps: settings.snap ?? undefined, arena: settings.mode === 'arena' }, log);
  core.setRate(settings.rate); // E2-1b
  core.setFinance(settings.finance); // UI-6
  return core;
}
