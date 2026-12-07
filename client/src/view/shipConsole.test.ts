import { describe, expect, it } from 'vitest';
import { createWorld } from '../sim/world';
import { shipConsoleLines } from './shipConsole';

describe('ship console (M4f-2)', () => {
  it('lists the crew, the reserve and the boarding stock of a fresh ship', () => {
    const w = createWorld(3, 1);
    const me = w.ships[0]!;
    const lines = shipConsoleLines(w, me);
    expect(lines[0]).toMatch(/^SLOOP, GOLD \d+$/);
    expect(lines.join('\n')).toMatch(/CREW \d+ OF \d+/);
    expect(lines.join('\n')).toMatch(/ROPES \d+ {3}ITEMS \d+/);
    expect(lines.join('\n')).toMatch(/CHAIN \d+ {2}GRAPE \d+/);
  });

  it('follows the men lost and the veterancy', () => {
    const w = createWorld(3, 1);
    const me = w.ships[0]!;
    me.crew = 10;
    me.veterancy = 0.35;
    const text = shipConsoleLines(w, me).join('\n');
    expect(text).toContain('CREW 10 OF');
    expect(text).toContain('VETERANCY 35%');
  });
});
