// L10N-1: the first screens in the three languages: every word inside its button, every line inside its window.
import { afterEach, describe, expect, it } from 'vitest';
import sidesJson from '../data/sides.json';
import type { World } from '../sim/types';
import { HOWTO, howto } from './howto';
import { CAREER_INTRO, CAREER_LABELS, CAREER_NOTES, careerPanel, careerWords } from './careerView';
import { LANGS, LANG_NAMES, speak, tr } from './lang';
import { languageLayout } from './languageLayout';
import { latinKey } from './latinKey';
import { battleLines } from './pauseStats';
import type { BattleShipRow } from './pauseStats';
import type { SessionSnapshot } from './sessionSave';
import { SPLASH_LABELS, scrollWords, splashLayout } from './splash';
import type { SplashButton } from './splash';
import { howLayout, inside, sideLayout, wrapText } from './titleLayout';
import type { Rect } from './titleLayout';

afterEach(() => speak(null));

const SCREENS: readonly (readonly [number, number, boolean])[] = [[640, 360, false], [640, 400, false], [711, 400, false], [590, 410, false], [563, 260, true], [520, 240, true], [480, 240, true], [427, 240, true]];
const within = (r: Rect, w: number, h: number): boolean => r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;
const apart = (a: Rect, b: Rect): boolean => a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y;

for (const l of LANGS) {
  describe(`L10N-1 the screens in ${LANG_NAMES[l]}`, () => {
    it('title: the button of the language and the five buttons side by side, their words inside', () => {
      speak(l);
      for (const [w, h, phone] of SCREENS) {
        const s = splashLayout(w, h, phone);
        const rects = [s.lang, ...Object.values(s.buttons)];
        for (const r of rects) expect(within(r, w, h), `${w} ${JSON.stringify(r)}`).toBe(true);
        rects.forEach((a, i) => rects.slice(i + 1).forEach((b) => expect(apart(a, b), `${w}`).toBe(true)));
        for (const k of Object.keys(SPLASH_LABELS) as SplashButton[]) expect(tr(SPLASH_LABELS[k]).length * 8 + 4).toBeLessThanOrEqual(s.buttons[k].w);
      }
    });
    it('title: the words stay on the paper of the scrolls', () => {
      speak(l);
      for (const phone of [false, true]) for (const kind of ['pirate', 'officer'] as const) for (const t of scrollWords(kind, phone)) expect(t.text.length * (t.narrow ? 7 : t.size), t.text).toBeLessThanOrEqual(phone ? 72 : 112);
    });
    it('the sides: the four rows fit, BACK does not cover the header', () => {
      speak(l);
      const items = sidesJson.sides.map((x) => ({ side: x.side, label: tr(x.label), text: tr(x.text) }));
      for (const [w, h] of [[640, 360], [563, 260], [520, 240]] as const) {
        const s = sideLayout(w, h, items);
        for (const r of s.rows) expect(within(r.button, w, h) && r.textY + r.lines.length * 11 <= h, `${w}x${h} ${r.side}`).toBe(true);
        expect(within(s.back, w, h)).toBe(true);
        expect(w / 2 + tr(sidesJson.header).length * 8 <= s.back.x || s.back.y > s.headY + 16, `${w}`).toBe(true);
      }
    });
    it('HOW: as many lines as in English, none too long, the buttons apart', () => {
      speak(l);
      for (const k of ['pc', 'touch'] as const) {
        expect(howto()[k].length).toBe(HOWTO.en[k].length);
        howto()[k].forEach((page, i) => {
          expect(page.length, `${k} ${i}`).toBeLessThanOrEqual(HOWTO.en[k][i]!.length);
          for (const line of page) expect(line.length, line).toBeLessThanOrEqual(k === 'pc' ? 58 : 51);
          expect(page.join('')).toMatch(/^[\x20-\x7e\u00a1-\u00ffŒœА-ЯЁ]+$/);
        });
      }
      for (const [w, h] of [[640, 360], [563, 260], [427, 240]] as const) {
        const p = howLayout(w, h);
        expect(apart(p.back, p.next) && apart(p.next, p.toggle)).toBe(true);
        expect(wrapText(howto().goal, 58).length).toBe(1);
      }
    });
    it('career: the lines and the buttons stand inside the panel', () => {
      speak(l);
      const world = { tick: 600 * 30 * 60, career: { shipId: 0, sunk: 12, taken: 11, xp: 900 }, ships: [{ id: 0, shipClass: 'brigantine', gold: 12345, foes: ['england', 'spain', 'france', 'netherlands', 'pirates'] }], jobBook: { done: [23] } } as unknown as World;
      const words = careerWords({ world } as SessionSnapshot);
      for (const line of [...words, ...CAREER_INTRO.map((x) => tr(x)), ...Object.values(CAREER_NOTES).map((x) => tr(x)), tr('SAVED: {0}', 'CSGP-CAREER-2026-12-29.JSON')]) expect(line.length, line).toBeLessThanOrEqual(61);
      for (const [w, h] of [[640, 360], [563, 260], [512, 240]] as const) for (const kept of [true, false]) for (const sure of [true, false]) {
        const p = careerPanel(w, h, 5, kept, sure);
        for (const r of kept ? [p.go, p.fresh, p.save, p.load, p.back] : [p.fresh, p.load, p.back]) expect(inside(p.plate, r.x, r.y) && r.x + r.w <= p.plate.x + p.plate.w, `${w} ${tr(CAREER_LABELS.sure)}`).toBe(true);
      }
    });
    it('pause: the columns of the ships stand under their heads, 38 letters a line', () => {
      speak(l);
      const row = (name: string, shipClass: string, o: Partial<BattleShipRow> = {}): BattleShipRow => ({ name, shipClass, hullShare: 1, sailShare: 0.5, crewShare: 0.07, sunk: false, gone: false, ...o });
      const t = battleLines('99:59', row('YOU', 'sloop'), [row("PARROT'S WILL", 'frigate'), row('BRIGANTINE 7', 'brigantine', { sunk: true }), row('X', 'fluyt', { gone: true })], tr('hits: you {0}  enemy {1}', 12, 34), 21);
      const head = t.head[2]!;
      expect(head.length).toBe(t.rows[0]!.length);
      expect(head.length).toBe(38);
      for (const x of t.rows.slice(0, 4)) expect(x.length, x).toBeLessThanOrEqual(38);
      expect(t.rows[1]!.indexOf("PARROT'S WILL")).toBe(6);
      if (l !== 'en') expect([...t.head, t.rows[0], t.rows.at(-1)].join('')).not.toMatch(/time |ship |hull|crew|YOU|more/);
    });
  });
}

describe('L10N-1 the window of the languages and the keys', () => {
  it('fits the smallest phone', () => {
    for (const [w, h] of SCREENS) {
      const p = languageLayout(w, h, true);
      for (const r of [p.panel, ...p.rows]) expect(within(r, w, h)).toBe(true);
      expect(p.noteY).toBeGreaterThanOrEqual(p.rows[2]!.y + p.rows[2]!.h);
    }
  });
  it('a key of a Russian keyboard is its Latin letter; a Latin keyboard keeps its own', () => {
    expect(latinKey({ key: 'р', code: 'KeyH' })).toBe('h');
    expect(latinKey({ key: 'Р', code: 'KeyH' })).toBe('h');
    expect(latinKey({ key: 'a', code: 'KeyQ' })).toBe('a'); // AZERTY
    expect(latinKey({ key: 'Escape', code: 'Escape' })).toBe('escape');
    expect(latinKey({ key: '2', code: 'Digit2' })).toBe('2');
  });
});
