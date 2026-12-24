// M4e-3 (D102): the rules of the boarding screen's controls, pure. The screen edits one attack plan; these helpers keep it
// inside what the ship can do (the same fitAttack the sim uses), make the presets and the AUTO plan, and write the report lines.
import { committedMax, counterStyle, fitAttack, fitDefence, itemsUsed, ropeRange, scoutBand } from '../sim/boarding2';
import type { Preset } from '../sim/boarding2';
import { botAnswersRansom, presetAttack, presetDefence, presetFor } from '../sim/boardingBot';
import { WAVE } from '../sim/data';
import type { AttackPlan, DefencePlan, WaveReport, WaveStyle } from '../sim/types';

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
  nests?: number; // BS-1a: places in the mast tops (absent: no limit)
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
      return Math.min(c.nests ?? Infinity, Math.max(0, limit - plan.boarders - plan.holders));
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
  return fitAttack(next, c.crew, c.ropeStock, c.items, c.ropesNow, c.thrown, WAVE, c.nests);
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
  return presetAttack(preset, c.crew, c.ropeStock, c.items, c.ropesNow, c.thrown, style, WAVE, c.nests);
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

/** The log lines of one wave (short: they must fit a phone line). M4e-4: `side` is whose screen it is. */
export function reportLines(r: WaveReport, side: 'attacker' | 'defender' = 'attacker'): string[] {
  if (side === 'defender') return defenceLines(r);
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

/**
 * M4f-2 (your test 6 Dec): the card in the middle of the screen after a wave: who was killed, who was lost, the men and the
 * stock left. `side` is whose screen it is; `now` is what is aboard after the wave.
 */
export function waveResultCard(r: WaveReport, side: 'attacker' | 'defender', now: { myMen: number; foeMen: number; ropeStock: number; items: number }): { title: string; lines: string[] } {
  const att = side === 'attacker';
  const mine = att ? r.lostA : r.lostD;
  const theirs = att ? r.lostD : r.lostA;
  const lines = [`YOU KILLED ${Math.round(theirs)}, YOU LOST ${Math.round(mine)}`, `MEN LEFT: YOU ${now.myMen}, THEM ${now.foeMen}`];
  if (att) lines.push(`ROPES HOLDING ${r.ropesLeft}${r.ropesCut > 0 ? ` (${r.ropesCut} CUT)` : ''}`);
  else lines.push(r.ropesCut > 0 ? `YOUR CUTTERS CUT ${r.ropesCut}, ${r.ropesLeft} HOLD` : `${r.ropesLeft} ROPES HOLD`);
  lines.push(att ? `STOCK: ${now.ropeStock} ROPES, ${now.items} ITEMS` : `STOCK: ${now.items} ITEMS`);
  return { title: `WAVE ${r.wave} RESULT`, lines };
}

/** Men per figure on the screen: about `figures` figures for the bigger crew at most. */
export function menPerFigure(maxMen: number, figures = 28): number {
  return Math.max(1, Math.ceil(maxMen / figures));
}

// --- M4e-4: the defender's controls ---------------------------------------------------------------------------------

export type DefSliderKey = 'line1' | 'line2' | 'snipers' | 'cutters';
export const DEF_SLIDERS: readonly DefSliderKey[] = ['line1', 'line2', 'snipers', 'cutters'];
export type DefItemKey = 'nets' | 'grenades' | 'armour' | 'rum';
export const DEF_ITEMS: readonly DefItemKey[] = ['nets', 'grenades', 'armour', 'rum'];

/** What the defender has to plan with now. */
export interface DefContext {
  crew: number; // men aboard (the defender keeps no reserve share: every man may stand in a line)
  items: number;
  ropes: number; // their ropes that hold (0 before the first wave: they have not thrown yet)
  thrown: boolean;
  nests?: number; // BS-1a: places in the mast tops
}

/** Cutters: at most 2 a rope once the ropes are out; before the first wave, at most CUTTERS_BEFORE of the crew (a guess). */
export const CUTTERS_BEFORE = 0.25;

export function defSliderMax(plan: DefencePlan, c: DefContext, key: DefSliderKey): number {
  const others = plan.line1 + plan.line2 + plan.snipers + plan.cutters - plan[key];
  const room = Math.max(0, Math.floor(c.crew) - others);
  if (key === 'snipers') return Math.min(room, c.nests ?? Infinity);
  if (key !== 'cutters') return room;
  const cap = c.thrown ? 2 * c.ropes : Math.floor(c.crew * CUTTERS_BEFORE);
  return Math.min(room, cap);
}

export function setDefSlider(plan: DefencePlan, c: DefContext, key: DefSliderKey, value: number): DefencePlan {
  const v = Math.max(0, Math.min(Math.round(value), defSliderMax(plan, c, key)));
  return fitDefence({ ...plan, [key]: v }, c.crew, c.items, c.nests);
}

export function toggleDefItem(plan: DefencePlan, c: DefContext, key: DefItemKey): DefencePlan {
  const next: DefencePlan = { ...plan, [key]: !plan[key] };
  if (next[key] && itemsUsed(next) > c.items) return plan;
  return next;
}

/** A preset's defence, with the style that beats the attacker's last one (HOLD at the first wave: it beats a RUSH). */
export function presetDefencePlan(preset: Preset, c: DefContext, lastEnemy: WaveStyle | undefined): DefencePlan {
  const style = lastEnemy ? counterStyle(lastEnemy) : 'hold';
  // BS-1a: before the first wave no rope is out yet: expect ropesGuess of them (0 meant ONE cutter, and it was carried on).
  const p = presetDefence(preset, c.crew, c.thrown ? c.ropes : WAVE.ropesGuess, c.items, style, c.nests);
  return setDefSlider(p, c, 'cutters', p.cutters);
}

/** AUTO for the defender: the bots' preset rule by the strength ratio and the morale. */
export function autoDefence(c: DefContext, enemyMen: number, morale: number, lastEnemy: WaveStyle | undefined): DefencePlan {
  return presetDefencePlan(presetFor(c.crew / Math.max(1, enemyMen), morale), c, lastEnemy);
}

/** AUTO's answer to a ransom demand: the bots' own rule (pay when losing badly or the morale is gone). */
export function autoAnswer(myMen: number, enemyMen: number, morale: number, share: number): 'accept' | 'refuse' {
  return botAnswersRansom(myMen, enemyMen, morale, share);
}

/** The gold a share of yours is. */
export function ransomGold(gold: number, share: number): number {
  return Math.round(gold * share);
}

function defenceLines(r: WaveReport): string[] {
  const lines = [`WAVE ${r.wave}: LOST ${r.lostD}, KILLED ${r.lostA}`];
  const style = r.styleWinner === 'defender' ? 'YOUR STYLE WINS' : r.styleWinner === 'attacker' ? 'THEIR STYLE WINS' : 'STYLES EVEN';
  lines.push(`${styleWord(r.styleD)} V ${styleWord(r.styleA)}: ${style}`);
  if (r.ropesCut > 0) lines.push(`YOU CUT ${r.ropesCut} ROPE${r.ropesCut > 1 ? 'S' : ''}, ${r.ropesLeft} HOLD`);
  if (r.decks) lines.push('THEY TAKE YOUR DECKS!');
  else if (r.broke) lines.push('YOUR FIRST LINE BREAKS!');
  else if (r.crossed > 0) lines.push(`${r.crossed} CROSSED, YOUR LINE HOLDS`);
  if (r.officerA) lines.push('YOUR SNIPERS DROP THEIR OFFICER!');
  if (r.officerD) lines.push('YOUR OFFICER IS SHOT!');
  return lines;
}
