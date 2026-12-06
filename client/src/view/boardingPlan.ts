// M4e-3 (D102): the rules of the boarding screen's controls, pure. The screen edits one attack plan; these helpers keep it
// inside what the ship can do (the same fitAttack the sim uses), make the presets and the AUTO plan, and write the report lines.
import { committedMax, counterStyle, fitAttack, itemsUsed, ropeRange, scoutBand } from '../sim/boarding2';
import type { Preset } from '../sim/boarding2';
import { presetAttack, presetFor } from '../sim/boardingBot';
import { WAVE } from '../sim/data';
import type { AttackPlan, WaveReport, WaveStyle } from '../sim/types';

export type SliderKey = 'ropes' | 'boarders' | 'snipers' | 'holders';
export const SLIDERS: readonly SliderKey[] = ['ropes', 'boarders', 'snipers', 'holders'];
export type ItemKey = 'grape' | 'grenades' | 'armour' | 'rum';
export const ITEMS: readonly ItemKey[] = ['grape', 'grenades', 'armour', 'rum'];
export const STYLES: readonly WaveStyle[] = ['rush', 'volley', 'hold'];
export const PRESETS: readonly Preset[] = ['rush', 'balanced', 'careful'];

/** What the attacker has to plan with now. */
export interface PlanContext {
  crew: number; // men aboard
  ropeStock: number; // ropes in the hold (before the first wave)
  items: number; // boarding items in the hold
  ropesNow: number; // ropes still holding (after the first wave)
  thrown: boolean; // the first wave has thrown the ropes
}

/** The largest value each slider may take now, given the others. */
export function sliderMax(plan: AttackPlan, c: PlanContext, key: SliderKey): number {
  const limit = committedMax(c.crew);
  switch (key) {
    case 'ropes':
      return c.thrown ? c.ropesNow : ropeRange(plan.boarders, c.ropeStock).max;
    case 'boarders':
      return Math.max(0, limit - plan.snipers - plan.holders);
    case 'snipers':
      return Math.max(0, limit - plan.boarders - plan.holders);
    case 'holders':
      return Math.max(0, Math.min(c.thrown ? c.ropesNow : plan.ropes, limit - plan.boarders - plan.snipers));
  }
}

/** The smallest value of a slider (ropes: at least 2 while there are boarders to send). */
export function sliderMin(plan: AttackPlan, c: PlanContext, key: SliderKey): number {
  if (key === 'ropes') return c.thrown ? c.ropesNow : ropeRange(plan.boarders, c.ropeStock).min;
  return 0;
}

/** Set one slider, then let the sim's own rule fit the whole plan (ropes follow the boarders, holders the ropes). */
export function setSlider(plan: AttackPlan, c: PlanContext, key: SliderKey, value: number): AttackPlan {
  const next: AttackPlan = { ...plan, [key]: Math.round(value) };
  if (key === 'boarders' && !c.thrown) {
    const r = ropeRange(next.boarders, c.ropeStock);
    next.ropes = Math.min(Math.max(next.ropes, r.min), r.max);
  }
  if (key !== 'holders') next.holders = Math.min(next.holders, c.thrown ? c.ropesNow : next.ropes);
  return fitAttack(next, c.crew, c.ropeStock, c.items, c.ropesNow, c.thrown);
}

/** Turn an item on or off; on only while the hold has one more for it. */
export function toggleItem(plan: AttackPlan, c: PlanContext, key: ItemKey): AttackPlan {
  const next: AttackPlan = { ...plan, [key]: !plan[key] };
  if (next[key] && itemsUsed(next) > c.items) return plan;
  return next;
}

/** The next style when the STYLE button is pressed. */
export function nextStyle(style: WaveStyle): WaveStyle {
  return STYLES[(STYLES.indexOf(style) + 1) % STYLES.length]!;
}

/** A preset's plan, with the style that beats the enemy's last one (or the preset's own at the first wave). */
export function presetPlan(preset: Preset, c: PlanContext, lastEnemy: WaveStyle | undefined): AttackPlan {
  const style = lastEnemy ? counterStyle(lastEnemy) : preset === 'careful' ? 'hold' : preset === 'balanced' ? 'volley' : 'rush';
  return presetAttack(preset, c.crew, c.ropeStock, c.items, c.ropesNow, c.thrown, style);
}

/** AUTO: the bosun's plan, by the strength ratio and the morale (the bots' own preset rule). */
export function autoPlan(c: PlanContext, enemyMen: number, morale: number, lastEnemy: WaveStyle | undefined): AttackPlan {
  return presetPlan(presetFor(c.crew / Math.max(1, enemyMen), morale), c, lastEnemy);
}

/** What the screen shows of the enemy's men: a band, the same for the whole wave (the roll comes from the wave number). */
export function enemyBand(real: number, wave: number): string {
  const b = scoutBand(Math.round(real), ((wave * 0.618) % 1 + 1) % 1);
  return b.lo === b.hi ? `${b.lo}` : `~${b.lo}-${b.hi}`;
}

/** The ransom share the next RANSOM button asks (null: no more offers). */
export function nextRansomShare(parleys: number): number | null {
  if (parleys >= WAVE.maxParleys) return null;
  return WAVE.parleyShares[Math.min(parleys, WAVE.parleyShares.length - 1)] ?? null;
}

const STYLE_WORD: Record<WaveStyle, string> = { rush: 'RUSH', volley: 'VOLLEY', hold: 'HOLD' };
export function styleWord(s: WaveStyle): string {
  return STYLE_WORD[s];
}

/** The log lines of one wave (short: they must fit a phone line). */
export function reportLines(r: WaveReport): string[] {
  const lines = [`WAVE ${r.wave}: LOST ${r.lostA}, KILLED ${r.lostD}`];
  const style = r.styleWinner === 'attacker' ? 'YOUR STYLE WINS' : r.styleWinner === 'defender' ? 'THEIR STYLE WINS' : 'STYLES EVEN';
  lines.push(`${styleWord(r.styleA)} V ${styleWord(r.styleD)}: ${style}`);
  if (r.ropesCut > 0) lines.push(`${r.ropesCut} ROPE${r.ropesCut > 1 ? 'S' : ''} CUT, ${r.ropesLeft} HOLD`);
  if (r.decks) lines.push('THEIR DECKS ARE TAKEN!');
  else if (r.broke) lines.push('THEIR FIRST LINE BREAKS!');
  else if (r.crossed > 0) lines.push(`${r.crossed} MEN CROSSED, THE LINE HOLDS`);
  if (r.officerD) lines.push('YOUR SNIPERS DROP THEIR OFFICER!');
  if (r.officerA) lines.push('YOUR OFFICER IS SHOT!');
  return lines;
}

/** Men per figure on the screen: about `figures` figures for the bigger crew at most. */
export function menPerFigure(maxMen: number, figures = 28): number {
  return Math.max(1, Math.ceil(maxMen / figures));
}
