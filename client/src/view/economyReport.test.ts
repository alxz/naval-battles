import { describe, expect, it } from 'vitest';
import { newEconomy } from '../sim/economy';
import { createWorld } from '../sim/world';
import { economyReport } from './economyReport';

describe('E1-4: the economy window text', () => {
  const ports = [{ name: 'Havana', owner: 'spain' }, { name: 'Port Royal', owner: 'england' }, { name: 'English Harbour', owner: 'england' }];

  it('a line for every nation and every port, with the Dutch guild purse', () => {
    const w = createWorld(1, 3);
    w.economy = newEconomy(3);
    w.economy.ports[1]!.treasury = 900;
    w.economy.ports[2]!.treasury = 100;
    w.economy.guild!.treasury = 4321;
    const text = economyReport(w, ports, '0:10').join('\n');
    expect(text).toContain('ECONOMY 0:10');
    expect(text).toMatch(/england\s+2\s+1000/); // two ports added up
    expect(text).toMatch(/Dutch guild\s+-\s+4321/);
    for (const p of ports) expect(text).toContain(p.name);
  });

  it('says so when the world has no money yet', () => {
    expect(economyReport(createWorld(1, 3), ports, '0:00').join('\n')).toContain('no money');
  });
});
