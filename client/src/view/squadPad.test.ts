// CR-4b: the orders and the card of the companion on the screen.
import { afterEach, describe, expect, it } from 'vitest';
import { newBot } from '../sim/bot';
import { addCaptain } from '../sim/captains';
import { startCareer } from '../sim/career';
import { applyCommand } from '../sim/commands';
import type { ShipState, World } from '../sim/types';
import { createWorld } from '../sim/world';
import { helmPadLayout } from './helmPad';
import { crossRects, hudLayout, overlaps } from './hudLayout';
import type { Rect } from './hudLayout';
import { mateCard, mateCardLayout } from './mateCard';
import { SQUAD_SIGNS, TEMPER_SIGNS, askOrder, attackTarget, distanceList, orderNow, squadPadLayout } from './squadPad';
import { mateDoes, mateTarget, matePlates, squadMessage } from './squadView';
import { changeSetup, touchSetup } from './touchSetup';

function sea(): { w: World; me: ShipState; her: ShipState; foe: ShipState } {
  const w = createWorld(5, 3);
  addCaptain(w, 1, 'YOU', true);
  const [me, her, foe] = w.ships as [ShipState, ShipState, ShipState];
  startCareer(w, me);
  Object.assign(me, { crew: 50, x: 0, y: 0, speed: 0, shipClass: 'sloop' });
  Object.assign(her, { name: 'Hope', shipClass: 'sloop', hull: 132, crew: 20, x: 150, y: 0, speed: 0, nation: 'netherlands', team: 0 });
  Object.assign(foe, { shipClass: 'sloop', hull: 264, x: 300, y: 0, nation: 'spain', team: 2 });
  delete w.sight;
  w.bots = [newBot(her.id, -1, w), newBot(foe.id, -1, w)];
  w.career!.squad = [{ shipId: her.id }];
  return { w, me, her, foe };
}
const usual = { ...touchSetup() };
afterEach(() => changeSetup(usual));

describe('CR-4b: he gives an order', () => {
  it('CLOSE and AWAY at once; the same again takes it back', () => {
    const { w, me, her } = sea();
    const a = askOrder(w, me, 'close', null, null)!;
    expect(a).toMatchObject({ command: { type: 'squadOrder', order: 'close' }, good: true });
    applyCommand(w, a.command!);
    expect(orderNow(w)).toBe('close');
    expect(mateDoes(w, her).word).toBe('CLOSE|squad');
    expect(askOrder(w, me, 'close', null, null)!.command).toMatchObject({ order: 'own' });
    applyCommand(w, askOrder(w, me, 'away', null, null)!.command!);
    expect(mateDoes(w, her).word).toBe('AWAY');
    applyCommand(w, askOrder(w, me, 'away', null, null)!.command!);
    expect(mateDoes(w, her).word).toBe('WITH YOU');
  });

  it('ATTACK an enemy at once, a ship at peace only when he says it twice', () => {
    const { w, me, foe, her } = sea();
    const first = askOrder(w, me, 'attack', foe.id, null)!;
    expect(first).toMatchObject({ command: null, good: false, warned: foe.id });
    expect(first.words).toContain('SPAIN');
    expect(askOrder(w, me, 'attack', foe.id, foe.id)!.command).toMatchObject({ order: 'attack', targetId: foe.id });
    me.foes = ['spain'];
    applyCommand(w, askOrder(w, me, 'attack', foe.id, null)!.command!);
    expect(mateDoes(w, her)).toEqual({ word: 'ATTACKS', good: true });
    expect(askOrder(w, me, 'attack', foe.id, null)!.command).toMatchObject({ order: 'own' });
  });

  it('CR-5a: ATTACK means what he aims at; else the legend or the guns near him; a ship at peace last', () => {
    const { w, me, foe, her } = sea();
    expect(attackTarget(w, me, foe.id)).toBe(foe.id); // nothing else there
    expect(attackTarget(w, me, null)).toBeNull();
    w.legends = { rngState: 1, seq: 9, whirlpools: [], born: {} as never, dutchman: { id: 4, x: 500, y: 0, headingRad: 0, speed: 4, bornTick: 0, untilTick: 9e9, hull: 180, hullMax: 180, damage: {} } } as never;
    expect(attackTarget(w, me, foe.id)).toBe(-5); // at peace with Spain: the log of 1 Jan
    expect(attackTarget(w, me, foe.id, { ship: foe.id })).toBe(foe.id); // he points at her
    me.foes = ['spain'];
    expect(attackTarget(w, me, foe.id)).toBe(foe.id); // an enemy, and nearer
    foe.x = 800;
    expect(attackTarget(w, me, foe.id)).toBe(-5);
    const a = askOrder(w, me, 'attack', -5, null)!;
    expect(a).toMatchObject({ command: { order: 'attack', targetId: -5 }, good: true, words: 'SHE ATTACKS: THE FLYING DUTCHMAN' });
    applyCommand(w, a.command!);
    expect(mateDoes(w, her).word).toBe('ATTACKS');
    expect(mateTarget(w, me)).toMatchObject({ x: 500, y: 0 });
    expect(askOrder(w, me, 'attack', -5, null)!.command).toMatchObject({ order: 'own' });
    expect(askOrder(w, me, 'attack', foe.id, null)!.command).toMatchObject({ targetId: foe.id }); // another target: no taking back
  });

  it('says why not', () => {
    const { w, me, foe } = sea();
    expect(askOrder(w, me, 'attack', null, null)).toMatchObject({ command: null, words: 'NOTHING TO ATTACK IN SIGHT' });
    foe.struck = { byShipId: 1, seconds: 0, aloneSeconds: 0 };
    expect(askOrder(w, me, 'attack', foe.id, null)!.command).toBeNull();
    delete w.career!.squad;
    expect(askOrder(w, me, 'close', null, null)).toBeNull(); // no companion: the key C calls friends as before
  });

  it('CR-4b3: the signs of the tempers are 11 x 11 too', () => {
    for (const s of Object.values(TEMPER_SIGNS)) expect(s.length === 11 && s.every((x) => x.length === 11)).toBe(true);
  });

  it('the signs are 11 x 11', () => {
    for (const s of Object.values(SQUAD_SIGNS)) expect([s.length, ...new Set(s.map((r) => r.length))]).toEqual([11, 11]);
  });
});

describe('CR-4b: where the orders stand', () => {
  const inScreen = (r: Rect, w: number, h: number): boolean => r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;
  it('a computer: between the plate and the minimap', () => {
    const { w, me } = sea();
    for (const [width, height] of [[640, 360], [960, 540], [550, 320]] as const) {
      const l = hudLayout(width, height, false);
      const pad = squadPadLayout(width, height, false, l, null)!;
      const plate = matePlates(w, me, l, false)[0]!.r;
      for (const c of pad.cells) {
        expect(inScreen(c, width, height)).toBe(true);
        expect(overlaps(c, plate) || overlaps(c, l.minimap) || overlaps(c, l.guns)).toBe(false);
      }
    }
  });

  it('a touch screen: SQUAD beside HELM, for either hand, small and big buttons; else none', () => {
    const places: string[] = [];
    for (const hand of ['right', 'left'] as const) for (const size of ['normal', 'big'] as const) for (const [width, height] of [[563, 260], [422, 195], [379, 214], [590, 410]] as const) {
      changeSetup({ hand, size });
      const l = hudLayout(width, height, true);
      const helm = helmPadLayout(width, height, true, l);
      const pad = squadPadLayout(width, height, true, l, helm);
      if (!pad) continue;
      places.push(`${width} ${hand} ${size}`);
      const { move, fire } = crossRects(width, height);
      for (const o of [helm!.button!, l.target, move, fire]) expect(overlaps(pad.button!, o), `${width} ${hand} ${size}`).toBe(false);
      for (const c of pad.cells) {
        expect(inScreen(c, width, height)).toBe(true);
        for (const o of [helm!.button!, pad.button!, l.target, move, fire]) expect(overlaps(c, o), `${width} ${hand} ${size} cell`).toBe(false);
      }
    }
    expect(places).toContain('563 right normal');
    expect(places).toContain('590 right normal');
  });
});

describe('CR-4b: her card', () => {
  it('tells how she is, and sends men only side by side', () => {
    const { w, me, her } = sea();
    const c = mateCard(w, me, her);
    expect(c).toMatchObject({ name: 'HOPE', about: 'SLOOP', men: { you: 50, her: 20 } });
    expect(c.rows[0]).toEqual(['HULL', '50%']);
    expect(c.men.over).toBeGreaterThan(0);
    her.x = 2000;
    expect(mateCard(w, me, her).men).toMatchObject({ over: 0, back: 0, note: 'COME ALONGSIDE TO SEND MEN' });
  });

  it('fits every screen, nothing on top of anything', () => {
    for (const [width, height, touch] of [[640, 360, false], [563, 260, true], [422, 195, true], [379, 214, true], [590, 410, true]] as const) {
      const l = mateCardLayout(width, height, touch, height - 130);
      expect(inside(l.box, width, height), `${width}x${height}`).toBe(true);
      const parts = [l.cross, ...l.orders, ...l.tempers, l.men.less, l.men.more, l.swap, l.sell, l.free];
      parts.forEach((a, i) => {
        expect(a.x >= l.box.x && a.y >= l.box.y && a.x + a.w <= l.box.x + l.box.w && a.y + a.h <= l.box.y + l.box.h).toBe(true);
        parts.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false));
      });
    }
  });
  const inside = (r: Rect, w: number, h: number): boolean => r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h;

  it('every news of hers has its words', () => {
    const { w, her } = sea();
    for (const what of ['beaten', 'gone', 'calm', 'sold', 'freed', 'swapped'] as const) expect(squadMessage({ type: 'squadNews', shipId: 1, otherId: her.id, what }, w, 1)?.title).toContain('HOPE');
  });
});

describe('NAV-2: the list of distances', () => {
  it('has four rows and stays on the screen, over the card and over the button', () => {
    for (const [w, h, touch] of [[640, 360, false], [563, 260, true], [379, 214, true], [590, 410, true]] as const) {
      const card = mateCardLayout(w, h, touch, h - 130).orders[0]!;
      for (const over of [card, { x: w - 60, y: h - 40, w: 50, h: 30 }]) {
        const rows = distanceList(over, touch, w, h);
        expect(rows).toHaveLength(4);
        for (const r of rows) expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= w && r.y + r.h <= h, `${w}x${h}`).toBe(true);
        expect(overlaps(rows[0]!, rows[1]!)).toBe(false);
      }
    }
  });
});
