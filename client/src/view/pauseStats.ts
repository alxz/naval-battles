// M3 step 7c: the pause window (ESC) and the end of a battle the player stops himself.
// Pure: no Phaser, so the words and the verdict are tested in pauseStats.test.ts.

import type { ResultRow } from './arenaResults';
import { tr, trn } from './lang';

/** One ship in a battle, as the pause window shows it. */
export interface BattleShipRow {
  name: string; // YOU, or the enemy's name (class and number)
  shipClass: string;
  hullShare: number; // 0..1
  sailShare: number;
  crewShare: number;
  sunk: boolean;
  gone: boolean; // a trader that got clean away
}

export type Winner = 'you' | 'enemy' | 'draw';

/** How far ahead one side must be (in ship hulls of damage) to win a battle stopped early. */
export const VERDICT_MARGIN = 0.1;

/**
 * Who won a battle that the player ended (END GAME):
 *   your ship sunk -> the enemy; every enemy sunk or gone -> you;
 *   otherwise the damage done: a sunk enemy counts 1, a hurt one its lost hull share;
 *   (`myShare`, LIFE-1: with nations at war, what you did yourself) against your own lost hull share. Closer than VERDICT_MARGIN: a draw.
 */
export function battleVerdict(me: BattleShipRow, foes: readonly BattleShipRow[], myShare?: number): { winner: Winner; dealt: number; taken: number } {
  const dealt = myShare ?? foes.reduce((sum, f) => sum + (f.sunk ? 1 : 1 - f.hullShare), 0);
  const taken = me.sunk ? 1 : 1 - me.hullShare;
  if (me.sunk) return { winner: 'enemy', dealt, taken };
  if (foes.length > 0 && foes.every((f) => f.sunk || f.gone)) return { winner: 'you', dealt, taken };
  if (dealt > taken + VERDICT_MARGIN) return { winner: 'you', dealt, taken };
  if (taken > dealt + VERDICT_MARGIN) return { winner: 'enemy', dealt, taken };
  return { winner: 'draw', dealt, taken };
}

const NAME_W = 17; // the longest name (16) and a space
const CLASS_W = 6;
/** LIFE-1: the class in five letters, beside the ship's own name. */
export const SHORT_CLASS: Readonly<Record<string, string>> = { sloop: 'sloop|short', brigantine: 'brig|short', caravel: 'carav|short', fluyt: 'fluyt|short', frigate: 'frig|short' };
const pct = (share: number): string => `${Math.round(Math.max(0, share) * 100)}%`.padStart(5);

/** The text of the pause window: `head` stays in place, `rows` scroll. */
export interface PauseText {
  head: string[];
  rows: string[];
}

/**
 * One line per ship: class, name, hull / sails / crew (or SUNK / GOT AWAY). LIFE-1: with 26 ships at sea only those you have met are
 * listed (`unmet`: how many others there are); the head line stays while the rows scroll.
 */
export function battleLines(time: string, me: BattleShipRow, foes: readonly BattleShipRow[], hitsLine: string, unmet = 0): PauseText {
  const row = (r: BattleShipRow): string => {
    const bare = r === me ? tr('YOU|name') : r.name.toLowerCase().startsWith(r.shipClass.toLowerCase()) ? r.name.slice(r.shipClass.length).trim() : r.name;
    const head = `${tr(SHORT_CLASS[r.shipClass] ?? r.shipClass).slice(0, CLASS_W - 1).padEnd(CLASS_W)}${bare.slice(0, NAME_W - 1).padEnd(NAME_W)}`;
    if (r.sunk) return `${head} ${tr('SUNK|column')}`;
    if (r.gone) return `${head} ${tr('GOT AWAY')}`;
    return `${head}${pct(r.hullShare)}${pct(r.sailShare)}${pct(r.crewShare)}`;
  };
  // A monospaced font (Press Start 2P, 8 px a letter): 38 letters fit beside the buttons on a phone.
  const rows = [row(me), ...foes.map(row)];
  if (unmet > 0) rows.push('', trn('{0} more ship not met yet', '{0} more ships not met yet', unmet));
  const columns = [tr('hull|column'), tr('sail|column'), tr('crew|column')].map((w) => w.padStart(5)).join('');
  return { head: [`${tr('time {0}', time)}  ${hitsLine}`, '', `${''.padEnd(CLASS_W)}${tr('ship|column').padEnd(NAME_W)}${columns}`], rows };
}

/** The arena table: place, name, class (`compact`: without it, for a phone), wins / escapes / losses, score. */
export function arenaLines(time: string, results: readonly ResultRow[], sunkIds: ReadonlySet<number>, compact = false): PauseText {
  const cls = (t: string): string => (compact ? '' : `${t.padEnd(10)} `);
  const head = [`time ${time}`, '', `${''.padEnd(4)} ${'bot'.padEnd(13)} ${cls('class')} W  E  L  C   GOLD score`];
  const rows = results.map((r) => {
    const name = `#${r.number} ${r.name}`.slice(0, 13).padEnd(13);
    const score = r.score.toFixed(1).padStart(5);
    const mark = sunkIds.has(r.shipId) ? ' +' : '';
    return `${r.roman.padEnd(4)} ${name} ${cls(r.shipClass)}${String(r.wins).padStart(2)} ${String(r.escapes).padStart(2)} ${String(r.losses).padStart(2)} ${String(r.captures).padStart(2)} ${String(r.gold).padStart(6)} ${score}${mark}`;
  });
  rows.push('', '+ = sunk now (waiting to sail again)');
  return { head, rows };
}

/** The title and the line of the end banner of a battle stopped with END GAME. */
export function endWords(winner: Winner, dealt: number, taken: number): { title: string; line: string } {
  const title = winner === 'you' ? 'VICTORY!' : winner === 'enemy' ? 'DEFEAT' : 'A DRAW';
  const who = winner === 'you' ? 'Winner: YOU' : winner === 'enemy' ? 'Winner: the enemy' : 'No winner';
  return { title, line: `${who}  (damage done ${dealt.toFixed(2)}, taken ${taken.toFixed(2)})` };
}
