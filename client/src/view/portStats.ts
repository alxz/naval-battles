// 3t (your idea 2 Dec): every port counts who came into its safe water since the start. Pure: no Phaser.
import { SHIP_CLASSES } from '../sim/data';
import { ECONOMY } from '../sim/economy';
import type { PortMoney, ShipState, SimEvent } from '../sim/types';

/** A hold fuller than this counts as "with cargo". */
export const LOADED_SHARE = 0.05;

export interface PortCount {
  traders: number; // trading ships that came into the safe water
  loaded: number; // ...of them with cargo
  warships: number; // fighting ships (everything that is not a trader)
  offenders: number; // ships that broke the port's peace
  offendersSunk: number; // ...and were sunk while still an offender of this port
}

export function emptyCount(): PortCount {
  return { traders: 0, loaded: 0, warships: 0, offenders: 0, offendersSunk: 0 };
}

export class PortStats {
  readonly counts: PortCount[];
  /** GN-2d: the town gazette: who came into each port, by game day (newest last, 12 kept). */
  readonly visitors: { name: string; day: number }[][];
  /** GN-2d: the latest news of the sea for the gazette (newest last, 12 kept). */
  readonly news: string[] = [];

  constructor(ports: number) {
    this.counts = Array.from({ length: ports }, emptyCount);
    this.visitors = Array.from({ length: ports }, () => []);
  }

  /** GN-2d: the names seen in port `index` on `day`. */
  visitorsOn(index: number, day: number): string[] {
    return (this.visitors[index] ?? []).filter((v) => v.day === day).map((v) => v.name);
  }

  /** GN-2d: a line of news for the gazettes. */
  addNews(text: string): void {
    this.news.push(text);
    if (this.news.length > 12) this.news.shift();
  }

  /** A ship came into the safe water of port `index` (GN-2d: `name` and `day` for the gazette). */
  enter(ship: ShipState, index: number, name?: string, day = 0): void {
    const c = this.counts[index];
    if (!c) return;
    if (name) {
      const v = this.visitors[index]!;
      v.push({ name, day });
      if (v.length > 12) v.shift();
    }
    if (SHIP_CLASSES[ship.shipClass]?.trader) {
      c.traders++;
      if ((ship.cargo ?? 0) > LOADED_SHARE) c.loaded++;
    } else c.warships++;
  }

  /** The events of one step: who became an offender, and who was sunk as one. `ships` are the world's ships (a sunk ship stays in the list). */
  record(events: readonly SimEvent[], ships: readonly ShipState[]): void {
    for (const e of events) {
      if (e.type === 'offender') {
        const c = this.counts[e.port];
        if (c) c.offenders++;
      } else if (e.type === 'sunk') {
        const port = ships.find((s) => s.id === e.shipId)?.offender?.port;
        const c = port === undefined ? undefined : this.counts[port];
        if (c) c.offendersSunk++;
      }
    }
  }

  /** The three lines under a port's name (your wording, 2 Dec 15:57). */
  label(index: number, money?: PortMoney): string {
    const c = this.counts[index] ?? emptyCount();
    const purse = money ? `\nTreasury: ${money.treasury} (fees ${money.fees})\nTrade: ${money.trade} (${money.cargoes} cargoes)\nEscorts paid: ${money.guards}\nTolls paid: ${money.tollsPaid ?? 0}\nDuties: ${money.duties ?? 0}\nSupplies sold: ${money.supplies ?? 0}, repair sold ${money.repairSold ?? 0}\nCrown: aid ${money.crownAid ?? 0}, tax ${money.crownTax ?? 0}\nMade: ${money.produced ?? 0}, upkeep ${money.upkeep ?? 0}, own fleet ${money.repairs ?? 0}\nPaid for cargo ${money.freightPaid ?? 0}, for prizes ${money.prizesBought ?? 0}\nInsurance: ${money.insurance ?? 0}, prize money: ${money.prizeMoney ?? 0}\nPRICES (x0.5 own flag, x1.5 neutral, x3 enemy): hull ${ECONOMY.repairPricePerHull ?? 0} / sails ${ECONOMY.repairPricePerSail ?? 0} a point, hand ${ECONOMY.crewPrice ?? 0}, chain ${ECONOMY.chainPrice ?? 0}, grape ${ECONOMY.grapePrice ?? 0}` : ''; // E1-1, E2-3 the price list
    return `Trade-ships: ${c.traders} (${c.loaded} loaded)\nBattle-ships: ${c.warships}\nRenegades: ${c.offenders} (${c.offendersSunk} sunk)` + purse;
  }
}
