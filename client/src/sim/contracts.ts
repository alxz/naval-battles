// LS-6 (D110, D20): the quest board of a port. Three offers a port, new ones every 10 game minutes, drawn from the slot number (no state of
// their own: the same slot gives the same offers). A contract is a carry job from the port you lie in to another port of the same owner:
// valuables, a spy, or a VIP (14 minutes). Pay comes from the treasury of the port that gave the job, when you land the load; a poor port
// offers less. One contract a ship. Pure sim: no Phaser, seeded (the slot, the port), no Math.random.
import { isOffenderOf, safePortIndex } from './law';
import { purseAt } from './economy';
import { PORTS } from './port';
import type { Port } from './port';
import type { Contract, ContractKind, ContractOffer, ShipState, World } from './types';

export const OFFERS_PER_PORT = 3;
export const SLOT_SECONDS = 720; // QB-1: new offers every game day (12 minutes, the length of a day, D42)
/** QB-1: a job that was done is off the board for this many slots, then it may come back with another pay. */
export const COOLDOWN_SLOTS = 3;
/** A VIP gives you the way at this mean speed (m/s, upwind legs included) plus a quarter, at least 10 minutes. */
export const VIP_MEAN_MPS = 5;
export function vipMinutes(from: Port, to: Port): number {
  return Math.max(10, Math.ceil((Math.hypot(from.x - to.x, from.y - to.y) / VIP_MEAN_MPS) * 1.25 / 60));
}
/** Gold a hundred metres of the way is worth, by kind. */
export const RATE_PER_100M: Record<ContractKind, number> = { valuables: 9, spy: 11, vip: 14 };
export const MIN_PAY = 80;
/** A port offers a job only if its treasury covers this many times the pay. */
export const TREASURY_COVER = 1.2;

/** QB-1: the key of a job (the same port, kind and goal are "the same job"). */
export function jobKey(from: number, kind: ContractKind, to: number): string {
  return `${from}:${kind}:${to}`;
}

/** QB-1: the jobs a ship has done so far. */
export function jobsDone(world: World, shipId: number): number {
  return world.jobBook?.done[shipId] ?? 0;
}

const KINDS: readonly ContractKind[] = ['valuables', 'spy', 'vip'];

function hash(a: number, b: number): number {
  let h = (Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x7f4a7c15, 0xc2b2ae35)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0;
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0;
  return (h ^ (h >>> 15)) >>> 0;
}

export function slotOf(world: World): number {
  return Math.floor(world.tick / 30 / SLOT_SECONDS);
}

/** The gold of a job between two ports. */
export function payFor(kind: ContractKind, from: Port, to: Port): number {
  const metres = Math.hypot(from.x - to.x, from.y - to.y);
  return Math.max(MIN_PAY, Math.round((metres / 100) * RATE_PER_100M[kind] / 10) * 10);
}

/** The offers of port `index` in the current slot. Ports with no sister port of the same owner, or too poor, offer fewer. */
export function offersAt(world: World, index: number, ports: readonly Port[] = PORTS): ContractOffer[] {
  const from = ports[index];
  if (!from) return [];
  const sisters = ports.map((p, i) => ({ p, i })).filter(({ p, i }) => i !== index && p.owner === from.owner && !!p.haven === !!from.haven);
  if (sisters.length === 0) return [];
  const slot = slotOf(world);
  const money = purseAt(world, index);
  const out: ContractOffer[] = [];
  const seen = new Set<string>();
  for (let k = 0; k < OFFERS_PER_PORT; k++) {
    const h = hash(index * 131 + k, slot);
    const kind = KINDS[h % KINDS.length]!;
    const to = sisters[Math.floor(h / 7) % sisters.length]!;
    if (seen.has(`${kind}:${to.i}`)) continue; // no two the same
    seen.add(`${kind}:${to.i}`);
    const taken = world.jobBook?.taken[jobKey(index, kind, to.i)];
    if (taken !== undefined && slot - taken < COOLDOWN_SLOTS) continue; // QB-1: done lately: off the board for a while
    // QB-1: the conditions change from day to day: the pay is 85..125 % of the road's worth
    const pay = Math.max(MIN_PAY, Math.round((payFor(kind, from, to.p) * (0.85 + ((h >>> 9) % 41) / 100)) / 10) * 10);
    if (money && money.treasury < pay * TREASURY_COVER) continue; // a poor port offers less
    out.push({ index: k, kind, toPort: to.i, toName: to.p.name, pay, ...(kind === 'vip' ? { limitMin: vipMinutes(from, to.p) } : {}) });
  }
  return out;
}

export function contractOf(world: World, shipId: number): Contract | undefined {
  return world.contracts?.find((c) => c.shipId === shipId);
}

/** Take offer `offerIndex` of the port you lie in. Returns the reason it was refused, or null. */
export function acceptContract(world: World, ship: ShipState, offerIndex: number, ports: readonly Port[] = PORTS): string | null {
  if (ship.sunk) return 'sunk';
  if (contractOf(world, ship.id)) return 'busy';
  const at = safePortIndex(ship.x, ship.y, ports);
  if (at < 0) return 'not in port';
  if (isOffenderOf(ship, at)) return 'offender';
  const offer = offersAt(world, at, ports).find((o) => o.index === offerIndex);
  if (!offer) return 'gone';
  const purse = purseAt(world, at);
  if (purse && purse.treasury < offer.pay) return 'poor'; // QB-1: the pay is held back, the port must have it
  if (purse) purse.treasury -= offer.pay; // ... (escrow)
  const c: Contract = { shipId: ship.id, kind: offer.kind, fromPort: at, toPort: offer.toPort, pay: offer.pay, acceptedTick: world.tick, ...(purse ? { escrow: true } : {}), ...(offer.limitMin ? { deadlineTick: world.tick + offer.limitMin * 60 * 30 } : {}) };
  (world.contracts ??= []).push(c);
  world.events.push({ type: 'contractAccepted', shipId: ship.id, kind: c.kind, fromPort: c.fromPort, toPort: c.toPort, pay: c.pay });
  return null;
}

export function abandonContract(world: World, shipId: number): void {
  const c = contractOf(world, shipId);
  if (!c) return;
  world.contracts = world.contracts!.filter((x) => x !== c);
  refund(world, c);
  world.events.push({ type: 'contractFailed', shipId, kind: c.kind, reason: 'abandoned' });
}

/** QB-1: a lost job gives the held-back pay back to the port that offered it. */
function refund(world: World, c: Contract): void {
  if (!c.escrow) return;
  const purse = purseAt(world, c.fromPort);
  if (purse) purse.treasury += c.pay;
}

/** Every step: land the load (pay), lose it with the ship, lose a VIP who waited too long. */
export function stepContracts(world: World, ports: readonly Port[] = PORTS): void {
  const list = world.contracts;
  if (!list || list.length === 0) return;
  const keep: Contract[] = [];
  for (const c of list) {
    const ship = world.ships.find((s) => s.id === c.shipId);
    if (!ship || ship.sunk) {
      refund(world, c);
      world.events.push({ type: 'contractFailed', shipId: c.shipId, kind: c.kind, reason: 'lost' });
      continue;
    }
    if (c.deadlineTick !== undefined && world.tick > c.deadlineTick) {
      refund(world, c);
      world.events.push({ type: 'contractFailed', shipId: c.shipId, kind: c.kind, reason: 'late' });
      continue;
    }
    const at = safePortIndex(ship.x, ship.y, ports);
    if (at === c.toPort && !isOffenderOf(ship, at)) {
      // QB-1: the pay was held back when the job was taken: you get all of it (an old contract without the escrow is paid from what the port has)
      const purse = purseAt(world, c.fromPort);
      const paid = c.escrow ? c.pay : Math.max(0, Math.min(c.pay, purse ? purse.treasury : c.pay));
      if (purse && !c.escrow) purse.treasury -= paid;
      ship.gold = (ship.gold ?? 0) + paid;
      const book = (world.jobBook ??= { done: {}, taken: {} });
      book.done[c.shipId] = (book.done[c.shipId] ?? 0) + 1;
      book.taken[jobKey(c.fromPort, c.kind, c.toPort)] = slotOf(world);
      world.events.push({ type: 'contractDone', shipId: c.shipId, kind: c.kind, toPort: c.toPort, gold: paid, jobs: book.done[c.shipId] });
      continue;
    }
    keep.push(c);
  }
  world.contracts = keep;
}
