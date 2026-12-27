// CR-3a (docs/solo-career-plan): who speaks for each side in a port, and what a free captain can ask of him.
//   - in the port of a nation sits her governor, and an agent of the Dutch guild (the Dutch only trade: they have no port here, no warships
//     and give no letters); in a pirate haven the chief of the Brotherhood;
//   - a LETTER OF MARQUE: a nation at war hires him against one of her enemies: a reward from her Crown for every ship of that enemy he sinks
//     or takes, and her ports treat him as their own (sim/relations.ts). One letter at a time. It does not hide him: the victims still tell
//     (sim/witnesses.ts). When the nation that signed it becomes his enemy, it is gone;
//   - a PARDON: gold, and the side forgets. Each next one is dearer. The side's own man asks the plain price; another nation's governor may
//     speak for her for more (her own port fires at him), and so does the Dutch agent for the Brotherhood.
// Only in a career, only by the command `governor`. Pure: no Phaser, no Math.random.
import careerJson from '../data/career.json';
import { goldOf } from './boarding';
import type { Faction } from './career';
import { acceptGovernorJob, contractOf, slotOf } from './contracts';
import { SHIP_CLASSES } from './data';
import { GUILD, crownOf, purseAt } from './economy';
import { governorJob } from './governorJobs';
import { safePortIndex } from './law';
import { PORTS } from './port';
import type { Port } from './port';
import { atWar } from './relations';
import { STANDING, houseKey, levelWith, noWork, raiseTo, standingKey } from './standing';
import type { CareerState, GovernorDeal, PortMoney, ShipState, World } from './types';

export type GovernorParams = (typeof careerJson)['governor'];
export const GOVERNOR: GovernorParams = careerJson.governor;

const NATIONS = ['england', 'spain', 'france'] as const satisfies readonly Faction[];
const isNation = (f: string | undefined): f is (typeof NATIONS)[number] => (NATIONS as readonly string[]).includes(f ?? '');

/** Who receives a captain in this port: her governor and the Dutch agent, or the chief of the Brotherhood. */
export function hostsOf(port: Pick<Port, 'owner' | 'haven'> | undefined): Faction[] {
  if (!port) return [];
  if (port.haven || port.owner === 'pirates') return ['pirates'];
  return isNation(port.owner) ? [port.owner, 'netherlands'] : [];
}

/** The enemies this host signs letters against. */
export function letterFoes(host: Faction): Faction[] {
  return isNation(host) ? NATIONS.filter((n) => n !== host && atWar(host, n)) : [];
}

/** For whom this host can speak: his own side, and as a go-between while he is at peace with the captain. */
export function speaksFor(host: Faction, me: Pick<ShipState, 'foes'>): { faction: Faction; broker: boolean }[] {
  const own = { faction: host, broker: false };
  if (me.foes?.includes(host)) return [own];
  if (isNation(host)) return [own, ...NATIONS.filter((n) => n !== host).map((faction) => ({ faction, broker: true }))];
  return host === 'netherlands' ? [own, { faction: 'pirates', broker: true }] : [own];
}

/** What peace with this side costs him now; `fee`: the go-between's part of it. `host`: who asks it (REP-1: by what he thinks of him). */
export function pardonPrice(c: Pick<CareerState, 'pardons'>, faction: string, broker: boolean, p: GovernorParams = GOVERNOR, me: Pick<ShipState, 'repute'> = {}, host?: string): { gold: number; fee: number } {
  const plain = Math.round(p.pardonGold * levelWith(me, host).pardon * (1 + p.pardonMore * (c.pardons?.[faction] ?? 0)));
  const fee = broker ? Math.round(plain * p.brokerShare) : 0;
  return { gold: plain + fee, fee };
}

/** The reward for one ship of the enemy, by her class. */
export const rewardGold = (shipClass: string, p: GovernorParams = GOVERNOR): number => Math.round((SHIP_CLASSES[shipClass]?.valueGold ?? 0) * p.rewardShare);

/** REP-1: what a letter of marque costs him at this governor's. */
export const letterPrice = (me: Pick<ShipState, 'repute'>, host: string, p: GovernorParams = GOVERNOR): number => Math.round(p.letterGold * levelWith(me, host).letter);

/** REP-1: does this host want to see him at all? The chief of the Brotherhood does not receive a cheat. */
export const receives = (host: Faction, me: Pick<ShipState, 'repute'>): boolean => host !== 'pirates' || standingKey(me, host) !== 'cheat';

/** REP-1: a governor trusts no man with a bad name; the guild looks only for cheats. */
export const trusts = (host: Faction, me: Pick<ShipState, 'repute'>): boolean => {
  const key = standingKey(me, host);
  return key !== 'cheat' && (key !== 'bad' || !isNation(host));
};

export type GovernorRefusal = 'name' | 'shut' | 'sunk' | 'port' | 'here' | 'foe' | 'have' | 'peace' | 'letter' | 'gold' | 'busy' | 'none';

/** May he have this now, in the port he lies in? Null: yes. `gold`: what is aboard. */
export function governorProblem(world: World, me: ShipState, index: number, deal: GovernorDeal, faction: string, gold: number, ports: readonly Port[] = PORTS, p: GovernorParams = GOVERNOR): GovernorRefusal | null {
  const c = world.career;
  if (!c || c.shipId !== me.id || me.sunk) return 'sunk';
  if (index < 0 || safePortIndex(me.x, me.y, ports) !== index) return 'port';
  const hosts = hostsOf(ports[index]);
  if (deal === 'return') return c.letter && hosts.some((h) => h === c.letter?.from) ? null : 'here';
  if (deal === 'job') {
    const host = hosts.find((h) => h === faction);
    if (!host) return 'here';
    if (me.foes?.includes(host)) return 'foe';
    if (contractOf(world, me.id)) return 'busy';
    if (!trusts(host, me)) return 'name'; // REP-1
    if (noWork(world, me, host, houseKey(index, host))) return 'shut';
    return governorJob(world, me, index, host, ports, slotOf(world)) ? null : 'none';
  }
  if (deal === 'letter') {
    const host = hosts.find((h) => letterFoes(h).some((f) => f === faction));
    if (!host) return 'here';
    if (me.foes?.includes(host)) return 'foe';
    if (c.letter) return 'have';
    if (!trusts(host, me)) return 'name';
    return gold < letterPrice(me, host, p) ? 'gold' : null;
  }
  if (!me.foes?.includes(faction)) return 'peace';
  const by = spokesman(hosts, me, faction);
  if (!by) return 'here';
  if (!receives(by.host, me)) return 'name';
  if (c.letter?.against === faction) return 'letter';
  return gold < pardonPrice(c, faction, by.broker, p, me, by.host).gold ? 'gold' : null;
}

function spokesman(hosts: readonly Faction[], me: ShipState, faction: string): { host: Faction; broker: boolean } | undefined {
  const all = hosts.flatMap((h) => speaksFor(h, me).map((s) => ({ ...s, host: h }))).filter((s) => s.faction === faction);
  return all.find((s) => !s.broker) ?? all[0];
}

const purseOf = (world: World, faction: string): PortMoney | undefined => (faction === 'netherlands' ? (world.economy ? purseAt(world, GUILD) : undefined) : crownOf(world, faction));

/** The command `governor`. */
export function governorDeal(world: World, me: ShipState, deal: GovernorDeal, faction: string, ports: readonly Port[] = PORTS, p: GovernorParams = GOVERNOR): GovernorRefusal | null {
  const index = safePortIndex(me.x, me.y, ports);
  const gold = goldOf(world, me);
  const problem = governorProblem(world, me, index, deal, faction, gold, ports, p);
  if (problem) return problem;
  const c = world.career!;
  const port = ports[index]!;
  if (deal === 'job') {
    const job = governorJob(world, me, index, faction as Faction, ports, slotOf(world));
    return job && acceptGovernorJob(world, me, index, job, ports) ? null : 'none';
  }
  if (deal === 'return') {
    loseLetter(world, me, c, 'returned');
    return null;
  }
  if (deal === 'letter') {
    const from = port.owner!;
    const price = letterPrice(me, from, p);
    me.gold = gold - price;
    const purse = purseOf(world, from);
    if (purse) purse.treasury += price;
    c.letter = { from, against: faction, paid: 0, ships: 0 };
    me.patron = from;
    world.events.push({ type: 'letter', shipId: me.id, state: 'given', from, against: faction, gold: price });
    return null;
  }
  const by = spokesman(hostsOf(port), me, faction)!;
  const price = pardonPrice(c, faction, by.broker, p, me, by.host);
  me.gold = gold - price.gold;
  const theirs = purseOf(world, faction);
  if (theirs) theirs.treasury += price.gold - price.fee;
  const local = world.economy?.ports[index];
  if (local) local.treasury += price.fee; // the go-between
  c.pardons = { ...c.pardons, [faction]: (c.pardons?.[faction] ?? 0) + 1 };
  forgive(world, me, c, faction, port);
  raiseTo(world, me, faction, STANDING.peaceRaisesTo, 'peace'); // REP-1: peace must mean something
  world.events.push({ type: 'peaceBought', shipId: me.id, faction, gold: price.gold, port: index });
  return null;
}

/** The side forgets: her captains break off, unless the letter of another master or a job says otherwise. */
function forgive(world: World, me: ShipState, c: CareerState, faction: string, port: Port): void {
  me.foes = me.foes?.filter((f) => f !== faction);
  if (!me.foes?.length) delete me.foes;
  delete c.strikes[faction];
  if (port.owner === faction) delete me.offender;
  for (const b of world.bots) {
    const ship = world.ships.find((s) => s.id === b.shipId);
    if (!ship || ship.nation !== faction || b.renegade) continue;
    if (b.enemyId === me.id) b.enemyId = -1;
    if (b.hitBy?.id === me.id) delete b.hitBy;
    if (b.foes) b.foes = b.foes.filter((f) => f.id !== me.id);
  }
}

export function loseLetter(world: World, me: ShipState, c: CareerState, state: 'returned' | 'lost'): void {
  if (!c.letter) return;
  world.events.push({ type: 'letter', shipId: me.id, state, from: c.letter.from, against: c.letter.against, gold: 0 });
  delete c.letter;
  delete me.patron;
}

/** The true flag of a ship for the clerk who pays: a taken one counts by the flag she was taken under; a renegade has none. */
function flagOf(world: World, ship: ShipState): string {
  return world.bots.some((b) => b.shipId === ship.id && b.renegade) ? '' : (ship.prizeOf?.nation ?? ship.nation ?? '');
}

/** He has taken a ship: the reward comes when he decides (a ship let go and taken again would pay for ever). */
export function noteCaught(world: World, c: CareerState, ship: ShipState | undefined): void {
  if (!ship || !c.letter) return;
  c.caught = { ...c.caught, [ship.id]: { faction: flagOf(world, ship), shipClass: ship.shipClass } };
}

/** A ship is sunk by him, or he decided about a taken one: the Crown pays, as far as it has gold. */
export function rewardFor(world: World, me: ShipState, c: CareerState, victimId: number, sunk: boolean, p: GovernorParams = GOVERNOR): void {
  const held = c.caught?.[victimId];
  if (held) delete c.caught![victimId];
  const ship = world.ships.find((s) => s.id === victimId);
  const what = held ?? (sunk && ship && !ship.prizeOf && !world.events.some((e) => e.type === 'prizeChoice' && e.shipId === victimId && e.choice === 'sink') ? /* (scuttled: paid already) */ { faction: flagOf(world, ship), shipClass: ship.shipClass } : undefined);
  if (!c.letter || !what || what.faction !== c.letter.against) return;
  const purse = crownOf(world, c.letter.from);
  const gold = Math.min(rewardGold(what.shipClass, p), Math.max(0, Math.floor(purse?.treasury ?? Infinity)));
  if (purse) purse.treasury -= gold;
  me.gold = (me.gold ?? 0) + gold;
  c.letter.paid += gold;
  c.letter.ships += 1;
  world.events.push({ type: 'letter', shipId: me.id, state: 'paid', from: c.letter.from, against: c.letter.against, gold, victimId });
}
