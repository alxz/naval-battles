// M4e-3: the boarding screen's layout and the rules of its controls.
import { describe, expect, it } from 'vitest';
import { committedMax, itemsUsed } from '../sim/boarding2';
import { WAVE } from '../sim/data';
import { boardingLayout, inside, row, sliderKnobX, sliderValueAt } from './boardingLayout';
import type { Rect } from './boardingLayout';
import { autoPlan, enemyBand, menPerFigure, nextRansomShare, nextStyle, presetPlan, reportLines, setSlider, sliderMax, toggleItem, waveResultCard } from './boardingPlan';
import type { PlanContext } from './boardingPlan';

function overlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

describe('M4e-3 boarding layout', () => {
  for (const [w, h] of [[519, 240], [400, 240], [711, 400], [1024, 400]] as const) {
    it(`${w} x ${h}: everything on the screen, no control over another, the scene tall enough`, () => {
      const l = boardingLayout(w, h);
      const controls = [...l.sliders, l.style, ...l.items, ...l.presets, l.auto, l.ransom, l.leave, l.action, l.header, l.logButton, l.soundButton, l.modeButton];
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
  for (const [w, h] of [[519, 240], [400, 240], [568, 320]] as const) {
    it(`M4c-5 phone ${w} x ${h}: ONE preset button, the items in a column inside the scene, the preset list on the screen`, () => {
      const l = boardingLayout(w, h);
      expect(l.presets.length).toBe(1);
      expect(l.presetMenu.length).toBe(3);
      for (const r of l.items) {
        expect(r.x).toBeGreaterThanOrEqual(l.scene.x);
        expect(r.x + r.w).toBeLessThanOrEqual(l.scene.x + l.scene.w);
        expect(r.y).toBeGreaterThanOrEqual(l.scene.y);
        expect(r.y + r.h).toBeLessThanOrEqual(l.scene.y + l.scene.h);
        expect(r.x).toBeGreaterThanOrEqual(l.log.x + l.log.w); // the log line is left of the column
        expect(r.w).toBeGreaterThanOrEqual(39);
        expect(r.x).toBe(l.items[0]!.x); // one column
      }
      for (let i = 1; i < l.items.length; i++) expect(l.items[i]!.y).toBeGreaterThan(l.items[i - 1]!.y + l.items[i - 1]!.h - 1);
      for (const r of l.presetMenu) {
        expect(r.x + r.w).toBeLessThanOrEqual(w);
        expect(r.y).toBeGreaterThanOrEqual(l.scene.y);
      }
      expect(l.sliders[0]!.h).toBeGreaterThanOrEqual(46);
      // M4c-7: the three buttons in a column at the left edge of the scene (log, sound, labels), as big as the items
      const col = [l.logButton, l.soundButton, l.modeButton];
      for (let i = 0; i < 3; i++) {
        const b = col[i]!;
        expect(b.x).toBe(l.scene.x + 2);
        expect(b.w).toBe(l.items[0]!.w);
        expect(b.h).toBe(l.items[0]!.h);
        expect(b.y + b.h).toBeLessThanOrEqual(l.scene.y + l.scene.h);
        if (i > 0) expect(b.y).toBeGreaterThan(col[i - 1]!.y + col[i - 1]!.h - 1);
      }
      expect(col[2]!.y + col[2]!.h).toBeLessThanOrEqual(l.log.y); // above the log bar
    });
  }
  it('a big screen keeps its three preset buttons and no list', () => {
    const l = boardingLayout(1024, 400);
    expect(l.presets.length).toBe(3);
    expect(l.presetMenu.length).toBe(0);
  });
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

import { CUTTERS_BEFORE, autoAnswer, autoDefence, defSliderMax, presetDefencePlan, ransomGold, setDefSlider, toggleDefItem } from './boardingPlan';
import type { DefContext } from './boardingPlan';

describe('M4e-4 defence controls', () => {
  const c: DefContext = { crew: 50, items: 4, ropes: 0, thrown: false };
  it('the lines never hold more men than aboard; cutters: a share of the crew before the ropes, 2 a rope after', () => {
    let p = presetDefencePlan('balanced', c, undefined);
    p = setDefSlider(p, c, 'line1', 999);
    expect(p.line1 + p.line2 + p.snipers + p.cutters).toBeLessThanOrEqual(50);
    expect(defSliderMax(p, c, 'cutters')).toBeLessThanOrEqual(Math.floor(50 * CUTTERS_BEFORE));
    const later: DefContext = { ...c, ropes: 3, thrown: true };
    p = setDefSlider({ ...p, line1: 10 }, later, 'cutters', 99);
    expect(p.cutters).toBe(6);
  });
  it('items while the hold has them; the first wave answers a RUSH with HOLD; the style beats their last', () => {
    expect(presetDefencePlan('rush', c, undefined).style).toBe('hold');
    expect(presetDefencePlan('rush', c, 'volley').style).toBe('rush');
    const p = toggleDefItem({ ...presetDefencePlan('careful', { ...c, items: 0 }, undefined) }, { ...c, items: 0 }, 'nets');
    expect(p.nets).toBe(false);
  });
  it('AUTO: a strong crew puts more men in the first line; AUTO pays only when it must', () => {
    expect(autoDefence(c, 20, 0.75, undefined).line1).toBeGreaterThanOrEqual(autoDefence(c, 120, 0.75, undefined).line1);
    expect(autoAnswer(50, 30, 0.8, 0.5)).toBe('refuse');
    expect(autoAnswer(20, 60, 0.8, 0.5)).toBe('accept');
    expect(ransomGold(401, 0.5)).toBe(201);
  });
  it('the defender log speaks of your losses first', () => {
    const r = { wave: 1, lostA: 9, lostD: 4, ropesCut: 2, ropesLeft: 1, crossed: 12, broke: false, decks: false, officerA: true, officerD: false, styleA: 'rush' as const, styleD: 'hold' as const, styleWinner: 'defender' as const };
    const lines = reportLines(r, 'defender');
    expect(lines[0]).toBe('WAVE 1: LOST 4, KILLED 9');
    expect(lines.join(' ')).toContain('YOU CUT 2 ROPES');
    for (const l of lines) expect(l.length).toBeLessThanOrEqual(32);
  });
});

describe('wave result card (M4f-2)', () => {
  const r = { wave: 2, lostA: 12, lostD: 30, ropesCut: 2, ropesLeft: 4, crossed: 24, broke: false, decks: false, officerA: false, officerD: false, styleA: 'rush' as const, styleD: 'hold' as const, styleWinner: null };
  it('names the killed, the lost, the men and the stock for the attacker', () => {
    const c = waveResultCard(r, 'attacker', { myMen: 40, foeMen: 18, ropeStock: 6, items: 3 });
    expect(c.title).toBe('WAVE 2 RESULT');
    expect(c.lines[0]).toBe('YOU KILLED 30, YOU LOST 12');
    expect(c.lines[1]).toBe('MEN LEFT: YOU 40, THEM 18');
    expect(c.lines.join(' ')).toContain('STOCK: 6 ROPES, 3 ITEMS');
  });
  it('swaps killed and lost for the defender', () => {
    const c = waveResultCard(r, 'defender', { myMen: 10, foeMen: 20, ropeStock: 0, items: 2 });
    expect(c.lines[0]).toBe('YOU KILLED 12, YOU LOST 30');
    expect(c.lines.join(' ')).toContain('CUTTERS CUT 2');
  });
});
