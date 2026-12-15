// UI 5 (your wish 10 Dec): a caravan that reaches its port pays its members, the escorts that fought for it most. Pure rules.
// A voyage ends when the leader is within `portM` of the port that is her stop; for `arriveWindowS` seconds every member that is in
// the port too (before the leader came, or after her) is paid once. Per ship the world keeps `convoyStats`: caravans joined, brought
// home, of them fought for, and the gold.
import type { BotState, ConvoyStat, ShipState, World } from './types';
import { CONVOY, type ConvoyParams } from './convoy';
import { SHIP_CLASSES } from './data';
import { purseAt } from './economy';
import { STEP_SECONDS } from './step';

export function statOf(world: World, shipId: number): ConvoyStat {
  const all = (world.convoyStats ??= {});
  return (all[shipId] ??= { joined: 0, done: 0, defended: 0, gold: 0 });
}

const botOf = (world: World, id: number): BotState | undefined => world.bots.find((b) => b.shipId === id);

/** Count the caravans every ship has joined (called after the caravans are numbered). */
export function noteJoins(world: World): void {
  for (const b of world.bots) {
    if (b.caravanNo === undefined) continue;
    const st = statOf(world, b.shipId);
    if (st.lastNo === b.caravanNo) continue;
    st.lastNo = b.caravanNo;
    st.joined++;
    st.fought = false;
  }
}

/** Every step: an escort that hits an enemy, or sinks / takes one, has fought for its caravan on this voyage. */
export function noteFights(world: World): void {
  for (const e of world.events) {
    if (e.type !== 'hit' && e.type !== 'sunk' && e.type !== 'captured') continue;
    if (e.byShipId < 0) continue;
    const b = botOf(world, e.byShipId);
    if (!b || b.escortOf === undefined) continue;
    const victim = world.ships.find((s) => s.id === e.shipId);
    const me = world.ships.find((s) => s.id === e.byShipId);
    if (!victim || !me || victim.team === me.team) continue;
    const vb = botOf(world, victim.id);
    if (vb && (vb.escortOf === b.escortOf || vb.caravanOf === b.escortOf)) continue; // never a member of its own caravan
    statOf(world, e.byShipId).fought = true;
  }
}

/** The leader has reached her port: open the pay window for the members. */
export function openVoyage(world: World, port: { x: number; y: number; name: string }, leader: ShipState, followers: ShipState[], guards: ShipState[], p: ConvoyParams = CONVOY, payer?: number): void {
  const traders = [leader, ...followers];
  (world.convoyDue ??= []).push({
    port: port.name,
    x: port.x,
    y: port.y,
    untilTick: world.tick + Math.round(p.arriveWindowS / STEP_SECONDS),
    traders: traders.length,
    ...(payer === undefined ? {} : { payer }),
    members: [...traders.map((s) => ({ id: s.id, role: 'trader' as const })), ...guards.map((s) => ({ id: s.id, role: 'escort' as const }))],
  });
}

/** Pay the members that are in the port while a window is open (call about once a second). */
export function stepVoyagePay(world: World, p: ConvoyParams = CONVOY): void {
  const due = world.convoyDue;
  if (!due || due.length === 0) return;
  for (const d of due) {
    if (d.untilTick <= world.tick) continue; // the window is over
    for (const m of d.members) {
      if (m.paid) continue;
      const ship = world.ships.find((s) => s.id === m.id);
      if (!ship || ship.sunk || ship.struck || ship.prizeOf) continue;
      if (Math.hypot(ship.x - d.x, ship.y - d.y) > p.portM) continue;
      m.paid = true;
      const st = statOf(world, m.id);
      const fought = m.role === 'escort' && !!st.fought;
      const base = m.role === 'trader' ? p.rewardTraderGold : p.rewardEscortGold + p.rewardPerTraderGold * d.traders;
      let gold = Math.round(base * (fought ? p.rewardFoughtMult : 1));
      // E1-2b: an escort is paid by the port that earns from the cargo, as far as its treasury goes.
      const purse = m.role === 'escort' && d.payer !== undefined ? purseAt(world, d.payer) : undefined;
      if (purse) {
        gold = Math.min(gold, purse.treasury);
        purse.treasury -= gold;
        purse.guards += gold;
      }
      ship.gold = (ship.gold ?? 0) + gold;
      const pilot = world.arena?.pilots.find((pl) => pl.shipId === m.id);
      if (pilot) pilot.gold = (pilot.gold ?? 0) + gold;
      st.done++;
      if (fought) st.defended++;
      st.gold += gold;
      st.fought = false;
      world.events.push({ type: 'convoyReward', shipId: m.id, role: m.role, gold, fought, port: d.port, traders: d.traders });
    }
  }
  world.convoyDue = due.filter((d) => d.untilTick > world.tick && d.members.some((m) => !m.paid));
  if (world.convoyDue.length === 0) delete world.convoyDue;
}

export const isTraderShip = (s: ShipState): boolean => !!SHIP_CLASSES[s.shipClass]?.trader;
