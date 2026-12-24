// BS-1b: the choices on the boarding screen: the style, the READY count, the men's posts, the bosun, the words. Pure (no Phaser).
import tune from '../data/boardScreen.json';
import { WAVE } from '../sim/data';
import { counterStyle } from '../sim/boarding2';
import { postAttack, postDefence } from '../sim/boardingBot';
import type { AttackAim, AttackPlan, AttackPost, DefenceAim, DefencePlan, DefencePost, WaveReport, WaveStyle } from '../sim/types';
import type { DefContext, PlanContext } from './boardingPlan';

export type BoardMode = 'attack' | 'defence';
export type BoardPost = AttackPost | DefencePost;

// --- the READY count ----------------------------------------------------------------------------------------------------

/** No style yet: nothing counts. A style: `left` seconds, then the wave goes by itself. */
export interface ReadyCount {
  style: WaveStyle | null;
  left: number;
}

export const NOT_READY: ReadyCount = { style: null, left: 0 };

/** The player takes a style: the count starts (or starts again). */
export function pickCount(style: WaveStyle, seconds: number = tune.readySeconds): ReadyCount {
  return { style, left: seconds };
}

/** He changes something else (the men): a running count starts again; without a style nothing starts. */
export function restartCount(c: ReadyCount, seconds: number = tune.readySeconds): ReadyCount {
  return c.style === null ? c : { ...c, left: seconds };
}

/** Time passes. `hostLeft`: in a LAN game the host decides after that many seconds, so our count ends a little earlier (-1: no host). */
export function tickCount(c: ReadyCount, dt: number, hostLeft = -1): { count: ReadyCount; go: boolean } {
  if (c.style === null) return { count: c, go: false };
  const left = Math.min(c.left - dt, hostLeft >= 0 ? Math.max(0, hostLeft - 1) : Infinity);
  return { count: { ...c, left: Math.max(0, left) }, go: left <= 0 };
}

// --- where the men go ---------------------------------------------------------------------------------------------------

export const ATTACK_POSTS: readonly AttackPost[] = ['board', 'guard', 'masts'];
export const DEFENCE_POSTS: readonly DefencePost[] = ['pikes', 'cut', 'masts'];

export function postsOf(mode: BoardMode): readonly BoardPost[] {
  return mode === 'attack' ? ATTACK_POSTS : DEFENCE_POSTS;
}

/** Whom the shooters in the tops aim at: the first is the usual one, a second press on MASTS takes the other. */
export function aimsOf(mode: BoardMode): readonly (AttackAim | DefenceAim)[] {
  return mode === 'attack' ? ['cutters', 'officer'] : ['boarders', 'officer'];
}

export function postWords(post: BoardPost): string[] {
  switch (post) {
    case 'pikes':
      return ['PIKES + NETS', 'PIKES'];
    case 'cut':
      return ['CUT ROPES', 'CUT'];
    case 'masts':
      return ['MASTS'];
    case 'board':
      return ['BOARD'];
    case 'guard':
      return ['GUARD ROPES', 'GUARD'];
  }
}

export interface Odds {
  mine: number;
  theirs: number;
  morale: number;
  cutShare: number | null; // the share of the ropes cut in the last wave (null: no wave yet)
}

/**
 * The bosun places the men until the player does. The same thinking as a bot's (sim/boardingBot.ts), but without its roll:
 * the screen may not touch the dice of the world, and a bosun who changes his mind would only confuse.
 */
export function bosunPost(mode: BoardMode, o: Odds): BoardPost {
  if (mode === 'attack') return o.cutShare !== null && o.cutShare >= 0.3 ? 'guard' : 'board';
  if (o.cutShare !== null && o.cutShare < 0.25) return 'pikes';
  return o.mine / Math.max(1, o.theirs) < 0.85 || o.morale < 0.4 ? 'cut' : 'pikes';
}

/** AUTO: the style that beats what their captain cries; no cry: what beats their last style; nothing known: the strong rush, the weak hold. */
export function bosunStyle(o: Odds, heard: WaveStyle | undefined, last: WaveStyle | undefined): WaveStyle {
  const known = heard ?? last;
  if (known) return counterStyle(known);
  return o.mine >= o.theirs * 1.2 ? 'rush' : 'hold';
}

export function attackPlanOf(post: AttackPost, c: PlanContext, style: WaveStyle, aim: AttackAim): AttackPlan {
  return postAttack(post, c.crew, c.ropeStock, c.items, c.ropesNow, c.thrown, c.nests ?? Infinity, style, aim);
}

export function defencePlanOf(post: DefencePost, c: DefContext, style: WaveStyle, aim: DefenceAim): DefencePlan {
  return postDefence(post, c.crew, c.ropes, c.thrown, c.items, c.nests ?? Infinity, style, aim);
}

// --- gold ---------------------------------------------------------------------------------------------------------------

export const OFFER_SHARES: readonly number[] = tune.offerShares;

export function talksLeft(parleys: number): number {
  return Math.max(0, WAVE.maxParleys - parleys);
}

// --- words --------------------------------------------------------------------------------------------------------------

/** How a crew is called in the header. */
export function crewName(nation: string): string {
  const names: Record<string, string> = { england: 'ENGLISH', spain: 'SPANISH', france: 'FRENCH', netherlands: 'DUTCH', pirates: 'PIRATES', renegade: 'RENEGADE' };
  return names[nation] ?? 'THEY';
}

export interface WaveWords {
  styles: string; // RUSH BEATS VOLLEY
  verdict: string; // YOU WIN
  won: boolean | null; // null: even
  mine: number;
  theirs: number;
  ropes: string; // '' = nothing happened to the ropes
  more: string; // the line broke, an officer fell...
}

/** The result of a wave, told beside the ships. */
export function waveWords(r: WaveReport, mode: BoardMode): WaveWords {
  const att = mode === 'attack';
  const me = att ? r.styleA : r.styleD;
  const they = att ? r.styleD : r.styleA;
  const won = r.styleWinner === null ? null : (r.styleWinner === 'attacker') === att;
  const up = (s: WaveStyle): string => s.toUpperCase();
  const styles = won === null ? `${up(me)} AGAINST ${up(they)}` : won ? `${up(me)} BEATS ${up(they)}` : `${up(they)} BEATS ${up(me)}`;
  const iDown = att ? r.officerA : r.officerD;
  const theyDown = att ? r.officerD : r.officerA;
  let more = '';
  if (r.decks) more = att ? 'YOU HOLD THEIR DECK!' : 'THEY HOLD YOUR DECK!';
  else if (r.broke) more = att ? 'THEIR LINE BREAKS!' : 'YOUR LINE BREAKS!';
  else if (theyDown) more = 'THEIR OFFICER IS DOWN!';
  else if (iDown) more = 'YOUR OFFICER IS DOWN!';
  else if (r.pikesBroken) more = `${r.pikesBroken} PIKES BROKEN`;
  return {
    styles,
    verdict: won === null ? 'EVEN' : won ? 'YOU WIN' : 'THEY WIN',
    won,
    mine: Math.round(att ? r.lostA : r.lostD),
    theirs: Math.round(att ? r.lostD : r.lostA),
    ropes: r.ropesCut > 0 ? `${r.ropesCut} ROPE${r.ropesCut > 1 ? 'S' : ''} CUT` : '',
    more,
  };
}

/** How the choice of styles went over the whole boarding: the line that says why it ended so. */
export function styleTally(reports: readonly WaveReport[], mode: BoardMode): { won: number; lost: number; line: string } {
  const att = mode === 'attack';
  let won = 0;
  let lost = 0;
  for (const r of reports) {
    if (r.styleWinner === null) continue;
    if ((r.styleWinner === 'attacker') === att) won++;
    else lost++;
  }
  const n = reports.length;
  if (n === 0) return { won, lost, line: '' };
  return { won, lost, line: lost > won ? `THEY WON ${lost} OF ${n} STYLES` : `YOU WON ${won} OF ${n} STYLES` };
}

/** Losses as hurt and killed: the hurt are rounded, the rest are the killed, so the two always add up. */
export function lossWords(lost: number, hurt: number): string {
  const all = Math.max(0, Math.round(lost));
  const h = Math.min(all, Math.max(0, Math.round(hurt)));
  return `${h} HURT, ${all - h} KILLED`;
}
