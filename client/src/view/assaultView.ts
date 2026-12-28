// VB-1b: what the village battle screen shows and where. Pure: no Phaser (scenes/AssaultScreen.ts draws it). Reads the world only.
// The captain sees what a man at the pier would: a guess of the garrison, his own men, the shout of their captain. The exact
// watch of each road is told only by a spy.
import { STEPS_PER_SECOND } from '../sim/time';
import boardingData from '../data/boarding.json';
import { ASSAULT, attackersAshore, defendersLeft, roadMen, splitMen, trailOf } from '../sim/assault';
import { boardStock } from '../sim/boarding';
import { goldOf } from '../sim/purse';
import { captainOf } from '../sim/captains';
import { wholeCrew } from '../sim/condition';
import { hashUnit } from '../sim/renegade';
import { LAND, fitMen, isBurnt, landOf, type Stealth } from '../sim/villageLand';
import type { Assault, AssaultKind, AssaultMeans, GunNews, LandKind, SmokeWay, Village, VillageDeed, VillageLand, WaveStyle, World } from '../sim/types';
import { battleAt, defenderNow, holderOf, isNight, kindOf, stealthAt, toArmsLeft, isAwake, spiritOf } from '../sim/villageAssault';
import { reliefView, siegeOffer, siegeView } from './siegeView';
import type { ReliefView, SiegeView } from './siegeView';
import type { Belief } from '../sim/assaultBrain';
import { beliefOf, defendersSeen, sentriesSeen } from '../sim/villageBelief';
import { mayRevolt, revoltChance, strawSeen } from '../sim/spies';
import { VILLAGES, landingOf, menToLand, sideKey } from '../sim/villages';
import { letterButton } from './boardingLayout';
import type { Rect } from './boardingLayout';
import { boxes } from './boardLayout';

export const MEANS_ORDER: readonly AssaultMeans[] = ['axes', 'fire', 'smoke', 'grenades', 'powder', 'gun'];
export const MEANS_WORDS: Record<AssaultMeans, string> = { axes: 'AXES', fire: 'FIRE POTS', smoke: 'SMOKE POTS', grenades: 'GRENADES', powder: 'POWDER KEG', gun: 'FIELD GUN' };
export const ROAD_WORDS = ['LEFT', 'CENTRE', 'RIGHT'] as const;
/** READY? counts this long, then the chosen style goes by itself. */
export const READY_SECONDS = 15;

export interface DeedCard {
  deed: VillageDeed;
  title: string;
  price: string;
  chance: string;
  open: boolean;
  why: string; // why it is shut ('' when open)
}

export interface AssaultView {
  villageId: number;
  name: string;
  kind: AssaultKind;
  enemy: string; // the flag's name, or LOCALS
  nation: string; // whose coats the defenders wear
  mine: string; // whose coats your men wear
  night: boolean;
  stage: 'landed' | 'fight';
  phase: 'roads' | 'square' | 'citadel';
  round: number; // the round to come (1 = the first)
  you: number; // your men ashore (before the attack: the men you may land)
  youSpirit: number; // 0..1
  them: number; // a guess
  themSpirit: number; // 0..1
  canLand: number;
  items: number;
  fee: number;
  gold: number;
  yours: number[]; // [left, centre, right, square] men on each
  theirs: (number | null)[]; // the same for the defenders; null = not known
  exact: boolean; // theirs are exact (a spy)
  means: AssaultMeans[];
  repelled: boolean[];
  cry: string | null;
  cryStyle: WaveStyle | null; // the style they shout (it may be a lie)
  offered: boolean;
  asked: number; // VB-1d: seconds left for a living holder to answer your terms (0: nobody is thinking)
  blockedBy: string; // VB-1f: another ship fights for this village now: wait ('' = nobody)
  toArms: number; // LAN-4: seconds till the men of a living captain stand to arms (no storm before)
  captain: string; // LAN-4: the living captain who commands this village ('' = nobody)
  onWalls: boolean; // LAN-4: ... and he stands on the walls himself: no shout to hear
  thinking: boolean; // LAN-4: you are ready, he still gives his order
  alarmed: boolean;
  deeds: DeedCard[];
  gateOpen: boolean;
  secondsLeft: number; // the LAN clock of the landing
  land: VillageLand; // VB-2b: the kinds of its three sides, what is behind it, what it lives by
  stealth: Stealth; // VB-2b: what hides a party in the forest now
  sentries: number; // VB-2b: the guard at the forest (a spy saw it, else a guess)
  wood: WoodParty; // VB-2b: where your forest party is
  fireAt: number; // VB-2c: the road lit by their bonfire (-1: none)
  smoke: SmokeWay | null; // VB-2c: where the smoke of their field would go (null: nothing to burn)
  field: FieldState;
  torches: boolean; // VB-2c: your men carry lights
  grape: boolean; // VB-2d: a gun of the village at the gate
  gun: number; // VB-2d: the road where your field gun stands (-1: none)
  relief: ReliefView | null; // VB-2e: help on its way (before the storm: who could come)
  siege: SiegeView | null; // VB-2e: your men stand round the village
  insider: '' | 'spy' | 'informer'; // VB-2f: your man in the village
  whisper: WaveStyle | null; // ... and the style he whispers for the coming round
  misheard: number; // ... and how often he was wrong in this fight
  offer: string | null; // VB-2e: the button SIEGE: '' open, else why not, null none
  belief: Belief; // AI-1: the same knowledge as numbers for the bosun
}

/** VB-2b: the forest party on the picture: still among the trees, out of them, or in the back of the guard. */
export interface WoodParty {
  walking: number; // the road beside its forest, -1: nobody walks
  bare: number; // the road where it came out and fights past the barricade
  behind: { road: number; men: number } | null;
}

/** VB-2b: the same for both screens (yours and that of the captain on the walls). */
export const woodParty = (s: Assault | undefined): WoodParty => ({ walking: s?.trail?.road ?? -1, bare: s?.phase === 'roads' ? (s.bare ?? -1) : -1, behind: s?.behind ?? null });

/** VB-2d: the guns on the picture: theirs at the gate till it has fired (or the ship has silenced it), yours on its road. */
export const gunAtGate = (s: Assault | undefined, waits: boolean): boolean => (s ? !!s.grape && s.phase === 'roads' && s.round === 0 : waits);
export const gunRoad = (s: Assault | undefined): number => (s?.phase === 'roads' ? (s.gun?.road ?? -1) : -1);
/** VB-2d: the broadside: the two words of the button. */
export const SALVO_WORDS = { on: ['SHIP FIRES FIRST', 'GATE BREAKS, ALL WAKE'], off: ['SHIP IS SILENT', 'TAP: BROADSIDE'] } as const;
/** VB-2d: what the guns did, in a line for each side ('' = nothing worth a word). */
export function gunNews(guns: readonly GunNews[] | undefined, mine: boolean): string {
  const g = guns?.find((x) => x.what !== 'salvo') ?? guns?.[0];
  if (!g) return '';
  const them = mine ? 'THEY' : 'YOU';
  const words: Record<GunNews['what'], string> = {
    salvo: `${mine ? 'YOUR' : 'THEIR'} BROADSIDE HIT THE GATE: ${g.fell} FELL`,
    gate: `${mine ? 'YOUR' : 'THEIR'} GUN SHOT THE GATE DOWN`,
    grape: `${mine ? 'YOUR' : 'THEIR'} GUN FIRED GRAPE: ${g.fell} FELL`,
    silent: `${them} RUSHED THE GUN: IT WAS SILENT`,
    lost: mine ? 'THROWN BACK: YOUR GUN IS LOST' : 'THROWN BACK: THEIR GUN IS YOURS',
  };
  return words[g.what];
}

/** VB-2c: the field before the gate, for the picture. */
export type FieldState = 'whole' | 'burning' | 'burnt';
export const fieldState = (world: World, v: Village, s: Assault | undefined): FieldState => (s?.burn && s.phase === 'roads' && s.round < 2 ? 'burning' : isBurnt(v, world.tick) ? 'burnt' : 'whole');

/** VB-2c: the words of the two choices on the beach. */
export const LIGHT_WORDS = { dark: ['NO LIGHTS', 'UNSEEN, SOME GET LOST'], torches: ['TORCHES', 'TOGETHER, BUT SEEN'] } as const;
export const SMOKE_WORDS: Record<SmokeWay, string> = { village: 'SMOKE BLINDS THEM', beach: 'SMOKE BLINDS US', left: 'SMOKE COVERS LEFT', right: 'SMOKE COVERS RIGHT' };

/** VB-2b: about what chance a party of `men` has to pass the forest unseen, in percent. */
export const trailOdds = (v: Pick<AssaultView, 'stealth' | 'sentries' | 'fireAt' | 'land'>, men: number, torches = false, loud = false): number => Math.round(trailOf(men, v.sentries, loud ? { ...v.stealth, alarm: true } : v.stealth, { torches, fire: v.fireAt >= 0 && v.land.sides[v.fireAt] === 'forest' }) * 20) * 5;

const cries = boardingData.cries as Record<WaveStyle, string[]>;

/** The words their captain shouts: the same line while the round lasts. */
export function cryLine(cry: WaveStyle, seed: number, villageId: number, round: number): string {
  const lines = cries[cry];
  return lines[Math.floor(hashUnit(seed, villageId, round * 7 + 3) * lines.length)] ?? lines[0] ?? '';
}

/** The default split: by the gate the most; a small party all by the gate. VB-2b: nobody to a cliff, few to a narrow bank, a party through the forest. */
export function defaultSplit(men: number, sides: readonly LandKind[] = ['open', 'open', 'open']): number[] {
  if (men < ASSAULT.bot.feintMen * 3) return [0, men, 0];
  return fitMen(sides, splitMen(men, [30, 40, 30].map((x, i) => (sides[i] === 'rock' ? 0 : sides[i] === 'lake' || sides[i] === 'forest' ? 20 : x))));
}

/** A sensible party: about 1.6 of the guess, never more than may land. */
export function defaultParty(estimate: number, canLand: number): number {
  return Math.min(canLand, Math.max(1, Math.ceil(estimate * 1.6)));
}

/** One step of the + and - buttons. */
export function menStep(canLand: number): number {
  return Math.max(1, Math.round(canLand / 30));
}

/** + or - on one road, within the men that may land. */
export function movedMen(split: readonly number[], road: number, sign: 1 | -1, canLand: number, land: LandKind = 'open'): number[] {
  const out = [...split];
  if (land === 'rock') return out;
  const total = out.reduce((s, n) => s + n, 0);
  const step = menStep(canLand);
  // VB-2b: through the forest goes at most a third of all, whatever comes later by the other roads.
  const others = total - (out[road] ?? 0);
  const most = land === 'forest' ? Math.max(0, Math.min(LAND.trailMax, Math.floor((others * LAND.trailShare) / (1 - LAND.trailShare))) - (out[road] ?? 0)) : Infinity;
  const d = sign > 0 ? Math.min(step, canLand - total, most) : -Math.min(step, out[road] ?? 0);
  out[road] = (out[road] ?? 0) + d;
  return out;
}

/** The next means for a road: the ones that cost a boarding item are offered only while items are left for them. */
export function nextMeans(means: readonly AssaultMeans[], road: number, items: number): AssaultMeans[] {
  const out = [...means];
  const used = out.filter((m, i) => i !== road && m !== 'axes').length;
  if (used >= items) out[road] = 'axes';
  else {
    const free = MEANS_ORDER.filter((m) => m !== 'gun' || !out.some((x, i) => i !== road && x === 'gun')); // VB-2d: one gun
    out[road] = free[(free.indexOf(out[road] ?? 'axes') + 1) % free.length]!;
  }
  return out;
}

function deedCards(world: World, shipId: number, v: Village, kind: AssaultKind, estimate: number, canLand: number, held: boolean): DeedCard[] {
  const me = world.ships.find((s) => s.id === shipId)!;
  const l = landingOf(world, shipId)!;
  const d = l.deeds;
  const night = isNight(world);
  const gold = me.gold ?? goldOf(world, me);
  const card = (deed: VillageDeed, title: string, price: number, about: boolean, chance: number): DeedCard => {
    let why = '';
    if (d?.done.includes(deed)) why = 'TRIED';
    else if (deed === 'spy' && d?.informer) why = 'YOUR MAN IS IN';
    else if (d?.alarmed) why = 'THE VILLAGE IS UP';
    else if ((d?.done.length ?? 0) >= ASSAULT.maxDeeds) why = 'NO MORE TONIGHT';
    else if (deed === 'gate' && !ASSAULT.kinds[kind].gate) why = 'NO GATE HERE';
    else if (deed === 'gate' && chance <= 0) why = 'ONLY AT NIGHT';
    else if (deed === 'buy' && held) why = 'ASK ITS CAPTAIN';
    else if (gold < price) why = 'TOO LITTLE GOLD';
    return { deed, title, price: `${about ? '~' : ''}${price} GOLD`, chance: `${about ? '~' : ''}${Math.round(chance * 100)}%`, open: why === '', why };
  };
  const when = (x: { night: number; day: number }): number => (night ? x.night : x.day);
  const p = ASSAULT.deeds;
  const buy = ASSAULT.kinds[kind].buy * Math.max(0, Math.min(1, p.buy.slope * (canLand / Math.max(1, estimate) - 0.5)));
  return [
    card('spy', 'SPY', p.spy.gold, false, when(p.spy)),
    card('bribe', 'BRIBE A GUARD', p.bribe.gold, false, when(p.bribe)),
    card('gate', 'PAY A PEASANT', p.gate.gold, false, when(p.gate)),
    card('buy', 'BUY SURRENDER', p.buy.goldPerMan * estimate, true, buy),
    ...(mayRevolt(l, v) ? [card('revolt', 'CALL A REVOLT', p.revolt.gold, false, revoltChance(world, l, v))] : []), // VB-2f
  ];
}

/** Whose coats the men of a side wear (no flag: brown hats). */
export const coatOf = (side: string): string => (side === 'none' || side === 'locals' ? 'netherlands' : side.startsWith('renegade:') || side === 'pirates' ? 'pirates' : side);

/** The screen's numbers while your boats lie at a village that is not yours, else null. */
export function assaultView(world: World, myId: number): AssaultView | null {
  const me = world.ships.find((s) => s.id === myId);
  const l = me && landingOf(world, myId);
  const v = l && world.villages?.find((x) => x.id === l.villageId);
  if (!me || !l || !v) return null;
  const key = sideKey(world, me);
  if (v.owner === key) return null;
  const fighter = battleAt(world, l.villageId, myId);
  const s = l.assault;
  const holder = holderOf(world, v, myId);
  const kind = s?.kind ?? kindOf(v, new Set(holder ? [key, v.owner] : [key]));
  const shown = l.shown;
  const land = landOf(v);
  const canLand = menToLand(me);
  const spied = !!l.deeds?.spied;
  const yours = s ? [...roadMen(s), s.square.a] : [0, 0, 0, 0];
  const belief = beliefOf(world, me);
  if (!belief) return null;
  const theirs = defendersSeen(l, v, belief.fireAt, strawSeen(world, l, v)); // AI-1: the brain of a computer thinks with the same numbers
  const captain = holder ? (captainOf(world, holder.id)?.name ?? '').toUpperCase() : '';
  const onWalls = defenderNow(world, l, v) !== undefined;
  const full = ASSAULT.kinds[kind].spirit;
  const vet = (me.veterancy ?? 0) > 0.2 ? ASSAULT.veteranSpirit : 0;
  return {
    villageId: v.id,
    name: v.name.toUpperCase(),
    kind,
    enemy: shown === 'none' ? 'LOCALS?' : shown.startsWith('renegade:') ? 'RENEGADE' : shown.toUpperCase(),
    nation: coatOf(shown),
    mine: coatOf(key),
    night: isNight(world),
    stage: s ? 'fight' : 'landed',
    phase: s?.phase ?? 'roads',
    round: (s?.round ?? 0) + 1,
    you: s ? attackersAshore(s) : canLand,
    youSpirit: Math.min(1, (s?.aSpirit ?? ASSAULT.attackerSpirit + vet) / 100),
    them: s ? (spied ? defendersLeft(s) : l.estimate) + (strawSeen(world, l, v)?.men ?? 0) : belief.men,
    themSpirit: Math.min(1, (s?.dSpirit ?? spiritOf(l, kind)) / Math.max(1, full)),
    canLand,
    items: boardStock(me).items,
    fee: Math.min(VILLAGES.withdrawFee, me.gold ?? VILLAGES.withdrawFee),
    gold: me.gold ?? goldOf(world, me),
    yours,
    theirs,
    exact: spied && !s,
    means: s ? s.roads.map((r) => r.means) : ['axes', 'axes', 'axes'],
    repelled: s ? s.roads.map((r) => r.repelled) : [false, false, false],
    cry: s && !onWalls ? cryLine(s.cry, s.defStart, v.id, s.round) : null,
    cryStyle: s && !onWalls ? s.cry : null,
    offered: !!s?.offered,
    asked: s?.asked ? Math.max(1, Math.ceil((s.asked.untilTick - world.tick) / STEPS_PER_SECOND)) : 0,
    blockedBy: s || fighter === undefined ? '' : `${(world.ships.find((x) => x.id === fighter)?.shipClass ?? 'ship').toUpperCase()} ${fighter}`,
    toArms: s ? 0 : toArmsLeft(world, l, v),
    captain,
    onWalls,
    thinking: !!s?.waiting,
    alarmed: !!l.deeds?.alarmed,
    deeds: s ? [] : deedCards(world, myId, v, kind, l.estimate, canLand, holderOf(world, v, myId) !== undefined),
    gateOpen: !!l.deeds?.gateOpen,
    secondsLeft: Math.max(0, Math.ceil((l.untilTick - world.tick) / STEPS_PER_SECOND)),
    land,
    stealth: stealthAt(world, v, isAwake(l)),
    sentries: sentriesSeen({ sides: land.sides, seen: theirs, men: l.estimate }),
    wood: woodParty(s),
    fireAt: belief.fireAt,
    smoke: s ? (s.burn?.smoke ?? null) : belief.smoke,
    field: fieldState(world, v, s),
    torches: !!s?.torches,
    grape: gunAtGate(s, !!belief.gateGun),
    gun: gunRoad(s),
    relief: reliefView(s, belief.relief ?? null, l, canLand),
    siege: siegeView(world, l, me),
    insider: l.deeds?.informer ? 'informer' : l.deeds?.insider ? 'spy' : '',
    whisper: s?.whisper ?? null,
    misheard: s?.misheard ?? 0,
    offer: siegeOffer(world, me, l),
    belief,
  };
}

/** Men aboard who stay with the ship (the landing keeps a share back). */
export function staying(world: World, myId: number): number {
  const me = world.ships.find((s) => s.id === myId);
  return me ? Math.max(0, wholeCrew(me) - menToLand(me)) : 0;
}

// --- where things are ---

export interface AssaultLayout {
  big: boolean;
  header: Rect;
  field: Rect;
  panel: Rect;
  styles: Rect[]; // RUSH VOLLEY HOLD
  ready: Rect;
  terms: Rect; // OFFER TERMS (the strong house)
  cards: Rect[]; // the four secret deeds
  whisper: Rect; // VB-2f: under the shout: the man inside
  onward: Rect; // PLAN THE STORM / START / CONTINUE
  roads: { minus: Rect; count: Rect; plus: Rect; means: Rect }[];
  helps: Rect[]; // over the field, for the thrown back groups
  leave: Rect;
  letters: Rect; // UI-11: a:A, beside it
  tricks: Rect[]; // VB-2c: over the START button: the lights, the field
  relief: Rect; // VB-2e: under the last line of news: the help that comes
  siege: { food: Rect; spirit: Rect; block: Rect; sea: Rect; stop: Rect }; // VB-2e: the panel while the ring stands
  salvo: Rect; // VB-2d: over LEAVE: the guns of the ship
  short: Rect[]; // MOB-3b, a touch screen: QUICK, PLAN, TRICKS, back to the ship
  odds: Rect; // ... and what the bosun would take, over the field
  quick: Rect; // VB-2a: QUICK STORM, over the field before the battle
  bosun: Rect; // VB-2a: the bosun leads / the captain takes the command back
  cry: Rect;
  line: Rect; // the last round in words
}

export function assaultLayout(width: number, height: number): AssaultLayout {
  const w = Math.floor(width);
  const h = Math.floor(height);
  const big = h >= 330;
  const headH = big ? 30 : 22;
  const panelH = big ? 62 : 50;
  const gap = big ? 5 : 3;
  const header = { x: 0, y: 0, w, h: headH };
  const panel = { x: 0, y: h - panelH, w, h: panelH };
  const field = { x: 0, y: headH, w, h: h - headH - panelH };
  const by = panel.y + gap;
  const bh = panelH - 2 * gap;
  const readyW = Math.max(80, Math.floor(w * 0.17));
  const ready = { x: w - gap - readyW, y: by, w: readyW, h: bh };
  const styles = boxes(3, gap, by, ready.x - 2 * gap, bh, gap);
  const four = boxes(4, gap, by, ready.x - 2 * gap, bh, gap);
  const onward = ready;
  const groupW = Math.floor((ready.x - gap - 2 * gap * 2) / 3);
  const stepW = big ? 24 : 18;
  const roads = [0, 1, 2].map((i) => {
    const x = gap + i * (groupW + 2 * gap);
    const meansW = Math.floor((groupW - 2 * stepW - 3) * 0.55);
    const countW = groupW - 2 * stepW - 3 - meansW;
    return {
      minus: { x, y: by, w: stepW, h: bh },
      count: { x: x + stepW + 1, y: by, w: countW, h: bh },
      plus: { x: x + stepW + countW + 2, y: by, w: stepW, h: bh },
      means: { x: x + 2 * stepW + countW + 3, y: by, w: meansW, h: bh },
    };
  });
  const leave = { x: gap, y: field.y + field.h - (big ? 24 : 20) - gap, w: big ? 92 : 74, h: big ? 24 : 20 };
  const trickW = big ? 150 : 138;
  const trickH = big ? 28 : 25;
  const tricks = [1, 2].map((k) => ({ x: w - gap - trickW, y: field.y + field.h - k * (trickH + gap), w: trickW, h: trickH }));
  const salvo = { x: gap, y: leave.y - trickH - gap, w: trickW, h: trickH };
  const helpW = big ? 104 : 86;
  const helps = [0.2, 0.5, 0.8].map((k) => ({ x: Math.round(w * k - helpW / 2), y: field.y + field.h - (big ? 24 : 20) - gap, w: helpW, h: big ? 24 : 20 }));
  const quickW = big ? 210 : Math.min(176, w - 2 * (122 + 2 * gap)); // (UI-11: LARGE letters: clear of SIEGE)
  const quick = { x: Math.round((w - quickW) / 2), y: field.y + field.h - (big ? 40 : 32) - gap, w: quickW, h: big ? 40 : 32 };
  const bx = Math.round(w * 0.8 + helpW / 2) + gap; // right of the third group's button
  const bosun = { x: bx, y: leave.y, w: w - gap - bx, h: leave.h };
  const parts = [0.3, 0.55, 0.85, 1].map((k) => Math.round((w - gap) * k));
  const short = parts.map((end, i) => ({ x: (i ? parts[i - 1]! : 0) + gap, y: by, w: end - (i ? parts[i - 1]! : 0) - gap, h: bh }));
  const odds = { x: Math.round(w / 2) - 66, y: field.y + field.h - 27 - gap, w: 132, h: 27 };
  const cryW = Math.min(230, Math.floor(w * 0.36));
  const cry = { x: w - gap - cryW, y: field.y + gap, w: cryW, h: big ? 30 : 22 };
  const whisper = { x: cry.x, y: cry.y + cry.h + gap, w: cryW, h: big ? 22 : 17 };
  const line = { x: gap, y: field.y + gap, w: w - cryW - 3 * gap, h: big ? 30 : 22 };
  const relief = { x: gap, y: line.y + line.h + gap, w: big ? 200 : 182, h: trickH };
  const col = Math.floor((ready.x - 4 * gap) / 4);
  const half = Math.floor((bh - gap) / 2);
  const siege = {
    food: { x: gap, y: by, w: col * 2, h: half },
    spirit: { x: gap, y: by + half + gap, w: col * 2, h: half },
    block: { x: 2 * gap + col * 2, y: by, w: col, h: bh },
    sea: { x: 3 * gap + col * 3, y: by, w: ready.x - 4 * gap - col * 3, h: bh },
    stop: leave,
  };
  return { relief, siege, big, header, field, panel, styles, ready, terms: four[3]!, cards: four, onward, roads, helps, leave, letters: letterButton(leave), tricks, salvo, short, odds, quick, bosun, cry, whisper, line };
}

/** VB-2f: the secret deeds: four of them, or five when the villagers may be called to rise. */
export const deedRow = (l: AssaultLayout, n: number): Rect[] => (n <= 4 ? l.cards : boxes(n, l.cards[0]!.x, l.cards[0]!.y, l.cards[3]!.x + l.cards[3]!.w - l.cards[0]!.x, l.cards[0]!.h, 3));

/** In the strong house the three styles make room for OFFER TERMS. */
export function stylesWithTerms(l: AssaultLayout): Rect[] {
  return l.cards.slice(0, 3);
}

// --- the field ---

export type FieldShot = 'all' | 'beach' | 'roads' | 'square';

/** Which part of the 640 x 330 field is seen: the camera goes to where things happen. `y` = the field's top line on the screen. */
export function fieldCamera(f: Rect, shot: FieldShot): { y: number; scale: number } {
  // The lowest line that must be seen. A low screen shows the village itself first, and goes closer to the barricades.
  const low = { all: f.h < 170 ? 190 : f.h < 230 ? f.h + 20 : 306, beach: 326, roads: f.h < 170 ? 256 : 280, square: 196 }[shot];
  const y = low - f.h;
  return { scale: 1, y: Math.round(shot === 'square' ? Math.max(y, -8) : y) };
}

/** Where the numbers stand: [left, centre, right, square]. */
export function tagPlaces(shot: FieldShot, kind: AssaultKind, citadel: boolean): { yours: { x: number; y: number }[]; theirs: { x: number; y: number }[] } {
  const y = 262; // over the men on the beach
  return {
    yours: [{ x: shot === 'roads' ? 74 : 178, y: shot === 'roads' ? 224 : y }, { x: shot === 'roads' ? 374 : 320, y: shot === 'roads' ? 224 : y }, { x: shot === 'roads' ? 566 : 462, y: shot === 'roads' ? 224 : y }, { x: 462, y: 130 }],
    theirs: [{ x: 121, y: 122 }, { x: 320, y: kind === 'hamlet' ? 128 : 116 }, { x: 517, y: 122 }, { x: 320, y: citadel ? (kind === 'garrison' ? 58 : 48) : 80 }],
  };
}

/** How many little men stand for `men` (at most `most`; one figure per man while they fit). */
export function figures(men: number, most: number): number {
  return men <= 0 ? 0 : Math.min(most, Math.max(1, Math.round(men <= most ? men : most * Math.min(1, 0.6 + men / 150))));
}

/** The end of a battle for the card. */
export interface AssaultResult {
  title: string;
  lines: string[];
  good: boolean;
}

export function assaultResult(name: string, e: { siege?: boolean; won: boolean; lostAttackers: number; lostDefenders: number; gold: number; men: number }, terms: boolean): AssaultResult {
  const gold = e.gold > 0 ? [`PLUNDER ${e.gold} GOLD`] : [];
  if (e.won && e.siege) return { title: 'THE WHITE FLAG', lines: [`${name} GIVES UP: HUNGER HAS WON`, ...gold], good: true }; // VB-2e
  if (e.won && e.men === 0) return { title: `${name} IS YOURS`, lines: ['BOUGHT WITHOUT A SHOT', ...gold], good: true };
  if (e.won) return { title: terms ? 'THEY ACCEPT THE TERMS' : `${name} TAKEN`, lines: [`LOST ${e.lostAttackers} OF ${e.men}, THEY LOST ${e.lostDefenders}`, ...gold], good: true };
  return { title: `REPELLED AT ${name}`, lines: [`LOST ${e.lostAttackers} OF ${e.men}, THE REST ROW BACK`], good: false };
}
