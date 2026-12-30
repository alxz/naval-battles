// CR-4a: the words and the places of the companion on the screen.
import { describe, expect, it } from 'vitest';
import { newBot } from '../sim/bot';
import { addCaptain } from '../sim/captains';
import { startCareer } from '../sim/career';
import { createWorld } from '../sim/world';
import type { ShipState, World } from '../sim/types';
import { choiceForKey, choiceNote, plunderWindow } from './boardingUi';
import { actionButton, cornerTools, crossRects, hudLayout, menuButton, messageStrip, overlaps, stickRects } from './hudLayout';
import { mateDoes, mateLabel, mateNeedsLook, matePins, matePlates, shortNames, squadMessage } from './squadView';

function sea(xp = 130): { w: World; me: ShipState; her: ShipState } {
  const w = createWorld(5, 2);
  addCaptain(w, 1, 'YOU', true);
  const [me, her] = [w.ships[0]!, w.ships[1]!];
  startCareer(w, me);
  Object.assign(me, { crew: 60, x: 0, y: 0 });
  Object.assign(her, { name: 'Hope', shipClass: 'sloop', hull: 132, crew: 20, x: 300, y: 0, nation: 'france' });
  w.bots = [newBot(her.id, -1, w)];
  w.career!.xp = xp;
  return { w, me, her };
}

describe('CR-4a: the plunder window', () => {
  const ask = (xp: number): ReturnType<typeof plunderWindow> => {
    const { w, her } = sea(xp);
    w.captains![0]!.prizeWindow = { prizeId: her.id, openedTick: 0 };
    return plunderWindow(w, null, 1);
  };
  it('has a fifth answer in a career; the keys 1 to 4 are what they were', () => {
    const win = ask(130)!;
    expect(win.choices.map((c) => c.choice)).toEqual(['take', 'prize', 'sink', 'release', 'keep']);
    expect(win.choices[4]).toMatchObject({ key: '5', ok: true, label: 'KEEP HER WITH ME', note: '20 MEN GO, 40 STAY. SHE SAILS BESIDE YOU' });
    expect(choiceForKey(win, '5')).toBe('keep');
  });
  it('says from which level on', () => {
    const win = ask(50)!;
    expect(win.choices[4]).toMatchObject({ ok: false, note: 'FROM CAPTAIN LEVEL 3 ON' });
    expect(choiceForKey(win, '5')).toBeNull();
  });
  it('says no more than the card has lines for', () => {
    const { me, her } = sea();
    const n = choiceNote(me, her, 'keep');
    expect(n.title).toBe('HOPE SAILS WITH YOU');
    expect(n.lines.length).toBeLessThanOrEqual(6);
    expect(Math.max(...n.lines.map((l) => l.length))).toBeLessThanOrEqual(56);
  });
});

describe('CR-4a: the companion on the screen', () => {
  it('has a plate, a green name, and a pin only when she is not at your side', () => {
    const { w, me, her } = sea();
    expect(matePlates(w, me, hudLayout(640, 360, false), false)).toEqual([]);
    expect(mateLabel(w, her)).toBeNull();
    w.career!.squad = [{ shipId: her.id }];
    expect(matePlates(w, me, hudLayout(640, 360, false), false)[0]).toMatchObject({ name: 'HOPE', metres: '300 M', men: '20/60 MEN', hull: 0.5, does: { word: 'WITH YOU' } });
    expect(mateLabel(w, her)).toMatchObject({ text: 'HOPE' });
    expect(matePins(w, me)).toEqual([]);
    her.x = 1200;
    expect(matePins(w, me)).toMatchObject([{ mark: '+', x: 1200, note: 'HOPE' }]);
    expect(mateDoes(w, her)).toEqual({ word: 'FAR BEHIND', good: false });
    Object.assign(w.bots[0]!, { mode: 'flee' });
    expect(mateDoes(w, her).word).toBe('RUNS');
  });

  it('the plate keeps clear of the ship panel and of the minimap on every screen', () => {
    const { w, me, her } = sea();
    w.career!.squad = [{ shipId: her.id }];
    for (const [width, height, touch] of [[640, 360, false], [960, 540, false], [563, 260, true], [379, 214, true], [590, 410, true]] as const) {
      const l = hudLayout(width, height, touch, true);
      l.minimap.h = Math.round((l.minimap.w * 8200) / 19600); // the great sea of a career; the tests stand in the small one
      for (const fight of [true, false]) {
      const { r } = matePlates(w, me, l, touch, { fight, pad: fight, low: height < 230 })[0]!;
      const { move, fire } = crossRects(width, height);
      const { stick, ammo, next } = stickRects(width, height);
      const tools = cornerTools(width, height);
      const others = touch ? [l.ship, l.minimap, move, fire, stick, ammo, next, tools.clock, tools.spyglass, menuButton(width, height), actionButton(width, height, true), messageStrip(width, height, l.ship.x + l.ship.w)] : [l.ship, l.minimap, l.guns];
      others.forEach((o, i) => expect(overlaps(r, o), `${width}x${height} ${i}`).toBe(false));
      expect(r.x >= 0 && r.y >= 0 && r.x + r.w <= width).toBe(true);
      }
    }
  });

  it('UI-12: on a quiet sea a sound ship at your side is only a name and a word', () => {
    const { w, me, her } = sea();
    w.career!.squad = [{ shipId: her.id }];
    Object.assign(her, { hull: 264, crew: 20, x: 150 });
    const l = hudLayout(640, 360, false);
    const quiet = matePlates(w, me, l, false, { fight: false, pad: false })[0]!;
    expect(quiet.full).toBe(false);
    expect(quiet.r.h).toBeLessThan(matePlates(w, me, l, false)[0]!.r.h);
    expect(quiet.r.y + quiet.r.h).toBeGreaterThan(matePlates(w, me, l, false)[0]!.r.y + 34); // it comes down where the orders stood
    for (const trouble of [{ hull: 150 }, { crew: 1 }, { x: 1500 }, { aground: true }]) {
      const was = { hull: her.hull, crew: her.crew, x: her.x, aground: her.aground };
      Object.assign(her, trouble);
      expect(mateNeedsLook(w, me, her), JSON.stringify(trouble)).toBe(true);
      Object.assign(her, was);
    }
    expect(mateNeedsLook(w, me, her)).toBe(false);
  });

  it('UI-12: a short name is never an article alone', () => {
    expect(shortNames('THE BLACK PEARL')).toEqual(['THE BLACK PEARL', 'BLACK PEARL', 'BLACK']);
    expect(shortNames('HOPE')).toEqual(['HOPE']);
  });

  it('tells its captain only', () => {
    const { w, her } = sea();
    for (const what of ['joined', 'behind', 'back', 'lost', 'taken'] as const) {
      expect(squadMessage({ type: 'squadNews', shipId: 1, otherId: her.id, what }, w, 1)?.title).toContain('HOPE');
      expect(squadMessage({ type: 'squadNews', shipId: 1, otherId: her.id, what }, w, 2)).toBeNull();
    }
  });
});
