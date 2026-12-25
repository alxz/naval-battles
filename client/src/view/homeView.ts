// VB-1e: your own village on the whole screen: the men on their posts, the garrison, the guard. Pure (scenes/HomeScreen.ts draws it).
import { ASSAULT, splitMen } from '../sim/assault';
import { crewCap } from '../sim/data';
import { wholeCrew } from '../sim/condition';
import type { AssaultKind, WatchKind, World } from '../sim/types';
import { isNight, kindOf, watchOf } from '../sim/villageAssault';
import { VILLAGES, landingOf, menToLand, sideKey } from '../sim/villages';
import { coatOf } from './assaultView';
import { boxes } from './boardLayout';
import type { Rect } from './boardingLayout';

export interface HomeView {
  villageId: number;
  name: string;
  kind: AssaultKind; // how it looks: as it was when you took it
  night: boolean;
  mine: string; // the coats of your men
  nation: string; // the same: they are the watch here
  garrison: number;
  room: number;
  aboard: number;
  takeRoom: number; // men your ship can still take
  least: number; // the garrison you may set: from
  most: number; // to
  watch: WatchKind | null; // null: the village's own habit
  shares: number[]; // of the guard on the three roads
  chest: number;
  secondsLeft: number;
}

/** The numbers while your boats lie at your own village, else null. */
export function homeView(world: World, myId: number): HomeView | null {
  const me = world.ships.find((s) => s.id === myId);
  const l = me && landingOf(world, myId);
  const v = l && world.villages?.find((x) => x.id === l.villageId);
  if (!me || !l || !v) return null;
  const key = sideKey(world, me);
  if (v.owner !== key) return null;
  const takeRoom = Math.max(0, crewCap(me.shipClass) - wholeCrew(me));
  return {
    villageId: v.id,
    name: v.name.toUpperCase(),
    kind: v.look ?? kindOf(v, new Set([key])),
    night: isNight(world),
    mine: coatOf(key),
    nation: coatOf(key),
    garrison: v.men,
    room: v.room,
    aboard: wholeCrew(me),
    takeRoom,
    least: Math.max(0, v.men - takeRoom),
    most: Math.max(v.men, Math.min(v.room, v.men + menToLand(me))),
    watch: v.watch ?? null,
    shares: watchOf(v),
    chest: Math.floor(v.treasury),
    secondsLeft: Math.max(0, Math.ceil((l.untilTick - world.tick) / 30)),
  };
}

/** The men on the left road, by the gate and on the right road. */
export const posted = (men: number, shares: readonly number[]): number[] => splitMen(men, shares);

/** The little picture on a guard button: the heights (0..1) of its three bars. */
export function watchBars(watch: WatchKind): number[] {
  const s = ASSAULT.watches[watch];
  const top = Math.max(...s);
  return s.map((x) => x / top);
}

/** The guard closest to what the village does now (the habit of a village just taken). */
export function watchLike(shares: readonly number[]): WatchKind {
  const kinds = Object.keys(ASSAULT.watches) as WatchKind[];
  const far = (k: WatchKind): number => ASSAULT.watches[k].reduce((n, x, i) => n + Math.abs(x - (shares[i] ?? 0)), 0);
  return kinds.reduce((a, b) => (far(b) < far(a) ? b : a));
}

/** A tap on a post in the picture: the guard gathers there. */
export const watchOfRoad = (road: number): WatchKind => (road === 0 ? 'left' : road === 2 ? 'right' : 'gate');

/** How many men one step of a held + or - moves: the longer it is held, the faster. */
export const heldStep = (seconds: number): number => (seconds < 1.2 ? 1 : 3);

export const homeFacts = (v: Pick<HomeView, 'chest'>, goldAboard: number): string[] => [
  goldAboard > 0 ? `+${goldAboard} GOLD CAME ABOARD` : `CHEST ${v.chest} / ${VILLAGES.treasuryCap} GOLD`,
  `+${VILLAGES.incomePerMinute} GOLD A MINUTE`,
  `+1 MAN EVERY ${Math.round(VILLAGES.growSeconds / 60)} MINUTES`,
];

export interface HomeLayout {
  big: boolean;
  header: Rect;
  field: Rect;
  panel: Rect;
  minus: Rect;
  slide: Rect; // the whole plate takes a finger
  bar: Rect; // the drawn bar in it
  plus: Rect;
  guards: Rect[];
  done: Rect;
}

export function homeLayout(width: number, height: number): HomeLayout {
  const w = Math.floor(width);
  const h = Math.floor(height);
  const big = h >= 330;
  const headH = big ? 30 : 22;
  const panelH = big ? 62 : 50;
  const gap = big ? 5 : 3;
  const panel = { x: 0, y: h - panelH, w, h: panelH };
  const by = panel.y + gap;
  const bh = panelH - 2 * gap;
  const doneW = Math.max(80, Math.floor(w * 0.17));
  const done = { x: w - gap - doneW, y: by, w: doneW, h: bh };
  const guardW = Math.floor(w * 0.38);
  const guards = boxes(5, done.x - 2 * gap - guardW, by, guardW, bh, 2);
  const step = big ? 30 : 28;
  const slideW = guards[0]!.x - 2 * gap - gap - 2 * (step + 2);
  const slide = { x: gap + step + 2, y: by, w: slideW, h: bh };
  return {
    big,
    header: { x: 0, y: 0, w, h: headH },
    field: { x: 0, y: headH, w, h: h - headH - panelH },
    panel,
    minus: { x: gap, y: by, w: step, h: bh },
    slide,
    bar: { x: slide.x + 6, y: slide.y + Math.round(bh / 2) - 5, w: slide.w - 12, h: 10 },
    plus: { x: slide.x + slideW + 2, y: by, w: step, h: bh },
    guards,
    done,
  };
}
