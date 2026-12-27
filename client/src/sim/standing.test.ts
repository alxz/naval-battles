// REP-1: a captain's name with the five sides: the numbers, what they give, what a broken word costs, how it is mended.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean'; // the real map: its ports have owners
});
import { newBot } from './bot';
import { newLife, startCareer, stepCareer } from './career';
import { addCaptain } from './captains';
import { applyCommand } from './commands';
import { abandonContract, acceptContract, contractOf, dropCost, offersAt, stepContracts } from './contracts';
import { ECONOMY, GUILD, crownOf, newEconomy, purseAt } from './economy';
import { mendName, mendPrice, mendProblem, stepGoodName } from './goodName';
import { GOVERNOR, governorDeal, governorProblem, letterPrice, pardonPrice } from './governor';
import { PORTS } from './port';
import { PRIZE } from './data';
import { crownShare, fenceShareFor, prizeValue, stepPrizes, takeShip } from './prize';
import { SHIPYARD, refitWorth } from './refit';
import { feeFor, priceFactor } from './relations';
import { refitPrice, refitProblem } from './shipyard';
import { STANDING, addStanding, brokeWord, cheatAt, dropPrice, floorOf, houseKey, jobBonus, levelAt, noWork, priceWith, shutFor, standingKey, standingOf } from './standing';
import type { Contract, ContractKind, ShipState, SimEvent, World } from './types';
import { createWorld } from './world';

const portOf = (owner: string): number => PORTS.findIndex((q) => (owner === 'pirates' ? q.haven : q.owner === owner && !q.haven));
const named = (points: Record<string, number>): Pick<ShipState, 'repute'> => ({ repute: { points } });

function sea(owner = 'spain', career = false): { w: World; me: ShipState; at: number; ship: (id: number) => ShipState } {
  const w = createWorld(5, 4);
  addCaptain(w, 1, 'YOU', true);
  w.economy = newEconomy(PORTS.length);
  const ship = (id: number): ShipState => w.ships.find((s) => s.id === id)!;
  const me = ship(1);
  if (career) startCareer(w, me);
  else me.nation = 'netherlands';
  me.gold = 2000;
  const at = portOf(owner);
  Object.assign(me, { x: PORTS[at]!.x, y: PORTS[at]!.y });
  w.bots = [2, 3, 4].map((id) => newBot(id, -1, w));
  for (const id of [2, 3, 4]) Object.assign(ship(id), { x: me.x + 5000, y: me.y, nation: 'spain', shipClass: 'brigantine' });
  w.events = [];
  return { w, me, at, ship };
}
const job = (w: World, at: number, kind: ContractKind = 'spy', more: Partial<Contract> = {}): Contract => {
  const c: Contract = { shipId: 1, kind, fromPort: at, toPort: at, pay: 300, acceptedTick: w.tick - 7200, ...more };
  w.contracts = [c];
  return c;
};
/** Drops a job of this port that was taken long ago, away from the port. */
function dropOne(w: World, me: ShipState, at: number, kind: ContractKind = 'spy'): void {
  Object.assign(me, { x: 9e4, y: 9e4 });
  job(w, at, kind);
  abandonContract(w, 1);
}

describe('the number and its level', () => {
  it('the levels of the plan', () => {
    const keys = [10, 7, 6, 3, 2, 0, -2, -3, -5, -6, -10].map((n) => levelAt(n).key);
    expect(keys).toEqual(['hero', 'hero', 'friend', 'friend', 'stranger', 'stranger', 'stranger', 'bad', 'bad', 'cheat', 'cheat']);
    expect([floorOf('friend'), cheatAt()]).toEqual([3, -6]);
  });

  it('nobody knows a man without a record; the number stays between -10 and +10; the last words are kept', () => {
    const { w, me } = sea();
    expect(standingOf({}, 'spain')).toBe(0);
    expect(standingOf(named({ spain: 5 }), undefined)).toBe(0);
    for (let i = 0; i < 8; i++) addStanding(w, me, 'spain', 2, 'service');
    expect(standingOf(me, 'spain')).toBe(10);
    expect(w.events.filter((e) => e.type === 'repute')).toHaveLength(5); // at the top nothing more is told
    expect(me.repute!.words).toHaveLength(STANDING.wordsKept);
    addStanding(w, me, 'spain', -99, 'attack');
    expect(standingOf(me, 'spain')).toBe(-10);
    expect(standingOf(me, 'england')).toBe(0);
  });
});

describe('prices', () => {
  it('name, flag and haggling go together, with a floor and a ceiling', () => {
    expect(priceWith(1, {}, 'spain')).toBe(1);
    expect(priceWith(1, named({ spain: 8 }), 'spain')).toBeCloseTo(0.8);
    expect(priceWith(1, named({ spain: 4 }), 'spain')).toBeCloseTo(0.9);
    expect(priceWith(1, named({ spain: -4 }), 'spain')).toBeCloseTo(1.25);
    expect(priceWith(1, named({ spain: -8 }), 'spain')).toBe(2);
    expect(priceWith(0.5, named({ spain: 8 }), 'spain', 0.75)).toBe(STANDING.priceFloor);
    expect(priceWith(3, named({ spain: -8 }), 'spain')).toBe(3); // an enemy pays no more than an enemy
    expect(priceWith(1.5, named({ pirates: -8 }), 'pirates')).toBe(3);
  });

  it('the fee, the yard and the repair follow; what has a price is never free', () => {
    const { me, at } = sea();
    const port = PORTS[at]!;
    const plain = [feeFor(me, port, 100), refitPrice(me, 'hull', port)];
    me.repute = { points: { spain: 8 } };
    expect([feeFor(me, port, 100), refitPrice(me, 'hull', port)]).toEqual(plain.map((n) => Math.round(n * 0.8)));
    me.patron = 'spain';
    me.haggle = 0.75;
    expect(priceFactor(me, port, true)).toBe(0.4);
    expect(feeFor(me, port, 1)).toBe(1);
  });

  it('a yard gives its best work to friends, and nobody earns by selling it on', () => {
    const { me, at } = sea();
    Object.assign(me, { gold: 9999, refit: { hull: 1 } });
    expect(refitProblem(me, 'hull', at, 9999)).toBe('name');
    expect(refitProblem(me, 'guns', at, 9999)).toBeNull();
    me.repute = { points: { spain: SHIPYARD.levelTwoStanding } };
    expect(refitProblem(me, 'hull', at, 9999)).toBeNull();
    // the cheapest buyer (a hero with a letter, a master trader) against the best sale (his bargain of 25%, less the duty)
    const paid = 2000 * 0.3 * STANDING.priceFloor;
    expect(refitWorth({ refit: { hull: 1 } }, 2000) * (1 - ECONOMY.saleDutyShare) * 1.25).toBeLessThan(paid);
  });
});

describe('jobs', () => {
  it('a job done is a good word, a service two; a hero gets a quarter more, out of the same purse', () => {
    const { w, me, at } = sea();
    me.repute = { points: { spain: 7 }, drops: { spain: 2 } };
    expect(jobBonus(me, 'spain', 300)).toBe(75);
    job(w, at, 'spy', { escrow: true, bonus: 75 });
    const treasury = w.economy!.ports[at]!.treasury;
    stepContracts(w);
    expect(me.gold).toBe(2375);
    expect(w.economy!.ports[at]!.treasury).toBe(treasury - 75);
    expect(standingOf(me, 'spain')).toBe(8);
    expect(me.repute!.drops!.spain).toBe(0);
  });

  it('a poor port pays a hero what it has', () => {
    const { w, me, at } = sea();
    me.repute = { points: { spain: 7 } };
    w.economy!.ports[at]!.treasury = 20;
    job(w, at, 'spy', { escrow: true, bonus: 75 });
    stepContracts(w);
    expect(me.gold).toBe(2320);
    expect(w.economy!.ports[at]!.treasury).toBe(0);
  });

  it('nobody minds in the first minute', () => {
    const { w, me, at } = sea();
    job(w, at, 'valuables', { acceptedTick: w.tick - 60 * 30 });
    expect(dropCost(w, me, contractOf(w, 1)!)).toMatchObject({ free: true, by: 0, gold: 0 });
    abandonContract(w, 1);
    expect(me.repute).toBeUndefined();
    expect(contractOf(w, 1)).toBeUndefined();
  });

  it('one drop -1, the next -2, the third makes a cheat; each shuts the house for a day', () => {
    const { w, me, at } = sea();
    dropOne(w, me, at);
    expect(standingOf(me, 'spain')).toBe(-1);
    expect(shutFor(w, me, houseKey(at))).toBe(720);
    expect(shutFor(w, me, houseKey(at + 1))).toBe(0);
    dropOne(w, me, at);
    expect(standingOf(me, 'spain')).toBe(-3);
    expect(dropPrice(me, 'spain', false)).toEqual({ by: -3, cheat: true });
    dropOne(w, me, at);
    expect(standingOf(me, 'spain')).toBe(-6);
    expect(noWork(w, me, 'spain', 'port:99')).toBe('cheat'); // nowhere at this side
    expect(noWork(w, me, 'france', 'port:99')).toBeNull();
    w.tick += 720 * 30;
    expect(shutFor(w, me, houseKey(at))).toBe(0);
  });

  it('a costly load is handed back, or paid for, or it is theft', () => {
    const a = sea();
    job(a.w, a.at, 'valuables');
    expect(dropCost(a.w, a.me, contractOf(a.w, 1)!).gold).toBe(0); // he lies in the port it came from
    const treasury = a.w.economy!.ports[a.at]!.treasury;
    dropOne(a.w, a.me, a.at, 'valuables');
    expect(a.me.gold).toBe(1700);
    expect(a.w.economy!.ports[a.at]!.treasury).toBe(treasury + 300);
    expect(standingOf(a.me, 'spain')).toBe(-1);
    const b = sea();
    b.me.gold = 299;
    dropOne(b.w, b.me, b.at, 'valuables');
    expect(b.me.gold).toBe(299);
    expect(standingOf(b.me, 'spain')).toBe(-4);
  });

  it('a shut port and a cheat get no job, whatever the screen says', () => {
    const { w, me, at } = sea();
    const offer = offersAt(w, at)[0]!;
    me.repute = { points: {}, shut: { [houseKey(at)]: w.tick + 1 } };
    expect(acceptContract(w, me, offer.index)).toBe('shut');
    me.repute = { points: { spain: -6 } };
    expect(acceptContract(w, me, offer.index)).toBe('cheat');
    me.repute = { points: { spain: -5 } };
    expect(acceptContract(w, me, offer.index)).toBeNull();
  });

  it('the best port of a hero has its great job every day', () => {
    const { w, at } = sea();
    for (const m of w.economy!.ports) m.treasury = 99999;
    let plain = 0;
    for (let day = 0; day < 12; day++) {
      w.tick = day * 720 * 30;
      plain += offersAt(w, at, PORTS, 3).filter((o) => o.kind.startsWith('epic')).length;
      expect(offersAt(w, at, PORTS, 0, true).some((o) => o.kind.startsWith('epic'))).toBe(true);
    }
    expect(plain).toBeLessThan(12);
  });

  it('who hunts a brother is not liked by the Brotherhood, unless he thinks better of it at once', () => {
    const { w, me, at, ship } = sea('spain', true);
    Object.assign(ship(2), { nation: 'pirates' });
    expect(governorDeal(w, me, 'job', 'spain')).toBeNull();
    expect(standingOf(me, 'pirates')).toBe(-1);
    applyCommand(w, { type: 'abandonContract', shipId: 1 });
    expect(standingOf(me, 'pirates')).toBe(0);
    expect(standingOf(me, 'spain')).toBe(0);
    expect(at).toBeGreaterThanOrEqual(0);
  });

  it('a merchant left alone costs his name with the guild, one lost in a fight does not', () => {
    for (const [far, points] of [[true, -1], [false, 0]] as const) {
      const { w, me, at, ship } = sea('spain', true);
      Object.assign(ship(2), { nation: 'netherlands', shipClass: 'fluyt', sunk: !far, x: 9e4, y: 9e4, consign: { from: at, to: portOf('france'), good: 'sugar' } });
      job(w, at, 'guard', { wardId: 2, payer: 'netherlands', toPort: portOf('france'), farTicks: 1e6 });
      stepContracts(w);
      expect(contractOf(w, 1)).toBeUndefined();
      expect(standingOf(me, 'netherlands')).toBe(points);
      expect(shutFor(w, me, houseKey(at, 'netherlands')) > 0).toBe(far);
    }
  });
});

describe('gold for a bad name', () => {
  it('one point at a time, dearer for a cheat, up to 0', () => {
    const { w, me } = sea();
    expect(mendProblem(w, me, 'spain')).toBe('fine');
    me.repute = { points: { spain: -6 } };
    expect([mendPrice(me, 'spain'), mendPrice(named({ spain: -3 }), 'spain'), mendPrice(named({ spain: -1 }), 'spain'), mendPrice(named({ spain: 4 }), 'spain')]).toEqual([200, 120, 80, 0]);
    const crown = crownOf(w, 'spain')!.treasury;
    expect(mendName(w, me, 'spain')).toBeNull();
    expect([me.gold, standingOf(me, 'spain'), crownOf(w, 'spain')!.treasury]).toEqual([1800, -5, crown + 200]);
    expect(mendProblem(w, me, 'france')).toBe('here');
    me.gold = 10;
    expect(mendName(w, me, 'spain')).toBe('gold');
    me.foes = ['spain'];
    expect(mendProblem(w, me, 'spain')).toBe('foe');
    me.x = 9e4;
    expect(mendProblem(w, me, 'spain')).toBe('port');
  });

  it('the guild takes it into its own purse', () => {
    const { w, me } = sea();
    me.repute = { points: { netherlands: -1 } };
    const purse = purseAt(w, GUILD)!.treasury;
    applyCommand(w, { type: 'mendName', shipId: 1, side: 'netherlands' });
    expect(purseAt(w, GUILD)!.treasury).toBe(purse + 80);
    expect(standingOf(me, 'netherlands')).toBe(0);
  });
});

describe('deeds at sea', () => {
  const step = (w: World, e: object): void => {
    w.events = [e as SimEvent];
    stepGoodName(w);
  };
  it('the Brotherhood likes a warship taken, a prize in its haven, a ransom', () => {
    const { w, me, ship } = sea();
    step(w, { type: 'captured', shipId: 2, byShipId: 1 });
    expect(standingOf(me, 'pirates')).toBe(1);
    ship(3).shipClass = 'fluyt';
    step(w, { type: 'captured', shipId: 3, byShipId: 1 });
    ship(4).nation = 'pirates';
    step(w, { type: 'captured', shipId: 4, byShipId: 1 });
    step(w, { type: 'captured', shipId: 2, byShipId: 3 }); // a bot
    expect(standingOf(me, 'pirates')).toBe(1);
    step(w, { type: 'prizeSold', shipId: 2, byShipId: 1, gold: 1, port: portOf('pirates') });
    step(w, { type: 'prizeSold', shipId: 2, byShipId: 1, gold: 1, port: portOf('spain') });
    step(w, { type: 'prizeSold', shipId: 2, byShipId: 1, gold: 1, port: portOf('pirates'), own: true });
    expect(standingOf(me, 'pirates')).toBe(2);
    step(w, { type: 'ransom', shipId: 1, targetId: 2, gold: 50, waves: 1 });
    expect(standingOf(me, 'pirates')).toBe(3);
    expect(ship(3).repute).toBeUndefined();
  });

  it('the guild likes a merchant taken back from pirates', () => {
    const { w, me, ship } = sea();
    Object.assign(ship(2), { shipClass: 'fluyt', nation: 'pirates', prizeOf: { captorId: 3, seconds: 0, valueGold: 1, team: 1, nation: 'netherlands' } });
    step(w, { type: 'captured', shipId: 2, byShipId: 1, retaken: true });
    expect(standingOf(me, 'netherlands')).toBe(1);
    expect(standingOf(me, 'pirates')).toBe(0);
  });
});

describe('the career', () => {
  it('an attack that a side hears of: -5 and an enemy; peace lifts the name to -2; another ship does not', () => {
    const { w, me, ship } = sea('spain', true);
    me.repute = { points: { spain: 1 } };
    w.events = [{ type: 'villageStormed', shipId: 1, ownerBefore: 'spain', men: 5, won: false } as unknown as SimEvent];
    stepCareer(w);
    expect(me.foes).toEqual(['spain']);
    expect(standingOf(me, 'spain')).toBe(-4);
    me.crew = 60;
    expect(takeShip(w, me, ship(2))).toBe(true);
    expect(standingOf(me, 'spain')).toBe(-4);
    expect(ship(2).repute).toBeUndefined();
    Object.assign(me, { foes: ['spain'], x: PORTS[portOf('spain')]!.x, y: PORTS[portOf('spain')]!.y });
    expect(governorDeal(w, me, 'pardon', 'spain')).toBeNull();
    expect(standingOf(me, 'spain')).toBe(-2);
  });

  it('a lost ship does not cost the name', () => {
    const { w, me } = sea('spain', true);
    me.repute = { points: { spain: 4 } };
    me.sunk = true;
    expect(newLife(w, me)).toBe(true);
    expect(standingOf(me, 'spain')).toBe(4);
  });

  it('a letter costs less for friends; no letter and no work for a bad name; the guild minds only cheats', () => {
    const { w, me, at } = sea('spain', true);
    expect([0, 3, 7].map((n) => letterPrice(named({ spain: n }), 'spain'))).toEqual([400, 300, 200]);
    me.repute = { points: { spain: -3, netherlands: -5 } };
    expect(governorProblem(w, me, at, 'letter', 'england', 2000)).toBe('name');
    expect(governorProblem(w, me, at, 'job', 'spain', 2000)).toBe('name');
    expect(governorProblem(w, me, at, 'job', 'netherlands', 2000)).not.toBe('name');
    me.repute = { points: { netherlands: -6 } };
    expect(governorProblem(w, me, at, 'job', 'netherlands', 2000)).toBe('name');
    brokeWord(w, me, 'spain', houseKey(at, 'spain'), false);
    expect(governorProblem(w, me, at, 'job', 'spain', 2000)).toBe('shut');
  });

  it('peace is dearer at a man who thinks him a cheat; the chief does not receive one', () => {
    expect(pardonPrice({}, 'spain', false, GOVERNOR, named({ spain: -6 }), 'spain').gold).toBe(GOVERNOR.pardonGold * 2);
    expect(pardonPrice({}, 'pirates', true, GOVERNOR, named({ netherlands: 7 }), 'netherlands')).toEqual({ gold: 225, fee: 75 });
    const { w, me, at } = sea('pirates', true);
    Object.assign(me, { foes: ['pirates'], repute: { points: { pirates: -5 } } });
    expect(governorProblem(w, me, at, 'pardon', 'pirates', 2000)).toBeNull();
    me.repute = { points: { pirates: -6 } };
    expect(governorProblem(w, me, at, 'pardon', 'pirates', 2000)).toBe('name');
  });
});

describe('the prize and the Crown', () => {
  it('the share goes by the port of the sale, only with a letter, and a haven tells nobody', () => {
    const p = (owner: string) => PORTS[portOf(owner)]!;
    expect(['england', 'france', 'spain', 'pirates'].map((o) => crownShare({ patron: 'england' }, p(o), 1000))).toEqual([100, 120, 150, 0]);
    expect(crownShare({}, p('spain'), 1000)).toBe(0);
  });

  it('it is paid to the nation of the letter, wherever the prize is sold', () => {
    for (const own of [false, true]) {
      const { w, me, at, ship } = sea('spain', true);
      w.career!.letter = { from: 'france', against: 'england', paid: 0, ships: 0 };
      me.patron = 'france';
      w.economy!.ports[at]!.treasury = 99999;
      const crown = crownOf(w, 'france')!.treasury;
      const full = prizeValue('brigantine');
      Object.assign(ship(2), { x: me.x, y: me.y, prizeOf: { captorId: 1, seconds: 0, valueGold: full, team: 1, nation: 'england', auction: PRIZE.auctionSeconds, auctionPort: at, ...(own ? { own } : {}) } });
      w.events = [];
      stepPrizes(w, 1 / 30);
      const net = full - Math.round(full * ECONOMY.saleDutyShare);
      const share = own ? 0 : Math.round(net * 0.15);
      expect(me.gold).toBe(2000 + net - share);
      expect(crownOf(w, 'france')!.treasury).toBe(crown + share);
      stepCareer(w);
      expect(w.career!.letter!.share).toBe(own ? undefined : share);
    }
  });

  it('the fences pay a hero of the Brotherhood more', () => {
    expect([fenceShareFor({}), fenceShareFor(named({ pirates: 7 }))]).toEqual([0.6, 0.75]);
    expect(standingKey(named({ pirates: 7 }), 'pirates')).toBe('hero');
  });
});
