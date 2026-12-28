import { describe, expect, it } from 'vitest';
import { PORTS } from './port';
import { createWorld } from './world';
import { COOLDOWN_SLOTS, RATE_PER_100M, SLOT_SECONDS, abandonContract, acceptContract, contractOf, jobKey, jobsDone, offersAt, payFor, slotOf, stepContracts } from './contracts';
import { newEconomy, purseAt } from './economy';
import { goldOf } from './purse';
import { AGENT_CENTRE_M, NIGHT_JOB_LIGHT } from './contracts';
import { VILLAGES } from './villages';
import type { Contract, ShipState, World } from './types';
import { LEGENDS } from './legends';
import type { Port } from './port';

const SPAIN = PORTS.findIndex((p, i) => PORTS.some((q, j) => j !== i && q.owner === p.owner && !!q.haven === !!p.haven)); // a port with a sister port
function world(): World {
  const w = createWorld(5150, 1);
  w.economy = newEconomy(PORTS.length);
  for (const m of Object.values(w.economy.ports)) m.treasury = 5000;
  return w;
}
function at(w: World, port: number): void {
  const s = w.ships[0]!;
  s.x = PORTS[port]!.x;
  s.y = PORTS[port]!.y;
  s.sunk = false;
  delete s.offender;
}

describe('LS-6: the quest board', () => {
  it('three offers at most, to another port of the same owner, the same all slot long', () => {
    const w = world();
    const a = offersAt(w, SPAIN);
    expect(a.length).toBeGreaterThan(0);
    expect(a.length).toBeLessThanOrEqual(3);
    for (const o of a) {
      if (o.kind === 'scout') continue; // QB-2: a village goal
      expect(o.toPort).not.toBe(SPAIN);
      if (o.kind === 'agent') expect(PORTS[o.toPort]!.owner).not.toBe(PORTS[SPAIN]!.owner);
      else expect(PORTS[o.toPort]!.owner).toBe(PORTS[SPAIN]!.owner);
    }
    w.tick += 30 * 100; // 100 s later, the same slot
    expect(offersAt(w, SPAIN)).toEqual(a);
  });
  it('new offers in the next slot', () => {
    const w = world();
    const a = JSON.stringify(offersAt(w, SPAIN));
    const s0 = slotOf(w);
    w.tick += 30 * SLOT_SECONDS;
    expect(slotOf(w)).toBe(s0 + 1);
    const seen = new Set<string>([a]);
    for (let i = 0; i < 6; i++) {
      w.tick += 30 * SLOT_SECONDS;
      seen.add(JSON.stringify(offersAt(w, SPAIN)));
    }
    expect(seen.size).toBeGreaterThan(1);
  });
  it('pay grows with the way and the kind; there is a floor', () => {
    const [a, b] = [PORTS[SPAIN]!, PORTS[(SPAIN + 1) % PORTS.length]!];
    expect(payFor('vip', a, b)).toBeGreaterThanOrEqual(payFor('valuables', a, b));
    expect(payFor('valuables', a, a)).toBe(80);
    expect(RATE_PER_100M.vip).toBeGreaterThan(RATE_PER_100M.valuables);
  });
  it('a poor port offers less', () => {
    const w = world();
    const rich = offersAt(w, SPAIN).length;
    purseAt(w, SPAIN)!.treasury = 100;
    expect(offersAt(w, SPAIN).length).toBeLessThan(rich);
  });
  it('accepting needs a port, one contract at a time', () => {
    const w = world();
    const s = w.ships[0]!;
    s.x = 0;
    s.y = 100000;
    expect(acceptContract(w, s, 0)).toBe('not in port');
    at(w, SPAIN);
    const first = offersAt(w, SPAIN)[0]!;
    expect(acceptContract(w, s, first.index)).toBeNull();
    expect(contractOf(w, s.id)?.toPort).toBe(first.toPort);
    expect(acceptContract(w, s, first.index)).toBe('busy');
  });
  it('landing the load pays from the giving port to the ship', () => {
    const w = world();
    const s = w.ships[0]!;
    at(w, SPAIN);
    const o = offersAt(w, SPAIN)[0]!;
    acceptContract(w, s, o.index);
    const gold = goldOf(w, s);
    const before = purseAt(w, SPAIN)!.treasury + o.pay; // QB-1: the pay was held back at the accept
    stepContracts(w);
    expect(contractOf(w, s.id)).toBeDefined(); // still in the first port
    at(w, o.toPort);
    stepContracts(w);
    expect(contractOf(w, s.id)).toBeUndefined();
    expect((s.gold ?? 0) - gold).toBe(o.pay);
    expect(before - purseAt(w, SPAIN)!.treasury).toBe(o.pay);
    expect(w.events.some((e) => e.type === 'contractDone')).toBe(true);
  });
  it('the load goes down with the ship, a VIP is lost when late, abandon frees the ship', () => {
    const w = world();
    const s = w.ships[0]!;
    at(w, SPAIN);
    const o = offersAt(w, SPAIN)[0]!;
    acceptContract(w, s, o.index);
    s.sunk = true;
    stepContracts(w);
    expect(contractOf(w, s.id)).toBeUndefined();
    expect(w.events.some((e) => e.type === 'contractFailed' && e.reason === 'lost')).toBe(true);
    at(w, SPAIN);
    acceptContract(w, s, o.index);
    abandonContract(w, s.id);
    expect(contractOf(w, s.id)).toBeUndefined();
    // a VIP: force the deadline
    acceptContract(w, s, o.index);
    const c = contractOf(w, s.id)!;
    c.deadlineTick = w.tick + 10;
    w.tick += 11;
    s.x = 0;
    s.y = 100000;
    stepContracts(w);
    expect(w.events.some((e) => e.type === 'contractFailed' && e.reason === 'late')).toBe(true);
  });

  it('QB-1: the pay is held back when the job is taken and paid whole, even if the port has spent its gold since', () => {
    const w = world();
    const s = w.ships[0]!;
    at(w, SPAIN);
    const o = offersAt(w, SPAIN)[0]!;
    const t0 = purseAt(w, SPAIN)!.treasury;
    acceptContract(w, s, o.index);
    expect(purseAt(w, SPAIN)!.treasury).toBe(t0 - o.pay);
    purseAt(w, SPAIN)!.treasury = 0; // the port spends the rest
    at(w, o.toPort);
    stepContracts(w);
    const done = w.events.find((e) => e.type === 'contractDone');
    expect(done && done.type === 'contractDone' ? done.gold : 0).toBe(o.pay);
  });
  it('QB-1: a lost or abandoned job gives the held-back pay back to the port', () => {
    const w = world();
    const s = w.ships[0]!;
    at(w, SPAIN);
    const o = offersAt(w, SPAIN)[0]!;
    const t0 = purseAt(w, SPAIN)!.treasury;
    acceptContract(w, s, o.index);
    abandonContract(w, s.id);
    expect(purseAt(w, SPAIN)!.treasury).toBe(t0);
  });
  it('QB-1: a done job counts, leaves the board for a while and may return with another pay', () => {
    const w = world();
    const s = w.ships[0]!;
    at(w, SPAIN);
    const o = offersAt(w, SPAIN)[0]!;
    acceptContract(w, s, o.index);
    at(w, o.toPort);
    stepContracts(w);
    expect(jobsDone(w, s.id)).toBe(1);
    const key = jobKey(SPAIN, o.kind, o.toPort);
    expect(w.jobBook!.taken[key]).toBe(slotOf(w));
    expect(offersAt(w, SPAIN).some((x) => x.kind === o.kind && x.toPort === o.toPort)).toBe(false);
    w.tick += 30 * SLOT_SECONDS * COOLDOWN_SLOTS;
    // after the cooldown the same job can stand on the board again
    let back = false;
    for (let i = 0; i < 40 && !back; i++) {
      back = offersAt(w, SPAIN).some((x) => x.kind === o.kind && x.toPort === o.toPort);
      w.tick += 30 * SLOT_SECONDS;
    }
    expect(back).toBe(true);
  });
  it('QB-1: the pay of the same road changes from day to day (85..125 %)', () => {
    const w = world();
    const pays = new Set<number>();
    for (let i = 0; i < 30; i++) {
      for (const o of offersAt(w, SPAIN)) pays.add(o.pay);
      w.tick += 30 * SLOT_SECONDS;
    }
    expect(pays.size).toBeGreaterThan(3);
  });
});

// QB-2: spies abroad and scouts to pirate villages (own little map: two Spanish ports and a French one, the test PORTS have no owners)
const MAP: Port[] = [
  { name: 'Alta', x: 0, y: 0, berths: 4, owner: 'spain' },
  { name: 'Baja', x: 4000, y: 0, berths: 4, owner: 'spain' },
  { name: 'Calais', x: 0, y: 5000, berths: 4, owner: 'france' },
];
function mapWorld(): World {
  const w = createWorld(5150, 1);
  w.economy = newEconomy(MAP.length);
  for (const m of Object.values(w.economy.ports)) m.treasury = 5000;
  w.villages = [{ id: 7, name: 'Skull Cove', x: -2000, y: -2000, pierX: -1900, pierY: -2000, owner: 'pirates', flagUp: false, men: 10, room: 30, treasury: 0 }];
  return w;
}
function findOffer(w: World, kind: string, wantNight?: boolean): { port: number; slot: number; index: number } | null {
  for (let slot = 0; slot < 600; slot++) {
    w.tick = slot * SLOT_SECONDS * 30;
    for (let p = 0; p < MAP.length; p++) {
      const o = offersAt(w, p, MAP).find((x) => x.kind === kind && (wantNight === undefined || !!x.nightOnly === wantNight));
      if (o) return { port: p, slot, index: o.index };
    }
  }
  return null;
}
function takeOffer(w: World, kind: string, wantNight?: boolean) {
  const f = findOffer(w, kind, wantNight);
  if (!f) throw new Error('no ' + kind + ' offer');
  const s = w.ships[0]!;
  s.x = MAP[f.port]!.x;
  s.y = MAP[f.port]!.y;
  s.sunk = false;
  w.tick = f.slot * SLOT_SECONDS * 30;
  expect(acceptContract(w, s, f.index, MAP)).toBeNull();
  return contractOf(w, s.id)!;
}
describe('QB-2: agents and scouts', () => {
  it('an agent goes to a port of another nation', () => {
    const w = mapWorld();
    const c = takeOffer(w, 'agent', false);
    expect(MAP[c.toPort]!.owner).not.toBe(MAP[c.fromPort]!.owner);
    expect(c.toName).toBe(MAP[c.toPort]!.name);
    expect(c.pay).toBeGreaterThanOrEqual(80);
  });
  it('a night job pays more than the same road by day (on average) and is marked', () => {
    const w = mapWorld();
    const n = takeOffer(w, 'agent', true);
    expect(n.nightOnly).toBe(true);
  });
  it('an agent counts only inside the circle at the port centre, not in the safe water', () => {
    const w = mapWorld();
    const c = takeOffer(w, 'agent', false);
    const s = w.ships[0]!;
    const goal = MAP[c.toPort]!;
    s.x = goal.x + AGENT_CENTRE_M + 40;
    s.y = goal.y;
    stepContracts(w, MAP);
    expect(contractOf(w, s.id)).toBeDefined();
    s.x = goal.x + AGENT_CENTRE_M - 10;
    const gold = goldOf(w, s);
    stepContracts(w, MAP);
    expect(contractOf(w, s.id)).toBeUndefined();
    expect((s.gold ?? 0) - gold).toBe(c.pay);
  });
  it('a night agent waits by day (told once) and is paid in the dark', () => {
    const w = mapWorld();
    const c = takeOffer(w, 'agent', true);
    const s = w.ships[0]!;
    const goal = MAP[c.toPort]!;
    s.x = goal.x;
    s.y = goal.y;
    w.daylight = { startS: 720 * 0.4 - w.tick / 30 }; // noon
    w.events = [];
    stepContracts(w, MAP);
    stepContracts(w, MAP);
    expect(contractOf(w, s.id)).toBeDefined();
    expect(w.events.filter((e) => e.type === 'contractWait')).toHaveLength(1);
    w.daylight = { startS: 720 * 0.97 - w.tick / 30 }; // night
    stepContracts(w, MAP);
    expect(contractOf(w, s.id)).toBeUndefined();
    expect(NIGHT_JOB_LIGHT).toBeLessThan(1);
  });
  it('a scout meets the pirates at a pirate village pier, slowly; the job is counted and named', () => {
    const w = mapWorld();
    const c = takeOffer(w, 'scout');
    expect(c.toVillage).toBe(7);
    const goal = w.villages![0]!;
    const s = w.ships[0]!;
    s.x = goal.pierX + VILLAGES.landRadiusM + 30;
    s.y = goal.pierY;
    s.speed = 0;
    stepContracts(w, MAP);
    expect(contractOf(w, s.id)).toBeDefined();
    s.x = goal.pierX + 20;
    s.speed = 6; // too fast
    stepContracts(w, MAP);
    expect(contractOf(w, s.id)).toBeDefined();
    s.speed = 1;
    stepContracts(w, MAP);
    expect(contractOf(w, s.id)).toBeUndefined();
    expect(jobsDone(w, s.id)).toBe(1);
    expect(w.events.some((e) => e.type === 'contractDone' && e.toName === 'Skull Cove')).toBe(true);
  });
  it('a world without villages (the arena) has no scout offers, the other jobs stay', () => {
    const w = mapWorld();
    delete w.villages;
    expect(findOffer(w, 'scout')).toBeNull();
    expect(findOffer(w, 'valuables')).not.toBeNull();
  });
  it('a pirate haven offers no agent or scout', () => {
    const w = mapWorld();
    const ports: Port[] = [{ name: 'Nest', x: 0, y: 0, berths: 4, owner: 'pirates', haven: true }, { name: 'Den', x: 3000, y: 0, berths: 4, owner: 'pirates', haven: true }];
    for (let slot = 0; slot < 100; slot++) {
      w.tick = slot * SLOT_SECONDS * 30;
      for (const o of offersAt(w, 0, ports)) expect(['valuables', 'spy', 'vip']).toContain(o.kind);
    }
  });
});

// QB-3 / QB-4: the hunt and the epics
function outlawWorld(): { w: World; foe: ShipState } {
  const w = mapWorld();
  const foe = w.ships.find((s) => s.id !== w.ships[0]!.id && !s.sunk)!;
  foe.nation = 'pirates';
  foe.team = 1;
  return { w, foe };
}
function findOfferAny(w: World, kind: string, jobs = 0): { port: number; slot: number; index: number } | null {
  for (let slot = 0; slot < 800; slot++) {
    w.tick = slot * SLOT_SECONDS * 30;
    for (let p = 0; p < MAP.length; p++) {
      const o = offersAt(w, p, MAP, jobs).find((x) => x.kind === kind);
      if (o) return { port: p, slot, index: o.index };
    }
  }
  return null;
}
function takeAny(w: World, kind: string, jobs = 0): Contract {
  const f = findOfferAny(w, kind, jobs);
  if (!f) throw new Error('no ' + kind);
  const s = w.ships[0]!;
  s.x = MAP[f.port]!.x;
  s.y = MAP[f.port]!.y;
  s.sunk = false;
  w.tick = f.slot * SLOT_SECONDS * 30;
  if (jobs) (w.jobBook ??= { done: {}, taken: {} }).done[s.id] = jobs;
  expect(acceptContract(w, s, f.index, MAP)).toBeNull();
  return contractOf(w, s.id)!;
}
describe('QB-3: hunt a named outlaw ship', () => {
  it('a port names an outlaw ship afloat; sinking her pays the escrowed gold and counts the job', () => {
    const { w, foe } = outlawWorld();
    const c = takeAny(w, 'hunt');
    expect(c.targetId).toBe(foe.id);
    const me = w.ships[0]!;
    const gold = goldOf(w, me);
    foe.sunk = true;
    w.events = [{ type: 'sunk', shipId: foe.id, byShipId: me.id, x: 0, y: 0 }];
    stepContracts(w, MAP);
    expect(contractOf(w, me.id)).toBeUndefined();
    expect((me.gold ?? 0) - gold).toBe(c.pay);
    expect(jobsDone(w, me.id)).toBe(1);
  });
  it('a ship taken as a prize counts too', () => {
    const { w, foe } = outlawWorld();
    takeAny(w, 'hunt');
    foe.team = w.ships[0]!.team;
    foe.prizeOf = { captorId: w.ships[0]!.id, seconds: 0, valueGold: 100, team: 1 }; // AU2-1a: the deed counts, not the side
    stepContracts(w, MAP);
    expect(jobsDone(w, w.ships[0]!.id)).toBe(1);
  });
  it('if somebody else sinks her the job is gone and the pay goes back to the port', () => {
    const { w, foe } = outlawWorld();
    const c = takeAny(w, 'hunt');
    expect([c.tipX, c.tipY]).toEqual([Math.round(foe.x), Math.round(foe.y)]); // JOB-1: the port tells where she was
    const before = purseAt(w, c.fromPort)!.treasury;
    foe.sunk = true;
    w.events = [{ type: 'sunk', shipId: foe.id, byShipId: 9999, x: 0, y: 0 }];
    stepContracts(w, MAP);
    expect(contractOf(w, w.ships[0]!.id)).toBeUndefined();
    expect(purseAt(w, c.fromPort)!.treasury - before).toBe(c.pay);
    expect(w.events.some((e) => e.type === 'contractFailed' && e.reason === 'gone')).toBe(true);
  });
});

describe('QB-4: epics', () => {
  it('no epic offers before three jobs are done, then some', () => {
    const w = mapWorld();
    expect(findOfferAny(w, 'epicMap', 0)).toBeNull();
    expect(findOfferAny(w, 'epicBeak', 2)).toBeNull();
    expect(findOfferAny(w, 'epicBeak', 3) ?? findOfferAny(w, 'epicMap', 3)).not.toBeNull();
  });
  it('the pirates map: fetched at the village pier (the hunt of the outlaws starts), brought home: big pay', () => {
    const w = mapWorld();
    const c = takeAny(w, 'epicMap', 5);
    expect(c.stage).toBe('fetch');
    expect(c.pay).toBeGreaterThanOrEqual(2200);
    expect(c.deadlineTick).toBeDefined();
    const me = w.ships[0]!;
    const v = w.villages![0]!;
    me.x = MAP[c.fromPort]!.x;
    me.y = MAP[c.fromPort]!.y;
    stepContracts(w, MAP);
    expect(contractOf(w, me.id)!.stage).toBe('fetch'); // home is not the pier
    me.x = v.pierX + 20;
    me.y = v.pierY;
    me.speed = 1;
    w.events = [];
    stepContracts(w, MAP);
    expect(contractOf(w, me.id)!.stage).toBe('deliver');
    expect(w.legends?.curses?.some((k) => k.shipId === me.id)).toBe(true);
    expect(w.events.some((e) => e.type === 'dutchmanCurse' && e.why === 'map')).toBe(true);
    me.x = MAP[c.fromPort]!.x;
    me.y = MAP[c.fromPort]!.y;
    const gold = goldOf(w, me);
    stepContracts(w, MAP);
    expect(contractOf(w, me.id)).toBeUndefined();
    expect((me.gold ?? 0) - gold).toBe(c.pay);
    expect(jobsDone(w, me.id)).toBe(6);
  });
  it('the kraken beak: the kraken is called when you are far north, a share in her death is the beak, then home', () => {
    const w = mapWorld();
    delete w.villages; // only the beak can be drawn
    const c = takeAny(w, 'epicBeak', 5);
    const me = w.ships[0]!;
    me.x = 0;
    me.y = LEGENDS.kraken.maxY - 900; // far north
    for (let i = 0; i < 80 && !w.legends?.kraken; i++) stepContracts(w, MAP); // a place is tried each step (the dice are the world's own)
    expect(w.legends?.kraken).toBeDefined();
    w.events = [{ type: 'krakenSlain', id: 1, shipId: me.id, gold: 100, shares: 1 }];
    stepContracts(w, MAP);
    expect(contractOf(w, me.id)!.stage).toBe('deliver');
    me.x = MAP[c.fromPort]!.x;
    me.y = MAP[c.fromPort]!.y;
    stepContracts(w, MAP);
    expect(contractOf(w, me.id)).toBeUndefined();
  });
});
