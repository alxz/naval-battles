import { describe, expect, it } from 'vitest';
import { createWorld } from '../sim/world';
import { ICONS } from './boardingIcons';
import { cardColumns, shipCard } from './shipConsole';

function cells(w: ReturnType<typeof createWorld>, ship = w.ships[0]!) {
  return shipCard(w, ship).sections.flatMap((s) => s.cells);
}

describe('ship card (M4f-2, M4c-3)', () => {
  it('lists gold, hull, sails, crew, ropes, items and powder of a fresh ship, each with a picture that exists', () => {
    const w = createWorld(3, 1);
    const card = shipCard(w, w.ships[0]!);
    expect(card.title).toBe('SLOOP');
    const labels = card.sections.flatMap((s) => s.cells.map((c) => c.label));
    for (const l of ['GOLD', 'HULL', 'SAILS', 'MEN', 'OFFICERS', 'VETERANS', 'BOARDERS', 'SNIPERS', 'RESERVE', 'ROPES', 'ITEMS', 'GRAPE', 'GRENADES', 'ARMOUR', 'RUM', 'NETS', 'ROUND|shot', 'CHAIN', 'GRAPESHOT']) expect(labels, l).toContain(l);
    for (const c of cells(w)) expect(ICONS[c.icon], c.label).toBeDefined();
    expect(cells(w).find((c) => c.label === 'MEN')?.value).toMatch(/^\d+\/\d+$/);
  });

  it('counts whole men: a crew of 38.6 is 38 (rounded down, UI 3), and the veterans and the reserve are whole too', () => {
    const w = createWorld(3, 1);
    const me = w.ships[0]!;
    me.crew = 38.6;
    me.veterancy = 0.35;
    const c = cells(w, me);
    expect(c.find((x) => x.label === 'MEN')?.value.startsWith('38/')).toBe(true);
    expect(c.find((x) => x.label === 'VETERANS')?.value).toBe('13');
    for (const x of c) expect(/\./.test(x.value), `${x.label} ${x.value}`).toBe(false);
  });

  it('greys what is not aboard: no men, no items, no powder', () => {
    const w = createWorld(3, 1);
    const me = w.ships[0]!;
    me.crew = 0;
    me.boardItems = 0;
    const c = cells(w, me);
    expect(c.find((x) => x.label === 'OFFICERS')?.dim).toBe(true);
    expect(c.find((x) => x.label === 'RUM')?.dim).toBe(true);
    expect(c.find((x) => x.label === 'MEN')?.dim).toBe(false);
  });

  it('the columns follow the width, from one to four', () => {
    expect(cardColumns(300, 160)).toBe(1);
    expect(cardColumns(520, 160)).toBe(3);
    expect(cardColumns(900, 160)).toBe(4);
    expect(cardColumns(100, 300)).toBe(1);
  });
});

describe('13c: guns on the ship card', () => {
  it('shows the side, bow and stern guns of the class', () => {
    const w = createWorld(3, 1);
    const ship = w.ships[0]!;
    const sec = shipCard(w, ship).sections.find((s) => s.title === 'GUNS');
    expect(sec).toBeDefined();
    expect(sec!.cells.map((c) => c.label)).toEqual(['SIDE GUNS', 'BOW GUNS', 'STERN GUNS']);
    const side = sec!.cells[0]!.value.split('+').map(Number);
    expect(side[0]).toBe(side[1]);
    expect(side[0]).toBeGreaterThan(0);
  });
});
