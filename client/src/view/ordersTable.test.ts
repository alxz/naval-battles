// SO-1: the words and the room of the standing orders window.
import { describe, expect, it } from 'vitest';
import { ORDER_PRESETS } from '../sim/orders';
import { loadOrders, SHORT_WORDS, orderRows, ordersLayout, presetButtons, sameOrders } from './ordersTable';
import { charWidth } from './messageSize';

describe('the standing orders window', () => {
  it('one button of every row is pressed; a press changes that row only', () => {
    const o = ORDER_PRESETS.careful;
    for (const row of orderRows(o)) expect(row.buttons.filter((b) => b.on)).toHaveLength(1);
    const legend = orderRows(o).find((r) => r.label === 'LEGEND')!;
    expect(legend.buttons.map((b) => b.label)).toEqual(['GO ON', 'EVADE', 'STOP, BELL', 'ATTACK']);
    expect(orderRows(o).find((r) => r.label === 'VILLAGE THAT FIRES')!.buttons.map((b) => b.label)).toEqual(['GO ROUND', 'GO ON', 'SILENCE', 'AND LAND']);
    expect(legend.buttons[2]!.next).toEqual({ ...o, legend: 'stop' });
  });
  it('the ready sets: the one in force is pressed, a mix presses none', () => {
    expect(presetButtons(ORDER_PRESETS.hunter).map((b) => b.on)).toEqual([false, false, true]);
    expect(presetButtons({ ...ORDER_PRESETS.hunter, legend: 'stop' }).some((b) => b.on)).toBe(false);
  });
  it('fits a phone, a tablet and a computer; the words fit their buttons', () => {
    for (const [w, h, touch] of [[563, 260, true], [520, 240, true], [590, 410, true], [640, 360, false]] as const) {
      const l = ordersLayout(w, h, touch);
      expect(l.x).toBeGreaterThanOrEqual(0);
      expect(l.y + l.h).toBeLessThanOrEqual(h);
      expect('STOP, BELL'.length * charWidth(8)).toBeLessThanOrEqual(l.buttonW - 2);
      expect('KEEP THE ROUTE'.length * charWidth(8)).toBeLessThanOrEqual(l.presetW - 4);
    }
  });
  it('big letters: the short words fit, on a phone too; a phone gives the sheet the whole screen', () => {
    for (const [w, h, touch] of [[520, 240, true], [633, 292, true], [590, 410, true], [640, 360, false]] as const) {
      const l = ordersLayout(w, h, touch, true);
      expect(l.x).toBeGreaterThanOrEqual(0);
      expect(l.y + l.h).toBeLessThanOrEqual(h);
      expect(l.rowsY + 6 * l.rowH).toBeLessThanOrEqual(l.h);
      const word = (t: string): number => (SHORT_WORDS[t] ?? t).length * charWidth(16);
      for (const row of orderRows(ORDER_PRESETS.careful)) {
        expect(word(row.label)).toBeLessThanOrEqual(l.labelW);
        for (const b of row.buttons) expect(word(b.label)).toBeLessThanOrEqual(l.buttonW - 4);
      }
      for (const b of presetButtons(ORDER_PRESETS.careful)) expect(word(b.label)).toBeLessThanOrEqual(l.presetW - 4);
      if (touch) expect(l.h).toBe(h - 4);
    }
  });
  it('without a browser store: the careful set', () => {
    expect(sameOrders(loadOrders(), ORDER_PRESETS.careful)).toBe(true);
    expect(sameOrders(null, ORDER_PRESETS.careful)).toBe(false);
  });
});
