// AU2-2: random fields for every order a captain can give. A new LAN command needs a line here (like in net/commandCheck.ts):
// the LAN fuzz test tells when the fields made here are refused.
import { FACTIONS } from '../src/sim/career';
import { MANOEUVRES } from '../src/sim/manoeuvre';
import type { World } from '../src/sim/types';
import type { Dice } from './lib';

const STYLES = ['rush', 'volley', 'hold'] as const;
const INCIDENT_ANSWERS = ['stay', 'ashore', 'cook', 'laugh', 'food', 'keep', 'tom', 'pierre', 'ship', 'give', 'sell', 'take', 'look', 'no', 'none'];

/** Orders that end what is going on: rarely, else nothing ever comes to its end by itself. */
export const RARE: ReadonlySet<string> = new Set(['abandonContract', 'jettison', 'villageLeave', 'villageWithdraw', 'boardLeave', 'boardYield', 'diceLeave', 'setRudder', 'setSails', 'setCourse', 'setRoute', 'manoeuvre', 'dropRumour', 'clearRoute']);

/** The fields of an order of this type for this captain; undefined: it has none. */
export function fieldsFor(type: string, world: World, me: number, d: Dice): object | undefined {
  const ship = world.ships.find((s) => s.id === me)!;
  const fight = world.boardings?.find((b) => b.attackerId === me || b.defenderId === me);
  const foe = (): number => d.pick(world.ships).id;
  const men = (most: number): number => d.int(most);
  const share = (): number => d.pick([0, 0.25, 0.5, 0.75, 1, d.next(), d.next() * 3 - 1]);
  const near = (m: number): { x: number; y: number } => ({ x: ship.x + (d.next() - 0.5) * m, y: ship.y + (d.next() - 0.5) * m });
  const village = (): number => {
    const landing = d.yes(0.7) && world.landings?.length ? d.pick(world.landings) : undefined;
    return landing?.villageId ?? d.pick(world.villages!).id;
  };
  const three = (one: () => unknown): unknown[] => [one(), one(), one()];
  const arms = (): object => ({ grenades: d.yes(), armour: d.yes(), rum: d.yes() });
  const make: Record<string, () => object> = {
    setRudder: () => ({ value: d.next() * 2 - 1 }),
    setSails: () => ({ value: d.next() }),
    setLanterns: () => ({ on: d.yes() }),
    setElevation: () => ({ valueDeg: d.next() * 12 }),
    setAmmo: () => ({ ammo: d.pick(['round', 'chain', 'grape']) }),
    fire: () => ({ side: d.pick(['port', 'starboard', 'stern', 'bow']) }),
    fireAt: () => {
      const t = d.pick(world.ships);
      return { x: t.x, y: t.y, targetId: t.id, volley: d.yes() };
    },
    setRoute: () => ({ points: [near(2000)] }),
    setCourse: () => ({ headingRad: d.next() * 6 }),
    manoeuvre: () => ({ order: d.pick(MANOEUVRES), targetId: foe() }),
    setOrders: () => ({ orders: { near: 'attack' } }),
    mendFirst: () => ({ wound: d.pick(['auto', 'fire', 'leak', 'rudder', 'mast', 'jib', 'gun']), side: d.pick(['port', 'starboard']) }),
    prizeDecision: () => ({ prizeId: world.captains?.find((c) => c.shipId === me)?.prizeWindow?.prizeId ?? foe(), choice: d.pick(['take', 'prize', 'sink', 'release']) }),
    board: () => ({ targetId: foe() }),
    boardPlan: () => ({ plan: fight && fight.attackerId !== me ? { line1: men(80), line2: men(50), snipers: men(20), cutters: men(20), style: d.pick(STYLES), nets: d.yes(), ...arms() } : { ropes: men(20), boarders: men(120), snipers: men(20), holders: men(20), style: d.pick(STYLES), grape: d.yes(), ...arms() } }),
    boardParley: () => ({ share: share() }),
    boardAnswer: () => ({ answer: d.pick(['accept', 'refuse', 'counter']), share: share() }),
    acceptContract: () => ({ offer: d.int(6) }),
    buyRefit: () => ({ place: d.pick(['hull', 'guns', 'sails']) }),
    mendName: () => ({ side: d.pick(FACTIONS) }),
    governor: () => ({ deal: d.pick(['letter', 'return', 'pardon', 'job', 'job']), faction: d.pick(FACTIONS) }),
    squadOrder: () => ({ order: d.pick(['close', 'attack', 'attack', 'away', 'mend', 'own']), targetId: foe(), distM: d.pick([50, 100, 300, -7]) }),
    squadTemper: () => ({ temper: d.pick(['peaceful', 'guard', 'hunter', 'mad']) }),
    squadMen: () => ({ mateId: world.career?.squad?.[0]?.shipId ?? foe(), men: men(60) - 30 }),
    setStores: () => ({ days: d.pick([3, 5, 10, 7, -1]), crew: d.pick([0.5, 0.75, 1, 9]) }),
    shareOut: () => ({ how: d.pick(['brothers', 'fair', 'mine', 'mine', 'mine', 'ask', 'always'] as const) }),
    goEasy: () => ({}),
    squadSwap: () => ({ mateId: world.career?.squad?.[0]?.shipId ?? foe() }),
    squadLeave: () => ({ mateId: world.career?.squad?.[0]?.shipId ?? foe(), how: d.pick(['sell', 'free']) }),
    learnSkill: () => ({ skill: d.pick(['combat', 'navigation', 'trade', 'surgeon']) }),
    incident: () => ({ answer: d.pick(INCIDENT_ANSWERS) }),
    diceBid: () => ({ count: d.int(8), face: d.int(8) }),
    buyRumour: () => ({ seller: d.int(4), turn: d.int(5) }),
    dropRumour: () => ({ rumourId: d.int(10) }),
    villageLand: () => ({ villageId: (world.villages!.find((v) => Math.hypot(v.pierX - ship.x, v.pierY - ship.y) < 300) ?? world.villages![0]!).id }),
    villageAttack: () => ({ men: three(() => men(40)), means: three(() => d.pick(['axes', 'fire', 'smoke', 'grenades', 'powder', 'gun'])), ...(d.yes() ? { style: d.pick(STYLES) } : {}), torches: d.yes(), burn: d.yes(), salvo: d.yes() }),
    villageRound: () => ({ style: d.pick(STYLES), block: d.yes(), help: three(() => d.yes()), ...(d.yes() ? { citadel: d.pick(['terms', 'storm']) } : {}) }),
    villageSiege: () => ({ on: d.yes(0.8) }),
    villageBlock: () => ({ on: d.yes() }),
    villageSortie: () => ({ villageId: village() }),
    villageCounter: () => ({ villageId: village() }),
    villageDeed: () => ({ deed: d.pick(['spy', 'bribe', 'gate', 'buy', 'revolt']), road: d.int(3) }),
    villageWatch: () => ({ villageId: village(), watch: d.pick(['auto', 'even', 'gate', 'sides', 'left', 'right']) }),
    villageArms: () => ({ villageId: village(), arms: d.pick(['auto', 'pikes', 'muskets', 'water']) }),
    villageAnswer: () => ({ villageId: village(), accept: d.yes() }),
    villageCommand: () => ({ villageId: village(), on: d.yes(0.9) }),
    villagePosts: () => ({ villageId: village(), men: three(() => men(50)) }),
    villageTrick: () => ({ villageId: village(), trick: d.pick(['none', 'ambush', 'fire', 'burn', 'grape', 'dummies']) }),
    villageHelp: () => ({ villageId: village(), men: men(40) }),
    villageDefend: () => ({ villageId: village(), style: d.pick(STYLES) }),
    villageCrew: () => ({ ashore: men(60) - 30 }),
  };
  return make[type]?.();
}
