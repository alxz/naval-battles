// EASY-1: which rules a new game begins with (sim/easy.ts): asked before every new Solo battle and career, the last answer stands first.
// Pure: the storage is passed in.
import rulesJson from '../data/rules.json';
import { tr } from './lang';
import { lastingStorage } from './sessionSave';
import type { StorageLike } from './sessionSave';

export type Rules = 'easy' | 'captain';
export const RULES_KEY = 'csg.rules';
export const RULES_HEAD = rulesJson.header;
/** The labels as they stand in the code (the keys of the title screen's buttons). */
export const RULES_LABELS: readonly string[] = rulesJson.rules.map((r) => r.label);
/** The two rows of the question, in the language of the player. */
export const RULES_ROWS = rulesJson.rules.map((r) => ({ side: r.side as Rules, label: tr(r.label), text: tr(r.text) }));

export function lastRules(store: Pick<StorageLike, 'getItem'> | null = lastingStorage()): Rules {
  try {
    return store?.getItem(RULES_KEY) === 'easy' ? 'easy' : 'captain';
  } catch {
    return 'captain';
  }
}

export function keepRules(rules: Rules, store: Pick<StorageLike, 'setItem'> | null = lastingStorage()): void {
  try {
    store?.setItem(RULES_KEY, rules);
  } catch {
    // a full or private browser: asked anew next time
  }
}
