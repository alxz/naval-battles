import { CONVOY, escortNear, stragglerM } from '../../sim/convoy';
import { SHIP_CLASSES } from '../../sim/data';
import { PORTS } from '../../sim/port';
import type { World, SimEvent } from '../../sim/types';
import { who, portName, feeRelation } from './words';
import type { ArenaLog } from '../arenaLog';

/** What this chapter takes from the book. */
type Book = Pick<
  ArenaLog,
  'add'
>;

/** AU2-12: ports and money, voyages, caravans, the crowns. */
export class TradeChapter {
  private readonly log: Book;

  constructor(log: Book) {
    this.log = log;
  }

  private guardSeconds = { guarded: 0, alone: 0 }; // trader-seconds with and without an escort at hand
  berthWaits = 0;
  private convoyPaid = { trader: 0, escort: 0, fought: 0, gold: 0 }; // UI 5: caravan rewards
  private crownTaxLines = 0; // E2-3: taxes are not written one by one (every minute)
  private guardState = new Map<number, boolean>(); // Squadrons 2: trader id -> had an escort at hand in the last second
  private guardLost = { guarded: 0, alone: 0 }; // traders sunk or taken in either state
  private voyageStart = new Map<number, number>(); // E1-4b: the game second a merchant took her load aboard
  private voyages: { km: number; min: number; east: boolean; name: string }[] = []; // ... and the voyages that ended (straight-line km, minutes, going east)
  private spread = { escort: [0, 0, 0, 0, 0], follower: [0, 0, 0, 0, 0] }; // Squadrons 3c: member-seconds by distance to the leader: <=300, <=700, <=1500, <=3000, beyond (m)
  private slowSeconds = 0; // leader-seconds with her sails eased for a straggler
  private reach = new Map<number, { since: number; reached: boolean }>(); // escort id -> when it got its caravan / did it reach it yet
  private reachTimes: number[] = []; // seconds an escort needed to come within 400 m of its caravan
  private convoyCount: Record<string, number> = {}; // Squadrons 2: counts of the caravan notes by kind

  /** Squadrons 3c: once a second, how far the members of the caravans are from their leaders, and how long an escort needs to reach its caravan. */
  sampleCaravans(world: World, now: number): void {
    const bucket = (d: number): number => (d <= 300 ? 0 : d <= 700 ? 1 : d <= 1500 ? 2 : d <= 3000 ? 3 : 4);
    const live = new Set<number>();
    for (const b of world.bots) {
      const leaderId = b.escortOf ?? b.caravanOf;
      if (leaderId === undefined) continue;
      const m = world.ships.find((s) => s.id === b.shipId);
      const l = world.ships.find((s) => s.id === leaderId);
      if (!m || !l || m.sunk || l.sunk) continue;
      const d = Math.hypot(m.x - l.x, m.y - l.y);
      const lb = world.bots.find((x) => x.shipId === leaderId);
      if (lb?.wait) continue; // lying in port: not a voyage
      this.spread[b.escortOf !== undefined ? 'escort' : 'follower'][bucket(d)]!++;
      if (b.escortOf !== undefined) {
        live.add(b.shipId);
        const r = this.reach.get(b.shipId) ?? { since: now, reached: false };
        if (!r.reached && d <= 400) {
          r.reached = true;
          this.reachTimes.push(now - r.since);
          this.log.add(now, `CONVOY: escort ${who(world, b.shipId)} reaches the caravan of ${who(world, leaderId)} after ${Math.round(now - r.since)} s`);
        }
        this.reach.set(b.shipId, r);
      }
    }
    for (const id of [...this.reach.keys()]) if (!live.has(id)) this.reach.delete(id);
    for (const b of world.bots) {
      if (b.escortOf !== undefined || b.caravanOf !== undefined || b.wait) continue;
      const s = world.ships.find((x) => x.id === b.shipId);
      if (s && !s.sunk && stragglerM(world, s.id) > CONVOY.regroupM) this.slowSeconds++;
    }
  }

  /** Squadrons 2: which merchants have an escort at hand, once a second. */
  watchGuards(world: World): void {
    for (const sh of world.ships) {
      if (!SHIP_CLASSES[sh.shipClass]?.trader || sh.sunk || sh.prizeOf || sh.struck) {
        this.guardState.delete(sh.id);
        continue;
      }
      const guarded = escortNear(world, sh.id);
      this.guardState.set(sh.id, guarded);
      this.guardSeconds[guarded ? 'guarded' : 'alone']++;
    }
  }

  /** Ports, voyages, caravans, the crowns and their money. */
  tell(e: SimEvent, now: number, world: World): void {
    if ((e.type === 'sunk' || e.type === 'captured') && this.guardState.has(e.shipId)) {
      const sh = world.ships.find((x) => x.id === e.shipId);
      if (sh && SHIP_CLASSES[sh.shipClass]?.trader && (e.type === 'captured' || !sh.prizeOf)) this.guardLost[this.guardState.get(e.shipId) ? 'guarded' : 'alone']++;
      this.guardState.delete(e.shipId);
    }
    if (e.type === 'convoy') {
      this.log.add(now, `CONVOY: ${who(world, e.shipId)} escorts ${who(world, e.traderId)}`);
      return;
    }
    if (e.type === 'convoyNote') {
      const c = this.convoyCount;
      const key = e.what === 'depart' ? `depart ${e.text ?? ''}` : e.what === 'end' ? `end ${(e.text ?? '').split(' ')[0]}` : e.what;
      c[key] = (c[key] ?? 0) + 1;
      const o = e.otherId !== undefined ? who(world, e.otherId) : '';
      const line =
        e.what === 'wait' ? `${who(world, e.shipId)} lies in ${e.text} and waits for an escort`
        : e.what === 'escort' ? `${who(world, e.shipId)} ${e.text} of ${o} (${e.n} m away)`
        : e.what === 'join' ? `${who(world, e.shipId)} joins the ${e.text} of ${o} in port`
        : e.what === 'merge' ? `${who(world, e.shipId)} (${e.text}, ${e.n} ship${e.n === 1 ? '' : 's'}) merges into the caravan of ${o}`
        : e.what === 'depart' ? `the caravan of ${who(world, e.shipId)} sails (${e.n} trader${e.n === 1 ? '' : 's'}, ${e.m} escort${e.m === 1 ? '' : 's'}): ${e.text}`
        : e.what === 'hold' ? `${who(world, e.shipId)} waits at sea for her guard ${o} (${e.n} m behind)`
        : e.what === 'sailOn' ? `${who(world, e.shipId)} sails on after ${e.n} s: ${e.text}`
        : e.what === 'leader' ? `${who(world, e.shipId)} leads the caravan now (${o} is gone; ${e.n} follower${e.n === 1 ? '' : 's'}, ${e.m} escort${e.m === 1 ? '' : 's'})`
        : `caravan of ${who(world, e.shipId)} ends: ${e.text}${o ? ` (${o})` : ''}`;
      this.log.add(now, `CONVOY: ${line}`);
      return;
    }
    if (e.type === 'portFee') this.log.add(now, `PORT FEE: ${who(world, e.shipId)} pays ${e.gold} gold at ${portName(e.port)} as ${feeRelation(world, e.shipId, e.port)} (treasury ${world.economy?.ports[e.port]?.treasury ?? '?'})`);
    else if (e.type === 'cargoLoaded') {
      this.voyageStart.set(e.shipId, now);
      this.log.add(now, `VOYAGE: ${who(world, e.shipId)} carries ${e.tons} t of ${e.good} from ${portName(e.from)} to ${portName(e.to)}`);
    } else if (e.type === 'tradeDone') {
      const earns = e.guild ? `the Dutch guild earns ${e.gold} gold (purse ${world.economy?.guild?.treasury ?? '?'}), port duty ${e.duty ?? 0}` : `${portName(e.from)} earns ${e.gold} gold (treasury ${world.economy?.ports[e.from]?.treasury ?? '?'})`;
      const began = this.voyageStart.get(e.shipId);
      const a = PORTS[e.from];
      const b = PORTS[e.to];
      if (began !== undefined && a && b) this.voyages.push({ km: Math.hypot(a.x - b.x, a.y - b.y) / 1000, min: (now - began) / 60, east: b.x > a.x, name: `${a.name} - ${b.name}` });
      this.log.add(now, `TRADE: ${who(world, e.shipId)} brings ${e.tons} t of ${e.good} to ${portName(e.to)}: ${earns}`);
    } else if (e.type === 'insurance') this.log.add(now, `INSURANCE: ${e.port < 0 ? 'the Dutch guild' : portName(e.port)} pays ${e.gold} gold for ${who(world, e.shipId)}`);
    else if (e.type === 'bountyRaised') this.log.add(now, `WANTED PRICE: ${who(world, e.shipId)} now has ${e.gold} gold on his head (took ${who(world, e.victimId)})`);
    else if (e.type === 'bounty') this.log.add(now, `BOUNTY: ${portName(e.port)} pays ${who(world, e.byShipId)} ${e.gold} gold for ${who(world, e.shipId)}`);
    else if (e.type === 'prizeMoney') this.log.add(now, `PRIZE MONEY: ${portName(e.port)} pays ${who(world, e.byShipId)} ${e.gold} gold for ${who(world, e.shipId)}`);
    else if (e.type === 'rehomed') this.log.add(now, `HOME PORT: ${who(world, e.shipId)} leaves ${portName(e.from)} (no gold) for ${portName(e.to)}`);
    else if (e.type === 'cargoSold') this.log.add(now, `SALE: ${who(world, e.shipId)} sells ${e.tons} t of taken cargo in ${portName(e.port)} for ${e.gold} gold`);
    else if (e.type === 'crownAid') this.log.add(now, `CROWN: ${e.nation === 'pirates' ? 'the Brethren help' : `the ${e.nation} Crown helps`} ${portName(e.port)} with ${e.gold} gold`);
    else if (e.type === 'crownTax') this.crownTaxLines++;
    else if (e.type === 'debt') this.log.add(now, `CREDIT: ${who(world, e.shipId)} borrows ${e.gold} gold from the ${e.nation} Crown (owes ${e.total})`);
    else if (e.type === 'debtPaid') this.log.add(now, `CREDIT: ${who(world, e.shipId)} pays back ${e.gold} (owes ${e.left})`);
    else if (e.type === 'patched') this.log.add(now, `REPAIR: ${who(world, e.shipId)} has no gold: a free patch at ${portName(e.port)}`);
    else if (e.type === 'portUnpaid') this.log.add(now, `PORT FEE: ${who(world, e.shipId)} has no gold for the fee of ${portName(e.port)}: no repair`);
    else if (e.type === 'convoyReward') {
      const c = this.convoyPaid;
      c[e.role]++;
      if (e.fought) c.fought++;
      c.gold += e.gold;
      this.log.add(now, `CONVOY REWARD: ${who(world, e.shipId)} (${e.role}${e.fought ? ', fought for the caravan' : ''}) brought ${e.traders} trader${e.traders === 1 ? '' : 's'} to ${e.port}: ${e.gold} gold`);
    } else if (e.type === 'berthWait') {
      this.berthWaits++;
      this.log.add(now, `${who(world, e.shipId)} finds the berths of ${e.port} full (${e.occupied}/${e.berths}): waits off the port`);
    } else if (e.type === 'routePlanned') {
      this.log.add(now, `ROUTE: ${who(world, e.shipId)} sails ${e.kind === 'ports' ? 'port to port' : 'island to island'}: ${e.stops.map((s) => `(${Math.round(s.x)}, ${Math.round(s.y)})`).join(' > ')}`);
    } else if (e.type === 'portBlocked') {
      this.log.add(now, `PORT BLOCKED: ${who(world, e.shipId)} gives up ${e.port} for ${Math.round(e.seconds)} s (D74: failed to get in)`);
    }
  }

  /** The money of the ports, voyages and caravans. */
  sumTrade(world: World): string[] {
    const out: string[] = [];
    const eco = world.economy;
    if (eco) out.push(`   port money (treasury / fees taken / calls paid / calls with no gold / paid to escorts): ${PORTS.map((p, k) => { const m = eco.ports[k]; return `${p.name} ${m?.treasury ?? 0} / ${m?.fees ?? 0} / ${m?.paid ?? 0} / ${m?.unpaid ?? 0} / ${m?.guards ?? 0}`; }).join('; ')}`);
    if (eco) out.push(`   port trade (gold earned / cargoes arrived): ${PORTS.map((p, k) => { const m = eco.ports[k]; return `${p.name} ${m?.trade ?? 0} / ${m?.cargoes ?? 0}`; }).join('; ')}`);
    {
      const cp = this.convoyPaid;
      out.push(`   caravan rewards (UI 5): ${cp.trader} traders and ${cp.escort} escorts paid (${cp.fought} escorts had fought for the caravan), ${cp.gold} gold`);
      const st = Object.entries(world.convoyStats ?? {}).map(([id, s]) => ({ id: Number(id), ...s })).filter((s) => s.joined > 0).sort((a, b) => b.done - a.done || b.joined - a.joined).slice(0, 12);
      for (const s of st) out.push(`      ${who(world, s.id).padEnd(32)} caravans ${String(s.joined).padStart(3)}  brought home ${String(s.done).padStart(3)}  fought for ${String(s.defended).padStart(3)}  reward ${s.gold} gold`);
    }
    {
      // E1-4b (your note 15 Dec: far ports take for ever): how long a merchant needs for a voyage, by the straight way
      const v = this.voyages;
      const avg = (xs: number[]): number => (xs.length > 0 ? xs.reduce((x, y) => x + y, 0) / xs.length : 0);
      const speed = (xs: typeof v): string => (xs.length > 0 ? `${((avg(xs.map((x) => x.km)) * 1000) / (Math.max(0.1, avg(xs.map((x) => x.min))) * 60)).toFixed(1)} m/s` : '-');
      const row = (name: string, xs: typeof v): string => `${name} ${xs.length} (${avg(xs.map((x) => x.km)).toFixed(1)} km in ${avg(xs.map((x) => x.min)).toFixed(0)} min, ${speed(xs)})`;
      const slow = [...v].sort((x, y) => y.min - x.min).slice(0, 3).map((x) => `${x.name} ${x.min.toFixed(0)} min / ${x.km.toFixed(1)} km`).join('; ');
      out.push(`   voyages (E1-4b, straight line km, minutes, pace): ${row('all', v)}; ${row('going east', v.filter((x) => x.east))}; ${row('going west', v.filter((x) => !x.east))}; ${row('over 6 km', v.filter((x) => x.km > 6))}; slowest: ${slow || '-'}`);
    }
    out.push(`   caravans (Squadrons 2): ${Object.entries(this.convoyCount).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}`);
    const sp = (a: number[]): string => { const t = a.reduce((x, y) => x + y, 0); return t > 0 ? `${['<=300 m', '<=700 m', '<=1500 m', '<=3000 m', 'beyond'].map((k, i) => `${k} ${Math.round((a[i]! * 100) / t)}%`).join(', ')} (of ${Math.round(t / 60)} member-minutes)` : 'none'; };
    out.push(`   caravan cohesion (Squadrons 3c): escorts from the leader: ${sp(this.spread.escort)}; followers: ${sp(this.spread.follower)}`);
    out.push(`   caravan pace (Squadrons 3c): leaders eased their sails ${Math.round(this.slowSeconds / 60)} min for a straggler; ${this.reachTimes.length} escorts reached their caravan, after ${this.reachTimes.length > 0 ? Math.round(this.reachTimes.reduce((x, y) => x + y, 0) / this.reachTimes.length) : 0} s on average (longest ${Math.round(Math.max(0, ...this.reachTimes))} s)`);
    const gs = this.guardSeconds;
    const rate = (n: number, sec: number): string => (sec > 0 ? ((n * 3600) / sec).toFixed(1) : '-');
    out.push(`   traders lost (Squadrons 2): with an escort at hand ${this.guardLost.guarded} in ${(gs.guarded / 3600).toFixed(1)} ship-hours (${rate(this.guardLost.guarded, gs.guarded)} per hour), alone ${this.guardLost.alone} in ${(gs.alone / 3600).toFixed(1)} ship-hours (${rate(this.guardLost.alone, gs.alone)} per hour)`);
    return out;
  }

  /** E1-3: the guilds' purse and what was paid out. */
  moneySummary(world: World): string[] {
    const eco = world.economy;
    if (!eco?.guild) return [];
    const g = eco.guild;
    const flags = world.ships.filter((s) => SHIP_CLASSES[s.shipClass]?.trader).reduce<Record<string, number>>((m, s) => ({ ...m, [s.nation ?? '?']: (m[s.nation ?? '?'] ?? 0) + 1 }), {});
    return [
      `   Dutch guild (purse / earned / cargoes / escorts / tolls / insurance): ${g.treasury} / ${g.trade} / ${g.cargoes} / ${g.guards} / ${g.tollsPaid} / ${g.insurance ?? 0}`,
      `   port payouts (treasury / duties in / insurance / prize money): ${PORTS.map((p, k) => `${p.name} ${eco.ports[k]?.treasury ?? 0} / ${eco.ports[k]?.duties ?? 0} / ${eco.ports[k]?.insurance ?? 0} / ${eco.ports[k]?.prizeMoney ?? 0}`).join('; ')}`,
      `   bounties (E2-4) paid per port: ${PORTS.map((p, k) => `${p.name} ${eco.ports[k]?.bounties ?? 0}`).join('; ')}; prices on heads now: ${world.ships.filter((s) => !s.sunk && (s.bounty ?? 0) > 0).length}`,
      `   crowns (E2-3) treasury / colonial duty / tax in / aid out / warrants / lent: ${Object.entries(eco.crowns ?? {}).map(([n, c]) => `${n} ${c.treasury} / ${c.colonial ?? 0} / ${c.crownTax ?? 0} / ${c.crownAid ?? 0} / ${c.warrants ?? 0} / ${c.lent ?? 0}`).join('; ')}; repair sold ${eco.ports.reduce((a, m) => a + (m.repairSold ?? 0), 0)}`,
      `   port budget (E2-1) made / upkeep / repairs of own fleet / freight paid / prizes bought: ${PORTS.map((p, k) => { const m = eco.ports[k]; return `${p.name} ${m?.produced ?? 0} / ${m?.upkeep ?? 0} / ${m?.repairs ?? 0} / ${m?.freightPaid ?? 0} / ${m?.prizesBought ?? 0}`; }).join('; ')}`,
      `   supplies sold (powder and hands, gold) per port (E1-5): ${PORTS.map((p, k) => `${p.name} ${eco.ports[k]?.supplies ?? 0}`).join('; ')}`,
      `   merchant flags now: ${Object.entries(flags).map(([n, c]) => `${n} ${c}`).join(', ')}`,
    ];
  }
}
