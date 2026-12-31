// UI-6 (your idea 16 Dec): the port card. Pure: no Phaser, no page. It turns the world into the rows of the card's tabs
// (overview, traffic, services, defence, trade and, where it may be seen, finance); scenes/PortCard.ts shows them in a window.
// The counters that used to hang under every port name on the field now live here.

import { STEPS_PER_SECOND } from '../sim/time';
import { isEasy } from '../sim/easy';
import { upkeepRows } from './upkeep';
import type { Gazette } from './gazette';
import { boardShut, dropWords, fencePercent, nameRow, promiseWords, sideName, signed } from './goodName';
import { mendPrice, mendProblem } from '../sim/goodName';
import { crownShareAt } from '../sim/prize';
import { dropPrice, houseKey, jobBonus, standingOf } from '../sim/standing';
import { DAMAGE, SHIP_CLASSES } from '../sim/data';
import { styleOf } from './portPicture';
import { ECONOMY, crownNationOf, crownOf } from '../sim/economy';
import { lawRange } from '../sim/law';
import { RELATIONS, feeFor, priceFactor, relationOf, serves } from '../sim/relations';
import { goodsOf } from '../sim/trade';
import { captainOf } from '../sim/captains';
import { contractOf, dropCost, isCostly, jobsDone, offersFor, portSide, rivalsFor } from '../sim/contracts';
import { isOffenderOf, safePortIndex } from '../sim/law';
import type { Relation } from '../sim/relations';
import { PORTS } from '../sim/port';
import type { Port } from '../sim/port';
import type { PortCount } from './portStats';
import type { PortMoney, ShipState, World } from '../sim/types';

/** The card stays on the screen this long after the last touch (your wish), milliseconds. */
export const PORT_CARD_MS = 30000;

export type CardTab = 'overview' | 'services' | 'trade' | 'board' | 'news' | 'dev';

export interface CardRow {
  label: string;
  value: string;
  tone?: 'good' | 'bad' | 'warn';
  /** UI-7: a heading line of the developer's tab (no value). */
  head?: boolean;
  /** GN-2d: a job of the board: a tap on the row asks YES / NO, then sends this id (`accept:N`). */
  act?: string;
  /** REP-1: said under the question. */
  warn?: string;
  /** GN-2d: the job's pay (the pile of doubloons). */
  pay?: number;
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
  /** UI-7: show the developer's tab (all the details)? The arena's watcher, the debug switch or the unlocked developer. */
  dev?: boolean;
  /** LS-2: how dark it is now (0 day .. 1 night). */
  dark?: number;
  /** GN-2d: the town gazette (made by the scene from what it saw). */
  gazette?: Gazette;
}

export interface CardView {
  /** TAV-1: a TAVERN button beside the tabs (not for the arena's watcher). */
  tavern?: boolean;
  /** SH-1: ... and a SHIPYARD button. */
  shipyard?: boolean;
  /** CR-3a: ... and a GOVERNOR button (a career); `sign`: somebody there can make peace for you. */
  governor?: { sign: boolean };
  /** CR-3a: you hold this nation's letter of marque. */
  patron?: boolean;
  /** UI-10: ... and a CAPTAIN button (a career); `star`: he has a point to spend. */
  captain?: { star: boolean };
  title: string;
  nation: string; // the flag picture's key
  ownerName: string;
  caption: string; // one line about the place, under the flag
  tabs: CardTabView[];
  /** LS-6: the buttons of the BOARD tab (ACCEPT 1..3, ABANDON); `id` goes back to the scene. */
  boardActions?: { id: string; label: string; enabled: boolean; ask?: { q: string; what: string } }[]; // REP-1: `ask`: YES / NO first
  /** ECO-1a: the buttons of the services: food and crew. */
  serviceActions?: { id: string; label: string; enabled: boolean }[];
  /** LS-2: how dark it is (0 day .. 1 night): the picture follows the world clock. */
  dark?: number;
  /** GN-2d: the GAZETTE tab. */
  gazette?: Gazette;
  /** MOB-3b: for the line over the squares of a touch screen. */
  relation?: Relation;
  wanted?: boolean;
  guns?: number;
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
  if (world.told) return world.told.ports[PORTS.findIndex((p) => p.name === port.name)]?.ships ?? out; // NET-1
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

const KIND: Record<string, string> = { valuables: 'Valuables', spy: 'A spy', vip: 'A VIP', agent: 'An agent abroad', scout: 'A scout', hunt: 'Hunt the outlaw', blockade: 'RUN THE BLOCKADE', alive: 'TAKE HIM ALIVE', relief: 'RELIEVE A VILLAGE', epicMap: 'EPIC: the pirates map', epicBeak: 'EPIC: the kraken beak' };

/** LAN-1: the captains who are after the same job, by name ("" = nobody). */
function rivalNames(world: World, port: number, job: Parameters<typeof rivalsFor>[2], me: number, before = '', after = ''): string {
  const names = rivalsFor(world, port, job, me).map((id) => captainOf(world, id)?.name ?? `ship ${id}`);
  return names.length > 0 ? `${before}${names.join(', ')}${after}` : '';
}

/** MIS-1: what makes the special jobs special. */
const MISSION_TERMS: Record<string, string> = { blockade: 'two warships watch the port', alive: 'board her, do not sink her', relief: 'be there before the raider storms' };

/** LIFE-1: a job of the board in words: what, where, and its conditions. */
export function jobWords(kind: string, to: string, nightOnly = false, stage?: string): string {
  const what = KIND[kind] ?? kind;
  const where = kind === 'hunt' || kind === 'alive' || kind === 'relief' ? `: ${to}` : kind === 'epicBeak' && !stage ? '' : ` to ${to}`;
  const terms = [...(stage ? [stage] : []), ...(kind === 'agent' ? ['at the port centre'] : []), ...(nightOnly ? ['night only'] : []), ...(MISSION_TERMS[kind] ? [MISSION_TERMS[kind]] : [])];
  return `${what}${where}${terms.length > 0 ? ` (${terms.join(', ')})` : ''}`;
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

  // UI-7 (your test 17 Dec): the player's tabs say only what he needs, in short words; every other detail is in the DEV tab.
  const guns = port.guns?.length ?? 0;
  const factor = (r: Relation): number => RELATIONS.dues[r];
  const f = viewer ? priceFactor(viewer, port) : 1; // REP-1: his flag and his name
  const mend = viewer ? priceFactor(viewer, port, true) : 1; // ... and what he haggles off
  const price = (base: number | undefined): string => gold((base ?? 0) * f);
  const ammoOk = viewer ? serves(viewer, port, 'ammo') : true;
  const crewOk = viewer ? serves(viewer, port, 'crew') : true;
  const makes = goodsOf(port);
  const colonial = makes.filter((g) => ECONOMY.colonialGoods?.includes(g));

  // ---- overview (the port)
  const overview: CardRow[] = [
    { label: 'Flag', value: nationName(owner) },
    { label: 'Kind', value: port.haven ? 'Pirate haven' : cap(town?.size ?? 'small') + ' colonial port' },
  ];
  if (relation) overview.push({ label: 'To you', value: cap(relation === 'own' && viewer?.patron && viewer.patron === port.owner ? 'your patron' : RELATION_WORDS[relation]), tone: relation === 'enemy' ? 'bad' : relation === 'own' ? 'good' : undefined });
  const side = portSide(port);
  if (viewer && side) overview.push({ label: 'Your name', ...nameRow(viewer, side) }); // REP-1
  if (viewer?.offender?.port === index) overview.push({ label: 'Your standing', value: 'OFFENDER: the shore guns fire at you', tone: 'bad' });
  if (poor === true) overview.push({ label: 'Purse', value: 'Poor: slow guns, no repair for its fleet', tone: 'bad' });
  overview.push({ label: 'Safe water', value: `${DAMAGE.port.safeRange} m: no fighting` });
  overview.push({ label: 'Shore guns', value: port.haven ? 'none' : String(guns) });
  tabs.push({ id: 'overview', label: 'Port', rows: overview });

  // ---- services: what the port asks of YOU (or the table, with no ship of your own)
  const services: CardRow[] = [];
  if (viewer && isEasy(world, viewer.id)) {
    // EASY-1: a cabin boy pays for nothing here
    const sold = (ok: boolean): Pick<CardRow, 'value' | 'tone'> => (ok ? { value: 'free', tone: 'good' } : { value: 'Refused: at war with you', tone: 'bad' });
    services.push({ label: 'Entry fee', ...sold(true) }, { label: 'Hull repair', ...sold(true) }, { label: 'Sail repair', ...sold(true) }, { label: 'Chain / grape', ...sold(ammoOk) }, { label: 'New hands', ...sold(crewOk) });
  } else {
    if (viewer) services.push({ label: 'Entry fee', value: `${feeFor(viewer, port, ECONOMY.entryFee)} gold` });
    services.push({ label: 'Hull repair', value: `${gold((ECONOMY.repairPricePerHull ?? 0) * mend)} gold a point` });
    services.push({ label: 'Sail repair', value: `${gold((ECONOMY.repairPricePerSail ?? 0) * mend)} gold a point` });
    services.push({ label: 'Chain / grape', value: ammoOk ? `${price(ECONOMY.chainPrice)} / ${price(ECONOMY.grapePrice)} gold` : 'Refused: at war with you', tone: ammoOk ? undefined : 'bad' });
    services.push({ label: 'New hands', value: crewOk ? `${gold(Math.max(1, Math.round((ECONOMY.crewPrice ?? 0) * f)))} gold each` : 'Refused: at war with you', tone: crewOk ? undefined : 'bad' });
    services.push({ label: 'Free patch', value: `up to ${Math.round((ECONOMY.patchShare ?? 0) * 100)}% of hull and sails` });
    if (viewer) {
      const credit = viewer.nation && viewer.nation !== 'pirates' && !port.haven && port.owner === viewer.nation;
      const limit = Math.floor((SHIP_CLASSES[viewer.shipClass]?.valueGold ?? 0) * (ECONOMY.creditShare ?? 0));
      services.push({ label: 'Credit', value: credit ? `up to ${limit} gold (debt ${viewer.debt ?? 0})` : 'own flag only' });
    } else services.push({ label: 'By flag', value: `own x${factor('own')}, friend x${factor('friend')}, neutral x${factor('neutral')}, enemy x${factor('enemy')}` });
  }
  const upkeep = viewer && upkeepRows(world, viewer, port); // ECO-1a: first: it is asked for every day
  if (upkeep) services.unshift(...upkeep.rows);
  tabs.push({ id: 'services', label: 'Services', rows: services });

  // ---- trade
  const trade: CardRow[] = [
    { label: 'Makes', value: makes.length ? makes.join(', ') : 'nothing' },
    { label: 'Buys', value: port.haven ? 'prizes and plunder' : Object.keys(ECONOMY.goods).filter((g) => !makes.includes(g)).join(', ') },
  ];
  if (colonial.length) trade.push({ label: 'For Europe', value: colonial.join(', ') });
  trade.push({ label: 'Prizes', value: port.haven ? `fences pay ${fencePercent(viewer)}%` : 'bought for gold, if the port is rich' });
  const share = viewer?.patron && !port.haven ? crownShareAt(port.owner) : 0;
  if (share > 0) trade.push({ label: 'The Crown takes', value: `${Math.round(share * 100)}% of your prizes sold here (your letter)`, tone: 'warn' }); // REP-1
  tabs.push({ id: 'trade', label: 'Trade', rows: trade });

  // ---- board (LS-6): the jobs of this port, for a captain with a ship (not for the arena's watcher)
  let boardActions: CardView['boardActions'];
  if (viewer && !world.arena) {
    const board: CardRow[] = [];
    const mine = contractOf(world, viewer.id);
    const here = safePortIndex(viewer.x, viewer.y, ports) === index && !isOffenderOf(viewer, index);
    const doneJobs = jobsDone(world, viewer.id);
    if (doneJobs > 0) board.push({ label: 'Jobs you have done', value: String(doneJobs), tone: 'good' }); // QB-1
    if (mine) {
      board.push({ label: 'Your job', value: '', head: true });
      board.push({ label: jobWords(mine.kind, mine.toName ?? ports[mine.toPort]?.name ?? '?', mine.nightOnly, mine.stage), value: '' });
      const race = rivalNames(world, mine.fromPort, mine, viewer.id);
      if (race) board.push({ label: 'In the race', value: `${race}: the first one is paid`, tone: 'warn' }); // LAN-1
      board.push({ label: 'Pay', value: `${mine.pay}${mine.bonus ? ` +${mine.bonus}` : ''} gold` });
      const until = mine.deadlineTick ?? mine.raidTick;
      if (until !== undefined) {
        const left = Math.max(0, Math.ceil((until - world.tick) / STEPS_PER_SECOND));
        board.push({ label: mine.raidTick !== undefined ? 'They storm in' : 'Time left', value: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`, tone: left < 120 ? 'bad' : undefined });
      }
      const cost = dropCost(world, viewer, mine, ports); // REP-1: the price of a broken word
      board.push({ label: `If you give it up: ${dropWords(cost).toLowerCase()}`, value: '', ...(cost.free ? {} : { tone: 'bad' as const }) });
      boardActions = [{ id: 'abandon', label: 'ABANDON', enabled: true, ask: { q: 'GIVE UP THE JOB?', what: dropWords(cost) } }];
    } else {
      const shut = boardShut(world, viewer, side, houseKey(index)); // REP-1
      const offers = shut ? [] : offersFor(world, viewer, index, ports);
      const word = dropPrice(viewer, side, false);
      board.push({ label: here ? 'On the board' : 'On the board (sail into the port to take a job)', value: '', head: true });
      if (shut) board.push({ label: shut, value: '', tone: 'bad' });
      else if (offers.length === 0) board.push({ label: 'Nothing today: the port has no work (or no money)', value: '' });
      boardActions = [];
      if (side && here && standingOf(viewer, side) < 0 && !viewer.foes?.includes(side)) {
        const gold = mendPrice(viewer, side);
        boardActions.push({ id: `mend:${side}`, label: `MEND YOUR NAME: ${gold} GOLD`, enabled: mendProblem(world, viewer, side, ports) === null, ask: { q: 'PAY FOR A BETTER NAME?', what: `${gold} GOLD: ${sideName(side)} ${signed(standingOf(viewer, side))} BECOMES ${signed(standingOf(viewer, side) + 1)}` } });
      }
      for (const o of offers) {
        // GN-2d (your test 20 Dec): a tap on the job itself takes it (the card asks YES / NO); no more TAKE buttons under the list
        // LIFE-1 (your note 22 Dec): the job in the wide column, the pay (and the time) in the narrow one
        board.push({ label: `${board.filter((r) => r.pay !== undefined).length + 1}. ${jobWords(o.kind, o.toName, o.nightOnly)}${rivalNames(world, index, o, viewer.id, ' (RACE: ', ')')}`, value: `${o.pay}${jobBonus(viewer, side, o.pay) > 0 ? ` +${jobBonus(viewer, side, o.pay)}` : ''} gold${o.limitMin ? `, ${o.limitMin} min` : ''}`, pay: o.pay, ...(here ? { act: `accept:${o.index}`, warn: promiseWords(side, isCostly(o.kind), word.by, word.cheat) } : {}) });
      }
    }
    tabs.push({ id: 'board', label: 'Board', rows: board });
  }
  if (input.gazette) tabs.push({ id: 'news', label: 'Gazette', rows: [] });

  // ---- dev: everything, in sections (the developer's and tester's tab)
  if (input.dev) {
    const c = count;
    const dev: CardRow[] = [{ label: 'TRAFFIC', value: '', head: true }];
    dev.push({ label: 'Berths', value: `${now.docked} of ${port.berths} taken` });
    dev.push({ label: 'In the safe water', value: `${now.traders} traders (${now.loaded} loaded), ${now.warships} fighting ships` });
    if (c) {
      dev.push({ label: 'Traders called', value: `${c.traders} (${c.loaded} loaded)` });
      dev.push({ label: 'Fighting ships called', value: String(c.warships) });
      dev.push({ label: 'Renegades', value: `${c.offenders} (${c.offendersSunk} sunk)`, tone: c.offenders > 0 ? 'warn' : undefined });
    }
    dev.push({ label: 'DEFENCE', value: '', head: true });
    if (port.haven) dev.push({ label: 'Shore guns', value: 'none: nobody is attacked in a haven' });
    else {
      dev.push({ label: 'Shore guns', value: String(guns) });
      dev.push({ label: 'Reach of the law', value: `${Math.round(lawRange())} m from the anchorage` });
      dev.push({ label: 'Reload', value: poor ? 'slow (poor port)' : 'normal', tone: poor ? 'bad' : undefined });
    }
    if (town) dev.push({ label: 'Town', value: `${town.houses} buildings${town.fort ? ', a fort' : ''}${town.tower ? ', a watch tower' : ''}` });
    dev.push({ label: 'SERVICES', value: '', head: true });
    if (viewer) dev.push({ label: 'Entry fee', value: `free for ${ECONOMY.freeSeconds / 60} min after paying` });
    dev.push({ label: 'By flag', value: `own x${factor('own')}, friend x${factor('friend')}, neutral x${factor('neutral')}, enemy x${factor('enemy')}` });
    if (relation) dev.push({ label: 'Your price factor', value: `x${f} (${RELATION_WORDS[relation]})` });
    if (poor !== undefined) dev.push({ label: 'Purse', value: poor ? 'Poor' : 'Sound', tone: poor ? 'bad' : 'good' });
    dev.push({ label: 'TRADE', value: '', head: true });
    if (colonial.length) dev.push({ label: 'For Europe', value: `the Crown takes ${Math.round((ECONOMY.crownDutyShare ?? 0) * 100)}%` });
    dev.push({ label: 'Prizes', value: port.haven ? 'fences' : `at most ${Math.round((ECONOMY.prizePayShare ?? 0) * 100)}% of the purse` });
    if (financeShown(world, input.finance) && money) {
      dev.push({ label: 'FINANCE', value: '', head: true });
      dev.push(...financeRows(world, port, money));
    }
    tabs.push({ id: 'dev', label: 'Dev', rows: dev });
  }

  return { title: port.name, nation: owner ?? 'struck', ownerName: nationName(owner), caption: styleOf(port.name).caption ?? '', tabs, dark: input.dark ?? 0, guns: port.haven ? 0 : guns, ...(relation ? { relation } : {}), ...(viewer?.offender?.port === index ? { wanted: true } : {}), ...(boardActions ? { boardActions } : {}), ...(upkeep ? { serviceActions: upkeep.actions } : {}), ...(input.gazette ? { gazette: input.gazette } : {}) };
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

/**
 * UI-7 (your test 17 Dec): the port that lies inside the part of the sea on the screen (the key U works only there).
 * `half` is half the screen in metres; the nearest port to the centre wins. -1: none in sight.
 */
export function portInView(ports: readonly Port[], centre: { x: number; y: number }, half: { w: number; h: number }): number {
  let best = -1;
  let bestD = Infinity;
  ports.forEach((p, i) => {
    const dx = Math.abs(p.x - centre.x);
    const dy = Math.abs(p.y - centre.y);
    if (dx > half.w || dy > half.h) return;
    const d = Math.hypot(dx, dy);
    if (d < bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}
