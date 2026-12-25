// LOG-1: the report of a fight: what was known and what was true, who chose what and why, the end; and that it changes nothing.
import { describe, expect, it } from 'vitest';
import { startBoarding, stepBoarding } from '../sim/boarding';
import { newBot } from '../sim/bot';
import { addCaptain } from '../sim/captains';
import { applyCommand } from '../sim/commands';
import { SHIP_CLASSES } from '../sim/data';
import type { BattleReport, ShipState, World } from '../sim/types';
import { landingOf } from '../sim/villages';
import { createWorld } from '../sim/world';
import { slimWorld } from '../net/lanBattle';
import { fieldProblem } from '../net/commandCheck';
import { ArenaLog } from './arenaLog';
import { FIGHT_JSON, fightText } from './battleReport';

function ashore(seed: number, men: number, human: boolean, owner = 'pirates'): World {
  const w = createWorld(seed, 0);
  if (human) addCaptain(w, 1, 'TEST', true);
  const me = w.ships[0]!;
  const v = w.villages![0]!;
  Object.assign(v, { owner, men, room: 90, gunDownUntil: [1e9, 1e9, 1e9] });
  Object.assign(me, { nation: 'france', shipClass: 'brigantine', crew: 90, gold: 1000, x: v.pierX + 30, y: v.pierY, speed: 0 });
  applyCommand(w, { type: 'villageLand', shipId: 1, villageId: v.id });
  return w;
}
const reports = (w: World): BattleReport[] => w.events.flatMap((e) => (e.type === 'battleReport' ? [e.report] : []));
const names = { att: 'A', def: 'D' };

/** A whole storm by the commands of a captain; every round with the same style. */
function storm(w: World, mind = false): BattleReport {
  applyCommand(w, { type: 'villageAttack', shipId: 1, men: [15, 20, 15], means: ['axes', 'powder', 'axes'], ...(mind ? { mind: { by: 'bosun' as const, why: 'plain' as const } } : {}) });
  for (let i = 0; i < 12 && landingOf(w, 1)?.assault; i++) applyCommand(w, { type: 'villageRound', shipId: 1, style: 'rush', citadel: 'storm', ...(mind && i > 0 ? { mind: { by: 'bosun' as const, why: 'cry' as const } } : {}) });
  return reports(w)[0]!;
}

describe('LOG-1: a storm of a village', () => {
  it('sets what was known beside what was true, and adds up the rounds', () => {
    const w = ashore(5, 24, true);
    const guess = landingOf(w, 1)!.estimate;
    const r = storm(w);
    expect(r).toMatchObject({ kind: 'village', attId: 1, attBy: 'human', attMen: 50, defMen: 24 });
    expect(r.village).toMatchObject({ guess, owner: 'pirates', men: [15, 20, 15], means: ['axes', 'powder', 'axes'], watchBy: 'habit' });
    expect(r.village!.watch.reduce((a, b) => a + b, 0)).toBe(24);
    expect(r.rounds.length).toBeGreaterThan(0);
    expect(r.lostA).toBe(r.rounds.reduce((n, x) => n + x.lostA, 0));
    expect(r.lostD).toBe(r.rounds.reduce((n, x) => n + x.lostD, 0));
    const stormed = w.events.find((e) => e.type === 'villageStormed');
    expect(stormed).toMatchObject({ lostAttackers: r.lostA, lostDefenders: r.lostD });
    expect(r.rounds[0]!.dice!.length).toBeGreaterThan(0); // the rolls of every road that fought
    for (const x of r.rounds) {
      expect(x.a).toMatchObject({ by: 'human', style: 'rush' });
      expect(x.a.why).toBeUndefined(); // a person gives no reason
      expect(['habit', 'counter', 'guess']).toContain(x.d.why);
    }
  });

  it('knows the bosun from the captain, round by round', () => {
    const r = storm(ashore(5, 24, true), true);
    expect(r.attBy).toBe('bosun');
    expect(r.village!.why).toBe('plain');
    expect(r.rounds[0]!.a.by).toBe('human'); // the captain gave the first round himself
    if (r.rounds[1]) expect(r.rounds[1].a).toMatchObject({ by: 'bosun', why: 'cry' });
  });

  it('a captain on the walls gives his word: it is his, and nobody shouts', () => {
    const w = ashore(5, 24, true);
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [15, 20, 15], means: ['axes', 'axes', 'axes'] });
    landingOf(w, 1)!.assault!.dOrder = 'hold';
    applyCommand(w, { type: 'villageRound', shipId: 1, style: 'rush' });
    const round = landingOf(w, 1)?.assault?.rec?.rounds[0] ?? reports(w)[0]!.rounds[0]!;
    expect(round.d).toEqual({ by: 'human', style: 'hold' });
  });

  it('a mind changes nothing in the fight', () => {
    const a = storm(ashore(5, 24, true));
    const b = storm(ashore(5, 24, true), true);
    expect(b.rounds.map((x) => [x.lostA, x.lostD, x.d.style])).toEqual(a.rounds.map((x) => [x.lostA, x.lostD, x.d.style]));
  });

  it('a bot that looks and does not dare gives its reason, a person who goes away gives no report', () => {
    const w = ashore(5, 24, false);
    applyCommand(w, { type: 'villageWithdraw', shipId: 1, mind: { by: 'bot', why: 'odds', score: 0.2 } });
    expect(reports(w)).toMatchObject([{ end: 'declined', endWhy: 'odds', endScore: 0.2, rounds: [] }]);
    const h = ashore(5, 24, true);
    applyCommand(h, { type: 'villageWithdraw', shipId: 1 });
    expect(reports(h)).toEqual([]);
  });

  it('calling the boats back in the middle ends the report', () => {
    const w = ashore(5, 60, true);
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [15, 20, 15], means: ['axes', 'axes', 'axes'] });
    applyCommand(w, { type: 'villageWithdraw', shipId: 1 });
    expect(reports(w)).toMatchObject([{ end: 'withdrew', rounds: [] }]);
  });
});

const ship = (id: number, y: number): ShipState => ({ id, shipClass: 'sloop', x: 0, y, headingRad: 0, speed: 0, rudder: 0, sailLevel: 0, aground: false, elevationDeg: 5, reloadPort: 0, reloadStarboard: 0, hull: SHIP_CLASSES['sloop']!.hullPoints, sunk: false, battleSkill: 4, team: id, repairing: false });

describe('LOG-1: a boarding', () => {
  const w: World = { tick: 1, rngState: 7, wind: { fromRad: 0, strength: 0.8, baseFromRad: 0 }, ships: [ship(1, 3500), ship(2, 3500 + SHIP_CLASSES['sloop']!.beam + 5)], balls: [], pendingShots: [], nextBallId: 1, events: [], bots: [] };
  w.bots.push(newBot(1, 2, w), newBot(2, 1, w));
  startBoarding(w, w.ships[0]!, w.ships[1]!);
  it('has a wave for every wave, with the men, the shouts and the reasons', () => {
    for (let t = 0; t < 30 * 200 && w.boardings; t++) {
      w.tick++;
      stepBoarding(w, 1 / 30);
    }
    const [r] = reports(w);
    const waves = w.events.filter((e) => e.type === 'boardWave');
    expect(r!.rounds.length).toBe(waves.length);
    expect(r!.end).not.toBe('cut');
    for (const x of r!.rounds) {
      expect(x.a.by).toBe('bot');
      expect(['strength', 'counter', 'guess']).toContain(x.a.why);
      expect(x.d.cry).toBeDefined();
      expect(x.a.board).toHaveProperty('boarders');
    }
  });
});

describe('LOG-1: the log and the LAN', () => {
  it('SAVE LOG has the report in words and as one line of JSON, also after the page was loaded again', () => {
    const w = ashore(5, 24, true);
    const r = storm(w);
    const log = new ArenaLog();
    log.record(w, w.events);
    const again = new ArenaLog();
    again.importLines(log.exportLines(), log.exportFights());
    for (const text of [log.text(w, 'x'), again.text(w, 'x')]) {
      expect(text).toContain('REPORTS OF THE FIGHTS');
      const line = text.split('\n').find((l) => l.startsWith(FIGHT_JSON))!;
      expect(JSON.parse(line.slice(FIGHT_JSON.length))).toMatchObject({ no: 1, defMen: 24, end: r.end });
    }
    again.record(w, w.events);
    expect(again.text(w, 'x')).toContain('FIGHT 2 ');
    const words = fightText(r, 1, names);
    expect(words).toContain('knew: flag');
    expect(words).toContain('true: held by pirates, 24 men');
    expect(words).not.toContain('undefined');
  });

  it('a browser never gets the report of a fight that goes on', () => {
    const w = ashore(5, 24, true);
    applyCommand(w, { type: 'villageAttack', shipId: 1, men: [15, 20, 15], means: ['axes', 'axes', 'axes'] });
    expect(landingOf(w, 1)!.assault!.rec).toBeDefined();
    expect(JSON.stringify(slimWorld(w, false).landings)).not.toContain('watchBy');
  });

  it('a browser may give only its bosun as the reason', () => {
    const round = (mind: unknown): string | null => fieldProblem('villageRound', { style: 'rush', mind });
    expect(round({ by: 'bosun', why: 'cry' })).toBeNull();
    expect(round(undefined)).toBeNull();
    for (const bad of [{ by: 'bot', why: 'cry' }, { by: 'bosun', why: '<b>' }, 'x', { by: 'bosun', why: 'cry', score: 'a' }]) expect(round(bad)).not.toBeNull();
  });
});
