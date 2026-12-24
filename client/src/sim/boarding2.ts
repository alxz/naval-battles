/**
 * M4e-2 (D102): boarding v2, the waves. Pure rules: `resolveWave` takes numbers and a roll function and returns what happened.
 * The world code (sim/boarding.ts) calls it, applies the losses, and decides how the boarding ends.
 *
 * One wave: 1 snipers (attackers kill cutters first, defenders kill holders first, or both aim at an officer: BS-1a), grape; 2 ropes are cut;
 * 3 the boarders cross (as many as the ropes carry); 4 the clash with line 1 (three exchanges); 5 a breakthrough
 * to the decks if line 1 is broken (two more exchanges against every man left); 6 morale.
 * Styles: RUSH beats VOLLEY, VOLLEY beats HOLD, HOLD beats RUSH (x styleWin / x styleLose).
 */
import { WAVE, BOARDING } from './data';
import { clamp } from './math';
import type { AttackPlan, BoardingParams, DefencePlan, WaveParams, WaveStyle } from './types';

export type Preset = 'rush' | 'balanced' | 'careful';

/** Does `a` beat `b`? RUSH > VOLLEY > HOLD > RUSH. */
export function styleBeats(a: WaveStyle, b: WaveStyle): boolean {
  return (a === 'rush' && b === 'volley') || (a === 'volley' && b === 'hold') || (a === 'hold' && b === 'rush');
}

/** The style that beats `s`. */
export function counterStyle(s: WaveStyle): WaveStyle {
  return s === 'rush' ? 'hold' : s === 'volley' ? 'rush' : 'volley';
}

/** Power factor of a style against the other: styleWin, styleLose or 1. */
export function styleFactor(mine: WaveStyle, other: WaveStyle, p: WaveParams = WAVE): number {
  return styleBeats(mine, other) ? p.styleWin : styleBeats(other, mine) ? p.styleLose : 1;
}

/**
 * M4e-5c (plan D102 step 6): a crew that wins a contested boarding (it takes the ship, or throws the boarders back) grows
 * more veteran: + vetWin, at most 1. Veterancy aims the snipers (snipeChance) and adds to the line power (linePower).
 */
export function gainVeterancy(ship: { veterancy?: number }, p: WaveParams = WAVE): number {
  ship.veterancy = Math.round(Math.min(1, (ship.veterancy ?? 0) + p.vetWin) * 100) / 100;
  return ship.veterancy;
}

/** M4e-5c: a bot is born with some veterancy, by its gunners' skill (a good gun crew has seen fights): 0 .. vetBotMax (traders vetTraderMax). */
export function birthVeterancy(battleSkill: number, gunneryMin: number, gunneryMax: number, trader: boolean, p: WaveParams = WAVE): number {
  const k = clamp((battleSkill - gunneryMin) / Math.max(1, gunneryMax - gunneryMin), 0, 1);
  return Math.round(k * (trader ? p.vetTraderMax : p.vetBotMax) * 100) / 100;
}

/** Chance that one sniper shot hits: base + slope x veterancy, at most snipeMax; rum spoils the aim. */
export function snipeChance(veterancy: number, rum: boolean, p: WaveParams = WAVE): number {
  const h = Math.min(p.snipeMax, p.snipeBase + p.snipeVet * clamp(veterancy, 0, 1));
  return rum ? h * p.rumAim : h;
}

/** BS-1a: places in the mast tops of a ship; the shooters above this number have nowhere to stand. */
export function nestPlaces(shipClass: string, p: WaveParams = WAVE): number {
  return p.nests[shipClass] ?? p.nests['sloop'] ?? 6;
}

/** BS-1a: a crew's power after `down` of its officers fell: each takes his share away until the boarding ends. */
export function officerFactor(shipClass: string, down: number, p: WaveParams = WAVE): number {
  const o = p.officers[shipClass];
  return o ? 1 - o.loss * clamp(down, 0, o.count) : 1;
}

/** BS-1a: officers still on their feet. */
export function officersLeft(shipClass: string, down: number, p: WaveParams = WAVE): number {
  return Math.max(0, (p.officers[shipClass]?.count ?? 0) - down);
}

/** BS-1a: the defence is weaker when line 1 has no pikes: pikesNone with none, 1 with a pike for every man. */
export function pikeFactor(pikes: number, line1: number, p: WaveParams = WAVE): number {
  if (line1 <= 0) return 1;
  return p.pikesNone + (1 - p.pikesNone) * clamp(pikes / line1, 0, 1);
}

/** Chance that a rope is cut when `cuttersPerRope` men work on it (0, one, two or more), less with holders on the ropes. */
export function cutChance(cuttersPerRope: number, holderShare: number, p: WaveParams = WAVE): number {
  const c = clamp(cuttersPerRope, 0, 2);
  const base = c <= 1 ? c * p.cutLow : p.cutLow + (c - 1) * (p.cutHigh - p.cutLow);
  return base * (1 - (1 - p.holderFactor) * clamp(holderShare, 0, 1));
}

/** Power of a fighting line: men x skill x morale x items x style (the roll is applied by the caller). */
export function linePower(men: number, battleSkill: number, morale: number, itemFactor: number, style: number, p: WaveParams = WAVE, b: BoardingParams = BOARDING, veterancy = 0): number {
  return men * (1 + b.battleBonus * battleSkill) * (p.moraleFloor + p.moraleSlope * clamp(morale, 0, 1)) * itemFactor * style * (1 + p.vetPower * clamp(veterancy, 0, 1));
}

/** The most men a side may commit to a wave (the rest stay aboard). */
export function committedMax(crew: number, p: WaveParams = WAVE): number {
  return Math.max(0, Math.floor(crew * (1 - p.reserveShare)));
}

/** The rope range of a plan: 2 .. min(maxRopes, stock, boarders / boardersPerRope). */
export function ropeRange(boarders: number, stock: number, p: WaveParams = WAVE): { min: number; max: number } {
  const max = Math.max(0, Math.min(p.maxRopes, Math.floor(stock), Math.ceil(boarders / p.boardersPerRope)));
  return { min: Math.min(2, max), max };
}

/** Make an attack plan fit what is aboard: whole numbers, men within the committed share, holders one per rope, items within stock. */
export function fitAttack(plan: AttackPlan, crew: number, ropeStock: number, items: number, ropesNow: number, thrown: boolean, p: WaveParams = WAVE, nests = Infinity): AttackPlan {
  const limit = committedMax(crew, p);
  const boarders = clamp(Math.round(plan.boarders), 0, limit);
  const snipers = clamp(Math.round(plan.snipers), 0, Math.min(nests, limit - boarders));
  const r = ropeRange(boarders, ropeStock, p);
  const ropes = thrown ? ropesNow : clamp(Math.round(plan.ropes), r.min, r.max);
  const holders = clamp(Math.round(plan.holders), 0, Math.min(ropes, limit - boarders - snipers));
  let left = Math.floor(items);
  const use = (want: boolean): boolean => (want && left > 0 ? (left--, true) : false);
  return { ropes, boarders, snipers, holders, style: plan.style, grape: use(plan.grape), grenades: use(plan.grenades), armour: use(plan.armour), rum: use(plan.rum), ...(plan.aim ? { aim: plan.aim } : {}) };
}

/** Make a defence plan fit the crew: whole numbers, the reserve stays aboard, items within stock. */
export function fitDefence(plan: DefencePlan, crew: number, items: number, nests = Infinity): DefencePlan {
  let room = Math.max(0, Math.floor(crew));
  const take = (n: number): number => {
    const k = clamp(Math.round(n), 0, room);
    room -= k;
    return k;
  };
  // The defender has no reserve share: it can put every man into the lines, but the plan's own numbers are what count.
  const line1 = take(plan.line1);
  const line2 = take(plan.line2);
  const snipers = take(Math.min(plan.snipers, nests));
  const cutters = take(plan.cutters);
  let left = Math.floor(items);
  const use = (want: boolean): boolean => (want && left > 0 ? (left--, true) : false);
  return { line1, line2, snipers, cutters, style: plan.style, nets: use(plan.nets), grenades: use(plan.grenades), armour: use(plan.armour), rum: use(plan.rum), ...(plan.aim ? { aim: plan.aim } : {}) };
}

/** How many items a plan uses. */
export function itemsUsed(plan: AttackPlan | DefencePlan): number {
  return (plan.grenades ? 1 : 0) + (plan.armour ? 1 : 0) + (plan.rum ? 1 : 0) + ('grape' in plan ? (plan.grape ? 1 : 0) : plan.nets ? 1 : 0);
}

/** What the screen shows of the enemy: a band that holds the real number, with an error of scoutErrorMin..Max (the roll picks it). */
export function scoutBand(real: number, roll: number, p: WaveParams = WAVE): { lo: number; hi: number } {
  const e = p.scoutErrorMin + (p.scoutErrorMax - p.scoutErrorMin) * clamp(roll, 0, 1);
  return { lo: Math.max(0, Math.round(real * (1 - e))), hi: Math.round(real * (1 + e)) };
}

export interface WaveInput {
  ropes: number; // grapples holding at the start of the wave
  a: AttackPlan; // fitted
  d: DefencePlan; // fitted
  aSkill: number;
  dSkill: number;
  aVeteran: number;
  dVeteran: number;
  aMorale: number;
  dMorale: number;
  dReserve: number; // the defender's men who are in no line: they fight on the decks
  // BS-1a (absent: one officer each, nobody down, pikes for all)
  aOfficers?: number; // officers on their feet
  dOfficers?: number;
  aPower?: number; // officerFactor of the crew
  dPower?: number;
  dPikes?: number; // pikes aboard the defender
}

export interface WaveResult {
  lostA: number; // boarders, snipers and holders lost
  lostD: number; // defenders lost, all roles
  lostLine1: number;
  ropesCut: number;
  ropesLeft: number;
  crossed: number; // boarders who crossed
  survivors: number; // boarders alive on the enemy deck at the end
  broke: boolean; // line 1 broken
  decks: boolean; // the boarders hold the decks: nobody left to stop them
  deckMen: number; // defenders still fighting on the decks (0 when `decks`)
  officerA: boolean;
  officerD: boolean;
  aMorale: number;
  dMorale: number;
  styleWinner: 'attacker' | 'defender' | null;
  pikesBroken: number;
}

/**
 * BS-1a: the hits of one side's tops. Aimed at an officer, hits are spent one by one until he falls (officerAim each) and the
 * rest go to the usual targets; else each hit has the small officerChance of finding him by accident. One officer a wave at most.
 */
export function shootOfficer(hits: number, aimed: boolean, officers: number, roll: () => number, p: WaveParams = WAVE): { down: boolean; left: number } {
  if (hits <= 0 || officers <= 0) return { down: false, left: Math.max(0, hits) };
  if (!aimed) return { down: roll() < 1 - Math.pow(1 - p.officerChance, hits), left: hits };
  for (let i = 1; i <= hits; i++) if (roll() < p.officerAim) return { down: true, left: hits - i };
  return { down: false, left: 0 };
}

/** One wave. `roll()` is a seeded random number in [0, 1). */
export function resolveWave(w: WaveInput, roll: () => number, p: WaveParams = WAVE, b: BoardingParams = BOARDING): WaveResult {
  const jitter = (): number => 0.7 + 0.6 * roll();
  let boarders = w.a.boarders;
  let holders = w.a.holders;
  let line1 = w.d.line1;
  let cutters = w.d.cutters;
  const startA = w.a.boarders + w.a.snipers + w.a.holders;
  const startD = w.d.line1 + w.d.line2 + w.d.snipers + w.d.cutters;
  // 1. Snipers: attackers shoot cutters first (in the open: cutterHit men a hit), then line 1 (coverHit); defenders shoot
  // holders first, then boarders (coverHitD). BS-1a: either side may aim at an officer instead. Grape thins line 1.
  const hitsA = Math.round(w.a.snipers * p.shots * snipeChance(w.aVeteran, w.a.rum, p) * jitter());
  const hitsD = Math.round(w.d.snipers * p.shots * snipeChance(w.dVeteran, w.d.rum, p) * jitter());
  const shotA = shootOfficer(hitsD, w.d.aim === 'officer', w.aOfficers ?? 1, roll, p);
  const shotD = shootOfficer(hitsA, w.a.aim === 'officer', w.dOfficers ?? 1, roll, p);
  const officerA = shotA.down;
  const officerD = shotD.down;
  const killCutters = Math.min(cutters, shotD.left * p.cutterHit);
  cutters -= killCutters;
  const killLine1 = Math.min(line1, Math.round((shotD.left - Math.ceil(killCutters / p.cutterHit)) * p.coverHit));
  line1 -= killLine1;
  const cover = Math.round(shotA.left * p.coverHitD);
  const killHolders = Math.min(holders, cover);
  holders -= killHolders;
  const killBoarders = Math.min(boarders, cover - killHolders);
  boarders -= killBoarders;
  let grape = 0;
  if (w.a.grape) {
    grape = Math.min(line1, Math.round(line1 * p.grapeShare));
    line1 -= grape;
  }
  // 2. Ropes.
  const cutP = cutChance(cutters / Math.max(1, w.ropes), holders / Math.max(1, w.ropes), p);
  const ropesCut = Math.min(w.ropes, Math.round(w.ropes * cutP * jitter()));
  const ropesLeft = w.ropes - ropesCut;
  // 3. Crossing: each rope carries menPerRope men.
  const crossed = Math.min(boarders, ropesLeft * p.menPerRope);
  // 4. The clash with line 1, then the decks. The rolls are drawn once per side for the whole wave.
  const rollA = p.rollMin + (p.rollMax - p.rollMin) * roll();
  const rollD = p.rollMin + (p.rollMax - p.rollMin) * roll();
  const sA = styleFactor(w.a.style, w.d.style, p);
  const sD = styleFactor(w.d.style, w.a.style, p);
  const itemsA = (w.a.grenades ? p.grenadeFactor : 1) * (w.a.rum ? p.rumPower : 1) * (w.aPower ?? 1);
  const pikes = pikeFactor(w.dPikes ?? line1, line1, p);
  const itemsD = (w.d.grenades ? p.grenadeFactor : 1) * (w.d.rum ? p.rumPower : 1) * p.defenderBonus * (w.dPower ?? 1) * pikes;
  const netK = w.d.nets ? p.netsFactor : 1; // nets slow the boarders: their power x netsFactor
  const lossK = (armour: boolean): number => (armour ? p.armourLoss : 1);
  let mA = crossed;
  let mD = line1;
  let lossA = 0;
  let lossLine1 = 0;
  if (ropesLeft > 0 && mA > 0) {
    for (let i = 0; i < p.exchanges && mA > 0 && mD > 0; i++) {
      const powA = linePower(mA, w.aSkill, w.aMorale, itemsA, sA, p, b, w.aVeteran) * rollA * netK;
      const powD = linePower(mD, w.dSkill, w.dMorale, itemsD, sD, p, b, w.dVeteran) * rollD;
      const dA = Math.min(mA, b.lossPerPower * powD * lossK(w.a.armour));
      const dD = Math.min(mD, b.lossPerPower * powA * lossK(w.d.armour));
      mA -= dA;
      mD -= dD;
      lossA += dA;
      lossLine1 += dD;
    }
  }
  const lineStart = w.d.line1;
  const pikesBroken = ropesLeft > 0 && crossed > 0 ? Math.round(Math.min(w.dPikes ?? 0, line1) * p.pikeBreak) : 0;
  const broke = ropesLeft > 0 && crossed > 0 && (mD <= 0.0001 || mD <= p.breakShare * lineStart);
  // 5. Breakthrough: the survivors fight every defender who is left (line 1 remnants, line 2, the reserve, snipers, cutters).
  let deckMen = 0;
  let lossDecks = 0;
  let decks = false;
  if (broke && mA > 0) {
    deckMen = mD + w.d.line2 + w.dReserve * p.deckReserve + w.d.snipers + cutters;
    const startDeck = deckMen;
    for (let i = 0; i < p.deckExchanges && mA > 0 && deckMen > 0; i++) {
      const powA = linePower(mA, w.aSkill, w.aMorale, itemsA, sA, p, b, w.aVeteran) * rollA * netK;
      const powD = linePower(deckMen, w.dSkill, w.dMorale, itemsD, sD, p, b, w.dVeteran) * rollD;
      const dA = Math.min(mA, b.lossPerPower * powD * lossK(w.a.armour));
      const dD = Math.min(deckMen, b.lossPerPower * powA * lossK(w.d.armour));
      mA -= dA;
      deckMen -= dD;
      lossA += dA;
      lossDecks += dD;
    }
    decks = deckMen <= p.breakShare * startDeck + 0.0001 && mA > 0;
  }
  const lostA = Math.round(killBoarders + killHolders + lossA);
  const lostD = Math.round(killCutters + killLine1 + grape + lossLine1 + lossDecks);
  // 6. Morale: the side that lost the smaller share gains; an officer hit, ropes cut and the decks lost cost morale.
  const shareA = startA > 0 ? Math.min(1, lostA / startA) : 0;
  const shareD = startD > 0 ? Math.min(1, lostD / startD) : 0;
  const aMorale = clamp(w.aMorale + p.moraleGain * (shareD - shareA) - (officerA ? p.officerMorale : 0) - (ropesCut > 0 ? p.cutMorale * (ropesCut / Math.max(1, w.ropes)) : 0), 0, 1);
  const dMorale = clamp(w.dMorale + p.moraleGain * (shareA - shareD) - (officerD ? p.officerMorale : 0) - (decks ? p.decksMorale : 0), 0, 1);
  const styleWinner = styleBeats(w.a.style, w.d.style) ? 'attacker' : styleBeats(w.d.style, w.a.style) ? 'defender' : null;
  return { lostA, lostD, lostLine1: Math.round(killLine1 + grape + lossLine1), ropesCut, ropesLeft, crossed, survivors: Math.max(0, Math.round(mA)), broke, decks, deckMen: Math.round(deckMen), officerA, officerD, aMorale, dMorale, styleWinner, pikesBroken };
}
