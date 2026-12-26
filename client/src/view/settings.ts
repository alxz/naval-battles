// SET-1 (your wish 25 Dec): the settings of the game live on: a new session, a closed browser or a phone that fell asleep finds them as they
// were. One small JSON in the browser's lasting storage. The scene hands the present values in once a second; only a change is written, so no
// button has to know about it. Pure: the storage is passed in, and a damaged or old text gives the usual values.
import type { ArmsKind, AssaultMeans, WatchKind } from '../sim/types';
import { splitMen } from '../sim/assault';
import { lastingStorage } from './sessionSave';
import type { StorageLike } from './sessionSave';

export const SETTINGS_KEY = 'naval.settings';
/** The volume of a game that was never touched. */
export const USUAL_VOLUME = 0.7;

/** The switches and sliders of the panel that are kept (the test tools of the panel are not). */
export interface PanelSettings {
  sound: boolean;
  volume: number; // 0..1
  screenShake: boolean;
  autoZoom: boolean;
  zoom: number; // 1..3, the zoom while sailing
  christmas: boolean;
  minimap: boolean;
  rangeRings: boolean;
  shipBars: boolean;
  shipSpeeds: boolean;
}

/** How you like your men posted. */
export interface PostingSettings {
  storm: { shares: number[]; means: AssaultMeans[] } | null; // the last plan of a storm: shares of the party by road (null: the usual one)
  watch: WatchKind | 'auto'; // the guard of a village you take
  arms: ArmsKind | 'auto';
  boardAuto: boolean; // a boarding begins with AUTO on
  attackPost: string | null; // the post of your men in a boarding you start (null: the bosun decides)
  defencePost: string | null; // ... and when they board you
}

export interface Settings {
  panel: Partial<PanelSettings>; // absent: the game's own start value
  posting: PostingSettings;
}

export const USUAL_POSTING: PostingSettings = { storm: null, watch: 'auto', arms: 'auto', boardAuto: false, attackPost: null, defencePost: null };

const FLAGS = ['sound', 'screenShake', 'autoZoom', 'christmas', 'minimap', 'rangeRings', 'shipBars', 'shipSpeeds'] as const;
const MEANS: readonly string[] = ['axes', 'fire', 'smoke', 'grenades', 'powder', 'gun'];
const WATCHES: readonly string[] = ['auto', 'even', 'gate', 'sides', 'left', 'right'];
const ARMS: readonly string[] = ['auto', 'pikes', 'muskets', 'water'];
const ATTACK_POSTS: readonly string[] = ['board', 'masts', 'guard'];
const DEFENCE_POSTS: readonly string[] = ['pikes', 'cut', 'masts'];

const record = (x: unknown): Record<string, unknown> => (typeof x === 'object' && x !== null ? (x as Record<string, unknown>) : {});
const oneOf = <T extends string>(x: unknown, list: readonly string[], usual: T): T => (typeof x === 'string' && list.includes(x) ? (x as T) : usual);

/** Whatever was in the storage, only what makes sense comes out. */
export function cleanSettings(raw: unknown): Settings {
  const p = record(record(raw).panel);
  const panel: Partial<PanelSettings> = {};
  for (const k of FLAGS) if (typeof p[k] === 'boolean') panel[k] = p[k];
  if (typeof p.volume === 'number' && p.volume >= 0 && p.volume <= 1) panel.volume = p.volume;
  if (typeof p.zoom === 'number' && p.zoom >= 1 && p.zoom <= 3) panel.zoom = p.zoom;
  const q = record(record(raw).posting);
  const s = record(q.storm);
  const shares = Array.isArray(s.shares) && s.shares.length === 3 && s.shares.every((n) => typeof n === 'number' && n >= 0 && n <= 100) && s.shares.some((n) => (n as number) > 0) ? (s.shares as number[]) : null;
  const means = Array.isArray(s.means) && s.means.length === 3 && s.means.every((m) => typeof m === 'string' && MEANS.includes(m)) ? (s.means as AssaultMeans[]) : null;
  return {
    panel,
    posting: {
      storm: shares && means ? { shares, means } : null,
      watch: oneOf(q.watch, WATCHES, 'auto'),
      arms: oneOf(q.arms, ARMS, 'auto'),
      boardAuto: q.boardAuto === true,
      attackPost: ATTACK_POSTS.includes(q.attackPost as string) ? (q.attackPost as string) : null,
      defencePost: DEFENCE_POSTS.includes(q.defencePost as string) ? (q.defencePost as string) : null,
    },
  };
}

export function loadSettings(store: StorageLike | null = lastingStorage()): Settings {
  try {
    return cleanSettings(JSON.parse(store?.getItem(SETTINGS_KEY) ?? 'null'));
  } catch {
    return cleanSettings(null);
  }
}

/** Only the kept fields of the panel. */
export function panelSettings(v: PanelSettings): PanelSettings {
  return { sound: v.sound, volume: v.volume, screenShake: v.screenShake, autoZoom: v.autoZoom, zoom: v.zoom, christmas: v.christmas, minimap: v.minimap, rangeRings: v.rangeRings, shipBars: v.shipBars, shipSpeeds: v.shipSpeeds };
}

/** Keeps the settings: `posting` is changed by the screens, `keep` writes when something is different from what is stored. */
export class SettingsKeeper {
  readonly posting: PostingSettings;
  readonly panel: Partial<PanelSettings>; // as they were at the start
  private written: string;
  private readonly store: StorageLike | null;

  constructor(store: StorageLike | null = lastingStorage()) {
    this.store = store;
    const s = loadSettings(store);
    this.panel = s.panel;
    this.posting = s.posting;
    this.written = '';
  }

  /** Returns true when it was written. */
  keep(panel: PanelSettings): boolean {
    const text = JSON.stringify({ panel: panelSettings(panel), posting: this.posting });
    if (text === this.written) return false;
    this.written = text;
    try {
      this.store?.setItem(SETTINGS_KEY, text);
      return this.store !== null;
    } catch {
      return false; // storage refused (a private window): the settings live as long as the page
    }
  }
}

/** A storm plan as shares of a hundred, to be used with any number of men. */
export function asShares(split: readonly number[]): number[] {
  const total = split.reduce((s, n) => s + Math.max(0, n), 0);
  return total <= 0 ? [30, 40, 30] : split.map((n) => Math.round((100 * Math.max(0, n)) / total));
}

/** The remembered plan for this party and this many items; null: the usual one. */
export function rememberedPlan(storm: PostingSettings['storm'], party: number, items: number): { split: number[]; means: AssaultMeans[] } | null {
  if (!storm) return null;
  let left = items;
  return { split: splitMen(party, storm.shares), means: storm.means.map((m) => (m === 'axes' || left-- <= 0 ? 'axes' : m)) };
}
