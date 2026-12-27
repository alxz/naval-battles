// VIL-1 (developer's idea of 11 Dec, first simple version): the villages of the map can be taken by a landing party.
// A ship lies near a village's pier, lands its boats, and within decideSeconds its captain chooses:
//   a village not his: storm it (one wave: men and boarding items against the garrison, the defenders x1.15) or call the men
//   back and pay a small fee for the landing and provisions;
//   his own village: take the treasury, fresh chain and grape, men ashore or aboard.
// A taken village flies its captor's flag, gathers gold in its treasury and (a captain's) grows a man every few minutes.
// Pure rules: no Phaser; random draws only from the world's seeded RNG. VIL-3: bots raid villages too (sim/villageBots.ts).

import mapPicture from '../data/mapPicture.json';
import villagesJson from '../data/villages.json';
import { refillAmmo } from './ammo';
import { moveRelief, stopSiege } from './siege';
import { hiredFor } from './spies';
import { boardingOf, boardStock, goldOf } from './boarding';
import { sideOfCaptain, humanIds, isHuman } from './captains';
import { crewOf, wholeCrew } from './condition';
import { nightStormFactor } from './daylight';
import { SHIP_CLASSES, WAVE, crewCap } from './data';
import { relieverOf } from './missions';
import { PORTS, type Port } from './port';
import { nextRandom } from './random';
import { hashUnit } from './renegade';
import { gainVeterancy } from './boarding2';
import { attackersAshore, defendersLeft } from './assault';
import { incomeFactor } from './villageLand';
import { closeReport, noteMind } from './battleRecord';
import { counterOf, defenderStyle, resolveStormWave, stormEnd } from './villageWaves';
import type { Landing, ShipState, Storm, Village, VillageParams, WaveStyle, World } from './types';

export const VILLAGES: VillageParams = villagesJson as VillageParams;

interface Site {
  name: string;
  x: number;
  y: number;
  pierX: number;
  pierY: number;
  rootX?: number; // the pier's shore end (for the picture)
  rootY?: number;
}

/** The villages drawn on the map (data/mapPicture.json `towns` with `village`): the flag and the sea end of the pier. */
export const VILLAGE_SITES: readonly Site[] = (mapPicture.towns as { port: string; village?: boolean; flag: { x: number; y: number }; pier?: number[] }[])
  .filter((t) => t.village && t.pier && t.pier.length >= 4)
  .map((t) => {
    const p = t.pier!;
    const [ax, ay, bx, by] = [p[0]!, p[1]!, p[2]!, p[3]!];
    const far = Math.hypot(bx - t.flag.x, by - t.flag.y) >= Math.hypot(ax - t.flag.x, ay - t.flag.y);
    return { name: t.port.replace(/ village$/, ''), x: t.flag.x, y: t.flag.y, pierX: far ? bx : ax, pierY: far ? by : ay, rootX: far ? ax : bx, rootY: far ? ay : by };
  });

/** The most men a village holds (VIL-9, your test 14 Dec: far fewer than the biggest ship carries, so others can take it). */
export function villageRoom(p: VillageParams = VILLAGES): number {
  return p.roomMen;
}

const between = (r: number, [lo, hi]: [number, number]): number => Math.round(lo + (hi - lo) * r);

/** The villages at the start of a battle, by seed: locals, pirates (no flag) or a garrison of the nearest port's nation (flag up). */
export function makeVillages(seed: number, sites: readonly Site[] = VILLAGE_SITES, ports: readonly Port[] = PORTS, p: VillageParams = VILLAGES): Village[] {
  const room = villageRoom(p);
  return sites.map((s, i) => {
    const id = i + 1;
    const kind = hashUnit(seed, id, 401);
    const men = hashUnit(seed, id, 402);
    const base = { id, name: s.name, x: s.x, y: s.y, pierX: s.pierX, pierY: s.pierY, room, treasury: 0 };
    if (nearestPortIsHaven(s.x, s.y, ports, p.havenVillageM)) return { ...base, owner: 'pirates', flagUp: true, men: between(men, p.pirates) };
    if (kind < p.shareLocals) return { ...base, owner: 'locals', flagUp: false, men: between(men, p.locals) };
    if (kind < p.shareLocals + p.sharePirates) return { ...base, owner: 'pirates', flagUp: false, men: between(men, p.pirates) };
    const nation = nearestNation(s.x, s.y, ports);
    return { ...base, owner: nation, flagUp: true, men: between(men, p.navy) };
  });
}

/** LOG-1: a battle or a career kept from before the map got more villages: the new ones join it (the old ones stay as they are). */
export function addNewVillages(world: World, seed: number, all: readonly Village[] = makeVillages(seed)): void {
  const had = world.villages;
  if (had) had.push(...all.filter((v) => had.every((o) => o.id !== v.id)));
}

/** 13c (your test 12 Dec): the village by the pirate haven is the pirates' own, flag up, whatever the seed says. */
export function nearestPortIsHaven(x: number, y: number, ports: readonly Port[], rangeM: number): boolean {
  let best: Port | undefined;
  let bestD = Infinity;
  for (const port of ports) {
    const d = Math.hypot(port.x - x, port.y - y);
    if (d < bestD) {
      bestD = d;
      best = port;
    }
  }
  return !!best && best.owner === 'pirates' && bestD <= rangeM;
}

function nearestNation(x: number, y: number, ports: readonly Port[]): string {
  let best = 'spain';
  let bestD = Infinity;
  for (const port of ports) {
    if (!port.owner || port.owner === 'pirates') continue;
    const d = Math.hypot(port.x - x, port.y - y);
    if (d < bestD) {
      bestD = d;
      best = port.owner;
    }
  }
  return best;
}

/** Whose side a ship holds villages for: one renegade for himself alone, everybody else his flag ('pirates' or a nation). */
export function sideKey(world: World, ship: ShipState): string {
  const human = humanIds(world).includes(ship.id);
  const renegade = human ? sideOfCaptain(world, ship.id) === 'renegade' : !!world.bots.find((b) => b.shipId === ship.id)?.renegade;
  return renegade ? `renegade:${ship.id}` : ship.nation ?? `ship:${ship.id}`;
}

/** What a ship of this side sees of the village's owner: its flag, or 'none' (locals and hidden pirates look the same). Its own side knows its own. */
export function shownOwner(v: Village, key: string): string {
  if (v.owner === key) return v.owner;
  return v.flagUp ? v.owner : 'none';
}

/** The men that must stay aboard: a share of the full crew, never fewer than the sailing crew. */
export function minAboard(ship: ShipState, p: VillageParams = VILLAGES): number {
  const c = SHIP_CLASSES[ship.shipClass];
  if (!c) return 0;
  return Math.max(c.sailCrew, Math.ceil(c.crew * p.minAboardShare));
}

/** The most men this ship can send ashore now. */
export function menToLand(ship: ShipState, p: VillageParams = VILLAGES): number {
  return Math.max(0, wholeCrew(ship) - minAboard(ship, p));
}

/** The chance that a landing party of `men` with `items` boarding items takes a village held by `defenders` of this worth. */
export function stormChance(men: number, items: number, defenders: number, worth: number, p: VillageParams = VILLAGES): number {
  const a = men * (1 + p.itemBonus * items);
  const d = defenders * worth * p.defenderBonus;
  if (a <= 0) return 0;
  return a / (a + d);
}

/** How many guns the village has mounted: none without a flag or with too few men. */
export function villageGunCount(v: Village, p: VillageParams = VILLAGES): number {
  if (!v.flagUp || v.owner === 'locals' || v.men < p.guns.minMen) return 0;
  return v.men >= p.guns.bigMen ? p.guns.bigCount : p.guns.count;
}

/** VIL-7: mounted guns that are not wrecked at this tick. */
export function gunsWorking(v: Village, tick: number, p: VillageParams = VILLAGES): number {
  let n = 0;
  for (let i = 0; i < villageGunCount(v, p); i++) if ((v.gunDownUntil?.[i] ?? 0) <= tick) n++;
  return n;
}

/** VIL-7: live guns help the garrison: its worth is times this in a storm. */
export function gunDefence(guns: number, p: VillageParams = VILLAGES): number {
  return 1 + p.guns.stormBonusPerGun * guns;
}

/** What the defenders are worth: by who holds the village. */
export function defenderWorth(v: Village, captainKeys: ReadonlySet<string>, p: VillageParams = VILLAGES): number {
  if (v.owner === 'locals') return p.strength.locals;
  if (captainKeys.has(v.owner) || v.owner.startsWith('renegade:')) return p.strength.held;
  if (v.owner === 'pirates') return p.strength.pirates;
  return p.strength.navy;
}

/** LAN-4: the village has a new commander: the living captain who took it (a bot's prize has none). */
export function setCaptain(world: World, v: Village, ship: ShipState): void {
  if (isHuman(world, ship.id)) v.captain = ship.id;
  else delete v.captain;
}

/**
 * LAN-4: the living captain who gives the orders at this village now. The one who took it, wherever he sails; only while he is away from the
 * game, sunk, or under another flag does the nearest captain of the same side stand in for him. `except`: the attacker.
 */
export function commanderOf(world: World, v: Village, except = -1): ShipState | undefined {
  const fit = (id: number): ShipState | undefined => {
    const s = id === except ? undefined : world.ships.find((x) => x.id === id);
    return s && !s.sunk && isHuman(world, id) && sideKey(world, s) === v.owner ? s : undefined;
  };
  const own = v.captain !== undefined ? fit(v.captain) : undefined;
  if (own) return own;
  const helper = relieverOf(world, v);
  if (helper !== undefined && helper !== except && isHuman(world, helper)) return world.ships.find((s) => s.id === helper); // MIS-1
  let best: ShipState | undefined;
  let bestD = Infinity;
  for (const id of humanIds(world)) {
    const s = fit(id);
    const d = s ? Math.hypot(s.x - v.x, s.y - v.y) : Infinity;
    if (s && d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

/** The village whose landing place is near this ship, or undefined. */
export function villageNear(world: World, ship: ShipState, p: VillageParams = VILLAGES): Village | undefined {
  let best: Village | undefined;
  let bestD = p.landRadiusM;
  for (const v of world.villages ?? []) {
    const d = Math.hypot(v.pierX - ship.x, v.pierY - ship.y);
    if (d <= bestD) {
      best = v;
      bestD = d;
    }
  }
  return best;
}

export function landingOf(world: World, shipId: number): Landing | undefined {
  return world.landings?.find((l) => l.shipId === shipId);
}

export function learn(world: World, key: string, v: Village, men?: number): void {
  const intel = ((world.villageIntel ??= {})[key] ??= {});
  intel[v.id] = { shown: shownOwner(v, key), ...(men !== undefined ? { men } : {}), tick: world.tick };
}

/** MIS-1: the men whom the captain took to the walls go back to his ship: of `left` defenders their share. Returns how many. */
export function helpersBack(world: World, l: Landing, v: Village, left: number, atFirst: number): number {
  const ship = l.helpers && l.defender !== undefined ? world.ships.find((s) => s.id === l.defender) : undefined;
  const n = ship && !ship.sunk ? Math.min(left, Math.round(((l.helpers ?? 0) * left) / Math.max(1, atFirst)), Math.max(0, crewCap(ship.shipClass) - wholeCrew(ship))) : 0;
  delete l.helpers;
  if (!ship || n <= 0) return 0;
  ship.crew = crewOf(ship) + n;
  v.men = Math.max(0, v.men - n);
  return n;
}

export function endLanding(world: World, l: Landing, reason: 'done' | 'timeout' | 'moved' | 'lost'): void {
  if (l.storm && l.storm.men > 0 && reason !== 'lost') {
    // A storm cut short (withdraw, time up, the ship moved off): the men ashore row back.
    const ship = world.ships.find((x) => x.id === l.shipId);
    if (ship) ship.crew = crewOf(ship) + l.storm.men;
  }
  if (l.siege) stopSiege(world, l); // VB-2e: a relief on the road goes home
  if (l.assault) {
    if (l.assault.relief) moveRelief(world, l.assault.relief, l.assault.relief.men, 1);
    // VB-1a: a battle cut short: the men ashore and in the boats come back, the bribed guards return to their watch.
    const ship = world.ships.find((x) => x.id === l.shipId);
    if (ship && reason !== 'lost') ship.crew = crewOf(ship) + attackersAshore(l.assault) + l.assault.inBoats;
    const v = world.villages?.find((x) => x.id === l.villageId);
    if (v) v.men = Math.min(v.room, defendersLeft(l.assault) + l.assault.away);
    if (reason !== 'done') noteMind(l.assault.rec, undefined); // LOG-1: not called back: cut short
    closeReport(world, l.assault.rec, reason === 'done' ? 'withdrew' : 'cut');
  }
  const at = l.helpers ? world.villages?.find((x) => x.id === l.villageId) : undefined;
  if (at) helpersBack(world, l, at, at.men, l.assault ? l.assault.defStart + l.assault.away : at.men);
  world.landings = (world.landings ?? []).filter((x) => x !== l);
  world.events.push({ type: 'villageLeft', shipId: l.shipId, villageId: l.villageId, reason });
}

/** Why this ship may not land now, or null. */
export function landProblem(world: World, ship: ShipState, v: Village | undefined, p: VillageParams = VILLAGES): string | null {
  if (!v) return 'no village pier near';
  if (ship.sunk || ship.struck || ship.prizeOf) return 'the ship cannot';
  if (relieverOf(world, v) === ship.id && v.owner !== sideKey(world, ship)) return 'wait for the raider here'; // MIS-1
  if (boardingOf(world, ship.id)) return 'in a boarding';
  if (landingOf(world, ship.id)) return 'the boats are already ashore';
  if (Math.hypot(v.pierX - ship.x, v.pierY - ship.y) > p.landRadiusM) return 'too far from the pier';
  if (Math.abs(ship.speed) > p.maxLandSpeedMps) return 'too fast: slow down';
  if (world.landings?.some((l) => l.villageId === v.id && l.assault)) return 'a battle is on there: wait'; // VB-1f: one battle at a time
  // Your own village: you come for the treasury, the ammunition and your men, so no landing party is needed (11 Dec, your test).
  if (v.owner !== sideKey(world, ship) && menToLand(ship, p) <= 0) return `too few men to storm: ${minAboard(ship, p) + 1} needed`;
  return null;
}

/** The command `villageLand`: the boats go ashore; at your own village the treasury and fresh ammunition come aboard. */
export function landAt(world: World, ship: ShipState, villageId: number, p: VillageParams = VILLAGES): boolean {
  const v = world.villages?.find((x) => x.id === villageId);
  if (landProblem(world, ship, v, p) !== null || !v) return false;
  const key = sideKey(world, ship);
  const own = v.owner === key;
  const shown = shownOwner(v, key);
  const err = p.estimateError * (2 * nextRandom(world) - 1);
  const estimate = own ? v.men : Math.max(0, Math.round(v.men * (1 + err)));
  let gold = 0;
  let ammo = false;
  if (own) {
    gold = commanderOf(world, v)?.id === ship.id || !isHuman(world, ship.id) ? Math.floor(v.treasury) : 0; // LAN-4: the chest of a friend is not yours
    v.treasury -= gold;
    ship.gold = goldOf(world, ship) + gold;
    ammo = refillAmmo(ship);
  }
  (world.landings ??= []).push({ shipId: ship.id, villageId: v.id, since: world.tick, untilTick: world.tick + Math.round((own || isHuman(world, ship.id) ? p.ownWindowSeconds : p.decideSeconds) * 30), estimate, shown, ...(!own && hiredFor(world, ship.id, v.id) ? { deeds: { done: [], alarmed: false, spied: true, gateOpen: false, insider: true, informer: true } } : {}) }); // VB-2f: your man lives here
  learn(world, key, v, estimate);
  const relation = own ? 'own' : shown === 'none' ? 'unknown' : 'foe';
  world.events.push({ type: 'villageLanded', shipId: ship.id, villageId: v.id, relation, shown, estimate, gold, ammo });
  return true;
}

/**
 * The command `villageAssault`: one WAVE of the storm (VIL-4). The first wave puts `menAsked` men ashore; a later wave may add more
 * men and items from the ship. Both sides pick a style (rush > volley > hold > rush, the boarding's rule); the wave is resolved
 * at once (`sim/villageWaves.ts`). The village falls, the storm fails, or the captain is asked again (another wave, or withdraw).
 */
export function stormVillage(world: World, ship: ShipState, menAsked: number, itemsAsked: number, style: WaveStyle = 'rush', p: VillageParams = VILLAGES): boolean {
  const l = landingOf(world, ship.id);
  const v = l && world.villages?.find((x) => x.id === l.villageId);
  if (!l || !v || l.assault) return false;
  const key = sideKey(world, ship);
  if (v.owner === key) return false;
  const more = Math.max(0, Math.min(Math.floor(menAsked), menToLand(ship, p)));
  if (!l.storm && more <= 0) return false;
  const storm: Storm = l.storm ?? { wave: 0, men: 0, sent: 0, items: 0, lostA: 0, lostD: 0, vets: 0, vetsLost: 0, defStart: v.men, estimate: v.men, aMorale: WAVE.moraleStart, dMorale: WAVE.moraleStart };
  if (storm.men + more <= 0) return false;
  l.storm = storm;
  const stock = boardStock(ship);
  const items = Math.max(0, Math.min(Math.floor(itemsAsked), p.maxItems - storm.items, stock.items));
  ship.boardItems = stock.items - items;
  ship.crew = Math.max(0, crewOf(ship) - more);
  const crewBefore = crewOf(ship) + more + storm.men; // everybody, aboard and ashore
  storm.vets += Math.min(more, Math.round(more * Math.max(0, Math.min(1, ship.veterancy ?? 0)))); // the veterans go in the same share as the men
  storm.men += more;
  storm.sent += more;
  storm.items += items;
  const keys = new Set(humanIds(world).map((id) => sideKey(world, world.ships.find((s) => s.id === id)!)));
  const worth = defenderWorth(v, keys, p) * gunDefence(gunsWorking(v, world.tick, p), p) * nightStormFactor(world); // VIL-7; LS-3b: a garrison at night is not at its posts
  const roll = (): number => nextRandom(world);
  const dStyle = defenderStyle(v, storm.lastA, counterOf(v, keys, p), roll, p);
  const res = resolveStormWave(
    { men: storm.men, items: storm.items, style, skill: ship.battleSkill ?? 0, vets: storm.vets, aMorale: storm.aMorale, defenders: v.men, worth, dStyle, dMorale: storm.dMorale },
    roll,
    p,
  );
  storm.wave += 1;
  storm.men = res.menLeft;
  storm.vets = res.vetsLeft;
  storm.vetsLost += res.vetsLost;
  if (res.vetsLost > 0 && ship.veterancy) ship.veterancy = Math.max(0, Math.round((ship.veterancy - res.vetsLost / Math.max(1, crewBefore)) * 100) / 100); // the dead veterans thin the crew's experience
  v.men = res.defendersLeft;
  storm.lostA += res.lostA;
  storm.lostD += res.lostD;
  storm.aMorale = res.aMorale;
  storm.dMorale = res.dMorale;
  storm.lastA = style;
  storm.lastD = dStyle;
  const end = stormEnd(res.menLeft, res.defendersLeft, storm.sent, storm.defStart, storm.wave);
  world.events.push({ type: 'villageWave', shipId: ship.id, villageId: v.id, wave: storm.wave, aStyle: style, dStyle, men: res.menLeft + res.lostA, lostA: res.lostA, lostD: res.lostD, attackersLeft: res.menLeft, defendersLeft: res.defendersLeft, vetsLost: res.vetsLost, vetsLeft: res.vetsLeft, end });
  if (end === 'next') {
    const err = p.estimateError * (2 * nextRandom(world) - 1);
    storm.estimate = Math.max(0, Math.round(v.men * (1 + err)));
    l.estimate = storm.estimate;
    l.untilTick = world.tick + Math.round(p.decideSeconds * 30); // the next decision: the clock starts again
    learn(world, key, v, storm.estimate);
    return true;
  }
  const won = end === 'won';
  const ownerBefore = v.owner;
  let gold = 0;
  if (won) {
    gold = Math.floor(v.treasury);
    v.treasury -= gold;
    ship.gold = goldOf(world, ship) + gold;
    v.owner = key;
    v.flagUp = true;
    v.held = true; // VIL-8: its new garrison grows
    setCaptain(world, v, ship);
    v.men = Math.min(v.room, storm.men);
    ship.crew = crewOf(ship) + (storm.men - v.men); // VIL-9: those who do not fit in the village row back
    v.growSeconds = 0;
    const c = (world.credit ??= { damage: {}, points: {}, sinks: {} });
    c.points[ship.id] = (c.points[ship.id] ?? 0) + p.capturePoints;
    gainVeterancy(ship); // a village taken is a fight won: the veterans' lore grows
  } else {
    ship.crew = crewOf(ship) + storm.men; // the survivors row back
  }
  // The fight shows who holds it (pirates too): the side learns the truth.
  learn(world, key, v, v.men);
  const chance = stormChance(storm.sent, storm.items, storm.defStart, worth, p);
  world.events.push({ type: 'villageStormed', shipId: ship.id, villageId: v.id, men: storm.sent, items: storm.items, chance, won, lostAttackers: storm.lostA, lostDefenders: storm.lostD, ownerBefore, gold });
  delete l.storm;
  if (won) {
    l.shown = v.owner;
    l.estimate = v.men;
    l.untilTick = world.tick + Math.round(p.ownWindowSeconds * 30); // now it is yours: time to set the garrison (and to look)
  } else endLanding(world, l, 'done');
  return true;
}

/** The command `villageWithdraw`: the boats come back; a village not yours is paid its fee (as much gold as there is). */
export function withdrawFrom(world: World, ship: ShipState, p: VillageParams = VILLAGES, reason: 'done' | 'timeout' = 'done'): boolean {
  const l = landingOf(world, ship.id);
  const v = l && world.villages?.find((x) => x.id === l.villageId);
  if (!l || !v) return false;
  let fee = 0;
  if (v.owner !== sideKey(world, ship)) {
    fee = Math.min(p.withdrawFee, goldOf(world, ship));
    ship.gold = goldOf(world, ship) - fee;
    if (v.owner !== 'locals') v.treasury = Math.min(p.treasuryCap, v.treasury + fee);
  }
  world.events.push({ type: 'villageWithdraw', shipId: ship.id, villageId: v.id, fee });
  endLanding(world, l, reason);
  return true;
}

/** The command `villageCrew`: at your own village, men ashore (+) or aboard (-), within the room ashore and aboard. */
export function moveCrew(world: World, ship: ShipState, ashore: number, p: VillageParams = VILLAGES): boolean {
  const l = landingOf(world, ship.id);
  const v = l && world.villages?.find((x) => x.id === l.villageId);
  if (!l || !v || v.owner !== sideKey(world, ship)) return false;
  let n = Math.trunc(ashore);
  if (n < 0 && isHuman(world, ship.id) && commanderOf(world, v)?.id !== ship.id) return false; // LAN-4: you may help a friend's garrison, not take his men
  if (n > 0) n = Math.min(n, menToLand(ship, p), v.room - v.men);
  else n = -Math.min(-n, v.men, Math.max(0, crewCap(ship.shipClass) - wholeCrew(ship)));
  if (n === 0) return false;
  v.men += n;
  if (n > 0 && v.captain === undefined) setCaptain(world, v, ship); // LAN-4: who puts men into a village without a commander commands it
  ship.crew = crewOf(ship) - n;
  learn(world, sideKey(world, ship), v, v.men);
  world.events.push({ type: 'villageCrew', shipId: ship.id, villageId: v.id, ashore: n, garrison: v.men });
  l.untilTick = world.tick + Math.round(p.ownWindowSeconds * 30); // any action restarts the clock
  return true;
}

/** The command `villageLeave`: done at your own village (or simply the boats come back). */
export function leaveVillage(world: World, ship: ShipState): boolean {
  const l = landingOf(world, ship.id);
  if (!l) return false;
  const v = world.villages?.find((x) => x.id === l.villageId);
  if (v && v.owner !== sideKey(world, ship)) return withdrawFrom(world, ship);
  endLanding(world, l, 'done');
  return true;
}

/**
 * One step: landings end when the ship moves off, is lost or the time is up (a village not yours: withdraw and pay);
 * once a second the treasuries fill, captains' garrisons grow, and the captains' sides see the raised flags they pass.
 */
export function stepVillages(world: World, p: VillageParams = VILLAGES): void {
  if (!world.villages) return;
  for (const l of [...(world.landings ?? [])]) {
    const ship = world.ships.find((s) => s.id === l.shipId);
    const v = world.villages.find((x) => x.id === l.villageId);
    if (!ship || !v || ship.sunk || ship.struck || ship.prizeOf || boardingOf(world, ship.id)) endLanding(world, l, 'lost');
    else if (Math.hypot(v.pierX - ship.x, v.pierY - ship.y) > p.landRadiusM + 30) endLanding(world, l, 'moved');
    else if (world.tick >= l.untilTick) {
      if (v.owner === sideKey(world, ship)) endLanding(world, l, 'timeout');
      else withdrawFrom(world, ship, p, 'timeout');
    }
  }
  if (world.tick % 30 !== 0) return;
  const captains = humanIds(world)
    .map((id) => world.ships.find((s) => s.id === id))
    .filter((s): s is ShipState => !!s && !s.sunk);
  const keys = new Set(captains.map((s) => sideKey(world, s)));
  for (const v of world.villages) {
    if (v.owner !== 'locals' && v.men > 0) v.treasury = Math.min(p.treasuryCap, v.treasury + (p.incomePerMinute * incomeFactor(v, world.tick)) / 60);
    if ((keys.has(v.owner) || v.held) && v.men > 0 && v.men < v.room) { // VIL-8: a taken village grows, a bot's too
      v.growSeconds = (v.growSeconds ?? 0) + 1; // once a second
      if (v.growSeconds >= p.growSeconds) {
        v.growSeconds = 0;
        v.men += 1;
      }
    }
  }
  for (const s of captains) {
    const key = sideKey(world, s);
    for (const v of world.villages) {
      if (!v.flagUp && v.owner !== key) continue;
      if (Math.hypot(v.x - s.x, v.y - s.y) > p.sightM) continue;
      const known = world.villageIntel?.[key]?.[v.id];
      if (known && known.shown === shownOwner(v, key)) continue;
      learn(world, key, v);
    }
  }
}
