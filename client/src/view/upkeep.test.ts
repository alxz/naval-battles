import { describe, expect, it } from 'vitest';
import { startCareer } from '../sim/career';
import { PORTS } from '../sim/port';
import type { ShipState, SimEvent } from '../sim/types';
import { stepUpkeep } from '../sim/upkeep';
import { createWorld } from '../sim/world';
import { portCardView } from './portCard';
import { portTiles } from './portTiles';
import { shipCard } from './shipConsole';
import { shortMessage } from './shortMessage';
import { guardMessage, upkeepMessage } from './upkeep';

const e = (o: object): SimEvent => ({ type: 'upkeep', shipId: 1, ...o }) as SimEvent;

describe('ECO-1a: the words of wages and food', () => {
  it('the bill at dawn, long and short', () => {
    const say = (o: object): [string, string, string | undefined] => {
      const m = upkeepMessage(e(o), 1)!;
      const s = shortMessage(m);
      return [m.title, s.words, s.value?.text];
    };
    const dawn = { what: 'dawn', gold: 60, owed: 0, days: 4, men: 0, hungry: false };
    expect(say(dawn)).toEqual(['WAGES 60 GOLD, FOOD FOR 4 DAYS', 'FOOD: 4 DAYS', '-60']);
    expect(say({ ...dawn, days: 1 })).toEqual(['FOOD FOR 1 DAY ONLY', 'FOOD: 1 DAY!', '-60']);
    expect(say({ ...dawn, days: 0 })).toEqual(['THE LAST FOOD IS EATEN', 'FOOD IS OUT!', '-60']);
    expect(say({ ...dawn, owed: 25 })).toEqual(['WAGES NOT PAID: 25 GOLD SHORT', 'NO WAGES!', '-25']);
    expect(say({ ...dawn, hungry: true, men: 3 })).toEqual(['NO FOOD: 3 MEN LOST', 'NO FOOD!', '-3']);
    expect(say({ what: 'left', men: 1 })).toEqual(['1 MAN LEFT YOU', 'MEN LEFT!', '-1']);
    expect(say({ what: 'paid', gold: 25 })).toEqual(['WAGES PAID: 25 GOLD', 'WAGES PAID', '-25']);
    expect(upkeepMessage(e(dawn), 2)).toBeNull();
  });

  it('ECO-1c: the guards of his villages, long and short', () => {
    const say = (o: object): [string, string, string | undefined, boolean] => {
      const m = guardMessage({ type: 'guardPay', shipId: 1, gold: 0, owed: 0, men: 0, ...o } as SimEvent, 1, () => 'Samana')!;
      const s = shortMessage(m);
      return [m.title, s.words, s.value?.text, m.toast];
    };
    expect(say({ gold: 45 })).toEqual(['VILLAGE GUARDS PAID: 45 GOLD', expect.any(String), expect.anything(), false]);
    expect(say({ villageId: 3, owed: 12 })).toEqual(['SAMANA: THE GUARD IS NOT PAID', 'GUARD UNPAID', '-12', true]);
    expect(say({ villageId: 3, owed: 12, men: 1 })).toEqual(['SAMANA: 1 MAN OF THE GUARD LEFT', 'GUARD LEFT!', '-1', true]);
    expect(guardMessage(e({ what: 'dawn' }), 1, () => '')).toBeNull();
  });

  it('the port card and the ship card tell them in a career only', () => {
    const w = createWorld(5, 1);
    const me = w.ships[0] as ShipState;
    const view = (): ReturnType<typeof portCardView> => portCardView({ world: w, ports: PORTS, index: 0, viewer: me, finance: false });
    expect(view().serviceActions).toBeUndefined();
    startCareer(w, me);
    stepUpkeep(w, w.career!, me);
    expect(view().serviceActions?.map((a) => a.id)).toEqual(['food:10', 'crew:0.5', 'share:always']);
    expect(view().tabs.find((t) => t.id === 'services')?.rows[0]).toMatchObject({ label: 'Food aboard' });
    expect(portTiles(view()).find((t) => t.id === 'repair')?.badge).toBe('');
    w.career!.upkeep!.rations = 0;
    expect(portTiles(view()).find((t) => t.id === 'repair')?.badge).toBe('!');
    expect(shipCard(w, me).sections.map((s) => s.title)).toContain('WAGES AND FOOD');
  });
});
