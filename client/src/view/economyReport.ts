// E1-4 (your wish 15 Dec): a live window of the money of the world, by nation and by port, for the debugging. Pure: no Phaser.
import { SHIP_CLASSES } from '../sim/data';
import type { PortMoney, World } from '../sim/types';

export const ECONOMY_WINDOW_MS = 30000;

/** Ports as the report needs them (name and flag). */
export interface ReportPort {
  name: string;
  owner?: string;
}

const NATIONS = ['england', 'spain', 'france', 'netherlands', 'pirates'] as const;

const num = (n: number | undefined, w: number): string => String(Math.round(n ?? 0)).padStart(w);
const txt = (s: string, w: number): string => (s.length > w ? s.slice(0, w) : s.padEnd(w));

const add = (a: PortMoney, b: PortMoney): PortMoney => ({
  treasury: a.treasury + b.treasury,
  fees: a.fees + b.fees,
  paid: a.paid + b.paid,
  unpaid: a.unpaid + b.unpaid,
  trade: a.trade + b.trade,
  cargoes: a.cargoes + b.cargoes,
  guards: a.guards + b.guards,
  tollsPaid: a.tollsPaid + (b.tollsPaid ?? 0),
  duties: (a.duties ?? 0) + (b.duties ?? 0),
  insurance: (a.insurance ?? 0) + (b.insurance ?? 0),
  prizeMoney: (a.prizeMoney ?? 0) + (b.prizeMoney ?? 0),
});

const EMPTY: PortMoney = { treasury: 0, fees: 0, paid: 0, unpaid: 0, trade: 0, cargoes: 0, guards: 0, tollsPaid: 0, duties: 0, insurance: 0, prizeMoney: 0 };

/** The window's lines: a table per nation (ports added up, ships afloat by flag) and one per port. */
export function economyReport(world: World, ports: readonly ReportPort[], clock: string): string[] {
  const eco = world.economy;
  const out = [`ECONOMY ${clock}   (P: close, or it goes after 30 s)`];
  if (!eco) return [...out, 'no money in this world yet'];
  const head = 'treasury   fees  trade cargo  duty  toll guard   ins prize';
  const row = (m: PortMoney): string => `${num(m.treasury, 8)} ${num(m.fees, 6)} ${num(m.trade, 6)} ${num(m.cargoes, 5)} ${num(m.duties, 5)} ${num(m.tollsPaid, 5)} ${num(m.guards, 5)} ${num(m.insurance, 5)} ${num(m.prizeMoney, 5)}`;

  const afloat = (nation: string): { trade: number; war: number } => {
    let trade = 0;
    let war = 0;
    for (const s of world.ships) {
      if (s.sunk || s.nation !== nation) continue;
      if (SHIP_CLASSES[s.shipClass]?.trader) trade++;
      else war++;
    }
    return { trade, war };
  };

  out.push('', `${txt('NATION', 16)} ports ${head}  ships trade/war`);
  for (const nation of NATIONS) {
    let sum = EMPTY;
    let count = 0;
    ports.forEach((p, k) => {
      if (p.owner !== nation || !eco.ports[k]) return;
      sum = add(sum, eco.ports[k]!);
      count++;
    });
    if (nation === 'netherlands') {
      // (no port: the guilds' purse stands in its place)
      const g = eco.guild;
      const a = afloat(nation);
      out.push(`${txt('Dutch guild', 16)}   -   ${g ? row(g) : ' '.repeat(head.length)}  ${num(a.trade, 5)}/${a.war}`);
      continue;
    }
    const a = afloat(nation);
    out.push(`${txt(nation, 16)} ${num(count, 4)}  ${count > 0 ? row(sum) : ' '.repeat(head.length)}  ${num(a.trade, 5)}/${a.war}`);
  }

  // E2-3: the Crowns (and the Brethren of the Coast): what came in from Europe, what they took and gave
  const crowns = Object.entries(eco.crowns ?? {});
  if (crowns.length > 0) {
    out.push('', `${txt('CROWN', 16)} treasury colonial    tax    aid warrant   lent repaid`);
    for (const [n, c] of crowns) out.push(`${txt(n === 'pirates' ? 'Brethren' : n, 16)} ${num(c.treasury, 8)} ${num(c.colonial, 8)} ${num(c.crownTax, 6)} ${num(c.crownAid, 6)} ${num(c.warrants, 7)} ${num(c.lent, 6)} ${num(c.repaid, 6)}`);
  }

  out.push('', `${txt('PORT', 16)} ${txt('flag', 7)}${head}  paid/unpaid`);
  ports.forEach((p, k) => {
    const m = eco.ports[k];
    if (m) out.push(`${txt(p.name, 16)} ${txt(p.owner ?? '-', 7)}${row(m)}  ${m.paid}/${m.unpaid}`);
  });
  return out;
}
