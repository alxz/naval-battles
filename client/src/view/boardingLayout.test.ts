// M4e-3: the boarding screen's layout and the rules of its controls.
import { describe, expect, it } from 'vitest';
import { committedMax, itemsUsed } from '../sim/boarding2';
import { WAVE } from '../sim/data';
import { boardingLayout, inside, row, sliderKnobX, sliderValueAt } from './boardingLayout';
import type { Rect } from './boardingLayout';
import { autoPlan, enemyBand, menPerFigure, nextRansomShare, nextStyle, presetPlan, reportLines, setSlider, sliderMax, toggleItem } from './boardingPlan';
import type { PlanContext } from './boardingPlan';

function overlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

describe('M4e-3 boarding layout', () => {
  for (const [w, h] of [[519, 240], [400, 240], [711, 400], [1024, 400]] as const) {
    it(`${w} x ${h}: everything on the screen, no control over another, the scene tall enough`, () => {
      const l = boardingLayout(w, h);
      const controls = [...l.sliders, l.style, ...l.items, ...l.presets, l.auto, l.ransom, l.leave, l.action, l.header];
      for (const r of [...controls, l.scene]) {
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.y).toBeGreaterThanOrEqual(0);
        expect(r.x + r.w).toBeLessThanOrEqual(w);
        expect(r.y + r.h).toBeLessThanOrEqual(h);
        expect(r.w).toBeGreaterThan(10);
      }
      for (let i = 0; i < controls.length; i++) for (let j = i + 1; j < controls.length; j++) expect(overlap(controls[i]!, controls[j]!)).toBe(false);
      expect(l.scene.h).toBeGreaterThan(h * 0.4);
      expect(l.big).toBe(h >= 330);
    });
  }
  it('a row fills its width exactly', () => {
    const r = row(10, 0, 300, 20, [1, 2, 1], 4);
    expect(r[0]!.x).toBe(10);
    expect(r[2]!.x + r[2]!.w).toBe(310);
  });
  it('a slider: the touch gives a value, the value a knob place, at both ends', () => {
    const r = { x: 0, y: 0, w: 108, h: 20 };
    expect(sliderValueAt(r, 0, 30)).toBe(0);
    expect(sliderValueAt(r, 200, 30)).toBe(30);
    expect(sliderValueAt(r, sliderKnobX(r, 12, 30), 30)).toBe(12);
    expect(inside(r, 5, 5)).toBe(true);
  });
});

describe('M4e-3 plan controls', () => {
  const c: PlanContext = { crew: 60, ropeStock: 12, items: 4, ropesNow: 0, thrown: false };
  it('every slider stays inside the committed men; more boarders bring more ropes; holders never more than ropes', () => {
    let p = presetPlan('balanced', c, undefined);
    p = setSlider(p, c, 'boarders', 999);
    expect(p.boarders + p.snipers + p.holders).toBeLessThanOrEqual(committedMax(60));
    p = setSlider(p, c, 'boarders', 20);
    p = setSlider(p, c, 'ropes', 99);
    expect(p.ropes).toBe(sliderMax(p, c, 'ropes'));
    p = setSlider(p, c, 'holders', 99);
    expect(p.holders).toBeLessThanOrEqual(p.ropes);
  });
  it('after the first wave the ropes are what still holds', () => {
    const later: PlanContext = { ...c, ropesNow: 3, thrown: true };
    const p = setSlider(presetPlan('rush', later, 'hold'), later, 'ropes', 9);
    expect(p.ropes).toBe(3);
    expect(sliderMax(p, later, 'holders')).toBeLessThanOrEqual(3);
  });
  it('items: on while the hold has them', () => {
    let p = { ...presetPlan('careful', { ...c, items: 1 }, undefined), grape: false, grenades: false, armour: false, rum: false };
    p = toggleItem(p, { ...c, items: 1 }, 'rum');
    expect(p.rum).toBe(true);
    p = toggleItem(p, { ...c, items: 1 }, 'grape');
    expect(p.grape).toBe(false);
    expect(itemsUsed(p)).toBe(1);
  });
  it('presets: RUSH sends more boarders than CAREFUL; the style beats the enemy last one', () => {
    expect(presetPlan('rush', c, undefined).boarders).toBeGreaterThan(presetPlan('careful', c, undefined).boarders);
    expect(presetPlan('balanced', c, 'hold').style).toBe('volley');
    expect(nextStyle('hold')).toBe('rush');
  });
  it('AUTO: a strong crew rushes, a weak one is careful', () => {
    expect(autoPlan(c, 20, 0.75, undefined).boarders).toBeGreaterThan(autoPlan(c, 80, 0.75, undefined).boarders);
  });
  it('the enemy band holds the real number and is the same for the whole wave', () => {
    const band = enemyBand(40, 2);
    expect(band).toBe(enemyBand(40, 2));
    const [lo, hi] = band.replace('~', '').split('-').map(Number);
    expect(lo!).toBeLessThanOrEqual(40);
    expect(hi!).toBeGreaterThanOrEqual(40);
  });
  it('ransom shares in order, then none', () => {
    expect(nextRansomShare(0)).toBe(WAVE.parleyShares[0]);
    expect(nextRansomShare(WAVE.maxParleys)).toBeNull();
  });
  it('report lines fit a phone line (at most 32 letters) and say what happened', () => {
    const lines = reportLines({ wave: 2, lostA: 12, lostD: 30, ropesCut: 2, ropesLeft: 4, crossed: 24, broke: true, decks: true, officerA: true, officerD: true, styleA: 'volley', styleD: 'hold', styleWinner: 'attacker' });
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(32);
    expect(lines.join(' ')).toContain('DECKS');
    expect(menPerFigure(180)).toBe(7);
  });
});
