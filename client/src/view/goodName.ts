// REP-1: the words about a captain's name: the page YOUR NAME IN THE CARIBBEAN, the row of the port card, the price of a dropped job, the
// messages. Pure: no Phaser, no page.
import { FACTIONS } from '../sim/career';
import { ECONOMY } from '../sim/economy';
import type { DropCost } from '../sim/contracts';
import type { MendRefusal } from '../sim/goodName';
import { RELATIONS } from '../sim/relations';
import { STANDING, levelAt, levelWith, shutFor, standingKey, standingOf } from '../sim/standing';
import type { StandingKey } from '../sim/standing';
import type { ReputeWhy, ShipState, SimEvent, World } from '../sim/types';
import { factionName } from './careerView';
import type { LevelsView, ScaleRow } from './levels';

export const LEVEL_NAMES: Record<StandingKey, string> = { hero: 'HERO', friend: 'FRIEND', stranger: 'STRANGER', bad: 'BAD NAME', cheat: 'CHEAT' };
export const signed = (n: number): string => (n > 0 ? `+${n}` : String(n));

const pct = (k: number): string => (k >= 2 ? `X${k}` : `${k > 1 ? '+' : '-'}${Math.round(Math.abs(k - 1) * 100)}%`);

/** What this level gives or takes, in a few words. `career`: governors, the agent and the chief are there. */
export function levelWords(side: string, key: StandingKey, career: boolean): string {
  const l = STANDING.levels.find((x) => x.key === key)!;
  const prices = `PRICES ${pct(l.price)}`;
  if (side === 'netherlands') {
    if (!career) return 'NO PORT OF THEIRS HERE';
    return key === 'hero' ? `GUARD PAY ${pct(1 + l.jobBonus)}, PEACE ${pct(l.pardon)}` : key === 'cheat' ? `NO WORK, PEACE ${pct(l.pardon)}` : 'AS USUAL';
  }
  if (key === 'stranger') return 'AS USUAL';
  if (key === 'cheat') return side === 'pirates' && career ? `${prices}, NO WORK, NO CHIEF` : `${prices}, NO WORK`;
  if (key === 'bad') return career && side !== 'pirates' ? `${prices}, NO GOVERNOR'S WORK` : prices;
  if (key === 'friend') return `${prices}, YARD LEVEL II`;
  return side === 'pirates' ? `${prices}, FENCES ${Math.round(STANDING.heroFenceShare * 100)}%` : `${prices}, JOBS ${pct(1 + l.jobBonus)}`;
}

export const goodLevel = (key: StandingKey): boolean | null => (key === 'stranger' ? null : key === 'hero' || key === 'friend');

const WHY: Record<ReputeWhy, string> = {
  job: 'JOB DONE', service: 'A SERVICE DONE', dropped: 'JOB DROPPED', theft: 'THE LOAD NOT PAID FOR', cheat: 'NOBODY BELIEVES YOU NOW', attack: 'THEY KNOW OF YOUR ATTACK', hunt: 'YOU HUNT A BROTHER',
  huntOff: 'THE HUNT IS OFF', warship: 'A WARSHIP TAKEN', havenSale: 'A PRIZE SOLD IN THE HAVEN', ransom: 'RANSOM TAKEN, WORD KEPT', shared: 'PLUNDER SHARED LIKE BROTHERS', dutchSaved: 'A MERCHANT SAVED FROM PIRATES', peace: 'PEACE MADE', gold: 'GOLD PAID', boy: 'A BOY PUT ASHORE', helped: 'A SHIP HELPED AT SEA',
};

const SHORT: Record<string, string> = { netherlands: 'DUTCH GUILD', pirates: 'BROTHERHOOD' };
export const sideName = (side: string): string => SHORT[side] ?? factionName(side);

/** The five sides, each with its place on the scale from cheat to hero. */
export function nameRows(world: World, me: ShipState): ScaleRow[] {
  const career = world.career !== undefined;
  return FACTIONS.map((side) => {
    const key = standingKey(me, side);
    const enemy = !!me.foes?.includes(side);
    return {
      key: side, flag: side, name: sideName(side), value: standingOf(me, side), word: enemy ? 'ENEMY' : LEVEL_NAMES[key],
      text: enemy ? (side === 'netherlands' ? 'THEY HUNT YOU' : `THEY HUNT YOU, PRICES X${RELATIONS.dues.enemy}`) : levelWords(side, key, career), good: enemy ? false : goodLevel(key),
    };
  });
}

export const NAME_TITLE = 'YOUR NAME IN THE CARIBBEAN';

/** The page of the captain's window. */
export function nameView(world: World, me: ShipState): LevelsView {
  const words = me.repute?.words ?? [];
  return {
    title: NAME_TITLE,
    line: 'WHAT EACH SIDE THINKS OF YOU, AND WHAT IT GIVES',
    pictureKey: '', pictureW: 0, pictureH: 0,
    rows: [],
    scales: nameRows(world, me),
    foot: [
      ...(words.length === 0 ? [{ text: 'NOBODY SPEAKS OF YOU YET. A JOB DONE IS THE FIRST GOOD WORD', good: null }] : words.slice(0, 3).map((w) => ({ text: `${WHY[w.why]}: ${sideName(w.side)} ${signed(w.by)}`, good: w.by === 0 ? null : w.by > 0 }))),
      { text: 'TO MEND A BAD NAME: DO JOBS, OR PAY AT THE BOARD OF THEIR PORT', good: null },
    ],
  };
}

/** The zones of the scale for the window: from, to (both -10..10) and the level. */
export function scaleZones(): { key: StandingKey; from: number; to: number }[] {
  const up = [...STANDING.levels].reverse();
  // the edges lie half a point under each level's first number, so that a mark never stands on an edge
  return up.map((l, i) => ({ key: l.key as StandingKey, from: i === 0 ? STANDING.least - 0.5 : l.from - 0.5, to: i === up.length - 1 ? STANDING.most + 0.5 : up[i + 1]!.from - 0.5 }));
}
/** Where a number stands on the scale, 0..1. */
export const scaleAt = (n: number): number => (n - (STANDING.least - 0.5)) / (STANDING.most - STANDING.least + 1);

/** The row of the port card: what the owner of the port thinks of you. */
export function nameRow(me: ShipState, side: string): { value: string; tone?: 'good' | 'bad' } {
  const l = levelWith(me, side);
  const key = l.key as StandingKey;
  const good = goodLevel(key);
  return { value: `${LEVEL_NAMES[key][0]}${LEVEL_NAMES[key].slice(1).toLowerCase()} ${signed(standingOf(me, side))}${l.price === 1 ? '' : `: prices ${pct(l.price).toLowerCase()}`}`, ...(good === null ? {} : { tone: good ? 'good' as const : 'bad' as const }) };
}

const minutes = (seconds: number): string => `${Math.max(1, Math.ceil(seconds / 60))} MIN`;

/** Why the board is empty for him, or null. */
export function boardShut(world: World, me: ShipState, side: string | undefined, house: string): string | null {
  if (standingKey(me, side) === 'cheat') return 'No work here for a cheat. Mend your name first';
  const s = shutFor(world, me, house);
  return s > 0 ? `You dropped a job here: no work for ${minutes(s).toLowerCase()}` : null;
}

/** What giving up the job costs now. */
export function dropWords(c: DropCost): string {
  if (c.free) return 'NOBODY MINDS IN THE FIRST MINUTE';
  const load = c.theft ? `YOU CANNOT PAY ${c.gold} GOLD FOR THE LOAD: THEFT. ` : c.gold > 0 ? `${c.gold} GOLD FOR THE LOAD. ` : '';
  if (c.side === undefined) return `${load}NOTHING MORE`;
  return `${load}${sideName(c.side)} ${signed(c.by)}${c.cheat ? ', YOU ARE A CHEAT THEN' : ''}, NO WORK THERE FOR A DAY`;
}

/** The same before the job is taken: the captain sees what his word is worth. */
export function promiseWords(side: string | undefined, costly: boolean, by: number, cheat: boolean): string {
  return side === undefined ? '' : `IF YOU DROP IT LATER: ${sideName(side)} ${signed(by)}${cheat ? ' (A CHEAT!)' : ''}, NO WORK THERE FOR A DAY${costly ? ', AND THE LOAD IS TO BE PAID' : ''}`;
}

export const MEND_REFUSED: Record<MendRefusal, string> = { port: 'COME INTO THE PORT', here: 'NOT HERE', foe: 'MAKE PEACE FIRST', fine: 'YOUR NAME IS NOT BAD', gold: 'NOT ENOUGH GOLD' };

/** What the captain hears; `toast`: big over the sea (a new level, or a hard blow), else a line of MESSAGES only. */
export function nameMessage(e: SimEvent, myId: number): { title: string; line: string; good: boolean; toast: boolean } | null {
  if (e.type !== 'repute' || e.shipId !== myId) return null;
  const was = levelAt(e.now - e.by).key as StandingKey;
  const is = levelAt(e.now).key as StandingKey;
  const good = e.by > 0;
  if (was !== is) return { title: `${sideName(e.side)}: ${is === 'stranger' ? 'NO WORSE THAN OTHERS' : LEVEL_NAMES[is]}`, line: `${WHY[e.why]}: ${signed(e.by)}, NOW ${signed(e.now)}`, good, toast: e.why !== 'attack' };
  return { title: 'YOUR NAME', line: `${WHY[e.why]}: ${sideName(e.side)} ${signed(e.by)}, NOW ${signed(e.now)}`, good, toast: false };
}

/** What the fences of a haven pay him, in percent. */
export const fencePercent = (me: ShipState | undefined): number => Math.round((me && standingKey(me, 'pirates') === 'hero' ? STANDING.heroFenceShare : (ECONOMY.fenceShare ?? 0)) * 100);
