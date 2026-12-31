// CR-0: the career on the screen: its own save, the words about how each side stands to you, the panel of the title screen. Pure: no Phaser.
import { STEPS_PER_MINUTE } from '../sim/time';
import { CAREER, reputation, standings } from '../sim/career';
import { levelOf } from '../sim/captain';
import { secondsLeft } from '../sim/witnesses';
import type { TaskPin } from './jobPins';
import type { ShipState, SimEvent, World } from '../sim/types';
import { SHIP_CLASSES } from '../sim/data';
import { MAX_SAVE_CHARS, clearSession, lastingStorage, loadSession, validSnapshot } from './sessionSave';
import type { SessionSnapshot, StorageLike } from './sessionSave';
import { tr } from './lang';
import { buttonWidth } from './titleLayout';
import type { Rect } from './titleLayout';
import type { CardSection } from './shipConsole';

export const CAREER_KEY = 'naval.career';
/** A career is kept as long as the browser keeps it. */
export const CAREER_MAX_AGE_MS = 10 * 365 * 24 * 3600 * 1000;

/** The browser's lasting storage, with the career under its own key (the helpers of the session save read and write it). */
export function careerStore(store: StorageLike | null = lastingStorage()): StorageLike | null {
  return store && { getItem: () => store.getItem(CAREER_KEY), setItem: (_k, v) => store.setItem(CAREER_KEY, v), removeItem: () => store.removeItem(CAREER_KEY) };
}

const isCareer = (s: SessionSnapshot | null): s is SessionSnapshot => !!s?.world.career;

export function loadCareer(store: StorageLike | null = lastingStorage(), now: number = Date.now()): SessionSnapshot | null {
  const s = loadSession(careerStore(store), now, CAREER_MAX_AGE_MS, true); // AU2-1a: reading never throws a career away
  return isCareer(s) ? s : null;
}

/** AU2-1a: something lies in the place of the career, but this version cannot read it (NEW CAREER asks before it writes over it). */
export function careerUnread(store: StorageLike | null = lastingStorage()): boolean {
  try {
    return !!careerStore(store)?.getItem('') && loadCareer(store) === null;
  } catch {
    return false;
  }
}

export const CAREER_NOTES = {
  unread: 'A CAREER IS KEPT HERE, BUT THIS VERSION CANNOT READ IT',
  loaded: 'THE CAREER IS LOADED: CONTINUE',
  noCareer: 'THIS FILE IS NO CAREER OF THIS GAME',
  noRoom: 'NO ROOM IN THIS BROWSER FOR THE CAREER',
} as const;

/** The message when the browser has no room for the career. */
export const CAREER_NOT_SAVED = { title: 'CAREER NOT SAVED', line: 'NO ROOM IN THIS BROWSER. SAVE + QUIT IN THE PAUSE PUTS IT INTO A FILE', good: false };
/** ... and the lines in the pause after it went into a file. */
export const CAREER_IN_FILE: readonly string[] = ['NO ROOM: YOUR CAREER IS IN A FILE NOW', 'SAVE + QUIT AGAIN LEAVES THE GAME'];

export function forgetCareer(store: StorageLike | null = lastingStorage()): void {
  clearSession(careerStore(store));
}

/** The text of a career file (LOAD FILE), checked like a kept one; null: it is no career of this game. */
export function readCareerFile(text: string, now: number = Date.now()): SessionSnapshot | null {
  if (text.length > MAX_SAVE_CHARS) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    return validSnapshot(parsed, now, CAREER_MAX_AGE_MS) && isCareer(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function careerFileName(now: Date = new Date()): string {
  const two = (n: number): string => String(n).padStart(2, '0');
  return `csgp-career-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}.json`;
}

const NAMES: Record<string, string> = { england: 'ENGLAND', spain: 'SPAIN', france: 'FRANCE', netherlands: 'THE DUTCH', pirates: 'THE BROTHERHOOD' };
export const factionName = (f: string): string => NAMES[f] ?? f.toUpperCase();

/** A game day has 24 hours of 30 seconds. */
const DAY_TICKS = 12 * STEPS_PER_MINUTE;
export const careerDay = (world: Pick<World, 'tick'>): number => 1 + Math.floor(world.tick / DAY_TICKS);

/** The two lines about a kept career on the title screen. */
export function careerWords(s: SessionSnapshot): string[] {
  const c = s.world.career!;
  const me = s.world.ships.find((x) => x.id === c.shipId);
  const foes = standings(me ?? {}).filter((x) => x.enemy).map((x) => tr(factionName(x.faction)));
  const cls = me && !me.sunk ? (SHIP_CLASSES[me.shipClass]?.name ?? me.shipClass).toString().toUpperCase() : 'NO SHIP';
  const gold = Math.floor(me?.sunk ? (c.purse ?? 0) : (me?.gold ?? 0));
  return [
    tr('{0}, LEVEL {1}, DAY {2}: {3}, {4} GOLD', tr(reputation(me ?? {})), levelOf(c.xp ?? 0), careerDay(s.world), tr(cls), gold),
    tr('{0} JOBS, {1} SUNK, {2} TAKEN', s.world.jobBook?.done[c.shipId] ?? 0, c.sunk, c.taken),
    foes.length > 0 ? tr('ENEMIES: {0}', foes.join(', ')) : tr('AT PEACE WITH ALL'),
    ...(s.world.easy ? [tr('RULES: CABIN BOY')] : []), // EASY-1
  ];
}

const clock = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** CR-1: at most this many witnesses wear a pin (the first to tell come first). */
const PINS_MAX = 3;

/** CR-1: pins with ! on the witnesses: a boat where it floats, a ship only where you saw her last. */
export function witnessPins(world: Pick<World, 'career' | 'lifeboats' | 'tick'>, sightings: readonly { shipId: number; x: number; y: number }[]): TaskPin[] {
  const pins: TaskPin[] = [];
  for (const w of [...(world.career?.witnesses ?? [])].sort((a, b) => a.tellTick - b.tellTick)) {
    const at = w.boat ? world.lifeboats?.find((b) => b.fromId === w.shipId) : sightings.find((s) => s.shipId === w.shipId);
    if (at && pins.length < PINS_MAX) pins.push({ no: 0, mark: '!', x: at.x, y: at.y, note: w.boat ? 'SURVIVORS' : `WITNESS ${clock(secondsLeft(world, [w]))}` });
  }
  return pins;
}

/** CR-1: who may still tell, for the ship card. */
function newsLine(world: World): string {
  const list = world.career?.witnesses ?? [];
  const sides = [...new Set(list.map((w) => w.faction))];
  return sides.map((f) => `${factionName(f)} MAY HEAR IN ${clock(secondsLeft(world, list.filter((w) => w.faction === f)))}`).join('   ');
}

/** What the captain hears when a side changes its mind about him. */
export function standingMessage(e: SimEvent, myId: number): { title: string; line: string; good: boolean } | null {
  if (e.type !== 'standing' || e.shipId !== myId) return null;
  const n = factionName(e.faction);
  const plural = e.faction === 'netherlands';
  if (e.state === 'warned') return { title: 'CAREFUL, CAPTAIN!', line: `YOU HIT A SHIP OF ${n}. ${CAREER.strikes - 1} MORE HITS AND ${n} WILL HUNT YOU`, good: false };
  if (e.state === 'enemy') return { title: `${n} ${plural ? 'ARE' : 'IS'} YOUR ENEMY`, line: 'THEIR SHIPS, PORTS AND VILLAGES FIGHT YOU NOW. A GOVERNOR MAKES PEACE FOR GOLD; ANOTHER SHIP, TAKEN UNSEEN, CLEARS YOUR NAME TOO', good: false };
  if (e.state === 'seen') {
    const ships = e.ships ?? 0;
    const who = [ships > 0 ? `${ships} ${ships === 1 ? 'SHIP' : 'SHIPS'}` : '', e.boat ? 'A BOAT WITH SURVIVORS' : ''].filter((x) => x !== '').join(' AND ');
    return { title: ships === 0 ? 'THE MEN IN THE BOAT KNOW YOU' : 'YOU WERE SEEN', line: `${who} CAN TELL ${n}${ships > 0 ? ` IN ${clock(e.seconds ?? 0)}` : ''}. ${ships === 0 ? 'TAKE THEM UP' : 'STOP THEM'}: PIN !`, good: false };
  }
  if (e.state === 'unseen') return { title: 'NOBODY WILL TELL', line: `${n} WILL NEVER KNOW`, good: true };
  return { title: `${n} ${plural ? 'HAVE' : 'HAS'} LOST YOU`, line: 'NOBODY OF THEIRS KNOWS YOUR NEW SHIP', good: true };
}

/** The section of the ship card: how each side stands to you, and what you have done. */
export function careerSection(world: World, me: ShipState): CardSection | null {
  const c = world.career;
  if (!c || c.shipId !== me.id) return null;
  return {
    title: `${reputation(me)}, LEVEL ${levelOf(c.xp ?? 0)}, DAY ${careerDay(world)}`,
    cells: standings(me).map((s) => ({ icon: s.enemy ? 'swords' : 'flag', label: s.faction === 'pirates' ? 'PIRATES' : s.faction === 'netherlands' ? 'DUTCH' : factionName(s.faction), value: s.enemy ? 'ENEMY' : c.letter?.from === s.faction ? 'PATRON' : c.witnesses?.some((w) => w.faction === s.faction) ? 'WITNESS' : 'PEACE', dim: false })),
    note: newsLine(world) || `${world.jobBook?.done[me.id] ?? 0} JOBS   ${c.sunk} SUNK   ${c.taken} TAKEN   ${c.lost} SHIPS LOST   MOST GOLD ${c.bestGold}`,
  };
}

export const CAREER_LABELS = { go: 'CONTINUE', fresh: 'NEW CAREER', sure: 'SURE? THE OLD ONE IS LOST', save: 'SAVE TO FILE', load: 'LOAD FILE', back: 'BACK|career' } as const;
export const CAREER_INTRO = ['A FREE CAPTAIN: A SLOOP, HALF A CREW, A LITTLE GOLD.', 'YOU SERVE NOBODY AND EVERY PORT IS OPEN TO YOU.', 'TAKE JOBS IN THE PORTS. AN UNSEEN ATTACK IS NO CRIME.', 'A LOST SHIP COSTS HALF THE GOLD; THE CAREER GOES ON.', 'IT IS SAVED BY ITSELF IN THIS BROWSER.'] as const;

export interface CareerPanel {
  plate: Rect;
  headY: number;
  textY: number;
  /** go and fresh side by side (no save: fresh alone), the files under them, BACK. */
  go: Rect;
  fresh: Rect;
  save: Rect;
  load: Rect;
  back: Rect;
}

/** The career panel in the middle of the title screen. `lines`: rows of text (12 px each). */
export function careerPanel(width: number, height: number, lines: number, kept: boolean, sure = false): CareerPanel {
  const h = 24;
  const gap = 8;
  const bw = (s: string): number => buttonWidth(tr(s));
  const freshW = bw(sure ? CAREER_LABELS.sure : CAREER_LABELS.fresh);
  const goW = kept ? bw(CAREER_LABELS.go) : 0;
  const w = Math.min(width - 12, 500);
  const plateH = 12 + 20 + lines * 12 + 10 + h + gap + h + 10;
  const plate = { x: Math.round((width - w) / 2), y: Math.max(4, Math.round((height - plateH) / 2)), w, h: plateH };
  const row = (widths: number[], y: number): Rect[] => {
    let x = Math.round(width / 2 - (widths.reduce((s, v) => s + v, 0) + gap * (widths.length - 1)) / 2);
    return widths.map((v) => {
      const r = { x, y, w: v, h };
      x += v + gap;
      return r;
    });
  };
  const y1 = plate.y + 12 + 20 + lines * 12 + 10;
  const none: Rect = { x: -500, y: -500, w: 0, h: 0 };
  const top = kept ? row([goW, freshW], y1) : row([freshW], y1);
  const files = kept ? row([bw(CAREER_LABELS.save), bw(CAREER_LABELS.load), bw(CAREER_LABELS.back)], y1 + h + gap) : row([bw(CAREER_LABELS.load), bw(CAREER_LABELS.back)], y1 + h + gap);
  return { plate, headY: plate.y + 10, textY: plate.y + 32, go: kept ? top[0]! : none, fresh: kept ? top[1]! : top[0]!, save: kept ? files[0]! : none, load: kept ? files[1]! : files[0]!, back: files[files.length - 1]! };
}
