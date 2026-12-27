// CR-2: the captain's window, his messages. Pure: no Phaser, no page (scenes/LevelsWindow.ts shows it).
import { CAPTAIN, CAPTAIN_SKILLS, combatSkill, freePoints, learningPlace, levelOf, nextLevelAt, seamanshipFor, skillPoints } from '../sim/captain';
import { gunSigmaDeg } from '../sim/accuracy';
import { BOARDING } from '../sim/data';
import { PORTS } from '../sim/port';
import { gunneryReload, seamanshipTurn } from '../sim/skills';
import type { CaptainSkill, ShipState, SimEvent, World } from '../sim/types';
import { reputation } from '../sim/career';
import { CABIN_H, CABIN_W, captainPicture } from './captainPicture';
import type { LevelEffect, LevelsView } from './levels';
import { nameView } from './goodName';
import { percent } from './shipyard';

export const SKILL_NAMES: Record<CaptainSkill, string> = { combat: 'COMBAT', navigation: 'NAVIGATION', trade: 'TRADE', surgeon: 'SURGEON' };

/** What so many points give, told from the same formulas the game uses. */
export function skillEffects(skill: CaptainSkill, points: number): LevelEffect[] {
  if (points <= 0) return [];
  const good = (...text: string[]): LevelEffect[] => text.map((t) => ({ text: t, good: true }));
  if (skill === 'combat') {
    const b = combatSkill(points);
    const at = (battleSkill: number): ShipState => ({ battleSkill }) as ShipState;
    const spread = (battleSkill: number): number => gunSigmaDeg({ battleSkill, windStrength: 0, crewShortage: 0, gunWear: 0, ammoSpread: 1 });
    const fight = (k: number): number => 1 + BOARDING.battleBonus * k;
    return good(`${percent(gunneryReload(at(b)) / gunneryReload(at(combatSkill(0))))} LOAD, ${percent(spread(b) / spread(combatSkill(0)))} SPREAD`, `${percent(fight(b) / fight(combatSkill(0)))} BOARDING`);
  }
  if (skill === 'navigation') {
    const s = seamanshipFor(points);
    return good(`${percent(s)} SPEED, ${percent(seamanshipTurn({ seamanship: s } as ShipState))} TURN`, 'BETTER UPWIND');
  }
  if (skill === 'trade') return good(`${percent(1 - CAPTAIN.trade.pricePerPoint * points)} YARD, REPAIR`, `${percent(1 + CAPTAIN.trade.bonusPerPoint * points)} PRIZES, JOBS`);
  return good(`${Math.round(CAPTAIN.surgeon.sharePerPoint * points * 100)}% OF LOST RETURN`, 'AFTER A SEA FIGHT');
}

/** REP-1: the pages of the captain's window: his skills (a career), his name (every mode). */
export function captainView(world: World, me: ShipState, page = 'skills'): LevelsView {
  const skills = skillsView(world, me);
  if (!skills) return nameView(world, me);
  const tabs = [{ key: 'skills', label: 'SKILLS', on: page !== 'name', alert: false }, { key: 'name', label: 'YOUR NAME', on: page === 'name', alert: false }];
  return { ...(page === 'name' ? nameView(world, me) : skills), tabs };
}

export function skillsView(world: World, me: ShipState): LevelsView | null {
  const c = world.career;
  if (!c || c.shipId !== me.id) return null;
  const xp = c.xp ?? 0;
  const free = freePoints(c);
  const next = nextLevelAt(xp);
  const ashore = learningPlace(world, me) !== null;
  const points = Object.fromEntries(CAPTAIN_SKILLS.map((s) => [s, skillPoints(c, s)])) as Record<CaptainSkill, number>;
  return {
    title: `${reputation(me)}, LEVEL ${levelOf(xp)}`,
    line: `${next === null ? `FAME ${xp}, THE TOP` : `FAME ${xp} OF ${next}`}   ${free === 1 ? '1 POINT' : `${free} POINTS`} TO SPEND`,
    pictureKey: JSON.stringify([points, levelOf(xp)]),
    pictureW: CABIN_W,
    pictureH: CABIN_H,
    picture: (h) => captainPicture(points, levelOf(xp), h),
    rows: CAPTAIN_SKILLS.map((s) => {
      const n = points[s];
      const more = n < CAPTAIN.maxPerSkill;
      return {
        key: s, name: SKILL_NAMES[s], level: n, max: CAPTAIN.maxPerSkill, now: skillEffects(s, n), next: more ? skillEffects(s, n + 1) : [], nextName: n > 0 ? 'NEXT' : 'FIRST POINT',
        button: '1 POINT', canBuy: more && free > 0 && ashore, note: !more ? 'THE BEST THERE IS' : free <= 0 ? 'NO POINTS NOW' : ashore ? '' : 'IN A PORT OR YOUR VILLAGE', question: `ONE POINT FOR ${SKILL_NAMES[s]}?`,
        warning: 'WHAT YOU LEARN IS YOURS: IT STAYS WHEN YOU LOSE OR CHANGE THE SHIP. A POINT CANNOT BE TAKEN BACK.',
      };
    }),
  };
}

/** What the captain hears; `toast`: big over the sea, else a line of MESSAGES only. */
export function captainMessage(e: SimEvent, myId: number): { title: string; line: string; good: boolean; toast: boolean } | null {
  if (!('shipId' in e) || e.shipId !== myId) return null;
  if (e.type === 'captainLevel') return { title: `LEVEL ${e.level}!`, line: 'YOUR FAME GROWS: A POINT TO SPEND IN A PORT OR A VILLAGE OF YOURS (THE STAR)', good: true, toast: true };
  if (e.type === 'learned') return { title: 'YOU LEARN', line: `${SKILL_NAMES[e.skill]} ${e.points}`, good: true, toast: false };
  if (e.type === 'surgeon') return { title: 'THE SURGEON', line: e.men === 1 ? '1 MAN IS ON HIS FEET AGAIN' : `${e.men} MEN ARE ON THEIR FEET AGAIN`, good: true, toast: false };
  if (e.type === 'bargain') return { title: 'A GOOD BARGAIN', line: `${(PORTS[e.port]?.name ?? 'THE PORT').toUpperCase()} PAYS ${e.gold} GOLD MORE FOR THE ${e.of === 'job' ? 'JOB' : 'PRIZE'}`, good: true, toast: false };
  return null;
}
