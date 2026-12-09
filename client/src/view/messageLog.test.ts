import { describe, expect, it } from 'vitest';
import { overlaps } from './hudLayout';
import { hudLayout, touchButtonRects } from './hudLayout';
import { goalsAnchorPc, goalsButton, paperButton, windowLayout, clampOffset, clockText, displayLines, listRows, LOG_LIMIT, MessageLog, messagesLayout, stripText, visibleSlice } from './messageLog';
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

  it('cuts a strip line that is too long', () => {
    expect(stripText(msg(65), 40)).toBe('01:05 BOARDING WON!');
    expect(stripText(msg(65), 10)).toBe('01:05 BO..');
  });

  it('wraps the text of a message under its first line', () => {
    const lines = displayLines([msg(10, 'ONE TWO THREE FOUR FIVE SIX SEVEN EIGHT NINE')], 26);
    expect(lines[0]).toEqual({ text: '00:10 BOARDING WON!', good: true, first: true });
    expect(lines.length).toBeGreaterThan(2);
    for (const l of lines) expect(l.text.length).toBeLessThanOrEqual(26);
    expect(lines.slice(1).every((l) => !l.first && l.text.startsWith('      '))).toBe(true);
  });

  it('gives the list 3 to 10 rows by the screen height', () => {
    expect(listRows(240)).toBe(8);
    expect(listRows(100)).toBe(3);
    expect(listRows(1000)).toBe(10);
  });

  it('scrolls from the newest line up and stays inside', () => {
    expect(clampOffset(-4, 20, 5)).toBe(0);
    expect(clampOffset(99, 20, 5)).toBe(15);
    expect(clampOffset(3, 4, 5)).toBe(0);
    expect(visibleSlice(20, 5, 0)).toEqual({ from: 15, to: 20 });
    expect(visibleSlice(20, 5, 15)).toEqual({ from: 0, to: 5 });
    expect(visibleSlice(2, 5, 0)).toEqual({ from: 0, to: 2 });
  });
});

describe('messagesLayout', () => {
  const screens = {
    computer: { w: 683, h: 384, touch: false },
    ipad: { w: 590, h: 410, touch: true },
    iphone: { w: 520, h: 240, touch: true },
    iphoneWide: { w: 633, h: 292, touch: true },
    computerNarrow: { w: 520, h: 400, touch: false },
  };
  for (const [name, sc] of Object.entries(screens)) {
    for (const open of [false, true]) {
      it(`${name} (${open ? 'open' : 'closed'}): on the screen, clear of buttons and panels`, () => {
        const l = messagesLayout(sc.w, sc.h, sc.touch, open);
        const p = l.plate;
        expect(p.x).toBeGreaterThanOrEqual(0);
        expect(p.y).toBeGreaterThanOrEqual(0);
        expect(p.x + p.w).toBeLessThanOrEqual(sc.w);
        expect(p.y + p.h).toBeLessThanOrEqual(sc.h);
        expect(l.chars).toBeGreaterThan(12);
        const h = hudLayout(sc.w, sc.h, sc.touch);
        const fixed = [h.sound, h.chart, h.spyglass];
        if (!(sc.touch && open)) fixed.push(h.target); // (M4g-5: a phone's open list may cover the target card while you read it)
        if (sc.touch) {
          const b = touchButtonRects(sc.w, sc.h);
          fixed.push(...Object.values(b));
          for (const r of Object.values(b)) expect(overlaps(l.plate, r)).toBe(false);
        } else fixed.push(h.guns);
        for (const r of fixed) expect(overlaps(l.head, r)).toBe(false);
      });
    }
  }
});

describe('M4c-3 computer lists', () => {
  it('the open messages list and the goals block are equally wide; closed, messages is a small icon block', () => {
    const open = messagesLayout(683, 384, false, true);
    expect(open.plate.w).toBe(goalsAnchorPc(683, 384).w);
    const closed = messagesLayout(683, 384, false, false);
    expect(closed.plate.w).toBeLessThan(open.plate.w / 2);
    expect(closed.chars).toBe(open.chars);
  });
  it('the goals block stays at the bottom edge and does not touch the minimap above it', () => {
    for (const [w, h] of [[683, 384], [520, 400], [900, 500]] as const) {
      const a = goalsAnchorPc(w, h);
      const map = hudLayout(w, h, false).minimap;
      expect(overlaps({ x: a.x, y: a.y, w: a.w, h: 14 }, map)).toBe(false);
      expect(a.y + 14).toBeLessThanOrEqual(h);
      expect(a.y).toBeGreaterThanOrEqual(0);
    }
  });
  it('counts every message, also past the log limit', () => {
    const log = new MessageLog();
    for (let i = 0; i < LOG_LIMIT + 5; i++) log.add({ atSeconds: i, title: 'T', line: '', good: true });
    expect(log.total).toBe(LOG_LIMIT + 5);
    expect(log.items.length).toBe(LOG_LIMIT);
  });
});

describe('windowLayout', () => {
  for (const [w, h] of [[683, 384], [520, 240], [633, 292], [590, 410]] as const) {
    it(`${w}x${h}: the window fits, its cross is inside and rows are at least 3`, () => {
      const l = windowLayout(w, h);
      expect(l.panel.x + l.panel.w).toBeLessThanOrEqual(w);
      expect(l.panel.y + l.panel.h).toBeLessThanOrEqual(h);
      expect(l.close.x + l.close.w).toBeLessThanOrEqual(l.panel.x + l.panel.w);
      expect(l.list.y + l.rows * 10).toBeLessThanOrEqual(l.panel.y + l.panel.h);
      expect(l.rows).toBeGreaterThanOrEqual(3);
      expect(l.chars).toBeGreaterThan(30);
    });
  }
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
