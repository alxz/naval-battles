// UI-6 (your idea 16 Dec): the port card. Pure: no Phaser, no page. It turns the world into the rows of the card's tabs
// (overview, traffic, services, defence, trade and, where it may be seen, finance); scenes/PortCard.ts shows them in a window.
// The counters that used to hang under every port name on the field now live here.

import { DAMAGE, SHIP_CLASSES } from '../sim/data';
import { styleOf } from './portPicture';
import { ECONOMY, crownNationOf, crownOf } from '../sim/economy';
import { lawRange } from '../sim/law';
import { RELATIONS, feeFor, relationOf, serves } from '../sim/relations';
import { goodsOf } from '../sim/trade';
import type { Relation } from '../sim/relations';
import type { Port } from '../sim/port';
import type { PortCount } from './portStats';
import type { PortMoney, ShipState, World } from '../sim/types';

/** The card stays on the screen this long after the last touch (your wish), milliseconds. */
export const PORT_CARD_MS = 30000;

export type CardTab = 'overview' | 'traffic' | 'services' | 'defence' | 'trade' | 'finance';

export interface CardRow {
  label: string;
  value: string;
  tone?: 'good' | 'bad' | 'warn';
}

export interface CardTabView {
  id: CardTab;
  label: string;
  rows: CardRow[];
}

/** What the picture of a town gives the card (data/mapPicture.json). */
export interface CardTown {
  size: string;
  fort: boolean;
  tower: boolean;
  houses: number;
}

export interface CardInput {
  world: World;
  ports: readonly Port[];
  index: number;
  town?: CardTown;
  count?: PortCount;
  /** The ship of the person looking (none for a watcher of an arena). */
  viewer?: ShipState;
  /** May the money of the port be shown (the arena's watcher, or the debug switch)? */
  finance: boolean;
}

export interface CardView {
  title: string;
  nation: string; // the flag picture's key
  ownerName: string;
  caption: string; // one line about the place, under the flag
  tabs: CardTabView[];
}

const NATION_NAMES: Record<string, string> = { spain: 'Spain', france: 'France', england: 'England', netherlands: 'The Netherlands', pirates: 'The Brethren of the Coast' };

export function nationName(nation: string | undefined): string {
  return nation ? (NATION_NAMES[nation] ?? nation) : 'Nobody';
}

const RELATION_WORDS: Record<Relation, string> = { own: 'your own flag', friend: 'a friend', neutral: 'a neutral', enemy: 'an ENEMY' };

/** The title case of a small word: "large" -> "Large". */
function cap(word: string): string {
  return word.length > 0 ? word[0]!.toUpperCase() + word.slice(1) : word;
}

/** Gold with at most two decimals: 0.15, 1, 2.25. */
export function gold(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** Is the purse of this port empty enough to count as poor (the same line as the shore guns' reload rule)? */
export function portPoor(world: World, index: number): boolean | undefined {
  const money = world.economy?.ports[index];
  if (!money) return undefined;
  if (money.poor !== undefined) return money.poor; // a host that hides the purse says only this
  return money.treasury < (ECONOMY.poorBelow ?? 0);
}

/** Ships inside the safe water of the port right now: [traders, fighting ships, how many lie at the berths]. */
export function shipsAt(world: World, port: Port): { traders: number; loaded: number; warships: number; docked: number } {
  const out = { traders: 0, loaded: 0, warships: 0, docked: 0 };
  for (const s of world.ships) {
    if (s.sunk) continue;
    const d = Math.hypot(s.x - port.x, s.y - port.y);
    if (d > DAMAGE.port.safeRange) continue;
    if (SHIP_CLASSES[s.shipClass]?.trader) {
      out.traders++;
      if ((s.cargo ?? 0) > 0.05) out.loaded++;
    } else out.warships++;
    if (d < DAMAGE.port.dockRange) out.docked++;
  }
  return out;
}

/** Does this viewer see the money of the port? (The host may have taken it out: `economy.hidden`.) */
export function financeShown(world: World, allowed: boolean): boolean {
  const e = world.economy;
  return allowed && !!e && e.hidden !== true;
}

export function portCardView(input: CardInput): CardView {
  const { world, ports, index, town, count, viewer } = input;
  const port = ports[index];
  if (!port) return { title: '?', nation: 'struck', ownerName: '', caption: '', tabs: [] };
  const owner = port.owner;
  const money = world.economy?.ports[index];
  const poor = portPoor(world, index);
  const relation: Relation | undefined = viewer ? relationOf(viewer, port) : undefined;
  const now = shipsAt(world, port);
  const tabs: CardTabView[] = [];

  // ---- overview
  const overview: CardRow[] = [
    { label: 'Flag', value: nationName(owner) },
    { label: 'Kind', value: port.haven ? 'Pirate haven' : cap(town?.size ?? 'small') + ' colonial port' },
  ];
  if (relation) overview.push({ label: 'To you', value: cap(RELATION_WORDS[relation]), tone: relation === 'enemy' ? 'bad' : relation === 'own' ? 'good' : undefined });
  if (viewer?.offender?.port === index) overview.push({ label: 'Your standing', value: 'OFFENDER: the shore guns fire at you', tone: 'bad' });
  if (poor !== undefined) overview.push({ label: 'Purse', value: poor ? 'Poor: guns slow, no repair for its fleet' : 'Sound', tone: poor ? 'bad' : 'good' });
  overview.push({ label: 'Safe water', value: `${DAMAGE.port.safeRange} m round the anchorage: no fighting` });
  if (town) overview.push({ label: 'Town', value: `${town.houses} buildings${town.fort ? ', a fort' : ''}${town.tower ? ', a watch tower' : ''}` });
  tabs.push({ id: 'overview', label: 'Overview', rows: overview });

  // ---- traffic
  const c = count;
  const traffic: CardRow[] = [
    { label: 'Berths', value: `${now.docked} of ${port.berths} taken` },
    { label: 'In the safe water now', value: `${now.traders} traders (${now.loaded} loaded), ${now.warships} fighting ships` },
  ];
  if (c) {
    traffic.push({ label: 'Traders called', value: `${c.traders} (${c.loaded} loaded)` });
    traffic.push({ label: 'Fighting ships called', value: String(c.warships) });
    traffic.push({ label: 'Renegades', value: `${c.offenders} (${c.offendersSunk} sunk)`, tone: c.offenders > 0 ? 'warn' : undefined });
  }
  tabs.push({ id: 'traffic', label: 'Traffic', rows: traffic });

  // ---- services: what the port asks of YOU (or the table, with no ship of your own)
  const factor = (r: Relation): number => RELATIONS.dues[r];
  const f = relation ? factor(relation) : 1;
  const services: CardRow[] = [];
  if (viewer) services.push({ label: 'Entry fee', value: `${feeFor(viewer, port, ECONOMY.entryFee)} gold (free for ${ECONOMY.freeSeconds / 60} min after paying)` });
  const price = (base: number | undefined): string => gold((base ?? 0) * f);
  services.push({ label: 'Hull repair', value: `${price(ECONOMY.repairPricePerHull)} gold a point` });
  services.push({ label: 'Sail repair', value: `${price(ECONOMY.repairPricePerSail)} gold a point` });
  const ammoOk = viewer ? serves(viewer, port, 'ammo') : true;
  const crewOk = viewer ? serves(viewer, port, 'crew') : true;
  services.push({ label: 'Chain / grape shot', value: ammoOk ? `${price(ECONOMY.chainPrice)} / ${price(ECONOMY.grapePrice)} gold` : 'Refused: the port is at war with you', tone: ammoOk ? undefined : 'bad' });
  services.push({ label: 'New hands', value: crewOk ? `${price(ECONOMY.crewPrice)} gold each` : 'Refused: the port is at war with you', tone: crewOk ? undefined : 'bad' });
  services.push({ label: 'Free patch', value: `up to ${Math.round((ECONOMY.patchShare ?? 0) * 100)}% of hull and sails, at any port that lets you in` });
  if (viewer) {
    const credit = viewer.nation && viewer.nation !== 'pirates' && !port.haven && port.owner === viewer.nation;
    const limit = Math.floor((SHIP_CLASSES[viewer.shipClass]?.valueGold ?? 0) * (ECONOMY.creditShare ?? 0));
    services.push({ label: 'Credit (Crown)', value: credit ? `up to ${limit} gold; debt now ${viewer.debt ?? 0}` : 'only in a port of your own flag' });
  }
  if (!viewer) services.push({ label: 'By flag', value: `own x${factor('own')}, friend x${factor('friend')}, neutral x${factor('neutral')}, enemy x${factor('enemy')}` });
  else services.push({ label: 'Your price factor', value: `x${f} (${RELATION_WORDS[relation!]})` });
  tabs.push({ id: 'services', label: 'Services', rows: services });

  // ---- defence
  const guns = port.guns?.length ?? 0;
  const defence: CardRow[] = [];
  if (port.haven) defence.push({ label: 'Shore guns', value: 'none: nobody is attacked in a haven' });
  else {
    defence.push({ label: 'Shore guns', value: String(guns) });
    defence.push({ label: 'Reach of the law', value: `${Math.round(lawRange())} m from the anchorage` });
    defence.push({ label: 'Reload', value: poor ? 'slow (poor port)' : 'normal', tone: poor ? 'bad' : undefined });
    defence.push({ label: 'Fires at', value: 'ships that broke the port peace (offenders)' });
  }
  tabs.push({ id: 'defence', label: 'Defence', rows: defence });

  // ---- trade
  const makes = goodsOf(port);
  const trade: CardRow[] = [
    { label: 'Makes', value: makes.length ? makes.join(', ') : 'nothing: a haven only buys' },
    { label: 'Buys', value: port.haven ? 'prizes and plunder (fences)' : Object.keys(ECONOMY.goods).filter((g) => !makes.includes(g)).join(', ') },
  ];
  const colonial = makes.filter((g) => ECONOMY.colonialGoods?.includes(g));
  if (colonial.length) trade.push({ label: 'For Europe', value: `${colonial.join(', ')}: paid from Europe, the Crown takes ${Math.round((ECONOMY.crownDutyShare ?? 0) * 100)}%` });
  trade.push({ label: 'Prizes', value: port.haven ? `fences pay ${Math.round((ECONOMY.fenceShare ?? 0) * 100)}% of the price` : `the port pays from its purse, at most ${Math.round((ECONOMY.prizePayShare ?? 0) * 100)}% of it` });
  tabs.push({ id: 'trade', label: 'Trade', rows: trade });

  // ---- finance (only where it may be seen)
  if (financeShown(world, input.finance) && money) tabs.push({ id: 'finance', label: 'Finance', rows: financeRows(world, port, money) });

  return { title: port.name, nation: owner ?? 'struck', ownerName: nationName(owner), caption: styleOf(port.name).caption ?? '', tabs };
}

function financeRows(world: World, port: Port, m: PortMoney): CardRow[] {
  const n = (v: number | undefined): string => String(Math.round(v ?? 0));
  const rows: CardRow[] = [
    { label: 'Treasury', value: n(m.treasury), tone: m.treasury < (ECONOMY.poorBelow ?? 0) ? 'bad' : undefined },
    { label: 'Entry fees', value: `${n(m.fees)} (${m.paid} paid, ${m.unpaid} unpaid)` },
    { label: 'Trade earned', value: `${n(m.trade)} (${m.cargoes} cargoes)` },
    { label: 'Paid for cargo', value: n(m.freightPaid) },
    { label: 'Paid for prizes', value: n(m.prizesBought) },
    { label: 'Escorts / tolls paid', value: `${n(m.guards)} / ${n(m.tollsPaid)}` },
    { label: 'Duties', value: n(m.duties) },
    { label: 'Supplies / repair sold', value: `${n(m.supplies)} / ${n(m.repairSold)}` },
    { label: 'Upkeep / own fleet', value: `${n(m.upkeep)} / ${n(m.repairs)}` },
    { label: 'Insurance / prize money', value: `${n(m.insurance)} / ${n(m.prizeMoney)}` },
    { label: 'Crown aid / tax', value: `${n(m.crownAid)} / ${n(m.crownTax)}` },
  ];
  const nation = crownNationOf(port);
  const crown = crownOf(world, nation);
  if (crown) rows.push({ label: nation === 'pirates' ? 'Brethren purse' : 'Crown purse', value: n(crown.treasury) });
  return rows;
}

/** Next time the card should close, ms: a touch of the card starts the 30 s again. */
export function cardUntil(now: number): number {
  return now + PORT_CARD_MS;
}

/** The share of the time left, 0-1 (the thin bar at the foot of the card). */
export function cardTimeLeft(until: number, now: number): number {
  return Math.max(0, Math.min(1, (until - now) / PORT_CARD_MS));
}

/** Which port is nearest to this point, within `reachM` (a tap on a ring, a key near a port)? -1: none. */
export function portNear(ports: readonly Port[], x: number, y: number, reachM: number): number {
  let best = -1;
  let bestD = reachM;
  ports.forEach((p, i) => {
    const d = Math.hypot(p.x - x, p.y - y);
    if (d <= bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}
