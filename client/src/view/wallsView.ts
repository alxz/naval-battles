// LAN-4: the captain is at his own village when they come: the battle seen from the walls. Pure (scenes/WallsScreen.ts draws it).
// He sees what a man on the wall sees: how many come down each road (not what they carry), never which style they have chosen.
import { STEPS_PER_SECOND } from '../sim/time';
import { ASSAULT, defendersLeft, splitMen } from '../sim/assault';
import { captainOf } from '../sim/captains';
import { landOf } from '../sim/villageLand';
import type { AssaultKind, LandKind, SmokeWay, VillageLand, VillageTrick, World } from '../sim/types';
import { gateGun, bonfireAt, defenderNow, isNight, kindOf, smokeNow, spiritOf, toArmsLeft, tricksOpen, watchOf } from '../sim/villageAssault';
import { strawAt } from '../sim/spies';
import { menToLand, sideKey } from '../sim/villages';
import type { AssaultResult, FieldState, WoodParty } from './assaultView';
import { assaultLayout, coatOf, fieldState, gunAtGate, gunRoad, woodParty } from './assaultView';
import { reliefView, siegeView } from './siegeView';
import type { ReliefView, SiegeView } from './siegeView';
import { letterButton } from './boardingLayout';
import type { Rect } from './boardingLayout';
import { boxes } from './boardLayout';
import type { ArmsChoice } from './defenceView';

export interface WallsView {
  villageId: number;
  attackerId: number;
  name: string;
  foe: string; // who comes: the captain's name, or the class of the ship
  kind: AssaultKind;
  night: boolean;
  mine: string; // for the field: the coats of those who storm ...
  nation: string; // ... and of those who defend (your men)
  stage: 'posts' | 'fight' | 'terms';
  phase: 'roads' | 'square' | 'citadel';
  round: number; // the round to come
  men: number; // your garrison
  canHelp: number; // men your ship can spare for the walls (before the fight)
  usual: number[]; // the guard as the village posts it itself: your start
  yours: number[]; // left, centre, right, square
  theirs: (number | null)[]; // VB-2b: null: who is behind the bushes or among the trees you cannot tell
  foes: number[]; // for the picture only: the men that come out of the bushes
  them: number; // whom you see
  hidden: boolean; // ... and there may be more
  land: VillageLand;
  tricks: VillageTrick[]; // VB-2c: what may be prepared here now
  smoke: SmokeWay | null; // VB-2c: where the smoke of your field would go
  fireAt: number;
  grape: boolean; // VB-2d
  gun: number;
  field: FieldState;
  relief: ReliefView | null; // VB-2e
  siege: SiegeView | null;
  straw: { road: number; men: number } | null; // VB-2f: your men of straw, till round 1 is over
  spyGold: number; // VB-2f: what it costs to watch for spies (0: your purse is too light)
  sortie: number; // men of a sortie (0: too few)
  torches: boolean;
  wood: WoodParty;
  youSpirit: number; // 0..1
  themSpirit: number;
  arms: ArmsChoice;
  toArms: number; // seconds they give you before they can storm
  ordered: boolean; // your order for the coming round is given
  theyWait: number; // they are ready: seconds till the elder orders for you (0: they still choose)
  secondsLeft: number; // to answer the terms
  keepGold: number;
}

/** The battle you command from the walls now, or null. */
export function wallsView(world: World, myId: number): WallsView | null {
  const l = world.landings?.find((x) => x.defender === myId);
  const v = l && world.villages?.find((x) => x.id === l.villageId);
  const foe = l && world.ships.find((s) => s.id === l.shipId);
  const me = world.ships.find((s) => s.id === myId);
  if (!l || !v || !foe || !me || defenderNow(world, l, v)?.id !== myId) return null;
  const s = l.assault;
  const kind = s?.kind ?? kindOf(v, new Set([v.owner]));
  const land = landOf(v);
  // VB-2b: from the walls too: the bushes hide them till the first shots, the forest till they come out of it.
  const hide = (i: number): boolean => !!s && s.phase === 'roads' && ((land.sides[i] === 'bush' && s.round === 0 && s.fireAt !== i && !s.torches) || (land.sides[i] === 'forest' && s.roads[i]!.a === 0 && s.round < 3 && s.behind === undefined));
  const theirs = s ? [...s.roads.map((r, i) => (hide(i) ? null : r.a)), s.square.a] : [0, 0, 0, 0];
  const party = woodParty(s);
  const left = (tick: number): number => Math.max(1, Math.ceil((tick - world.tick) / STEPS_PER_SECOND));
  return {
    villageId: v.id,
    attackerId: foe.id,
    name: v.name.toUpperCase(),
    foe: (captainOf(world, foe.id)?.name ?? foe.shipClass).toUpperCase(),
    kind,
    night: isNight(world),
    mine: coatOf(sideKey(world, foe)),
    nation: coatOf(v.owner),
    stage: s?.asked ? 'terms' : s ? 'fight' : 'posts',
    phase: s?.phase ?? 'roads',
    round: (s?.round ?? 0) + 1,
    men: s ? defendersLeft(s) : v.men,
    canHelp: s ? 0 : Math.max(0, Math.min(menToLand(me), v.room - v.men)),
    usual: splitMen(v.men, watchOf(v)),
    yours: s ? [...s.roads.map((r) => r.d), s.square.d] : [0, 0, 0, 0],
    theirs,
    foes: s ? [...s.roads.map((r) => r.a), s.square.a] : [0, 0, 0, 0],
    them: theirs.reduce<number>((n, x) => n + (x ?? 0), 0),
    hidden: theirs.includes(null),
    land,
    tricks: s ? [] : tricksOpen(world, v),
    smoke: s ? (s.burn?.smoke ?? null) : smokeNow(world, v),
    fireAt: s ? (s.fireAt ?? -1) : bonfireAt(world, l, v),
    grape: gunAtGate(s, gateGun(world, l, v, kind)),
    gun: gunRoad(s),
    field: fieldState(world, v, s),
    relief: s?.relief || l.siege?.relief ? reliefView(s, null, l, 0) : null,
    siege: s ? null : siegeView(world, l, undefined),
    straw: s ? (s.straw ?? null) : strawAt(world, l, v),
    spyGold: (me.gold ?? 0) >= ASSAULT.spies.counterGold ? ASSAULT.spies.counterGold : 0,
    sortie: Math.floor(v.men * ASSAULT.siege.sortieShare) >= ASSAULT.siege.sortieLeast ? Math.floor(v.men * ASSAULT.siege.sortieShare) : 0,
    torches: !!s?.torches,
    wood: { ...party, walking: -1 }, // nobody tells you of a party in the forest
    youSpirit: Math.min(1, (s?.dSpirit ?? spiritOf(l, kind)) / Math.max(1, ASSAULT.kinds[kind].spirit)),
    themSpirit: Math.min(1, (s?.aSpirit ?? ASSAULT.attackerSpirit) / 100),
    arms: s?.arms ?? v.arms ?? 'auto',
    toArms: s ? 0 : toArmsLeft(world, l, v),
    ordered: s?.dOrder !== undefined,
    theyWait: s?.waiting ? left(s.waiting.untilTick) : 0,
    secondsLeft: s?.asked ? left(s.asked.untilTick) : 0,
    keepGold: Math.floor(v.treasury * ASSAULT.termsShare),
  };
}

/** A man moved to this road (+) or from it (-): the others give or take evenly, nobody is lost. */
export function movedPost(split: readonly number[], road: number, by: 1 | -1, sides: readonly LandKind[] = ['open', 'open', 'open']): number[] {
  const out = [...split];
  if (sides[road] === 'rock') return out;
  const others = [0, 1, 2].filter((i) => i !== road && sides[i] !== 'rock').sort((a, b) => (by > 0 ? out[b]! - out[a]! : out[a]! - out[b]!));
  const from = by > 0 ? others[0]! : road;
  const to = by > 0 ? road : others[0]!;
  if (out[from]! <= 0) return out;
  out[from]!--;
  out[to]!++;
  return out;
}

export interface WallsLayout {
  big: boolean;
  header: Rect;
  field: Rect;
  panel: Rect;
  roads: { minus: Rect; count: Rect; plus: Rect }[];
  state: Rect; // the plate at the right: what they do
  styles: Rect[];
  answers: Rect[];
  armsPlate: Rect;
  arms: Rect[];
  tricksPlate: Rect; // VB-2c: in the other corner
  leave: Rect;
  letters: Rect; // UI-11
  help: Rect; // men of your ship to the walls
  note: Rect;
  relief: Rect; // VB-2e
  sortie: Rect;
  spies: Rect; // VB-2f: over the button of the ship's men
}

export function wallsLayout(width: number, height: number): WallsLayout {
  const a = assaultLayout(width, height);
  const armsPlate = { x: a.header.w - 5 - 204, y: a.field.y + 4, w: 204, h: 42 };
  const tricksPlate = { ...armsPlate, x: 5 };
  return {
    big: a.big,
    header: a.header,
    field: a.field,
    panel: a.panel,
    roads: a.roads.map((r) => ({ minus: r.minus, count: { x: r.count.x, y: r.count.y, w: r.means.x + r.means.w - r.count.x - r.plus.w - 1, h: r.count.h }, plus: { ...r.plus, x: r.means.x + r.means.w - r.plus.w } })),
    state: a.ready,
    styles: a.styles,
    answers: boxes(2, a.styles[0]!.x, a.styles[0]!.y, a.ready.x - 2 * a.styles[0]!.x, a.styles[0]!.h, 4),
    armsPlate,
    arms: boxes(4, armsPlate.x + 4, armsPlate.y + 14, armsPlate.w - 8, 24, 2),
    tricksPlate,
    leave: { ...a.leave, w: a.leave.w + 20 },
    letters: letterButton({ ...a.leave, w: a.leave.w + 20 }),
    help: { ...a.leave, x: a.header.w - 5 - 176, w: 176 },
    note: a.line,
    relief: a.relief,
    sortie: { ...a.leave, w: a.leave.w + 20, y: a.leave.y - 28 - 4, h: 28 },
    spies: { x: a.header.w - 5 - 150, y: a.leave.y - 28 - 4, w: 150, h: 28 },
  };
}

/** VB-2c: the buttons of the plate, as wide as their number allows. */
export const trickBoxes = (l: Pick<WallsLayout, 'tricksPlate'>, n: number): Rect[] => boxes(n, l.tricksPlate.x + 4, l.tricksPlate.y + 14, l.tricksPlate.w - 8, 24, 2);
/** VB-2d: five of them only fit when a long word gets more room than a short one. */
export function trickRow(l: Pick<WallsLayout, 'tricksPlate'>, tricks: readonly VillageTrick[]): Rect[] {
  if (tricks.length < 5) return trickBoxes(l, tricks.length);
  const part = tricks.map((t) => TRICK_WORDS[t].length + 1);
  const room = l.tricksPlate.w - 8 - 2 * (tricks.length - 1);
  const all = part.reduce((s, n) => s + n, 0);
  let x = l.tricksPlate.x + 4;
  return part.map((n) => {
    const r = { x: Math.round(x), y: l.tricksPlate.y + 14, w: Math.floor((room * n) / all), h: 24 };
    x += r.w + 2;
    return r;
  });
}

/** The end card for the captain on the walls. */
export function wallsResult(name: string, e: { won: boolean; lostAttackers: number; lostDefenders: number; men: number; terms?: boolean }): AssaultResult {
  if (e.terms) return { title: `${name} GIVEN UP`, lines: ['YOUR MEN WALK FREE WITH THEIR SHARE'], good: false };
  if (e.won) return { title: `${name} IS LOST`, lines: [`YOU LOST ${e.lostDefenders}, THEY LOST ${e.lostAttackers} OF ${e.men}`], good: false };
  return { title: `${name} HOLDS!`, lines: [`THEY LOST ${e.lostAttackers} OF ${e.men}, YOU LOST ${e.lostDefenders}`], good: true };
}

/** VB-2c: what the captain may prepare: one word for the button, a line for the plate. */
export const TRICK_WORDS: Record<VillageTrick, string> = { none: 'NONE', ambush: 'AMBUSH', fire: 'BONFIRE', burn: 'BURN', grape: 'GUN', dummies: 'STRAW' };
export function trickHelp(t: VillageTrick, smoke: SmokeWay | null): string {
  if (t === 'ambush') return 'HALF A POST HIDES IN THE BUSHES';
  if (t === 'dummies') return 'STRAW MEN STAND ON THE WEAK ROAD'; // VB-2f
  if (t === 'fire') return 'LIGHTS ONE ROAD: NO SURPRISE';
  if (t === 'grape') return 'ONE GUN AIMS AT THE GATE: GRAPE';
  if (t === 'burn') return { village: 'SMOKE BLINDS US: BAD', beach: 'SMOKE BLINDS THEM: GOOD', left: 'SMOKE HIDES THEIR LEFT ROAD', right: 'SMOKE HIDES THEIR RIGHT ROAD' }[smoke ?? 'village'];
  return 'PREPARE ONE THING';
}
