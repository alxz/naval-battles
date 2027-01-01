// VB-1e: your own village on the whole screen: the men on their posts, the garrison, the guard. Pure (scenes/HomeScreen.ts draws it).
import { STEPS_PER_SECOND } from '../sim/time';
import { ASSAULT, splitMen } from '../sim/assault';
import { crewCap } from '../sim/data';
import { wholeCrew } from '../sim/condition';
import type { AssaultKind, LandKind, VillageLand, WatchKind, World } from '../sim/types';
import { fitWatch, incomeFactor, landOf } from '../sim/villageLand';
import { RICH_WORDS } from './villageScenery';
import { isNight, kindOf, watchOf } from '../sim/villageAssault';
import { guardPay, paysGuard } from '../sim/garrison';
import { DAYLIGHT } from '../sim/daylight';
import { captainOf } from '../sim/captains';
import { VILLAGES, commanderOf, landingOf, menToLand, sideKey } from '../sim/villages';
import type { ArmsChoice, WatchChoice } from './defenceView';
import type { FieldState } from './assaultView';
import { coatOf, fieldState } from './assaultView';
import { boxes } from './boardLayout';
import { LETTER_BUTTON_W } from './boardingLayout';
import type { Rect } from './boardingLayout';

export interface HomeView {
  villageId: number;
  name: string;
  kind: AssaultKind; // how it looks: as it was when you took it
  night: boolean;
  mine: string; // the coats of your men
  nation: string; // the same: they are the watch here
  captain: string; // LAN-4: another captain of your side commands here ('' = you do): you may only add men
  garrison: number;
  room: number;
  aboard: number;
  takeRoom: number; // men your ship can still take
  least: number; // the garrison you may set: from
  most: number; // to
  watch: WatchChoice;
  arms: ArmsChoice;
  shares: number[]; // of the guard on the three roads
  chest: number;
  income: number; // VB-2b: gold a minute, with its riches
  pay: number | null; // ECO-1c: what the guard costs a day; null: nothing (not a career, a cabin boy)
  unpaid: boolean; // ECO-1c: the last dawn the chest lacked gold
  land: VillageLand;
  field: FieldState; // VB-2c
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
  const boss = commanderOf(world, v);
  const captain = boss && boss.id !== me.id ? (captainOf(world, boss.id)?.name ?? '').toUpperCase() : '';
  const takeRoom = captain ? 0 : Math.max(0, crewCap(me.shipClass) - wholeCrew(me));
  return {
    villageId: v.id,
    name: v.name.toUpperCase(),
    kind: v.look ?? kindOf(v, new Set([key])),
    night: isNight(world),
    mine: coatOf(key),
    nation: coatOf(key),
    captain,
    garrison: v.men,
    room: v.room,
    aboard: wholeCrew(me),
    takeRoom,
    least: Math.max(0, v.men - takeRoom),
    most: Math.max(v.men, Math.min(v.room, v.men + menToLand(me))),
    watch: v.watch ?? 'auto',
    arms: v.arms ?? 'auto',
    shares: watchOf(v),
    chest: Math.floor(v.treasury),
    income: Math.round(VILLAGES.incomePerMinute * incomeFactor(v, world.tick) * 10) / 10,
    pay: paysGuard(world, v, me) ? guardPay(v) : null,
    unpaid: !!v.pay?.unpaid,
    land: landOf(v),
    field: fieldState(world, v, undefined),
    secondsLeft: Math.max(0, Math.ceil((l.untilTick - world.tick) / STEPS_PER_SECOND)),
  };
}

/** The men on the left road, by the gate and on the right road. */
export const posted = (men: number, shares: readonly number[]): number[] => splitMen(men, shares);

/** The little picture on a guard button: the heights (0..1) of its three bars. */
export function watchBars(watch: WatchKind, sides: readonly LandKind[] = ['open', 'open', 'open']): number[] {
  const s = fitWatch(sides, ASSAULT.watches[watch]);
  const top = Math.max(...s);
  return s.map((x) => x / top);
}

/** A tap on a post in the picture: the guard gathers there. */
export const watchOfRoad = (road: number): WatchKind => (road === 0 ? 'left' : road === 2 ? 'right' : 'gate');

/** How many men one step of a held + or - moves: the longer it is held, the faster. */
export const heldStep = (seconds: number): number => (seconds < 1.2 ? 1 : 3);

export const homeFacts = (v: Pick<HomeView, 'chest' | 'income' | 'land'> & Partial<Pick<HomeView, 'pay' | 'unpaid'>>, goldAboard: number): string[] => [
  goldAboard > 0 ? `+${goldAboard} GOLD CAME ABOARD` : `CHEST ${v.chest} / ${VILLAGES.treasuryCap} GOLD`,
  `+${v.income} GOLD A MINUTE${v.land.riches.length > 0 ? `: ${v.land.riches.map((r) => RICH_WORDS[r]).join(', ')}` : ''}`,
  v.unpaid ? 'NO PAY: NOBODY JOINS THE GUARD' : `+1 MAN EVERY ${Math.round(VILLAGES.growSeconds / 60)} MINUTES`,
  // ECO-1c: what comes in a day, and what of it the guard eats
  ...(v.pay ? [`A DAY: +${Math.round((v.income * DAYLIGHT.dayLengthS) / 60)}, GUARD -${v.pay}`] : []),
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
  guards: Rect[]; // AUTO and five
  arms: Rect[]; // AUTO and three, in the corner of the picture
  armsPlate: Rect;
  done: Rect;
  letters: Rect; // UI-11: in the corner of the picture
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
  const doneW = Math.max(70, Math.floor(w * 0.15));
  const done = { x: w - gap - doneW, y: by, w: doneW, h: bh };
  const guardW = Math.floor(w * 0.42);
  const guards = boxes(6, done.x - 2 * gap - guardW, by, guardW, bh, 2);
  const step = big ? 30 : 28;
  const armsPlate = { x: w - 5 - 204, y: headH + 4, w: 204, h: 42 };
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
    armsPlate,
    arms: boxes(4, armsPlate.x + 4, armsPlate.y + 14, armsPlate.w - 8, 24, 2),
    done,
    letters: { x: gap, y: h - panelH - gap - 20, w: LETTER_BUTTON_W, h: 20 },
  };
}
