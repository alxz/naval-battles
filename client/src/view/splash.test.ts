import { describe, expect, it } from 'vitest';
import { LANGS, speak } from './lang';
import { patrol, randomSide, scrollWords, splashLayout, TITLE_LINES } from './splash';
import type { Rect } from './titleLayout';

const SIZES: [number, number, boolean][] = [[520, 240, true], [568, 240, true], [640, 400, false], [711, 400, false], [1000, 500, false], [400, 240, true], [800, 450, false]];

function within(r: Rect, w: number, h: number): boolean {
  return r.x + r.w > 0 && r.y >= 0 && r.x < w && r.y + r.h <= h;
}
function overlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

describe('TS-1 the splash layout', () => {
  it('KID-1: the six buttons fit in every language, the longer words too', () => {
    for (const lang of LANGS) {
      speak(lang);
      for (const [w, h, phone] of SIZES) {
        const all = Object.values(splashLayout(w, h, phone).buttons);
        expect(all.length).toBe(6);
        all.forEach((r, i) => expect(r.x + r.w, `${lang} ${w}x${h}`).toBeLessThanOrEqual(all[i + 1]?.x ?? w));
      }
    }
    speak(null);
  });
  for (const [w, h, phone] of SIZES) {
    it(`${w} x ${h}: buttons inside the screen, clear of each other and of the scrolls' faces`, () => {
      const l = splashLayout(w, h, phone);
      const keys = ['career', 'solo', 'lan', 'arena', 'how', 'kids'] as const;
      for (const k of keys) {
        expect(l.buttons[k].x).toBeGreaterThanOrEqual(0);
        expect(l.buttons[k].x + l.buttons[k].w).toBeLessThanOrEqual(w);
        expect(l.buttons[k].y + l.buttons[k].h).toBeLessThanOrEqual(h);
        expect(overlap(l.buttons[k], l.scrollL)).toBe(false);
        expect(overlap(l.buttons[k], l.scrollR)).toBe(false);
      }
      for (let i = 0; i + 1 < keys.length; i++) expect(l.buttons[keys[i]!].x + l.buttons[keys[i]!].w).toBeLessThanOrEqual(l.buttons[keys[i + 1]!].x);
      expect(within(l.scrollL, w, h)).toBe(true);
      expect(within(l.scrollR, w, h)).toBe(true);
      expect(l.scrollL.y + l.scrollL.h).toBeLessThanOrEqual(l.band.y);
    });
    it(`${w} x ${h}: the name fits the screen and does not run over a scroll`, () => {
      const l = splashLayout(w, h, phone);
      const wide = Math.max(...TITLE_LINES.map((s) => s.length)) * l.titleSize;
      expect(wide).toBeLessThanOrEqual(w - 16);
      const left = Math.round(w / 2 - wide / 2);
      const right = left + wide;
      for (const s of [l.scrollL, l.scrollR]) {
        const across = left < s.x + s.w - 4 && right > s.x + 4;
        if (across) expect(s.y).toBeGreaterThanOrEqual(l.titleBottom - 8); // the scroll starts below the two lines
      }
    });
    it(`${w} x ${h}: the Dutchman has a lane between the scrolls`, () => {
      const l = splashLayout(w, h, phone);
      expect(l.ghostLane.max).toBeGreaterThanOrEqual(l.ghostLane.min);
    });
  }
  it('a computer gets a bigger name than a phone', () => {
    expect(splashLayout(711, 400, false).titleSize).toBeGreaterThan(splashLayout(520, 240, true).titleSize);
  });
  it('the ship stands under the name, on a phone too', () => {
    for (const [w, h, phone] of SIZES) expect(splashLayout(w, h, phone).shipY).toBeGreaterThanOrEqual(splashLayout(w, h, phone).titleBottom - 8);
    const l = splashLayout(711, 400, false);
    expect(l.shipY).toBeGreaterThanOrEqual(l.titleBottom - 8);
  });
});

describe('TS-1 the scroll words', () => {
  it('fit the scroll width in the pixel font', () => {
    for (const phone of [false, true]) {
      const wScroll = splashLayout(640, phone ? 240 : 400, phone).scrollL.w;
      for (const kind of ['pirate', 'officer'] as const) for (const t of scrollWords(kind, phone)) expect(t.text.length * t.size).toBeLessThanOrEqual(wScroll - 8);
    }
  });
});

describe('TS-1 the Flying Dutchman patrol', () => {
  const P = (t: number) => patrol(t, 100, 300, 10, 2); // a leg takes 20 s, a turn 2 s, a cycle 44 s
  it('starts at the right end and sails left', () => {
    expect(P(0)).toEqual({ x: 300, facing: 'left', squash: 1 });
    expect(P(10).x).toBe(200);
    expect(P(10).facing).toBe('left');
  });
  it('turns at the left end: squeezes to edge-on, then opens the other way', () => {
    expect(P(21).x).toBe(100);
    expect(P(21).squash).toBeCloseTo(0, 5);
    expect(P(20.5).facing).toBe('left');
    expect(P(21.5).facing).toBe('right');
    expect(P(22).squash).toBe(1);
  });
  it('sails right, turns at the right end and goes on in a loop', () => {
    expect(P(32)).toEqual({ x: 200, facing: 'right', squash: 1 });
    expect(P(43).x).toBe(300);
    expect(P(43).squash).toBeCloseTo(0, 5);
    expect(P(44)).toEqual(P(0));
    expect(P(44 + 10)).toEqual(P(10));
  });
  it('never leaves the lane', () => {
    for (let t = 0; t < 200; t += 0.37) {
      const p = P(t);
      expect(p.x).toBeGreaterThanOrEqual(100);
      expect(p.x).toBeLessThanOrEqual(300);
      expect(p.squash).toBeGreaterThanOrEqual(0);
      expect(p.squash).toBeLessThanOrEqual(1);
    }
  });
  it('a lane of no width does not break', () => {
    expect(patrol(5, 100, 100, 10, 2).x).toBe(100);
    expect(patrol(5, 100, 300, 0, 0).x).toBe(300);
  });
});

describe('TS-1 RANDOM side', () => {
  it('maps a number in [0, 1) to one side, evenly', () => {
    const s = ['pirate', 'navy', 'renegade'] as const;
    expect(randomSide(s, 0)).toBe('pirate');
    expect(randomSide(s, 0.34)).toBe('navy');
    expect(randomSide(s, 0.99)).toBe('renegade');
    expect(randomSide(s, 1)).toBe('renegade');
  });
});
