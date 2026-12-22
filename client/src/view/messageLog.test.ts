import { describe, expect, it } from 'vitest';
import { overlaps } from './hudLayout';
import { hudLayout, touchButtonRects } from './hudLayout';
import { goalsButton, goalsIconPc, messagesIcon, paperButton, clockText, LOG_LIMIT, MessageLog } from './messageLog';
import type { LogMessage } from './messageLog';

const msg = (n: number, line = 'YOU LOST 5 MEN, THEY LOST 8'): LogMessage => ({ atSeconds: n, title: 'BOARDING WON!', line, good: true });

describe('messageLog', () => {
  it('keeps the newest messages and counts changes', () => {
    const log = new MessageLog();
    for (let i = 0; i < LOG_LIMIT + 5; i++) log.add(msg(i));
    expect(log.items.length).toBe(LOG_LIMIT);
    expect(log.items[0]!.atSeconds).toBe(5);
    expect(log.version).toBe(LOG_LIMIT + 5);
    log.clear();
    expect(log.items.length).toBe(0);
  });

  it('writes the game time as MM:SS', () => {
    expect(clockText(0)).toBe('00:00');
    expect(clockText(75.9)).toBe('01:15');
    expect(clockText(6000)).toBe('100:00');
    expect(clockText(-3)).toBe('00:00');
  });

});

describe('the GOALS and MESSAGES icons', () => {
  it('a computer: one under the other, clear of the panels', () => {
    const g = goalsIconPc();
    const m = messagesIcon(683, 384, false, g.y + g.h + 4);
    expect(overlaps(g, m)).toBe(false);
    const h = hudLayout(683, 384, false);
    for (const r of [h.sound, h.chart, h.target, h.ship]) for (const q of [g, m]) expect(overlaps(q, r)).toBe(false);
  });
  it('counts every message, also past the log limit', () => {
    const log = new MessageLog();
    for (let i = 0; i < LOG_LIMIT + 5; i++) log.add({ atSeconds: i, title: 'T', line: '', good: true });
    expect(log.total).toBe(LOG_LIMIT + 5);
    expect(log.items.length).toBe(LOG_LIMIT);
  });
});

describe('M4g-5 the icon column on a phone', () => {
  for (const [w, h] of [[520, 240], [633, 292], [590, 410]] as const) {
    it(`${w} x ${h}: GOALS stands right above MESSAGES, both clear of the buttons and the top panel`, () => {
      const g = goalsButton(w, h);
      const m = paperButton(w, h);
      expect(g.x).toBe(m.x);
      expect(g.y + g.h).toBeLessThan(m.y);
      expect(g.y).toBeGreaterThanOrEqual(0);
      const b = touchButtonRects(w, h);
      for (const r of Object.values(b)) {
        expect(overlaps(g, r)).toBe(false);
        expect(overlaps(m, r)).toBe(false);
      }
      const t = hudLayout(w, h, true).target;
      expect(overlaps(g, t)).toBe(false);
    });
  }
});
