import { describe, expect, it } from 'vitest';
import { SHIP_CLASSES } from '../sim/data';
import type { ShipState } from '../sim/types';
import { purseLine, shipWorth } from './purse';

const ship = { id: 1, shipClass: 'sloop', gold: 1249.6 } as unknown as ShipState;

describe('purse line (M4-7)', () => {
  it('shows gold and the price your ship would fetch (half its value)', () => {
    expect(shipWorth(ship)).toBe(Math.round((SHIP_CLASSES['sloop']!.valueGold ?? 0) * 0.5));
    expect(purseLine(ship, false)).toBe(`GOLD 1250   SHIP ~${shipWorth(ship)}`);
    expect(purseLine(ship, true)).toBe(`G 1250 SHIP~${shipWorth(ship)}`);
    expect(purseLine({ ...ship, gold: undefined } as ShipState, true)).toBe(`G 0 SHIP~${shipWorth(ship)}`);
  });
});
