// CR-3b: the hunt for a governor, the guard for the Dutch guild.
import { describe, expect, it, vi } from 'vitest';

vi.hoisted(() => {
  import.meta.env.VITE_SEA = 'caribbean'; // the real map: its ports have owners
});
import { addCaptain } from './captains';
import { startCareer, stepCareer } from './career';
import { abandonContract, contractOf, slotOf, stepContracts } from './contracts';
import { launchFleet } from './fleet';
import { governorDeal, governorProblem } from './governor';
import { JOBS, governorJob, inCare, payerPurse, pointOnWay } from './governorJobs';
import type { GovernorJob } from './governorJobs';
import { canBoard } from './boarding';
import { DAMAGE, SHIP_CLASSES } from './data';
import { PORTS } from './port';
import { Simulation } from './simulation';
import type { ShipState, World } from './types';
import { createWorld, ENEMY_CLASS_WEIGHTS } from './world';

function sea(): { w: World; me: ShipState; at: number; ship: (id: number | undefined) => ShipState; go: (i: number) => void } {
  const w = createWorld(5150, 26);
  addCaptain(w, 1, 'YOU', true);
  const me = w.ships[0]!;
  const at = PORTS.findIndex((q) => q.owner === 'england');
  const go = (i: number): void => void Object.assign(me, { x: PORTS[i]!.x, y: PORTS[i]!.y });
  go(at);
  launchFleet(w, { seed: 5150, side: 'free', navy: 'england', at: me, weights: ENEMY_CLASS_WEIGHTS });
  startCareer(w, me);
  new Simulation(w).update(0.05);
  go(at);
  w.events = [];
  return { w, me, at, ship: (id) => w.ships.find((s) => s.id === id)!, go };
}
const step = (w: World, ...events: World['events']): World['events'] => {
  w.events = events;
  stepContracts(w);
  return w.events;
};
/** Take the job of this host here, or on the next days. */
function take(s: ReturnType<typeof sea>, host: 'england' | 'netherlands'): GovernorJob {
  for (let day = 0; day < 40; day++) {
    s.go(s.at);
    const job = governorJob(s.w, s.me, s.at, host, PORTS, slotOf(s.w));
    if (job && governorDeal(s.w, s.me, 'job', host) === null) return job;
    s.w.tick += 720 * 30;
  }
  throw new Error('no job');
}

describe('the way of the merchant', () => {
  it('a point at a share of a bent way', () => {
    const way = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 300 }];
    expect(pointOnWay(way, 0)).toEqual({ x: 0, y: 0 });
    expect(pointOnWay(way, 0.5)).toEqual({ x: 100, y: 100 });
    expect(pointOnWay(way, 1)).toEqual({ x: 100, y: 300 });
  });
});

describe('the hunt for a governor', () => {
  it('the Crown holds back the pay; the deed is paid; one work a day in a house', () => {
    const s = sea();
    const crown = payerPurse(s.w, 'england')!;
    const had = crown.treasury;
    const job = take(s, 'england');
    expect(job.kind).toBe('warrant');
    expect(crown.treasury).toBe(had - job.pay);
    expect(governorProblem(s.w, s.me, s.at, 'job', 'england', 0)).toBe('busy');
    const gold = s.me.gold ?? 0;
    const prey = s.ship(job.targetId);
    prey.sunk = true;
    const events = step(s.w, { type: 'sunk', shipId: prey.id, byShipId: 1 } as World['events'][number]);
    expect(events.some((e) => e.type === 'contractDone' && e.kind === 'warrant' && e.gold === job.pay)).toBe(true);
    expect(s.me.gold).toBe(gold + job.pay);
    expect(governorProblem(s.w, s.me, s.at, 'job', 'england', 0)).toBe('none'); // tomorrow
  });
  it('somebody else sinks him: no pay, the gold goes back; more for a privateer', () => {
    const s = sea();
    const crown = payerPurse(s.w, 'england')!;
    const had = crown.treasury;
    const plain = governorJob(s.w, s.me, s.at, 'england', PORTS, slotOf(s.w));
    s.w.career!.letter = { from: 'england', against: 'spain', paid: 0, ships: 0 };
    const more = governorJob(s.w, s.me, s.at, 'england', PORTS, slotOf(s.w));
    if (plain && more) expect(more.pay).toBeGreaterThan(plain.pay);
    const job = take(s, 'england');
    s.ship(job.targetId).sunk = true;
    expect(step(s.w, { type: 'sunk', shipId: job.targetId!, byShipId: 9 } as World['events'][number]).some((e) => e.type === 'contractFailed' && e.reason === 'gone')).toBe(true);
    expect(crown.treasury).toBe(had);
  });
  it('word comes where he was seen, and only then the tip moves', () => {
    const s = sea();
    const job = take(s, 'england');
    const c = contractOf(s.w, 1)!;
    const prey = s.ship(job.targetId);
    prey.x += 500;
    step(s.w);
    expect(c.tipX).toBe(prey.x - 500);
    s.w.tick = c.acceptedTick + JOBS.warrant.newsMinutes * 60 * 30;
    expect(step(s.w).some((e) => e.type === 'jobNews' && e.what === 'tip')).toBe(true);
    expect(c.tipX).toBe(prey.x);
  });
  it('firing on the hunted pirate makes no enemies', () => {
    const s = sea();
    const job = take(s, 'england');
    for (let i = 0; i < 5; i++) {
      s.w.events = [{ type: 'hit', shipId: job.targetId!, byShipId: 1 } as World['events'][number]];
      stepCareer(s.w);
    }
    expect(s.me.foes).toBeUndefined();
  });
});

describe('the guard for the Dutch guild', () => {
  it('she lies in the port, bound for the goal; raiders lie far off on her way; the guild holds back the pay', () => {
    const s = sea();
    const guild = payerPurse(s.w, 'netherlands')!;
    const had = guild.treasury;
    const job = take(s, 'netherlands');
    const c = contractOf(s.w, 1)!;
    const ward = s.ship(c.wardId);
    expect(guild.treasury).toBe(had - job.pay);
    expect(Math.hypot(ward.x - s.me.x, ward.y - s.me.y)).toBeLessThanOrEqual(DAMAGE.port.safeRange);
    expect(ward.consign).toMatchObject({ to: job.toPort, guild: true });
    expect(c.guards!.length).toBeGreaterThan(0);
    for (const id of c.guards!) {
      expect(s.ship(id).nation).toBe('pirates');
      expect(Math.hypot(s.ship(id).x - s.me.x, s.ship(id).y - s.me.y)).toBeGreaterThan(900);
    }
  });
  it('paid when she is in port and he is near; not when he is away', () => {
    for (const near of [true, false]) {
      const s = sea();
      const job = take(s, 'netherlands');
      const ward = s.ship(job.wardId);
      const gold = s.me.gold ?? 0;
      Object.assign(ward, { x: PORTS[job.toPort]!.x + 100, y: PORTS[job.toPort]!.y });
      if (near) Object.assign(s.me, { x: ward.x + 400, y: ward.y });
      const events = step(s.w);
      expect(events.some((e) => e.type === (near ? 'contractDone' : 'contractFailed'))).toBe(true);
      expect(s.me.gold ?? 0).toBe(gold + (near ? job.pay : 0));
      expect(s.w.bots.find((b) => b.shipId === ward.id)!.ward).toBeUndefined();
    }
  });
  it('she waits when he falls behind, cries when he is far, and sails on without him in the end', () => {
    const s = sea();
    const job = take(s, 'netherlands');
    const ward = s.ship(job.wardId);
    const bot = s.w.bots.find((b) => b.shipId === ward.id)!;
    Object.assign(ward, { x: 0, y: -900 });
    Object.assign(s.me, { x: JOBS.guard.waitM + 50, y: -900 });
    step(s.w);
    expect(bot.hold?.on).toBe(true);
    s.me.x = JOBS.guard.lostM + 50;
    expect(step(s.w).some((e) => e.type === 'jobNews' && e.what === 'far')).toBe(true);
    let end: World['events'] = [];
    for (let i = 0; i <= JOBS.guard.lostSeconds * 30 && contractOf(s.w, 1); i++) end = step(s.w);
    expect(end.some((e) => e.type === 'contractFailed' && e.reason === 'held')).toBe(true);
    expect(bot.hold).toBeUndefined();
  });
  it('the raider comes out when she is near; when he is beaten he counts no more; her loss ends the job', () => {
    const s = sea();
    const job = take(s, 'netherlands');
    const c = contractOf(s.w, 1)!;
    const raider = c.guards![0]!;
    const rb = s.w.bots.find((b) => b.shipId === raider)!;
    expect(rb.beat).toBeDefined();
    const ward = s.ship(job.wardId);
    Object.assign(ward, { x: s.ship(raider).x + 600, y: s.ship(raider).y });
    Object.assign(s.me, { x: ward.x, y: ward.y + 200 });
    s.w.tick = Math.ceil(s.w.tick / 30) * 30;
    expect(step(s.w).some((e) => e.type === 'jobNews' && e.what === 'raider' && e.otherId === raider)).toBe(true);
    expect(rb.beat).toBeUndefined();
    expect(rb.tradeTo).toEqual({ x: ward.x, y: ward.y });
    step(s.w, { type: 'sunk', shipId: raider, byShipId: 1 } as World['events'][number]);
    expect(c.guards).not.toContain(raider);
    expect(step(s.w, { type: 'captured', shipId: ward.id, byShipId: 9 } as World['events'][number]).some((e) => e.type === 'contractFailed' && e.reason === 'gone')).toBe(true);
  });
  it('she leaves the enemy to her guardian while he is at hand', () => {
    const s = sea();
    const ward = s.ship(take(s, 'netherlands').wardId);
    const bot = s.w.bots.find((b) => b.shipId === ward.id)!;
    expect(inCare(s.w, bot, ward)).toBe(true);
    // ... and no pirate grapples her, until he is far or she strikes
    const pirate = s.w.ships.find((q) => q.nation === 'pirates' && !SHIP_CLASSES[q.shipClass]!.trader)!;
    for (const [q, dx] of [[s.me, 100], [ward, 0], [pirate, 12]] as const) Object.assign(q, { x: 9000 + dx, y: -200, speed: 0, headingRad: Math.PI / 2, aground: false });
    delete pirate.boardCooldown;
    expect(canBoard(s.w, pirate, ward)).toBe(false);
    ward.struck = { byShipId: pirate.id, seconds: 0, aloneSeconds: 0 };
    expect(canBoard(s.w, pirate, ward)).toBe(true);
    delete ward.struck;
    s.me.x = 9000 + JOBS.guard.waitM + 100;
    expect(canBoard(s.w, pirate, ward)).toBe(true);
    s.me.x = ward.x + JOBS.guard.waitM + 10;
    expect(inCare(s.w, bot, ward)).toBe(false);
    expect(inCare(s.w, {}, ward)).toBe(false);
  });
  it('given up: the gold goes back and she is free', () => {
    const s = sea();
    const guild = payerPurse(s.w, 'netherlands')!;
    const had = guild.treasury;
    const job = take(s, 'netherlands');
    abandonContract(s.w, 1);
    expect(guild.treasury).toBe(had);
    expect(s.w.bots.find((b) => b.shipId === job.wardId)!.ward).toBeUndefined();
  });
});
