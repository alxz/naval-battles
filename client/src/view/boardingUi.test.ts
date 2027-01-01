import { hintPlace } from './boardingUi';
import { describe, expect, it } from 'vitest';
import { newBot } from '../sim/bot';
import { SHIP_CLASSES } from '../sim/data';
import { applyCommand } from '../sim/commands';
import { capture } from '../sim/boarding';
import type { ShipState, World } from '../sim/types';
import { boardHint, boardingBar, choiceForKey, plunderWindow, shutChoice } from './boardingUi';
import type { PlunderWindow } from './boardingUi';

function shipOf(id: number, shipClass: string, x: number, y: number): ShipState {
  return {
    id, shipClass, x, y, headingRad: 0, speed: 0, rudder: 0, sailLevel: 0, aground: false, elevationDeg: 5,
    reloadPort: 0, reloadStarboard: 0, hull: SHIP_CLASSES[shipClass]!.hullPoints, sunk: false, battleSkill: 4, team: id === 1 ? 0 : 1, repairing: false,
  };
}
function worldAt(gapY: number): World {
  const w: World = { tick: 0, rngState: 3, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 }, ships: [shipOf(1, 'sloop', 0, 3500), shipOf(2, 'fluyt', 0, 3500 + gapY)], balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [] };
  w.bots.push(newBot(2, 1, w));
  applyCommand(w, { type: 'addCaptain', shipId: 1, name: 'YOU', manualBoarding: false });
  return w;
}

describe('M4-4 boarding screen logic', () => {
  it('no hint when nobody is near; "close in" when far; "slow down" when fast; "board" when alongside', () => {
    expect(boardHint(worldAt(300), worldAt(300).ships[0], false)).toBeNull();
    expect(boardHint(worldAt(60), worldAt(60).ships[0], false)?.reason).toBe('far');
    const fast = worldAt(25);
    fast.ships[1]!.speed = 9;
    expect(boardHint(fast, fast.ships[0], false)?.label).toBe('SLOW DOWN');
    const ok = worldAt(25);
    const h = boardHint(ok, ok.ships[0], false);
    expect(h?.reason).toBe('ok');
    expect(h?.label).toBe('G: BOARD FLUYT');
    expect(boardHint(ok, ok.ships[0], true)?.label).toBe('BOARD FLUYT');
  });
  it('a struck ship is named so and wins over a nearer fighting one', () => {
    const w = worldAt(25);
    w.ships.push(shipOf(3, 'brigantine', 0, 3500 - 60));
    w.ships[2]!.struck = { byShipId: 1, seconds: 0, aloneSeconds: 0 };
    expect(boardHint(w, w.ships[0], false)?.targetId).toBe(3);
  });
  it('the fight bar shows both crews and the round; none outside a boarding', () => {
    const w = worldAt(25);
    expect(boardingBar(w, 1)).toBeNull();
    applyCommand(w, { type: 'board', shipId: 1, targetId: 2 });
    const bar = boardingBar(w, 1);
    expect(bar?.attacking).toBe(true);
    expect(bar?.text.startsWith('BOARDING ')).toBe(true);
    expect(boardingBar(w, 2)?.text.startsWith('BOARDED!')).toBe(true);
  });
  it('the plunder window lists four choices on keys 1..4; the prize one is off with too few men', () => {
    const w = worldAt(25);
    w.ships[1]!.struck = { byShipId: 1, seconds: 0, aloneSeconds: 0 };
    capture(w, w.ships[0]!, w.ships[1]!, 0, 0, 0);
    const win = plunderWindow(w, { gold: 120, cargoT: 8, joined: 2 }, 1);
    expect(win?.title).toBe('FLUYT TAKEN!');
    expect(win?.info).toContain('+120 GOLD');
    expect(win?.choices.map((c) => c.choice)).toEqual(['take', 'prize', 'sink', 'release']);
    expect(choiceForKey(win!, '3')).toBe('sink');
    w.ships[0]!.crew = 3;
    const poor = plunderWindow(w, null, 1)!;
    expect(choiceForKey(poor, '2')).toBeNull();
    expect(choiceForKey(poor, '9')).toBeNull();
  });
  it('MP-2: with the LAN rules the window title counts down to AUTO', () => {
    const w = worldAt(25);
    w.net = true;
    w.ships[1]!.struck = { byShipId: 1, seconds: 0, aloneSeconds: 0 };
    capture(w, w.ships[0]!, w.ships[1]!, 0, 0, 0);
    expect(plunderWindow(w, null, 1)?.title).toBe('FLUYT TAKEN! AUTO IN 20 S');
    w.tick += 30 * 5;
    expect(plunderWindow(w, null, 1)?.title).toBe('FLUYT TAKEN! AUTO IN 15 S');
  });
  it('no window without a waiting decision', () => {
    expect(plunderWindow(worldAt(25), null, 1)).toBeNull();
  });
});

import { choiceNote } from './boardingUi';
describe('choice note (M4-4b)', () => {
  it('says what happens for every choice', () => {
    const me = { shipClass: 'sloop' } as ShipState;
    const prize = { shipClass: 'caravel' } as ShipState;
    expect(choiceNote(me, prize, 'take').lines.join(' ')).toContain('OLD SLOOP TO PORT');
    expect(choiceNote(me, prize, 'prize').title).toContain('PRIZE');
    expect(choiceNote(me, prize, 'sink').lines.length).toBeGreaterThan(0);
    expect(choiceNote(me, prize, 'release').lines.join(' ')).toContain('5 MIN');
  });
});

import { boardingToast } from './boardingUi';
describe('boarding toast (M4-6)', () => {
  it('tells you when your boarding fails or you repel boarders', () => {
    const mine = boardingToast({ type: 'repelled', shipId: 1, targetId: 2, rounds: 6, lostAttackers: 12, lostDefenders: 4 }, 1);
    expect(mine?.title).toBe('BOARDING REPELLED!');
    expect(mine?.good).toBe(false);
    const theirs = boardingToast({ type: 'repelled', shipId: 2, targetId: 1, rounds: 6, lostAttackers: 12, lostDefenders: 4 }, 1);
    expect(theirs?.title).toBe('BOARDERS REPELLED!');
    expect(theirs?.good).toBe(true);
    expect(boardingToast({ type: 'boarding', shipId: 2, targetId: 1, attackers: 30, defenders: 10, struck: false }, 1)?.title).toBe('BOARDED!');
    expect(boardingToast({ type: 'repelled', shipId: 3, targetId: 4, rounds: 1, lostAttackers: 1, lostDefenders: 1 }, 1)).toBeNull();
  });
});

describe('boarding win toast (M4-7)', () => {
  it('tells you the men lost when you win a boarding; not for a retaken ship or for others', () => {
    const win = boardingToast({ type: 'captured', shipId: 2, byShipId: 1, rounds: 3, lostAttackers: 5, lostDefenders: 14, gold: 0, cargoT: 0, joined: 0 }, 1);
    expect(win?.title).toBe('BOARDING WON!');
    expect(win?.line).toContain('YOU LOST 5');
    expect(boardingToast({ type: 'captured', shipId: 2, byShipId: 3, rounds: 3, lostAttackers: 5, lostDefenders: 14, gold: 0, cargoT: 0, joined: 0 }, 1)).toBeNull();
  });
});

import { flagWave } from './boardingUi';
describe('flagWave (M4-10)', () => {
  it('the pole column stays put, the free end moves; the shade is a grey tint', () => {
    for (const t of [0, 0.3, 1.7]) expect(flagWave(0, t).dy).toBe(0);
    const ends = [0, 0.1, 0.2, 0.3, 0.4, 0.5].map((t) => flagWave(13, t).dy);
    expect(Math.max(...ends) - Math.min(...ends)).toBeGreaterThan(0.5);
    const s = flagWave(7, 0.2).shade;
    expect(s & 0xff).toBe((s >> 8) & 0xff);
    expect(s & 0xff).toBeGreaterThan(150);
  });
});

import { wrapWords } from './boardingUi';
describe('wrapWords (M4-10)', () => {
  it('wraps at spaces', () => {
    expect(wrapWords('YOU LOST 35 MEN, THEY LOST 34. TRY AGAIN IN 30 S', 26)).toEqual(['YOU LOST 35 MEN, THEY LOST', '34. TRY AGAIN IN 30 S']);
    expect(wrapWords('SHORT', 26)).toEqual(['SHORT']);
  });
});

describe('rescue and prize sold toasts (M4-10)', () => {
  it('only for your own ship', () => {
    expect(boardingToast({ type: 'rescued', shipId: 5, byShipId: 1, men: 3 }, 1)?.title).toBe('MEN RESCUED!');
    expect(boardingToast({ type: 'rescued', shipId: 5, byShipId: 2, men: 3 }, 1)).toBeNull();
    expect(boardingToast({ type: 'prizeSold', shipId: 5, byShipId: 1, gold: 600, port: 0 }, 1)?.line).toContain('+600 GOLD');
  });
});

describe('UI-10: the hint of the key G beside a parchment', () => {
  const place = (r: { x: number; y: number; w: number; h: number }[]): number | null => hintPlace(200, 240, 18, 224, r, 22, 296);
  it('stays where it was when nothing lies there', () => {
    expect(place([])).toBe(224);
    expect(place([{ x: 0, y: 200, w: 100, h: 100 }])).toBe(224); // beside it
    expect(place([{ x: 150, y: 57, w: 340, h: 100 }])).toBe(224); // well above it
  });
  it('goes over the parchment, else under it, else away', () => {
    expect(place([{ x: 150, y: 57, w: 340, h: 200 }])).toBe(33);
    expect(place([{ x: 150, y: 30, w: 340, h: 210 }])).toBe(246);
    expect(place([{ x: 150, y: 30, w: 340, h: 260 }])).toBeNull();
  });
});

describe('FIX-2: the X of the plunder window', () => {
  const win = (ok: boolean): PlunderWindow => ({ winner: 'pirates', loser: 'spain', title: '', info: '', choices: [{ key: '1', choice: 'take', ok: true, label: '', note: '' }, { key: '2', choice: 'prize', ok, label: '', note: '' }, { key: '4', choice: 'release', ok: true, label: '', note: '' }] });
  it('sends her to port; with too few men it lets her go; it never changes your ship', () => {
    expect(shutChoice(win(true))).toBe('prize');
    expect(shutChoice(win(false))).toBe('release');
  });
});
