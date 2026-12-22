import { describe, expect, it } from 'vitest';
import { PORTS } from './port';
import { createWorld } from './world';
import { COOLDOWN_SLOTS, RATE_PER_100M, SLOT_SECONDS, abandonContract, acceptContract, contractOf, jobKey, jobsDone, offersAt, payFor, slotOf, stepContracts } from './contracts';
import { newEconomy, purseAt } from './economy';
import type { World } from './types';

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
      expect(o.toPort).not.toBe(SPAIN);
      expect(PORTS[o.toPort]!.owner).toBe(PORTS[SPAIN]!.owner);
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
    const gold = s.gold ?? 0;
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
