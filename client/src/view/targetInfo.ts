// JOB-1 (your wish 22 Dec): what your lookout can tell of the ship you aim at, chase or see nearest: the small target card and the window behind it.
// Only what is known is written: a silhouette gives a presumed class ("FRIGATE?"), from the flag distance on the class is sure, a dark dot is
// only a large or a small ship. Pure: no Phaser (scenes/Hud.ts and scenes/TargetWindow.ts draw it).
import { SHIP_CLASSES } from '../sim/data';
import type { CaptainCharacter } from '../sim/types';
import { compassWords } from './placeWords';

export interface TargetFacts {
  shipClass: string;
  /** The best sight level reached so far (1 a sail, 2 a silhouette, 3 the flag, 4 every detail): it stays known while she is in view. */
  best: number;
  /** What the bars may show now: 0 nothing, 1 a rough hull, 2 hull, sails and crew. */
  detail: 0 | 1 | 2;
  distanceM: number;
  headingRad: number;
  speedMps: number;
  hullShare: number;
  sailShare: number;
  crewShare: number;
  /** The flag as you see it (it may be a false one), or null. */
  flag: string | null;
  /** The flag was seen so near that a false one would have come down. */
  flagSure: boolean;
  name?: string;
  /** ST-1: how her captain fights: a word once you have looked at her through the spyglass, null when you have not, absent: she has none (a trader, a person). */
  character?: CaptainCharacter | null;
  /** ST-2: her open wounds in words (shown when every detail can be seen). */
  wounds?: string;
  sunk: boolean;
  repairing: boolean;
  friend: boolean;
  /** CR-0: how she stands to a free captain. */
  stance?: 'peace' | 'enemy';
}

/** A hull at least this long is a "large ship" from afar (metres). */
export const LARGE_SHIP_M = 55;

export type ClassWord = 'sure' | 'presumed' | 'size';

/** How well the class is known. */
export function classKnown(best: number): ClassWord {
  return best >= 3 ? 'sure' : best >= 2 ? 'presumed' : 'size';
}

/** "FRIGATE", "FRIGATE?" (a guess from the silhouette) or "LARGE SHIP?". */
export function classWords(f: Pick<TargetFacts, 'shipClass' | 'best'>): string {
  const cls = SHIP_CLASSES[f.shipClass];
  const k = classKnown(f.best);
  if (k === 'size') return (cls?.length ?? 0) >= LARGE_SHIP_M ? 'LARGE SHIP?' : 'SMALL SHIP?';
  return `${(cls?.name ?? f.shipClass).toString().toUpperCase()}${k === 'presumed' ? '?' : ''}`;
}

/** ST-1: what each character means for you, in a few words (the window). */
export const CHARACTER_WORDS: Record<CaptainCharacter, string> = {
  gunner: 'GUNNER: KEEPS OFF, HITS WELL',
  boarder: 'BOARDER: COMES CLOSE',
  careful: 'CAREFUL: LEAVES EARLY',
};

/** ST-1: through the spyglass a captain is read from this level of sight on (the flag). */
export const CHARACTER_LEVEL = 3;

const tens = (share: number): number => Math.round(share * 10) * 10;
const exact = (share: number): number => Math.round(share * 100);

/** The rows of the window: what is known, what is presumed, what is not known. */
export function targetRows(f: TargetFacts): [label: string, value: string][] {
  const cls = SHIP_CLASSES[f.shipClass];
  const k = classKnown(f.best);
  const rows: [string, string][] = [];
  rows.push(['CLASS', k === 'sure' ? classWords(f) : k === 'presumed' ? `${classWords(f)} (BY HER SHAPE)` : `NOT KNOWN, A ${classWords(f).replace('?', '')}`]);
  rows.push(['NAME', f.name ? f.name.toUpperCase() : 'NOT READ YET']);
  rows.push(['FLAG', f.flag ? `${f.flag.toUpperCase()}${f.flagSure ? '' : ' (MAY BE FALSE)'}` : 'NOT SEEN YET']);
  if (f.stance && !f.sunk) rows.push(['TO YOU', f.stance === 'peace' ? 'AT PEACE' : 'YOUR ENEMY']);
  if (f.character !== undefined && !f.sunk) rows.push(['CAPTAIN', f.character ? CHARACTER_WORDS[f.character] : 'LOOK AT HER: SPYGLASS']);
  if (k === 'size' || !cls) rows.push(['GUNS', 'NOT KNOWN']);
  else {
    const q = k === 'presumed' ? 'ABOUT ' : '';
    const ends = [cls.bowGuns ? `${cls.bowGuns} BOW` : '', cls.sternGuns ? `${cls.sternGuns} STERN` : ''].filter((x) => x !== '').join(', ');
    rows.push(['GUNS', `${q}${cls.gunsPerSide} A SIDE${k === 'sure' && ends !== '' ? `, ${ends}` : ''}`]);
    rows.push(['SPEED', `${f.speedMps.toFixed(0)} M/S NOW, UP TO ${q}${cls.maxSpeed.toFixed(0)}`]);
  }
  rows.push(['HULL', f.sunk ? 'SUNK' : f.detail === 2 ? `${exact(f.hullShare)}%${f.repairing ? ', REPAIRING' : ''}` : f.detail === 1 ? `ABOUT ${tens(f.hullShare)}%` : 'TOO FAR TO SEE']);
  if (f.detail === 2 && !f.sunk) rows.push(['SAILS, CREW', `${exact(f.sailShare)}%, ${exact(f.crewShare)}%`]);
  if (f.detail === 2 && !f.sunk && f.wounds) rows.push(['DAMAGE', f.wounds]);
  if (!f.sunk) rows.push(['COURSE', compassWords({ x: 0, y: 0 }, { x: Math.cos(f.headingRad), y: Math.sin(f.headingRad) })]);
  rows.push(['DISTANCE', `${Math.round(f.distanceM / 10) * 10} M`]);
  return rows;
}

export type TargetAsk = 'chase' | 'stop' | null;

/** The question at the foot of the window: chase her, stop the chase, or nothing (a friend, a wreck). */
export function targetAsk(f: Pick<TargetFacts, 'sunk' | 'friend'>, chasing: boolean): TargetAsk {
  if (f.sunk || f.friend) return null;
  return chasing ? 'stop' : 'chase';
}

export interface TargetPick {
  id: number;
  distanceM: number;
  /** The ship is drawn on your screen (a silhouette or better), or only a dot. */
  shown: boolean;
  dot: boolean;
  friend: boolean;
}

/** Whose card it is: the ship you chase, else the one you aim at, else the nearest foe in view, else the nearest friend. */
export function pickTarget(list: readonly TargetPick[], chaseId: number | null, aimId: number | null): number | null {
  for (const id of [chaseId, aimId]) if (id !== null && list.some((t) => t.id === id && (t.shown || t.dot))) return id;
  const near = list.filter((t) => t.shown).sort((a, b) => Number(a.friend) - Number(b.friend) || a.distanceM - b.distanceM);
  return near[0]?.id ?? null;
}
