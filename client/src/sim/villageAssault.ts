// VB-1a: the battle for a village in the world: who is where, the secret deeds before it, the flag and the chest after it.
// The rules of a round are in sim/assault.ts. Commands: villageDeed, villageAttack, villageRound (sim/commands.ts).
import { STEPS_PER_MINUTE, STEPS_PER_SECOND } from './time';
import { ASSAULT, ambushRoad, salvoOf, assaultRound, attackersAshore, defendersLeft, newRoad, roadMen, setStage, splitMen, type AssaultEnd, type AssaultOrders, type AssaultSetting } from './assault';
import { boardStock } from './boarding';
import { goldOf } from './purse';
import { chestAfter, moveRelief, reliefFor, stopSiege } from './siege';
import { cryTruth, planGuard } from './assaultBrain';
import { listen, mayRevolt, revoltChance, strawAt } from './spies';
import { counterStyle, gainVeterancy } from './boarding2';
import { humanIds, isHuman } from './captains';
import { crewOf, gunsManned } from './condition';
import { SHIP_CLASSES } from './data';
import { nightStormFactor, DAYLIGHT } from './daylight';
import { dayNumber } from './daylight';
import { fogAt } from './fog';
import { hashUnit } from './renegade';
import { normalizeAngle } from './angles';
import { nextRandom } from './random';
import { fitMen, fitWatch, hasField, landOf, richGold, trailRounds, type Stealth } from './villageLand';
import { counterOf, defenderChoice } from './villageWaves';
import { addRound, closeReport, noteMind } from './battleRecord';
import { VILLAGES, helpersBack, commanderOf, setCaptain, defenderWorth, gunsWorking, landingOf, learn, menToLand, sideKey, endLanding } from './villages';
import type { ArmsKind, Assault, AssaultKind, AssaultMeans, AssaultParams, GunNews, Landing, ReliefNews, Mind, OpenReport, ShipState, SmokeWay, TrailEnd, Village, VillageDeed, VillageTrick, VillageParams, WatchKind, WaveStyle, World } from './types';

const STYLES: readonly WaveStyle[] = ['rush', 'volley', 'hold'];

/** What sort of place it is, by who holds it. */
export function kindOf(v: Village, captainKeys: ReadonlySet<string>): AssaultKind {
  if (v.owner === 'locals') return 'hamlet';
  if (v.owner === 'pirates' || v.owner.startsWith('renegade:') || captainKeys.has(v.owner)) return 'stockade';
  return 'garrison';
}

export function isNight(world: World): boolean {
  return nightStormFactor(world) < (1 + DAYLIGHT.nightStormDefence) / 2;
}

/** How this village likes to post its watch [left, centre, right]: the same all game, so it can be learned. */
export function watchOf(v: Pick<Village, 'id' | 'watch'> & { name?: string }, p: AssaultParams = ASSAULT): number[] {
  const sides = landOf(v).sides; // VB-2b: nobody guards a cliff
  if (v.watch) return fitWatch(sides, p.watches[v.watch]); // VB-1d: its holder posted it
  return fitWatch(sides, p.splits[((v.id * 2654435761) >>> 0) % p.splits.length] ?? [30, 40, 30], true);
}

/**
 * VB-2b: the guard as the boats see it from the beach before the fight: men on a road in the open, null where bushes, trees or
 * nothing at all hide them, 0 under a cliff. The last moment may change it (the elder moves them, a captain bluffs).
 */
export function guardSeen(l: Pick<Landing, 'posts' | 'deeds'>, v: Village, all = false, fireAt = -1): (number | null)[] {
  const sides = landOf(v).sides;
  const bribed = l.deeds?.bribedRoad;
  // A LAN host has already sent the men themselves, -1 where they are hidden.
  const watch = l.posts?.some((n) => n < 0) ? l.posts : splitMen(v.men, l.posts ? fitWatch(sides, l.posts) : watchOf(v));
  return watch.map((n, i) => {
    if (sides[i] === 'rock') return 0;
    if (n < 0 || (!all && i !== fireAt && (sides[i] === 'bush' || sides[i] === 'forest'))) return null;
    return bribed === i ? n - Math.floor(n / 2) : n;
  });
}

/** VB-2b: what a LAN host may tell of the posts of a captain on his walls: the men in the open, -1 for the hidden ones. */
export function postsSeen(world: World, l: Landing): number[] | undefined {
  const v = world.villages?.find((x) => x.id === l.villageId);
  if (!v || !l.posts) return undefined;
  const seen = guardSeen({ posts: l.posts }, v, false, bonfireAt(world, l, v)).map((n) => n ?? -1);
  return seen.some((n) => n < 0) ? seen : l.posts;
}

export const keysOf = (world: World): Set<string> => new Set(humanIds(world).map((id) => sideKey(world, world.ships.find((s) => s.id === id)!)));

/** The landing, when this ship may still open a battle at its village. */
function openLanding(world: World, ship: ShipState): { l: Landing; v: Village } | undefined {
  const l = landingOf(world, ship.id);
  const v = l && world.villages?.find((x) => x.id === l.villageId);
  if (!l || !v || l.assault || v.owner === sideKey(world, ship)) return undefined;
  if (battleAt(world, v.id, ship.id)) return undefined; // one battle at a time
  return { l, v };
}

/** How long the next decision may take: a captain at his screen gets the longer window (a LAN game does not wait for him). */
function decideTicks(world: World, ship: ShipState, p: VillageParams): number {
  return Math.round((isHuman(world, ship.id) ? p.ownWindowSeconds : p.decideSeconds) * STEPS_PER_SECOND);
}

/** The village changes hands: the flag, the chest (less what burnt or left with the defenders), the new garrison. */
export function takeVillage(world: World, ship: ShipState, l: Landing, v: Village, men: number, share: number, p: VillageParams): number {
  const gold = Math.floor((v.treasury + (v.owner === 'locals' ? richGold(v, world.tick) : 0)) * Math.max(0, share)); // VB-2b: the chest, and what stands in the pens and barns
  v.treasury = 0;
  v.look = l.assault?.kind ?? v.look ?? kindOf(v, keysOf(world)); // before the flag changes
  ship.gold = goldOf(world, ship) + gold;
  v.owner = sideKey(world, ship);
  v.flagUp = true;
  v.held = true;
  delete v.watch;
  delete v.arms;
  setCaptain(world, v, ship);
  delete l.defender;
  delete l.posts;
  if (l.siege) stopSiege(world, l);
  delete l.siege;
  v.men = Math.min(v.room, men);
  ship.crew = crewOf(ship) + (men - v.men);
  v.growSeconds = 0;
  const c = (world.credit ??= { damage: {}, points: {}, sinks: {} });
  c.points[ship.id] = (c.points[ship.id] ?? 0) + p.capturePoints;
  gainVeterancy(ship);
  l.shown = v.owner;
  l.estimate = v.men;
  l.untilTick = world.tick + Math.round(p.ownWindowSeconds * STEPS_PER_SECOND);
  return gold;
}

/** The command `villageDeed`: a secret deed before the attack. Each once, two at most; a failure raises the village. */
export function doDeed(world: World, ship: ShipState, deed: VillageDeed, road = 1, p: AssaultParams = ASSAULT, vp: VillageParams = VILLAGES): boolean {
  const open = openLanding(world, ship);
  if (!open) return false;
  const { l, v } = open;
  if (l.siege?.on) return false; // VB-2e: nobody goes in or out
  const deeds = l.deeds ?? { done: [], alarmed: false, spied: false, gateOpen: false };
  if (deeds.alarmed || deeds.done.length >= p.maxDeeds || deeds.done.includes(deed)) return false;
  const keys = keysOf(world);
  const kind = p.kinds[kindOf(v, keys)];
  const night = isNight(world);
  let price: number;
  let chance: number;
  const men = menToLand(ship, vp);
  if (deed === 'buy') {
    if (holderOf(world, v, ship.id)) return false; // LAN-4: a living captain answers for his village himself (the terms), gold does not go round him
    price = p.deeds.buy.goldPerMan * v.men;
    chance = kind.buy * Math.max(0, Math.min(1, p.deeds.buy.slope * (men / Math.max(1, v.men) - 0.5)));
  } else {
    const d = p.deeds[deed];
    price = d.gold;
    chance = deed === 'revolt' ? revoltChance(world, l, v, p) : night ? d.night : d.day;
    if (deed === 'revolt' && !mayRevolt(l, v, p)) return false;
    if (deed === 'spy' && deeds.insider) return false; // VB-2f: the informer has told all
    if (deed === 'gate' && (!kind.gate || chance <= 0)) return false; // no gate, or no peasant dares by day
    if (deed === 'bribe' && (road < 0 || road > 2 || !Number.isInteger(road))) return false;
  }
  const purse = goldOf(world, ship);
  if (purse < price) return false;
  ship.gold = purse - price;
  l.deeds = deeds;
  deeds.done.push(deed);
  const ok = nextRandom(world) < chance;
  if (!ok) deeds.alarmed = true;
  else if (deed === 'spy') {
    deeds.spied = true;
    deeds.insider = true; // VB-2f: he stays
    if (l.counter) {
      deeds.turned = true;
      if (l.defender !== undefined) world.events.push({ type: 'villageCounter', shipId: l.defender, villageId: v.id, found: true });
    }
  } else if (deed === 'revolt') deeds.revolt = true;
  else if (deed === 'bribe') deeds.bribedRoad = road;
  else if (deed === 'gate') deeds.gateOpen = true;
  l.untilTick = world.tick + decideTicks(world, ship, vp);
  learn(world, sideKey(world, ship), v, l.estimate);
  world.events.push({ type: 'villageDeed', shipId: ship.id, villageId: v.id, deed, ok, gold: price });
  if (ok && deed === 'buy') {
    const men0 = v.men;
    const ownerBefore = v.owner;
    ship.crew = Math.max(0, crewOf(ship) - men);
    const gold = takeVillage(world, ship, l, v, men, 1 - p.termsShare, vp);
    world.events.push({ type: 'villageStormed', shipId: ship.id, villageId: v.id, men: 0, items: 0, chance, won: true, lostAttackers: 0, lostDefenders: 0, ownerBefore, gold });
    learn(world, sideKey(world, ship), v, men0 > 0 ? v.men : 0);
  }
  return true;
}

/** The defenders pick their style for the coming round; their captain shouts it, or a lie. */
function shout(world: World, v: Village, s: Assault, p: AssaultParams, vp: VillageParams): void {
  const roll = (): number => nextRandom(world);
  s.believed = s.lastA !== undefined && s.lastA === counterStyle(s.cry); // AI-1: he took their word: now a lie pays
  const choice = defenderChoice(v, s.lastA, counterOf(v, keysOf(world), vp), roll, vp);
  s.nextD = choice.style;
  if (s.rec) s.rec.whyD = choice.why;
  if (roll() < cryTruth(s.kind, s.believed, p)) s.cry = s.nextD;
  else {
    const others = STYLES.filter((x) => x !== s.nextD);
    s.cry = others[roll() < 0.5 ? 0 : 1]!;
  }
}

/** VB-2b: what hides a party in the forest of this village now. */
export function stealthAt(world: World, v: Pick<Village, 'x' | 'y'>, alarm: boolean): Stealth {
  return { night: isNight(world), fog: Math.round(fogAt(world.fog, world.wind, v.x, v.y) * 100) / 100, alarm };
}

/** VB-2c: where the smoke of a burning field would go now; null: no field to burn, or no wind. The village lies "up" from its pier. */
export function smokeNow(world: World, v: Village, p: AssaultParams = ASSAULT): SmokeWay | null {
  if (!hasField(v, world.tick)) return null;
  const wind = world.wind;
  if (wind.strength < p.burn.minWind) return null;
  const up = Math.atan2(v.y - v.pierY, v.x - v.pierX);
  const turn = normalizeAngle(wind.fromRad + Math.PI - up); // 0: over the village; clockwise: to the right
  if (Math.abs(turn) < Math.PI / 4) return 'village';
  if (Math.abs(turn) > (3 * Math.PI) / 4) return 'beach';
  return turn > 0 ? 'right' : 'left';
}

/** VB-2c: the side a bonfire lights: the forest first, else the bushes, else the road to the gate. */
export function bonfireSide(v: Pick<Village, 'name'>): number {
  const sides = landOf(v).sides;
  const forest = sides.indexOf('forest');
  if (forest >= 0) return forest;
  return [0, 2].find((i) => sides[i] === 'bush') ?? 1;
}

/** VB-2c: the road lit by a bonfire tonight (-1: none). A captain on the walls orders it; else some nights a village keeps one: all can see it. */
export function bonfireAt(world: World, l: Pick<Landing, 'trick' | 'defender'>, v: Village, p: AssaultParams = ASSAULT): number {
  if (!isNight(world)) return -1;
  if (l.trick !== undefined || l.defender !== undefined) return l.trick === 'fire' ? bonfireSide(v) : -1;
  return hashUnit(v.id, dayNumber(world), 23) < p.night.bonfire ? bonfireSide(v) : -1;
}

/** VB-2c, the command `villageTrick`: the captain on the walls prepares one thing before the fight. */
export function prepareTrick(world: World, ship: ShipState, villageId: number, trick: VillageTrick): boolean {
  const v = world.villages?.find((x) => x.id === villageId);
  const l = v && attackAt(world, v);
  if (!v || !l || l.assault || defenderNow(world, l, v)?.id !== ship.id || !tricksOpen(world, v).includes(trick)) return false;
  l.trick = trick;
  return true;
}

/** VB-2c: what may be prepared in this village now. */
export function tricksOpen(world: World, v: Village): VillageTrick[] {
  return ['none', ...(landOf(v).sides.includes('bush') ? ['ambush' as const] : []), ...(isNight(world) ? ['fire' as const] : []), ...(smokeNow(world, v) ? ['burn' as const] : []), ...(mayGrape(world, v) ? ['grape' as const] : []), ...(v.men > 0 ? ['dummies' as const] : [])];
}

/** VB-2d: a gun of this village may be turned to the gate: she has a gate and a gun that works. A garrison of a nation always does it. */
function mayGrape(world: World, v: Village, vp: VillageParams = VILLAGES): boolean {
  const kind = ASSAULT.kinds[kindOf(v, keysOf(world))];
  return kind.gate && !kind.cannon && gunsWorking(v, world.tick, vp) > 0;
}

/** VB-2d: a gun of the village waits at the gate, as all on the beach can see. Shoot her guns down from the sea, and there is none. */
export function gateGun(world: World, l: Pick<Landing, 'trick'>, v: Village, kind: AssaultKind, vp: VillageParams = VILLAGES): boolean {
  return gunsWorking(v, world.tick, vp) > 0 && (ASSAULT.kinds[kind].cannon || (l.trick === 'grape' && ASSAULT.kinds[kind].gate));
}

/** VB-2d: what the broadside of this ship is worth at the village (0..1): she must still lie near the pier, and have men at her guns. */
export function broadsideAt(ship: ShipState, v: Village, vp: VillageParams = VILLAGES): number {
  const params = SHIP_CLASSES[ship.shipClass];
  if (!params || ship.sunk || Math.hypot(ship.x - v.pierX, ship.y - v.pierY) > vp.landRadiusM * 1.5) return 0;
  return salvoOf(gunsManned(ship, params));
}

/** VB-2e: nobody in the village sleeps: a deed failed, or they are surrounded. */
export const isAwake = (l: Pick<Landing, 'deeds' | 'siege'>): boolean => !!l.deeds?.alarmed || !!l.siege;

/** VB-2e: their courage as the storm begins: by who they are, the alarm, and what a siege has taken. */
export const spiritOf = (l: Pick<Landing, 'deeds' | 'siege'>, kind: AssaultKind, p: AssaultParams = ASSAULT): number => Math.max(5, p.kinds[kind].spirit + (l.deeds?.alarmed ? p.alarmSpirit : 0) - (l.siege?.worn ?? 0));

function settingOf(world: World, ship: ShipState, v: Village, l: Landing, vp: VillageParams): AssaultSetting {
  return {
    worth: defenderWorth(v, keysOf(world), vp) * vp.defenderBonus, // home ground
    skillA: ship.battleSkill ?? 0,
    skillD: vp.defenderSkill,
    surprise: isNight(world) && !isAwake(l),
    gateOpen: !!l.deeds?.gateOpen,
    stealth: stealthAt(world, v, isAwake(l)),
  };
}

/**
 * The command `villageAttack`: the party goes ashore on three roads. With a style the first round is fought at once (the bots);
 * without one the party waits for the defenders' shout and the first `villageRound` (the captain's screen).
 * Fire, smoke, grenades and powder cost one boarding item each (when there is none left, the group takes axes).
 */
export function attackVillage(world: World, ship: ShipState, menAsked: readonly number[], meansAsked: readonly AssaultMeans[], style: WaveStyle | undefined, p: AssaultParams = ASSAULT, vp: VillageParams = VILLAGES, mind?: Mind, o: { torches?: boolean; burn?: boolean; salvo?: boolean } = {}): boolean {
  const open = openLanding(world, ship);
  if (!open) return false;
  const { l, v } = open;
  if (toArmsLeft(world, l, v, p) > 0) return false;
  let room = menToLand(ship, vp);
  const sides = landOf(v).sides;
  const men = fitMen(sides, [0, 1, 2].map((i) => {
    const n = Math.max(0, Math.min(Math.floor(menAsked[i] ?? 0), room));
    room -= n;
    return n;
  }));
  const sent = men.reduce((s, n) => s + n, 0);
  if (sent <= 0) return false;
  let items = boardStock(ship).items;
  const means = [0, 1, 2].map((i): AssaultMeans => {
    const m = meansAsked[i] ?? 'axes';
    if (m === 'axes' || men[i]! <= 0 || items <= 0 || sides[i] === 'forest') return 'axes';
    if (m === 'gun' && meansAsked.slice(0, i).includes('gun')) return 'axes'; // VB-2d: one field gun
    items--;
    return m;
  });
  const salvo = o.salvo ? broadsideAt(ship, v, vp) : 0; // VB-2d: before the men leave her
  ship.boardItems = items;
  ship.crew = Math.max(0, crewOf(ship) - sent);
  const keys = keysOf(world);
  const kind = kindOf(v, keys);
  if (v.men <= 0) {
    // VB-1f: nobody is there: the village is yours without a fight (before, such a storm was refused without a word).
    const ownerBefore = v.owner;
    const gold = takeVillage(world, ship, l, v, sent, 1, vp);
    world.events.push({ type: 'villageStormed', shipId: ship.id, villageId: v.id, men: sent, items: 0, chance: 1, won: true, lostAttackers: 0, lostDefenders: 0, ownerBefore, gold });
    learn(world, sideKey(world, ship), v, v.men);
    return true;
  }
  const elder = holderOf(world, v, ship.id) ? elderPlan(v, men, means, () => nextRandom(world), p, { kind, worth: defenderWorth(v, keys, vp) * vp.defenderBonus, night: isNight(world), smoke: smokeNow(world, v, p), grape: mayGrape(world, v, vp) }) : null;
  const watch = splitMen(v.men, l.posts ? fitWatch(sides, l.posts) : (elder ? elder.shares : watchOf(v, p)));
  let away = 0;
  const bribed = l.deeds?.bribedRoad;
  if (bribed !== undefined) {
    away = Math.floor(watch[bribed]! / 2);
    watch[bribed]! -= away;
  }
  // The village guns: each one still working takes a man at the landing.
  let grape = gunsWorking(v, world.tick, vp);
  for (let i = 0; grape > 0 && men.some((n) => n > 0); i = (i + 1) % 3) {
    if (men[i]! <= 0) continue;
    men[i]!--;
    grape--;
  }
  const landed = men.reduce((s, n) => s + n, 0);
  const path = [0, 2].find((i) => sides[i] === 'forest' && men[i]! > 0); // VB-2b: who goes round through the forest
  const s: Assault = {
    kind,
    phase: 'roads',
    round: 0,
    roads: [0, 1, 2].map((i) => newRoad(i === path ? 0 : men[i]!, watch[i]!, means[i]!)),
    square: { a: 0, d: 0 },
    coming: [],
    sides: [...sides],
    ...(path !== undefined ? { trail: { men: men[path]!, road: path, rounds: trailRounds(watch[path]!, v.men - away) } } : {}),
    sent,
    defStart: v.men - away,
    aSpirit: p.attackerSpirit + ((ship.veterancy ?? 0) > 0.2 ? p.veteranSpirit : 0),
    dSpirit: spiritOf(l, kind, p),
    nextD: 'hold',
    cry: 'hold',
    away,
    inBoats: 0,
    fires: 0,
    offered: false,
    lostA: sent - landed,
    lostD: 0,
  };
  if (elder) s.arms = elder.arms;
  // VB-2c: night, lights, a fire in the field, an ambush. A captain on the walls prepares it himself, else his elder; other villages hide men now and then.
  const night = isNight(world);
  const trick = l.trick ?? (l.defender !== undefined ? 'none' : (elder?.trick ?? (nextRandom(world) < p.ambush.habit ? 'ambush' : 'none')));
  const smoke = smokeNow(world, v, p);
  const burn = smoke && (o.burn || trick === 'burn') ? { smoke, by: o.burn ? ('a' as const) : ('d' as const) } : undefined;
  // VB-2e: real men leave a neighbour village or a ship; those who were on the way to a siege come on.
  const help = l.siege?.relief ?? reliefFor(world, l, v, p, vp);
  if (help && !l.siege?.relief) moveRelief(world, help, help.men, -1);
  if (l.siege) {
    delete l.siege.relief;
    delete l.siege.block;
    l.siege.on = false;
  }
  l.helped = true;
  const straw = strawAt(world, l, v, p); // VB-2f: seen till the first round is over
  setStage(s, { night, torches: !!o.torches, fireAt: bonfireAt(world, l, v, p), salvo, grape: gateGun(world, { trick }, v, kind, vp), relief: help, unseen: night && !isAwake(l), ...(straw ? { straw } : {}), revolt: !!l.deeds?.revolt, ...(burn ? { burn } : {}), ...(trick === 'ambush' && !l.deeds?.spied ? { ambushAt: ambushRoad(sides, watch, p) } : {}) }, p);
  if (burn) {
    v.burntUntil = world.tick + p.burn.minutes * STEPS_PER_MINUTE;
    if (burn.by === 'a') s.fires++; // a part of the plunder goes up in smoke
  }
  s.rec = openReport(world, ship, l, v, s, sent, watch, means, elder, mind, vp);
  if (mind && style) noteMind(s.rec, { by: mind.by, why: 'guess', ...(mind.nature ? { nature: mind.nature } : {}) }); // its first style is a throw of the dice
  l.assault = s;
  shout(world, v, s, p, vp);
  listen(world, l, v, s, p);
  if (style) return fightRound(world, ship, { style }, p, vp);
  l.untilTick = world.tick + decideTicks(world, ship, vp);
  return true;
}

/** LAN-4: seconds till the men of a living captain stand to arms: no storm before that (0: go). */
export function toArmsLeft(world: World, l: Landing, v: Village, p: AssaultParams = ASSAULT): number {
  if (l.since === undefined || !holderOf(world, v, l.shipId)) return 0;
  return Math.max(0, Math.ceil(p.toArmsSeconds - (world.tick - l.since) / STEPS_PER_SECOND));
}

/** The command `villageRound`: one round of the battle. A captain on the walls gives his order first (LAN-4). */
export function fightRound(world: World, ship: ShipState, orders: AssaultOrders, p: AssaultParams = ASSAULT, vp: VillageParams = VILLAGES): boolean {
  const l = landingOf(world, ship.id);
  const v = l && world.villages?.find((x) => x.id === l.villageId);
  const s = l?.assault;
  if (!l || !v || !s) return false;
  if (s.asked && orders.answer === undefined) return false; // the holder is still thinking
  if (defenderNow(world, l, v) && s.dOrder === undefined && orders.answer === undefined && !(s.phase === 'citadel' && orders.citadel === 'terms' && !s.offered)) {
    if (!s.waiting) {
      s.waiting = { untilTick: world.tick + Math.round(p.orderSeconds * STEPS_PER_SECOND), style: orders.style, ...(orders.block ? { block: true } : {}), ...(orders.help ? { help: orders.help } : {}), ...(orders.citadel ? { citadel: orders.citadel } : {}) };
      l.untilTick = Math.max(l.untilTick, s.waiting.untilTick + 150);
    }
    return true;
  }
  delete s.waiting;
  const quiet = s.dOrder !== undefined; // LOG-1: a captain stands on the walls: nobody shouts
  const walls = quiet && !s.rec?.late; // his own word, not the elder's in his place
  if (s.dOrder) s.nextD = s.dOrder;
  delete s.dOrder;
  if (s.phase === 'citadel' && orders.citadel === 'terms' && !s.offered && orders.answer === undefined) {
    const holder = holderOf(world, v, ship.id);
    if (holder) {
      // VB-1d: a living captain holds this village: he decides, not the dice.
      s.asked = { untilTick: world.tick + Math.round(p.termsSeconds * STEPS_PER_SECOND), style: orders.style };
      l.untilTick = s.asked.untilTick + 150;
      world.events.push({ type: 'villageTerms', shipId: ship.id, villageId: v.id, state: 'asked', ownerId: holder.id, men: s.square.d, gold: 0 });
      return true;
    }
  }
  delete s.asked;
  const phase = s.phase;
  const before = { lostA: s.lostA, lostD: s.lostD, nextD: s.nextD ?? 'hold', cry: s.cry, whisper: s.whisper, a: [...roadMen(s), s.square.a], d: [...s.roads.map((r) => r.d), s.square.d], spiritA: s.aSpirit, spiritD: s.dSpirit };
  const dice: number[][] = [];
  const news: TrailEnd[] = [];
  const ambushed: { road: number; lost: number }[] = [];
  const guns: GunNews[] = [];
  const relief: ReliefNews[] = [];
  const helpers = s.relief;
  const straw = s.straw;
  const end: AssaultEnd = assaultRound(s, { ...settingOf(world, ship, v, l, vp), dice, news, ambushed, guns, relief }, orders, () => nextRandom(world), p);
  if (before.whisper && end !== 'terms' && before.whisper !== before.nextD) s.misheard = (s.misheard ?? 0) + 1;
  v.men = defendersLeft(s);
  if (helpers && relief[0]?.what === 'beaten') moveRelief(world, helpers, relief[0].men, 1);
  world.events.push({
    type: 'villageRound',
    shipId: ship.id,
    villageId: v.id,
    round: s.round,
    phase,
    aStyle: orders.style,
    dStyle: before.nextD,
    cry: before.cry,
    a: [...roadMen(s), s.square.a],
    d: [...s.roads.map((r) => r.d), s.square.d],
    lostA: s.lostA - before.lostA,
    lostD: s.lostD - before.lostD,
    end,
    ...(straw ? { straw } : {}),
    ...(s.round === 1 && s.revolt ? { revolt: s.revolt } : {}),
    ...(news[0] ? { trail: news[0] } : {}),
    ...(ambushed[0] ? { ambush: ambushed[0] } : {}),
    ...(guns.length > 0 ? { guns } : {}),
    ...(relief[0] ? { relief: relief[0] } : {}),
  });
  const mind = s.rec?.mind;
  // (Terms that are taken end it without a blow: no round to report.)
  if (end !== 'terms') addRound(s.rec, {
    n: s.round,
    phase,
    a: { by: mind?.by ?? (isHuman(world, ship.id) ? 'human' : 'bot'), style: orders.style, ...(mind ? { why: mind.why } : {}), ...(mind?.score !== undefined ? { score: mind.score } : {}) },
    d: { by: walls ? 'human' : s.rec?.defId !== undefined ? 'elder' : 'village', style: before.nextD, ...(quiet ? {} : { cry: before.cry }), ...(!walls && s.rec?.whyD ? { why: s.rec.whyD } : {}) },
    ...(before.whisper ? { whisper: before.whisper } : {}),
    menA: before.a,
    menD: before.d,
    lostA: s.lostA - before.lostA,
    lostD: s.lostD - before.lostD,
    spiritA: before.spiritA,
    spiritD: before.spiritD,
    dice,
    ...(news[0] ? { trail: news[0] } : {}),
    ...(ambushed[0] ? { ambush: ambushed[0] } : {}),
    ...(guns.length > 0 ? { guns } : {}),
    ...(relief[0] ? { relief: relief[0] } : {}),
  });
  const key = sideKey(world, ship);
  if (end === 'next') {
    shout(world, v, s, p, vp);
    listen(world, l, v, s, p);
    const err = vp.estimateError * (2 * nextRandom(world) - 1);
    l.estimate = Math.max(0, Math.round(v.men * (1 + err)));
    l.untilTick = world.tick + decideTicks(world, ship, vp);
    learn(world, key, v, l.estimate);
    return true;
  }
  const won = end !== 'lost';
  if (s.relief) moveRelief(world, s.relief, s.relief.men, 1); // too late: they go home
  const ownerBefore = v.owner;
  const back = attackersAshore(s) + s.inBoats;
  // Veterans die in step with the men.
  if (ship.veterancy && s.lostA > 0) ship.veterancy = Math.max(0, Math.round(ship.veterancy * (1 - s.lostA / Math.max(1, crewOf(ship) + back + s.lostA)) * 100) / 100);
  const items = s.roads.filter((r) => r.means !== 'axes').length;
  const chance = Math.max(0, Math.min(1, s.sent / Math.max(1, s.sent + s.defStart)));
  delete l.deeds;
  let gold = 0;
  if (won) {
    const share = 1 - p.fireLootLoss * (s.fires + (s.salvo ? 1 : 0)) - (end === 'terms' ? p.termsShare : 0) - (1 - chestAfter(l, p));
    gold = takeVillage(world, ship, l, v, back, share, vp);
    delete l.assault;
    learn(world, key, v, v.men);
  } else {
    delete l.assault;
    v.men = Math.min(v.room, v.men + s.away);
    helpersBack(world, l, v, v.men, s.defStart + s.away);
    ship.crew = crewOf(ship) + back;
    learn(world, key, v, v.men);
  }
  world.events.push({ type: 'villageStormed', shipId: ship.id, villageId: v.id, men: s.sent, items, chance, won, lostAttackers: s.lostA, lostDefenders: s.lostD, ownerBefore, gold, ...(end === 'terms' ? { terms: true } : {}) });
  closeReport(world, s.rec, end, gold);
  if (!won) endLanding(world, l, 'done');
  return true;
}

/** LOG-1: the report of this battle begins: what the attacker guessed and what was true. */
function openReport(world: World, ship: ShipState, l: Landing, v: Village, s: Assault, sent: number, watch: readonly number[], means: AssaultMeans[], elder: ElderPlan | null, mind: Mind | undefined, vp: VillageParams): OpenReport {
  const holder = holderOf(world, v, ship.id);
  const done = l.deeds?.done ?? [];
  return {
    kind: 'village',
    from: world.tick,
    to: world.tick,
    night: isNight(world),
    attId: ship.id,
    attBy: mind?.by ?? (isHuman(world, ship.id) ? 'human' : 'bot'),
    attMen: sent,
    ...(holder ? { defId: holder.id } : {}),
    defMen: v.men,
    rounds: [],
    end: 'cut',
    lostA: s.lostA,
    lostD: 0,
    gold: 0,
    village: {
      id: v.id,
      name: v.name,
      kind: s.kind,
      owner: v.owner,
      shown: l.shown,
      guess: l.estimate,
      guns: gunsWorking(v, world.tick, vp),
      land: [...landOf(v).sides],
      ...(isNight(world) ? { torches: !!s.torches, fireAt: s.fireAt ?? -1 } : {}),
      ...(s.burn ? { burn: s.burn } : {}),
      ...(s.salvo ? { salvo: s.salvo } : {}),
      ...(s.grape ? { grape: true } : {}),
      ...(s.ambush ? { ambush: { ...s.ambush } } : {}),
      ...(l.siege ? { siege: { watches: l.siege.watches, worn: l.siege.worn, fled: l.siege.fled, sorties: l.siege.sorties } } : {}),
      ...(s.relief ? { relief: { from: s.relief.from, men: s.relief.men, rounds: s.relief.rounds } } : {}),
      deeds: done.map((deed, i) => ({ deed, ok: !(l.deeds?.alarmed && i === done.length - 1) })), // a failure is always the last one
      spied: !!l.deeds?.spied,
      ...(l.deeds?.insider ? { insider: l.deeds.turned ? ('turned' as const) : l.deeds.informer ? ('informer' as const) : ('spy' as const) } : {}),
      ...(s.straw ? { straw: s.straw } : {}),
      ...(s.revolt ? { revolt: s.revolt } : {}),
      watch: [...watch],
      watchBy: l.posts ? 'human' : v.watch ? 'order' : elder?.saw ? 'elder saw' : 'habit',
      ...(s.arms ? { arms: s.arms } : {}),
      men: roadMen(s),
      means: [...means],
      ...(mind ? { why: mind.why } : {}),
      ...(mind?.score !== undefined ? { score: mind.score } : {}),
      ...(mind?.nature ? { nature: mind.nature } : {}),
      ...(mind?.plans ? { plans: mind.plans } : {}),
    },
  };
}

/** LOG-1: a computer calls the boats back: why. Before the fight this is a report of its own (it looked and did not dare). */
export function noteWithdraw(world: World, ship: ShipState, mind: Mind | undefined, vp: VillageParams = VILLAGES): void {
  const l = landingOf(world, ship.id);
  const v = l && world.villages?.find((x) => x.id === l.villageId);
  if (!l || !v) return;
  if (l.assault) {
    noteMind(l.assault.rec, mind);
    return;
  }
  if (!mind || v.owner === sideKey(world, ship)) return;
  const holder = holderOf(world, v, ship.id);
  closeReport(
    world,
    {
      kind: 'village',
      from: world.tick,
      to: world.tick,
      night: isNight(world),
      attId: ship.id,
      attBy: mind.by,
      attMen: menToLand(ship, vp),
      ...(holder ? { defId: holder.id } : {}),
      defMen: v.men,
      rounds: [],
      end: 'declined',
      lostA: 0,
      lostD: 0,
      gold: 0,
      mind,
      village: { id: v.id, name: v.name, kind: kindOf(v, keysOf(world)), owner: v.owner, shown: l.shown, guess: l.estimate, guns: gunsWorking(v, world.tick, vp), land: [...landOf(v).sides], deeds: [], spied: false, watch: [], watchBy: 'habit', men: [], means: [], ...(mind.nature ? { nature: mind.nature } : {}) },
    },
    'declined',
  );
}

// --- VB-1d: a living captain holds the village ---

/** The living captain who commands this village, if there is one (LAN-4: the one who took it; see commanderOf). */
export function holderOf(world: World, v: Village, attackerId: number): ShipState | undefined {
  return commanderOf(world, v, attackerId);
}

/** The command `villageWatch`: the guard of your village, while your boats lie there or the alarm is up and no fight has begun. */
export function postWatch(world: World, ship: ShipState, villageId: number, watch: WatchKind | 'auto', p: AssaultParams = ASSAULT): boolean {
  const v = commanded(world, ship, villageId);
  if (!v || (watch !== 'auto' && !p.watches[watch])) return false;
  if (watch === 'auto') delete v.watch;
  else v.watch = watch;
  return true;
}

/** VB-1f, the command `villageArms`: what the guard takes; the same rights as for the guard. */
export function giveArms(world: World, ship: ShipState, villageId: number, arms: ArmsKind | 'auto'): boolean {
  const v = commanded(world, ship, villageId);
  if (!v) return false;
  if (arms === 'auto') delete v.arms;
  else v.arms = arms;
  return true;
}

/** The village this captain may give orders to now. */
function commanded(world: World, ship: ShipState, villageId: number): Village | undefined {
  const v = world.villages?.find((x) => x.id === villageId);
  if (!v || ship.sunk || commanderOf(world, v)?.id !== ship.id) return undefined;
  const here = (world.landings ?? []).filter((l) => l.villageId === v.id);
  return here.length === 0 || here.some((l) => l.assault) ? undefined : v;
}

export interface ElderPlan {
  shares: number[];
  arms: ArmsKind;
  saw: boolean; // LOG-1: he saw where they go
  trick: VillageTrick; // VB-2c
}

/**
 * VB-1f: the elder of a captain's village decides what the captain left to him (AUTO). He stands on the wall: often he sees which
 * road most of them take and what they carry; AI-1: then he fights it through in his head with every guard and takes the one that holds
 * best (sim/assaultBrain.ts). Else he does as the village always does.
 */
export function elderPlan(v: Pick<Village, 'id' | 'men' | 'watch' | 'arms'> & { name?: string }, men: readonly number[], means: readonly AssaultMeans[], roll: () => number, p: AssaultParams = ASSAULT, home: { kind: AssaultKind; worth: number; night: boolean; smoke?: SmokeWay | null; grape?: boolean } = { kind: 'stockade', worth: VILLAGES.strength.held * VILLAGES.defenderBonus, night: false }): ElderPlan {
  const sides = landOf(v).sides;
  // VB-2b: what goes through the forest he never sees; a crowd in the bushes he sees half as often.
  const seen = men.map((n, i) => (sides[i] === 'forest' ? 0 : n));
  const total = Math.max(1, seen.reduce((s, n) => s + n, 0));
  const share = seen.map((n) => n / total);
  const most = share.indexOf(Math.max(...share));
  const hidden = v.name !== undefined && sides[most] === 'bush' && most !== 1;
  const sees = roll() < p.elder.sees * (hidden ? 0.5 : 1);
  let shares = watchOf(v, p);
  let trick: VillageTrick = roll() < p.ambush.habit ? 'ambush' : 'none';
  let arms: ArmsKind = v.arms ?? (men.reduce((s, n) => s + n, 0) > v.men ? 'pikes' : 'muskets');
  if (sees && v.men > 0) {
    const belief = { kind: home.kind, sides: [...sides], men: v.men, error: 0, seen: [null, null, null], worth: home.worth, skillA: p.brain.elderSkill, skillD: VILLAGES.defenderSkill, surprise: false, gateOpen: false, stealth: { night: home.night, fog: 0, alarm: false }, guns: 0, items: 0, can: total, spirit: p.attackerSpirit, cry: null, fireAt: -1, smoke: home.smoke ?? null, canGrape: !!home.grape };
    const plan = planGuard(belief, seen, means, v.arms, Math.floor(roll() * 0x7fffffff), v.watch ? shares : undefined, p);
    if (!v.watch) shares = plan.shares;
    arms = plan.arms;
    trick = plan.trick;
  }
  return { shares, arms, saw: sees, trick };
}

/** The ship that fights for this village now (not `except`), if there is one. */
export function battleAt(world: World, villageId: number, except: number): number | undefined {
  return world.landings?.find((o) => o.shipId !== except && o.villageId === villageId && o.assault)?.shipId;
}

/**
 * The command `villageAnswer`: the holder answers the terms. Yes: his men walk free to his nearest other village (as many as
 * find room there) and a quarter of the chest comes to him. No: the attacker storms at once.
 */
export function answerTerms(world: World, holder: ShipState, villageId: number, accept: boolean, silent = false, p: AssaultParams = ASSAULT, vp: VillageParams = VILLAGES): boolean {
  const v = world.villages?.find((x) => x.id === villageId);
  const l = world.landings?.find((x) => x.villageId === villageId && x.assault?.asked);
  const s = l?.assault;
  const attacker = l && world.ships.find((x) => x.id === l.shipId);
  if (!v || !l || !s?.asked || !attacker || commanderOf(world, v, attacker.id)?.id !== holder.id) return false;
  let men = 0;
  let gold = 0;
  if (accept) {
    s.square.d -= helpersBack(world, l, v, s.square.d, s.defStart);
    gold = Math.floor(v.treasury * p.termsShare);
    holder.gold = goldOf(world, holder) + gold;
    const home = (world.villages ?? []).filter((x) => x !== v && x.owner === v.owner && x.men < x.room).sort((a, b) => Math.hypot(a.x - v.x, a.y - v.y) - Math.hypot(b.x - v.x, b.y - v.y))[0];
    if (home) {
      men = Math.min(s.square.d, home.room - home.men);
      home.men += men;
    }
  }
  world.events.push({ type: 'villageTerms', shipId: attacker.id, villageId: v.id, state: accept ? 'accepted' : silent ? 'silent' : 'refused', ...(accept && silent ? { late: true as const } : {}), ownerId: holder.id, men, gold });
  return fightRound(world, attacker, { style: s.asked.style, citadel: 'terms', answer: accept }, p, vp);
}

// --- LAN-4: the captain on the walls: he is at his village when they come, and commands the defence himself ---

/** Is this ship close enough to her village's pier for her captain to stand on the walls? */
export function atTheWalls(ship: ShipState, v: Village, vp: VillageParams = VILLAGES): boolean {
  return !ship.sunk && Math.hypot(v.pierX - ship.x, v.pierY - ship.y) <= vp.landRadiusM + 30;
}

/** The captain who commands this defence now, or undefined (he left, or never came: the elder does it). */
export function defenderNow(world: World, l: Landing, v: Village): ShipState | undefined {
  const s = l.defender !== undefined ? holderOf(world, v, l.shipId) : undefined;
  return s && s.id === l.defender && atTheWalls(s, v) ? s : undefined;
}

/** The attack that a captain on the walls of this village answers: the battle, else the first boats of an enemy. */
export function attackAt(world: World, v: Village): Landing | undefined {
  const all = (world.landings ?? []).filter((l) => l.villageId === v.id && world.ships.some((s) => s.id === l.shipId && sideKey(world, s) !== v.owner));
  return all.find((l) => l.assault) ?? all[0];
}

/** The command `villageCommand`: take (or give back) the command of the defence. */
export function takeCommand(world: World, ship: ShipState, villageId: number, on: boolean): boolean {
  const v = world.villages?.find((x) => x.id === villageId);
  const l = v && attackAt(world, v);
  if (!v || !l || holderOf(world, v, l.shipId)?.id !== ship.id) return false;
  if (!on) {
    delete l.defender;
    return true;
  }
  if (!atTheWalls(ship, v)) return false;
  l.defender = ship.id;
  return true;
}

/** The command `villagePosts`: so many men to each road (only before the fight; the numbers are taken as shares of the garrison). */
export function postMen(world: World, ship: ShipState, villageId: number, men: readonly number[]): boolean {
  const v = world.villages?.find((x) => x.id === villageId);
  const l = v && attackAt(world, v);
  if (!v || !l || l.assault || defenderNow(world, l, v)?.id !== ship.id || men.length !== 3) return false;
  const posts = men.map((n) => Math.max(0, Math.floor(n)));
  if (posts.every((n) => n === 0)) return false;
  l.posts = posts;
  return true;
}

/** MIS-1, the command `villageHelp`: men of his ship join the guard, as many as the ship can spare and the village holds. */
export function bringMen(world: World, ship: ShipState, villageId: number, men: number, vp: VillageParams = VILLAGES): boolean {
  const v = world.villages?.find((x) => x.id === villageId);
  const l = v && attackAt(world, v);
  if (!v || !l || l.assault || defenderNow(world, l, v)?.id !== ship.id) return false;
  const n = Math.min(Math.floor(men), menToLand(ship, vp), v.room - v.men);
  if (n <= 0) return false;
  ship.crew = crewOf(ship) - n;
  v.men += n;
  l.helpers = (l.helpers ?? 0) + n;
  delete l.posts; // the guard is posted anew
  return true;
}

/** The command `villageDefend`: the style of the coming round. When the attacker waits for it, the round is fought at once. */
export function defendRound(world: World, ship: ShipState, villageId: number, style: WaveStyle, p: AssaultParams = ASSAULT, vp: VillageParams = VILLAGES): boolean {
  const v = world.villages?.find((x) => x.id === villageId);
  const l = v && attackAt(world, v);
  const s = l?.assault;
  if (!v || !l || !s || defenderNow(world, l, v)?.id !== ship.id) return false;
  const first = s.dOrder === undefined;
  s.dOrder = style;
  if (first) listen(world, l, v, s, p); // VB-2f: he hears the first word, and not when you change your mind
  if (s.waiting) resume(world, l, s, p, vp);
  return true;
}

/** The waiting round goes on: with the captain's order, or (he was silent or left) with the elder's choice. */
function resume(world: World, l: Landing, s: Assault, p: AssaultParams = ASSAULT, vp: VillageParams = VILLAGES): void {
  const attacker = world.ships.find((x) => x.id === l.shipId);
  const w = s.waiting;
  if (!attacker || !w) return;
  delete s.waiting;
  if (s.dOrder === undefined && s.rec) s.rec.late = true;
  s.dOrder ??= s.nextD ?? 'hold';
  fightRound(world, attacker, { style: w.style, ...(w.block ? { block: true } : {}), ...(w.help ? { help: w.help } : {}), ...(w.citadel ? { citadel: w.citadel } : {}) }, p, vp);
}

/** One step: no answer in time takes the terms (FIX-2; it was the storm, and in the log of 1 Jan five villages of five were lost so with all their men). Who has to wait for another's battle keeps his time. */
export function stepTerms(world: World): void {
  for (const l of world.landings ?? []) if (!l.assault && isHuman(world, l.shipId) && battleAt(world, l.villageId, l.shipId) !== undefined) l.untilTick = Math.max(l.untilTick, world.tick + 30 * 20);
  for (const l of [...(world.landings ?? [])]) {
    const s = l.assault;
    const at = s?.waiting && world.villages?.find((x) => x.id === l.villageId);
    if (s?.waiting && at && (world.tick >= s.waiting.untilTick || !defenderNow(world, l, at))) resume(world, l, s);
  }
  for (const l of [...(world.landings ?? [])]) {
    const asked = l.assault?.asked;
    const v = asked && world.villages?.find((x) => x.id === l.villageId);
    const attacker = asked && world.ships.find((x) => x.id === l.shipId);
    if (!asked || !v || !attacker || world.tick < asked.untilTick) continue;
    const holder = holderOf(world, v, attacker.id);
    if (holder) answerTerms(world, holder, v.id, ASSAULT.silenceAccepts, true);
    else fightRound(world, attacker, { style: asked.style, citadel: 'terms', answer: false }); // he left the game
  }
}
