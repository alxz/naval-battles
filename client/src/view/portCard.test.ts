// UI-6: what the port card says, and what it keeps back.
import { describe, expect, it } from 'vitest';
import { ECONOMY, newEconomy } from '../sim/economy';
import { PORTS } from '../sim/port';
import { createWorld } from '../sim/world';
import { PORT_CARD_MS, cardTimeLeft, cardUntil, financeShown, portCardView, portNear, portPoor, shipsAt } from './portCard';
import type { Port } from '../sim/port';
import type { CardInput } from './portCard';

const SPANISH: Port[] = [{ ...PORTS[0]!, name: 'Havana', owner: 'spain', haven: false }, { ...PORTS[1]!, name: 'Tortuga Haven', owner: 'pirates', haven: true, guns: [] }];

function input(over: Partial<CardInput> = {}): CardInput {
  const world = createWorld();
  world.economy = newEconomy(SPANISH.length);
  return { world, ports: SPANISH, index: 0, finance: false, ...over };
}

const tab = (v: ReturnType<typeof portCardView>, id: string) => v.tabs.find((t) => t.id === id);
const row = (v: ReturnType<typeof portCardView>, id: string, label: string) => tab(v, id)?.rows.find((r) => r.label === label)?.value;

describe('UI-6: the port card', () => {
  it('tabs: overview, traffic, services, defence, trade; finance only where it may be seen', () => {
    const v = portCardView(input());
    expect(v.tabs.map((t) => t.id)).toEqual(['overview', 'traffic', 'services', 'defence', 'trade']);
    expect(v.title).toBe('Havana');
    expect(v.nation).toBe('spain');
    const rich = portCardView(input({ finance: true }));
    expect(rich.tabs.map((t) => t.id)).toContain('finance');
    expect(row(rich, 'finance', 'Treasury')).toBe(String(ECONOMY.startTreasury));
  });

  it('finance stays shut when the host has taken the money out, even if the switch is on', () => {
    const i = input({ finance: true });
    i.world.economy!.hidden = true;
    expect(financeShown(i.world, true)).toBe(false);
    expect(portCardView(i).tabs.map((t) => t.id)).not.toContain('finance');
  });

  it('a port that hid its purse still says whether it is poor', () => {
    const i = input();
    i.world.economy!.ports[0]!.poor = true;
    i.world.economy!.ports[0]!.treasury = 0;
    expect(portPoor(i.world, 0)).toBe(true);
    expect(row(portCardView(i), 'overview', 'Purse')).toContain('Poor');
    i.world.economy!.ports[0]!.treasury = 5000;
    i.world.economy!.ports[0]!.poor = undefined;
    expect(portPoor(i.world, 0)).toBe(false);
  });

  it('the prices follow the flag of the viewer: own x0.5, enemy x3 and no powder for an enemy', () => {
    const own = input();
    own.viewer = { ...own.world.ships[0]!, nation: 'spain' };
    const enemy = input();
    enemy.viewer = { ...enemy.world.ships[0]!, nation: 'england' };
    const a = portCardView(own);
    const b = portCardView(enemy);
    expect(row(a, 'services', 'Hull repair')).toBe(`${Math.round((ECONOMY.repairPricePerHull ?? 0) * 0.5 * 100) / 100} gold a point`);
    expect(row(b, 'services', 'Hull repair')).toBe(`${Math.round((ECONOMY.repairPricePerHull ?? 0) * 3 * 100) / 100} gold a point`);
    expect(row(b, 'services', 'Chain / grape shot')).toContain('Refused');
    expect(row(a, 'services', 'Credit (Crown)')).toContain('up to');
    expect(row(b, 'services', 'Credit (Crown)')).toContain('only in a port of your own flag');
  });

  it('with no ship of his own a watcher gets the table of factors', () => {
    const v = portCardView(input());
    expect(row(v, 'services', 'By flag')).toContain('enemy x3');
    expect(row(v, 'overview', 'To you')).toBeUndefined();
  });

  it('a pirate haven has no guns and fences for prizes', () => {
    const v = portCardView(input({ index: 1 }));
    expect(row(v, 'defence', 'Shore guns')).toContain('none');
    expect(row(v, 'trade', 'Prizes')).toContain('fences');
  });

  it('the ships in the safe water are counted live', () => {
    const i = input();
    const port = SPANISH[0]!;
    const total = (): number => { const c = shipsAt(i.world, port); return c.traders + c.warships; };
    const ship = i.world.ships[0]!;
    Object.assign(ship, { x: port.x + 10, y: port.y, sunk: false });
    const inside = total();
    expect(shipsAt(i.world, port).docked).toBeGreaterThanOrEqual(1);
    Object.assign(ship, { x: port.x + 5000, y: port.y });
    expect(total()).toBe(inside - 1);
  });

  it('the timer: 30 s from the last touch, a share left for the thin bar', () => {
    expect(PORT_CARD_MS).toBe(30000);
    expect(cardUntil(1000)).toBe(31000);
    expect(cardTimeLeft(31000, 1000)).toBe(1);
    expect(cardTimeLeft(31000, 16000)).toBeCloseTo(0.5);
    expect(cardTimeLeft(31000, 40000)).toBe(0);
  });

  it('the nearest port within reach', () => {
    const p = SPANISH[0]!;
    expect(portNear(SPANISH, p.x + 5, p.y, 100)).toBe(0);
    expect(portNear(SPANISH, p.x + 99999, p.y, 100)).toBe(-1);
  });
});
