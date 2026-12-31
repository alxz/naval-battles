// MOB-3b (your mock-up 26 Dec): the port card of a touch screen begins with eight big squares in place of the row of tabs. Pure: no page.
import type { IconKey } from './boardingIcons';
import type { CardTab, CardView } from './portCard';

export type TileId = 'tavern' | 'yard' | 'trade' | 'repair' | 'jobs' | 'news' | 'captain' | 'governor' | 'leave';

export interface PortTile {
  id: TileId;
  icon: IconKey;
  word: string;
  /** '' = none; a number of jobs, or ! */
  badge: string;
  /** false: pale: a press only says why. */
  on: boolean;
  /** The page it opens; none: a house of the port, or LEAVE. */
  page?: CardTab;
  /** Said when it is pale. */
  why?: string;
}

/** Can this port serve you there? A refused service, or an empty board, is pale, and its page tells more. */
export function portTiles(v: CardView): PortTile[] {
  const page = (id: CardTab): boolean => v.tabs.some((t) => t.id === id);
  const jobs = v.tabs.find((t) => t.id === 'board')?.rows.filter((r) => r.pay !== undefined).length ?? 0;
  const mine = v.boardActions?.some((a) => a.id === 'abandon') ?? false;
  const tile = (id: TileId, icon: IconKey, word: string, on: boolean, more: Partial<PortTile> = {}): PortTile => ({ id, icon, word, badge: '', on, ...more });
  return [
    tile('tavern', 'bottle', 'TAVERN', v.tavern === true, { why: 'NO TAVERN HERE' }),
    tile('yard', 'hull', 'YARD', v.shipyard === true, { why: 'NO SHIPYARD HERE' }),
    tile('trade', 'barrel', 'TRADE', page('trade'), { page: 'trade' }),
    tile('repair', 'rope', 'REPAIR', page('services'), { page: 'services', badge: v.serviceActions && v.tabs.find((t) => t.id === 'services')?.rows.slice(0, 2).some((r) => r.tone === 'bad') ? '!' : '' }) /* ECO-1a: food is low or wages are owed */,
    tile('jobs', 'paper', 'JOBS', page('board') && (jobs > 0 || mine), { page: 'board', badge: mine ? '!' : jobs > 0 ? String(jobs) : '', why: 'NO JOBS TODAY' }),
    tile('news', 'news', 'NEWS', page('news'), { page: 'news', why: 'NO NEWS YET' }),
    tile('captain', 'veteran', 'CAPTAIN', v.captain !== undefined, { badge: v.captain?.star ? '!' : '', why: 'YOU HAVE NO SHIP' }),
    ...(v.governor ? [tile('governor', 'shield', v.nation === 'pirates' ? 'CHIEF' : 'GOVERNOR', true, { badge: v.governor.sign ? '!' : '' })] : []), // CR-3a
    tile('leave', 'exit', 'LEAVE', true),
  ];
}

export interface PortHead {
  words: string;
  tone: 'good' | 'bad' | '';
}

/** The line over the squares: what this port is to you, in two words. */
export function portHead(v: Pick<CardView, 'relation' | 'wanted' | 'patron'>): PortHead {
  if (v.wanted) return { words: 'YOU ARE WANTED', tone: 'bad' };
  if (v.relation === 'enemy') return { words: 'ENEMY PORT', tone: 'bad' };
  if (v.patron) return { words: 'YOUR PATRON', tone: 'good' }; // CR-3a
  if (v.relation === 'own') return { words: 'YOUR FLAG', tone: 'good' };
  if (v.relation === 'friend') return { words: 'FRIENDS', tone: 'good' };
  return { words: v.relation === 'neutral' ? 'NEUTRAL PORT' : 'THE PORT', tone: '' };
}

/** The name of a page beside its BACK button. */
export const PAGE_WORDS: Record<CardTab, string> = { overview: 'THE PORT', services: 'REPAIR', trade: 'TRADE', board: 'JOBS', news: 'NEWS', dev: 'DEV' };
