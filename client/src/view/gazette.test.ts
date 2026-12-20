import { describe, expect, it } from 'vitest';
import { compassWord, gazette, rumoursFor, windWords } from './gazette';

const base = { portName: 'Havana', portIndex: 0, day: 2, timeWord: 'evening', wind: { fromRad: -Math.PI / 2, strength: 0.5 }, cells: [], visitors: [], news: [], wanted: [] };

describe('GN-2d: the town gazette', () => {
  it('compass words follow the sim angles (0 = east, y south)', () => {
    expect(compassWord(0)).toBe('east');
    expect(compassWord(-Math.PI / 2)).toBe('north');
    expect(compassWord(Math.PI / 2)).toBe('south');
    expect(windWords(-Math.PI / 2, 0.5)).toBe('A fresh breeze from the north.');
  });
  it('two columns with headings; weather, harbour and news on the left, rumours on the right', () => {
    const g = gazette({ ...base, cells: [{ kind: 'squall', dx: 2000, dy: 0 }], visitors: ['Black Gull', 'Sea Wolf', 'Black Gull'], news: ['A sloop was sunk.'], wanted: [{ name: 'Red Heron', price: 240 }] });
    expect(g.masthead).toBe('THE HAVANA GAZETTE');
    expect(g.columns.map((c) => c.head)).toEqual(['THE SEA THIS DAY', 'RUMOURS AND NOTICES']);
    expect(g.columns[0]!.items[0]!.text).toContain('A squall 2.0 km to the east');
    expect(g.columns[0]!.items[1]!.text).toBe('Seen in the harbour today: Black Gull, Sea Wolf.');
    expect(g.columns[1]!.items[0]!.text).toContain('240 gold');
    expect(g.columns[1]!.items.length).toBe(4);
  });
  it('the rumours are the same all day and change with the day and the town', () => {
    expect(rumoursFor(1, 3)).toEqual(rumoursFor(1, 3));
    expect(rumoursFor(1, 3)).not.toEqual(rumoursFor(1, 4));
    expect(new Set(rumoursFor(2, 5).map((r) => r[0])).size).toBe(3);
  });
  it('a quiet day says so', () => {
    const g = gazette(base);
    expect(g.columns[0]!.items[0]!.text).toContain('Fair skies');
    expect(g.columns[0]!.items[1]!.text).toContain('quiet day');
  });
});
