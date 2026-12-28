// TAV-1 (your idea 22 Dec): the tavern of a port. Two people in it sell a rumour that is worth something: a chart to buried gold, a laden
// merchant on her way, a village whose chest is full, an outlaw with a price on his head. A rumour is taken from what is true in the world at
// the moment you pay; you keep it as a task until it is used up or goes stale. The sim keeps the facts; the words are view/tavern.ts.
// Numbers, houses and people: data/tavern.json. Pure: no random numbers of its own (the choice is a hash of the port and the day).
import { STEPS_PER_SECOND } from './time';
import tavernJson from '../data/tavern.json';
import { goldOf } from './purse';
import { DAYLIGHT, lightNow } from './daylight';
import { purseAt } from './economy';
import { allied } from './fireLine';
import { isOffenderOf, safePortIndex } from './law';
import { SHIP_CLASSES } from './data';
import { isOutlaw } from './payouts';
import { PORTS } from './port';
import type { Port } from './port';
import { giveMap, mapsOf, SECRETS, spotsOf, treasureOf } from './treasure';
import { SLOT_SECONDS, slotOf } from './contracts';
import { isHuman } from './captains';
import { sideKey } from './villages';
import type { Rumour, RumourKind, ShipState, World } from './types';

export interface TavernParams {
  lifeSeconds: number;
  maxHeld: number;
  minChestGold: number;
  talkPerDay: number;
  /** TAV-3: how long a passing guest sits before the talk at his table changes. */
  gossipSeconds: number;
  strangers: string[];
  price: Record<RumourKind, number>;
  /** TAV-2: by night tongues are looser and news is cheaper. */
  nightPrice: Record<RumourKind, number>;
  houses: Record<string, { name: string; keeper: string; sellers: [string, string][] }>;
  talk: string[];
}

export const TAVERN = tavernJson as unknown as TavernParams;
export const SELLERS = 2;
/** The number of the passing guest among the sellers. */
export const STRANGER = 2;
const ORDER: readonly RumourKind[] = ['treasure', 'merchant', 'village', 'outlaw', 'informer'];

function hash(a: number, b: number): number {
  let h = (Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
}

export function rumoursOf(world: World, shipId: number): Rumour[] {
  return (world.tavern?.rumours ?? []).filter((r) => r.shipId === shipId);
}

/** A ship of another flag that is still sailing under her own people. */
function prey(world: World, me: ShipState, s: ShipState): boolean {
  return s.id !== me.id && !s.sunk && !s.abandoned && !s.prizeOf && !s.struck && !allied(world, me, s);
}

function merchants(world: World, me: ShipState): ShipState[] {
  return world.ships.filter((s) => prey(world, me, s) && !!SHIP_CLASSES[s.shipClass]?.trader && !!s.consign && safePortIndex(s.x, s.y) < 0).sort((a, b) => a.id - b.id);
}

function outlaws(world: World, me: ShipState): ShipState[] {
  return world.ships.filter((s) => prey(world, me, s) && isOutlaw(world, s) && (s.bounty ?? 0) > 0).sort((a, b) => (b.bounty ?? 0) - (a.bounty ?? 0) || a.id - b.id);
}

/** Villages with a full chest that are not yours, the fullest first. */
function chests(world: World, me: ShipState): NonNullable<World['villages']> {
  const mine = me.nation ?? '';
  return (world.villages ?? []).filter((v) => v.treasury >= TAVERN.minChestGold && v.owner !== mine && v.owner !== `ship:${me.id}`).sort((a, b) => b.treasury - a.treasury || a.id - b.id);
}

/** VB-2f: garrisons near this port where a man could be hired: not yours, nor of your flag, the nearest first. */
const NEAR_HOUSES = 5;
function garrisons(world: World, me: ShipState, at: Pick<Port, 'x' | 'y'>): NonNullable<World['villages']> {
  const mine = sideKey(world, me);
  const far = (v: { x: number; y: number }): number => Math.hypot(v.x - at.x, v.y - at.y);
  return (world.villages ?? []).filter((v) => v.owner !== 'locals' && v.owner !== mine && v.owner !== me.nation && v.men > 0).sort((a, b) => far(a) - far(b) || a.id - b.id).slice(0, NEAR_HOUSES);
}

function canSell(world: World, me: ShipState, kind: RumourKind, at: Pick<Port, 'x' | 'y'>): boolean {
  if (world.told) return !!world.told.ports[PORTS.findIndex((p) => p.x === at.x && p.y === at.y)]?.sells.includes(kind); // NET-1
  if (kind === 'treasure') {
    const mine = mapsOf(world, me.id);
    if (mine.length >= SECRETS.maxMapsPerShip) return false;
    const dug = world.treasure?.dug ?? [];
    return spotsOf().some((s, i) => !s.special && !dug.includes(i) && !mine.some((m) => m.spot === i));
  }
  const held = rumoursOf(world, me.id);
  if (kind === 'merchant') return merchants(world, me).some((s) => !held.some((r) => r.targetId === s.id));
  // E2-4: the price is paid to a captain under a nation's flag, so nobody tells a pirate about it
  if (kind === 'outlaw' && (!me.nation || me.nation === 'pirates' || isOutlaw(world, me))) return false;
  if (kind === 'outlaw') return outlaws(world, me).some((s) => !held.some((r) => r.targetId === s.id));
  if (kind === 'informer') return garrisons(world, me, at).some((v) => !held.some((r) => r.kind === 'informer' && r.villageId === v.id));
  return chests(world, me).some((v) => !held.some((r) => r.kind === 'village' && r.villageId === v.id));
}

/** NET-1: all that could be sold to this ship in this port now (the host tells it to a LAN page). */
export function sellable(world: World, me: ShipState, at: Pick<Port, 'x' | 'y'>): RumourKind[] {
  return ORDER.filter((kind) => canSell(world, me, kind, at));
}

export interface SellerOffer {
  seller: number;
  name: string;
  about: string;
  /** What he has today; null: nothing worth selling. */
  kind: RumourKind | null;
  price: number;
  /** You bought from him today. */
  heard: boolean;
}

const boughtKey = (world: World, shipId: number, port: number, seller: number): string => `${shipId}:${port}:${seller}:${slotOf(world)}`;

/** The night of the tavern (and of its picture): the light is nearer the night's than the day's. */
export function tavernNight(world: World): boolean {
  return lightNow(world) < (1 + DAYLIGHT.nightLight) / 2;
}

/** What a rumour of this kind costs now. */
export function priceNow(world: World, kind: RumourKind): number {
  return (tavernNight(world) ? TAVERN.nightPrice : TAVERN.price)[kind];
}

export function houseOf(port: Port): TavernParams['houses'][string] {
  return TAVERN.houses[port.name] ?? { name: 'The Anchor', keeper: 'The keeper', sellers: [['An old sailor', 'he has been everywhere'], ['A fishwife', 'nothing passes her stall']] };
}

/** What the two people of this port's tavern have to sell this ship today. Each keeps his trade for the day when he can. */
export function tavernOffers(world: World, port: number, me: ShipState, ports: readonly Port[] = PORTS): SellerOffer[] {
  const at = ports[port];
  if (!at) return [];
  const house = houseOf(at);
  const day = slotOf(world);
  const out: SellerOffer[] = [];
  // (what was sold today counts first, whichever man sold it)
  const taken: RumourKind[] = (world.tavern?.bought ?? []).flatMap((q) => (q.startsWith(`${me.id}:${port}:`) && q.split(':')[3] === String(day) ? [q.split(':')[4] as RumourKind] : []));
  for (let k = 0; k < SELLERS; k++) {
    const start = hash(port * 31 + k * 7 + 3, day) % ORDER.length;
    const key = boughtKey(world, me.id, port, k);
    const sold = (world.tavern?.bought ?? []).find((q) => q.startsWith(`${key}:`));
    const heard = sold !== undefined;
    let kind: RumourKind | null = null;
    for (let i = 0; i < ORDER.length && !heard; i++) {
      const q = ORDER[(start + i) % ORDER.length]!;
      if (!taken.includes(q) && canSell(world, me, q, at)) {
        kind = q;
        break;
      }
    }
    if (kind) taken.push(kind);
    const [name, about] = house.sellers[k] ?? ['A stranger', ''];
    out.push({ seller: k, name, about, kind, price: kind ? priceNow(world, kind) : 0, heard });
  }
  return out;
}

export function strangerName(port: number): string {
  return TAVERN.strangers[port % TAVERN.strangers.length] ?? 'A stranger';
}

/** TAV-3: the passing guest. What he knows changes with `turn` (one turn is gossipSeconds); now and then he knows nothing. */
export function strangerOffer(world: World, port: number, me: ShipState, turn: number, ports: readonly Port[] = PORTS): SellerOffer {
  const day = slotOf(world);
  const key = boughtKey(world, me.id, port, STRANGER);
  const sold = (world.tavern?.bought ?? []).find((q) => q.startsWith(`${key}:`));
  const base = { seller: STRANGER, name: strangerName(port), about: 'passing through' };
  if (sold !== undefined) return { ...base, kind: null, price: 0, heard: true };
  const taken = tavernOffers(world, port, me, ports).map((o) => o.kind);
  for (const q of (world.tavern?.bought ?? [])) if (q.startsWith(`${me.id}:${port}:`) && q.split(':')[3] === String(day)) taken.push(q.split(':')[4] as RumourKind);
  const roll = hash(port * 97 + 11, day * 1009 + turn);
  let kind: RumourKind | null = null;
  if (roll % 3 !== 0) {
    const free = ORDER.filter((q) => !taken.includes(q) && canSell(world, me, q, ports[port]!));
    kind = free.length > 0 ? free[(roll >>> 3) % free.length]! : null;
  }
  return { ...base, kind, price: kind ? priceNow(world, kind) : 0, heard: false };
}

/** Who sits at each table today: a permutation of the two sellers and the passing guest. */
export function tableSellers(world: World, port: number): number[] {
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  return perms[hash(port * 53 + 5, slotOf(world)) % perms.length]!;
}

/** TAV-3: what each table has for this ship, in the order of the tables. */
export function tableOffers(world: World, port: number, me: ShipState, turn: number, ports: readonly Port[] = PORTS): SellerOffer[] {
  if (!ports[port]) return [];
  const all = [...tavernOffers(world, port, me, ports), strangerOffer(world, port, me, turn, ports)];
  return tableSellers(world, port).map((k) => all[k]!);
}

export type BuyRefusal = 'sunk' | 'port' | 'offender' | 'nothing' | 'full' | 'gold';

/** May this ship buy from this seller here and now? Null: yes. */
export function buyProblem(world: World, me: ShipState, port: number, offer: SellerOffer, ports: readonly Port[] = PORTS): BuyRefusal | null {
  if (me.sunk) return 'sunk';
  if (safePortIndex(me.x, me.y, ports) !== port) return 'port';
  if (isOffenderOf(me, port)) return 'offender';
  if (!offer.kind) return 'nothing';
  if (rumoursOf(world, me.id).length >= TAVERN.maxHeld) return 'full';
  if (me.gold !== undefined && me.gold < offer.price) return 'gold'; // (not rolled yet: buyRumour looks again)
  return null;
}

/** LAN-1 (your wish 23 Dec): what this man told another captain today, if it still holds. He tells the next one who pays the same story. */
function toldToday(world: World, port: number, seller: number, kind: RumourKind, me: number): Rumour | undefined {
  const day = slotOf(world);
  return (world.tavern?.rumours ?? []).find((r) => r.shipId !== me && r.port === port && r.seller === seller && r.kind === kind && Math.floor(r.boughtTick / STEPS_PER_SECOND / SLOT_SECONDS) === day && !spent(world, r));
}

/** Pay a seller of the port you lie in and hear what he knows. */
export function buyRumour(world: World, me: ShipState, seller: number, ports: readonly Port[] = PORTS, turn = 0): BuyRefusal | null {
  const port = safePortIndex(me.x, me.y, ports);
  if (port < 0) return 'port';
  const offer = seller === STRANGER ? strangerOffer(world, port, me, Number.isFinite(turn) ? Math.max(0, Math.floor(turn)) : 0, ports) : tavernOffers(world, port, me, ports)[seller];
  if (!offer || offer.heard) return 'nothing';
  const problem = buyProblem(world, me, port, offer, ports);
  if (problem) return problem;
  if (goldOf(world, me) < offer.price) return 'gold';
  const kind = offer.kind!;
  const t = (world.tavern ??= { rumours: [], bought: [], seq: 0 });
  const r: Rumour = { id: t.seq + 1, shipId: me.id, kind, port, seller, price: offer.price, x: 0, y: 0, boughtTick: world.tick, expireTick: world.tick + TAVERN.lifeSeconds * STEPS_PER_SECOND };
  const held = rumoursOf(world, me.id);
  const pick = hash(port * 13 + seller, slotOf(world));
  const told = toldToday(world, port, seller, kind, me.id);
  if (kind === 'treasure') {
    treasureOf(world);
    const map = giveMap(world, me.id, 'tavern', undefined, undefined, told ? world.treasure?.maps.find((m) => m.id === told.mapId) : undefined);
    if (!map) return 'nothing';
    Object.assign(r, { x: map.cx, y: map.cy, mapId: map.id, spot: map.spot, radiusM: map.fuzzM, place: spotsOf()[map.spot]?.island ?? '' });
  } else if (kind === 'merchant') {
    const list = merchants(world, me).filter((s) => !held.some((q) => q.targetId === s.id));
    const s = list.find((q) => q.id === told?.targetId) ?? list[pick % list.length]!;
    Object.assign(r, { x: Math.round(s.x), y: Math.round(s.y), targetId: s.id, good: s.consign!.good, fromPort: s.consign!.from, toPort: s.consign!.to });
  } else if (kind === 'outlaw') {
    const list = outlaws(world, me).filter((q) => !held.some((h) => h.targetId === q.id));
    const s = list.find((q) => q.id === told?.targetId) ?? list[0]!;
    Object.assign(r, { x: Math.round(s.x), y: Math.round(s.y), targetId: s.id, gold: s.bounty ?? 0 });
  } else if (kind === 'informer') {
    const list = garrisons(world, me, ports[port]!).filter((q) => !held.some((h) => h.kind === 'informer' && h.villageId === q.id));
    const v = list.find((q) => q.id === told?.villageId) ?? list[pick % list.length]!;
    Object.assign(r, { x: Math.round(v.pierX), y: Math.round(v.pierY), villageId: v.id, place: v.name, men: v.men, owner: v.owner });
  } else {
    const list = chests(world, me).filter((q) => !held.some((h) => h.kind === 'village' && h.villageId === q.id));
    const v = list.find((q) => q.id === told?.villageId) ?? list[0]!;
    Object.assign(r, { x: Math.round(v.pierX), y: Math.round(v.pierY), villageId: v.id, place: v.name, gold: Math.floor(v.treasury), men: v.men, owner: v.owner });
  }
  const have = goldOf(world, me);
  me.gold = have - offer.price;
  if (me.debtSeen !== undefined) me.debtSeen = me.gold;
  const purse = purseAt(world, port);
  if (purse) purse.treasury += offer.price;
  t.seq = r.id;
  t.rumours.push(r);
  t.bought = [...t.bought.filter((k) => k.split(':')[3] === String(slotOf(world))), `${boughtKey(world, me.id, port, seller)}:${kind}`];
  world.events.push({ type: 'rumourBought', shipId: me.id, rumourId: r.id, kind, gold: offer.price, port });
  return null;
}

/**
 * TAV-4 (your note 23 Dec): you give up a rumour. It leaves your tasks and the man who sold it may sell it again (the same day); its chart to
 * buried gold goes back with it. What you paid is not given back: you have heard the news. False: you hold no such rumour.
 */
export function dropRumour(world: World, shipId: number, rumourId: number): boolean {
  const t = world.tavern;
  const r = t?.rumours.find((q) => q.id === rumourId && q.shipId === shipId);
  if (!t || !r) return false;
  t.rumours = t.rumours.filter((q) => q !== r);
  if (r.mapId !== undefined && world.treasure) world.treasure.maps = world.treasure.maps.filter((m) => m.id !== r.mapId);
  const sold = `${boughtKey(world, shipId, r.port, r.seller)}:${r.kind}`;
  t.bought = t.bought.filter((k) => k !== sold);
  world.events.push({ type: 'rumourOver', shipId, rumourId, kind: r.kind, why: 'dropped' });
  return true;
}

/** Why a held rumour is of no more use, or null. */
function spent(world: World, r: Rumour): 'done' | 'stale' | null {
  if (r.kind === 'treasure') return (world.treasure?.maps ?? []).some((m) => m.id === r.mapId) ? null : 'done';
  if (world.tick >= r.expireTick) return 'stale';
  if (r.targetId !== undefined) {
    const s = world.ships.find((q) => q.id === r.targetId);
    if (!s || s.sunk || s.abandoned || s.prizeOf) return 'done';
    if (r.kind === 'merchant' && (!s.consign || s.consign.to !== r.toPort || s.consign.from !== r.fromPort)) return 'stale'; // her voyage is over
    return null;
  }
  const v = (world.villages ?? []).find((q) => q.id === r.villageId);
  return !v || v.owner !== r.owner || v.treasury < (r.gold ?? 0) / 2 ? 'done' : null;
}

/** LAN-1: who did in this step what a rumour tells of (every captain who paid for it may; the first one has it). */
function noteDeeds(world: World, rumours: readonly Rumour[]): void {
  for (const e of world.events) {
    const mark = (by: number, mine: (r: Rumour) => boolean): void => {
      if (by >= 0) for (const r of rumours) if (mine(r)) r.by = by;
    };
    if (e.type === 'sunk' || (e.type === 'prizeChoice' && e.choice !== 'release')) mark(e.byShipId, (r) => r.targetId === e.shipId);
    else if (e.type === 'treasureDug') mark(e.shipId, (r) => r.spot === e.spot);
    else if (e.type === 'villageStormed' && e.won) mark(e.shipId, (r) => r.villageId === e.villageId);
  }
}

/** Every step: who was first; once a second: rumours that are used up or old leave the list. */
export function stepTavern(world: World): void {
  const t = world.tavern;
  if (!t || t.rumours.length === 0) return;
  noteDeeds(world, t.rumours);
  if (world.tick % STEPS_PER_SECOND !== 0) return;
  t.rumours = t.rumours.filter((r) => {
    const why = spent(world, r);
    if (!why) return true;
    const rival = why === 'done' && r.by !== undefined && r.by !== r.shipId && isHuman(world, r.by) ? r.by : undefined;
    if (rival !== undefined) world.events.push({ type: 'rumourOver', shipId: r.shipId, rumourId: r.id, kind: r.kind, why: 'taken', byShipId: rival });
    else if (r.kind !== 'treasure') world.events.push({ type: 'rumourOver', shipId: r.shipId, rumourId: r.id, kind: r.kind, why });
    return false;
  });
}
