import { describe, expect, it } from 'vitest';
import { overlaps } from './hudLayout';
import { hudLayout, touchButtonRects } from './hudLayout';
import { goalsButton, goalsIconPc, messagesIcon, paperButton, clockText, LOG_LIMIT, MessageLog, PAGE_SIZE, pageCount, pageOf, keptInLog } from './messageLog';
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

describe('the pages of MESSAGES (your wish 22 Dec)', () => {
  const items = Array.from({ length: 45 }, (_, i) => msg(i + 100));
  it('keeps 100 at most and counts the pages', () => {
    expect(LOG_LIMIT).toBe(100);
    expect(pageCount(0, PAGE_SIZE.computer)).toBe(1);
    expect(pageCount(100, PAGE_SIZE.computer)).toBe(5);
    expect(pageCount(45, PAGE_SIZE.phone)).toBe(5);
  });
  it('page 0 holds the newest, the last page the rest, each with the number of its newest', () => {
    const first = pageOf(items, 145, 0, 20);
    expect(first.items.map((m) => m.atSeconds)).toEqual(items.slice(25).map((m) => m.atSeconds));
    expect(first.last).toBe(145);
    const last = pageOf(items, 145, 2, 20);
    expect(last.items.length).toBe(5);
    expect(last.items[0]!.atSeconds).toBe(100);
    expect(last.last).toBe(105);
    expect(pageOf(items, 145, 9, 20)).toEqual(last);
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

describe('UI-9: only the important messages are kept', () => {
  it('the night, a sighting, the helmsman and a port fee are not kept', () => {
    const log = new MessageLog();
    for (const title of ['NIGHT FALLS', 'ENEMY IN SIGHT', 'LOOKOUT', 'ALARM!', 'PORT FEE: 10 GOLD', 'NASSAU FIRES ON YOU']) log.add({ atSeconds: 1, title, line: '', good: true });
    expect(log.items).toHaveLength(0);
    expect(log.total).toBe(0);
  });
  it('gold, jobs, boarding, a village lost and anything new are kept', () => {
    for (const title of ['JOB TAKEN', 'CARGO SOLD: +80 GOLD', 'BOARDED!', 'PRIZE SOLD!', 'WANTED!', 'NASSAU LOST', 'RUMOUR', 'SOMETHING NEW']) expect(keptInLog(title)).toBe(true);
  });
});
