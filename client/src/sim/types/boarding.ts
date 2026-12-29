// AUD-3: boarding, surrender, prizes and lifeboats. Plain data types (see ../types.ts).
import type { OpenReport } from './report';

/** M4-1 (D92): when a ship strikes its colours (data/boarding.json "surrender"). */
export interface SurrenderParams {
  crewHigh: number; // above this crew share it never strikes for its losses
  crewLow: number; // at this share and below the base chance is 1
  exponent: number; // the curve between them: ((crewHigh - c) / (crewHigh - crewLow)) ^ exponent
  traderFactor: number; // x the chance for a trader
  blackFlagFactor: number; // ... when the enemy flies the black flag
  poorOdds: number; // ... when our odds are below this
  poorOddsFactor: number;
  soundHull: number; // ... when our hull share is above this (a sound ship holds on)
  soundHullFactor: number;
  boardedFactor: number; // ... in a boarding round (M4-2)
  fearFactor: number; // ... when the bot's fear is above its courage
  hopelessRangeM: number; // the hopeless trader: chased by a black flag within this range ...
  hopelessOdds: number; // ... odds below this and fear above courage ...
  hopelessChance: number; // ... strikes at a weighing with this chance, whatever its crew
  rehoistSeconds: number; // no captor within rehoistRangeM for this long: it hoists its colours again
  rehoistRangeM: number;
  classFactor: Record<string, number>; // M4-9: x the chance for a class (the caravel struck in 82% of its lost fights) ...
}

/** M4-2 (D93): two ships locked together while their crews fight. */
export interface Boarding {
  attackerId: number;
  defenderId: number;
  round: number; // rounds fought so far
  seconds: number; // since the grapple
  startAttackers: number; // the attacker's crew at the start
  startDefenders: number;
  offsetX: number; // the defender's place relative to the attacker, kept while locked
  offsetY: number;
  // M4e-2 (D102): waves. `round` counts the waves fought.
  clock: number; // seconds since the last wave (or the grapple)
  ropes: number; // grapples still holding (0 until the first wave throws them)
  thrown: boolean; // the first wave has thrown the ropes
  moraleA: number; // 0..1
  moraleD: number;
  lostA: number; // men lost so far
  lostD: number;
  attPlan?: AttackPlan; // the plan of the next wave (a bot or AUTO side makes its own when the wave is due)
  defPlan?: DefencePlan;
  styleA?: WaveStyle; // the styles of the last wave (a bot counters them)
  styleD?: WaveStyle;
  waiting?: 'attacker' | 'defender' | 'parley'; // the screen waits for this side (a manual player)
  waitSeconds?: number; // MP-2: how long the boarding has waited for a person (LAN timers)
  parley?: Parley;
  parleys: number;
  parleyAskedWave?: number; // the wave a bot already thought about a ransom in
  report?: WaveReport;
  // BS-1a: a bot (or AUTO) side picks its style of the coming wave BEFORE the other side plans, and its captain cries out.
  calledRound?: number; // the round the styles and the cries below were made for
  nextA?: WaveStyle; // the style the attacker's bot will fight the coming wave with
  nextD?: WaveStyle;
  cryA?: BoardCry; // what the attacker's captain cries before the coming wave (true or a lie)
  cryD?: BoardCry;
  downA?: number; // officers shot in this boarding (each weakens his crew until its end)
  downD?: number;
  rec?: OpenReport; // LOG-1: the report as it grows (stays on a LAN host)
  woundedA?: number; // of the men lost: wounded, not killed (for the surgeon of a later step; today both are out)
  woundedD?: number;
}

export type WaveStyle = 'rush' | 'volley' | 'hold';

/** BS-1a: the cry of a captain before a wave: it names a style (perhaps not the real one). */
export interface BoardCry {
  style: WaveStyle;
  line: number; // which of the lines of data/boarding.json "cries" for this style
}

/** BS-1a: where most of the men go. Attack: over the side, to the ropes, to the mast tops. */
export type AttackPost = 'board' | 'guard' | 'masts';
/** Defence: to the rail with pikes and nets, to the axes, to the mast tops. */
export type DefencePost = 'pikes' | 'cut' | 'masts';
export type AttackAim = 'cutters' | 'officer';
export type DefenceAim = 'boarders' | 'officer';
export type CrewKind = 'trader' | 'pirate' | 'navy';

/** The attacker's plan for one wave (M4e-2). Men: boarders + snipers + holders at most the committed share of the crew. */
export interface AttackPlan {
  ropes: number; // used by the first wave only
  boarders: number;
  snipers: number;
  holders: number; // one per rope
  style: WaveStyle;
  grape: boolean;
  grenades: boolean;
  armour: boolean;
  rum: boolean;
  aim?: AttackAim; // BS-1a: whom the men in the tops shoot at (none: the cutters)
}

/** The defender's plan for one wave. */
export interface DefencePlan {
  line1: number;
  line2: number;
  snipers: number;
  cutters: number;
  style: WaveStyle;
  nets: boolean;
  grenades: boolean;
  armour: boolean;
  rum: boolean;
  aim?: DefenceAim; // BS-1a: none: the holders and the boarders
}

/** A ransom offer: the attacker asks `share` of the defender's gold; the defender answers (M4e-2). */
export interface Parley {
  share: number;
  from: 'attacker' | 'defender'; // M4e-4: the defender may offer a ransom too; the other side answers
  counter?: boolean; // BS-1a: the attacker's own sum in answer to an offer (still the same talk of the two)
}

/** What a wave did (the screen's report; enemy numbers it shows are bands, see sim/boarding2.ts `scoutBand`). */
export interface WaveReport {
  wave: number;
  lostA: number;
  lostD: number;
  ropesCut: number;
  ropesLeft: number;
  crossed: number;
  broke: boolean;
  decks: boolean;
  officerA: boolean;
  officerD: boolean;
  styleA: WaveStyle;
  styleD: WaveStyle;
  styleWinner: 'attacker' | 'defender' | null;
  woundedA?: number; // BS-1a: of lostA, the wounded
  woundedD?: number;
  pikesBroken?: number;
}

/** M4-2 (D93): boarding numbers (data/boarding.json "boarding"). */
export interface BoardingParams {
  rangeM: number; // hull gap at most
  relSpeedMps: number; // relative speed at most
  roundSeconds: number;
  maxRounds: number; // no result after this many: repelled
  lossPerPower: number; // k: men lost per round = k x the other side's power
  rollMin: number;
  rollMax: number;
  battleBonus: number; // power x (1 + battleBonus x Battle + moraleBonus x Morale)
  moraleBonus: number;
  defenderBonus: number;
  beatenShare: number; // a crew below this share of its full crew ...
  beatenFactor: number; // ... fights at this factor
  repelShare: number; // the attacker's crew share below this: repelled
  repelLossShare: number; // the attacker lost more than this share of its boarders: repelled
  cooldownSeconds: number; // wait after being repelled
  joinShare: number; // D64: this share of the beaten crew joins the winner
  pressBelow: number; // M4c-9 (D101): a winner with less than this share of its full crew ...
  pressShare: number; // ... also presses this share of the beaten crew into service (captives refill the crew)
  botCrewRatio: number; // a pirate bot boards a fighting target when its crew is this many times the target's ...
  botSlowSails: number; // ... and the target's sails are below this share ...
  botSlowMps: number; // ... or its speed below this
  botRangeM: number; // ... within this range
  botTraderRangeM: number; // M4-6: a pirate boards a TRADER (fleeing or not) this close, if it is hurt or outnumbered ...
  botTraderHullShare: number;
  boardStrikeRatio: number; // M4-10: a defender may strike in a boarding round only when its men x this are fewer than the boarders
  botBoldRatio: number; // M4-9: a pirate whose crew is this many times the target's boards even a sound target ...
  botBoldShare: number; // ... if its pair hash falls in this share of pairs (some pirates are bold), so some boardings are repelled // ... its hull share below this (it is already half beaten: take it, do not sink it)
  struckRangeM: number; // any hunter goes to take a struck enemy within this range
}

/** M4-3 (D94): what a captor does with a ship it has taken. 'take' (move to it) is the player's only, M4-4. */
export type PrizeChoice = 'take' | 'prize' | 'sink' | 'release' | 'keep'; // keep: CR-4a, a career only

/** M4-3 (D94): prize numbers (data/boarding.json "prize"). */
export interface PrizeParams {
  crewShare: number; // the prize crew: this share of the prize's sailing crew ...
  crewMin: number; // ... at least this many
  spareCrew: number; // a bot sends a prize only if it keeps its own sailing crew plus this many
  bountyShare: number; // M4c-9 (D101): a prize that was under the black flag brings this share of its value more, from a port of a nation
  valueShare: number; // the captor gets this share of the prize's value when it reaches a port
  seconds: number; // a prize that has not reached a port by then is lost (the arena gives the ship back)
  releaseIgnoreSeconds: number; // a released ship is left alone this long by its captor
  ownHitsFree: number; // M4-7: the captor's side may hit its own prize this often within ownHitsSeconds without a penalty ...
  ownHitsSeconds: number;
  ownHitPenalty: number; // ... each further hit cuts the sale price by this share
  salvageGoldShare: number; // M4-7: sinking a beaten enemy still brings this share of its value (ship, or cargo gold) ...
  auctionCentreM: number; // M4-12b: the bidding starts when the prize is this close (m) to the port's anchorage (the centre circle) ...
  auctionArriveSeconds: number; // ... or after this long in the port's safe water (a crowded harbour)
  auctionSeconds: number; // M4-12 (D100): the bidding at the port lasts this long before the prize is sold ...
  auctionSettleSeconds: number; // ... the ship first rests this long, then turns
  auctionTurns: number; // ... turns clockwise this many times, then the same number back
  auctionTurnSeconds: number; // ... each direction takes this long
  salvageCrewShare: number; // ... and this share of its crew joins the winner (at least one man)
}

/** M4-5 (D84): a boat with survivors. */
export interface Lifeboat {
  fromId: number; // the sunk ship
  x: number;
  y: number;
  men: number;
  seconds: number; // how long it has been afloat
}

export interface LifeboatParams {
  maxMen: number; // M4-11c: at most this many men in one boat
  share: number; // part of the crew that gets away
  minMen: number; // fewer than this: no boat
  seconds: number; // a boat nobody takes vanishes after this
  pickupM: number; // a ship whose centre is this near takes the men (the old rule; M4e-3 adds pickupGapM by the hull)
  pickupGapM: number; // M4e-3: a ship whose hull is this near the boat takes the men (as near as a boarding)
  maxSpeedMs: number; // ... if it goes no faster than this
  driftMs: number; // the boat drifts down the wind
}

/** M4e-2 (D102): numbers of the boarding waves (data/boarding.json "wave"). */
export interface WaveParams {
  waveSeconds: number; // a bot / AUTO wave every this many seconds of game time
  maxWaves: number;
  reserveShare: number; // this share of the crew always stays aboard
  menPerRope: number; // men one rope carries across in a wave
  boardersPerRope: number; // calibration 5 Dec: a plan may throw one rope per this many boarders (more ropes than the crossing needs)
  deckReserve: number; // share of the defender's reserve that joins the fight on the decks after a breakthrough
  decksCaptureRatio: number; // decks taken and the defender's men below this x the boarders left: the ship is taken (no surrender roll)
  offerPoorRatio: number; // M4e-4, BS-1a: a bot attacker below this men ratio takes half the defender's gold as a ransom
  offerFairRatio: number; // ... below this, three quarters; above, only all of it with low morale
  repelLossShare: number; // the attacker is thrown back after losing this share of the men he could commit
  defenderBonus: number; // calibration 5 Dec: the defender's own-deck bonus in a wave (the old rounds used boarding.defenderBonus 1.1)
  rollMin: number; // calibration 5 Dec: each side's luck in a wave's clash, a roll rollMin..rollMax (wider than the old rounds)
  rollMax: number;
  maxRopes: number;
  shots: number; // shots per sniper per wave
  snipeBase: number;
  snipeVet: number;
  snipeMax: number;
  vetWin: number; // M4e-5c: veterancy a crew gains by winning a contested boarding (capture or repel)
  vetPower: number; // M4e-5c: line power x (1 + vetPower x veterancy)
  vetBotMax: number; // M4e-5c: a warship or pirate bot is born with up to this much (by its gunnery)
  vetTraderMax: number; // M4e-5c: a trader, up to this much
  rumAim: number;
  rumPower: number;
  officerChance: number; // per sniper hit
  cutLow: number; // chance a rope is cut with one cutter ...
  cutHigh: number; // ... with two
  holderFactor: number;
  exchanges: number; // clashes with line 1
  deckExchanges: number; // clashes on the decks after a breakthrough
  breakShare: number; // a line at or under this share of its start is broken
  netsFactor: number;
  grenadeFactor: number;
  armourLoss: number;
  grapeShare: number;
  styleWin: number;
  styleLose: number;
  moraleStart: number;
  moraleFloor: number; // power x (floor + slope x morale)
  moraleSlope: number;
  moraleGain: number;
  officerMorale: number;
  decksMorale: number;
  cutMorale: number;
  repelMorale: number;
  scoutErrorMin: number;
  scoutErrorMax: number;
  parleyShares: number[];
  maxParleys: number;
  parleyChance: number; // a bot attacker asks for a ransom at the start of a later wave with this chance ...
  parleyMinWave: number;
  ransomCooldownSeconds: number;
  rebornSeconds: number; // UI 4: a sold prize and its old captor may not hit or board each other for this long (or until she is far from the port, or the captor did another deed)
  rebornPortFactor: number; // ... or until she is this many safe-zone radii from the port she was sold at
  truceSeconds: number; // M4f-2: after a boarding that ends without a capture the two ships may not hit each other this long
  stock: Record<string, { ropes: number; items: number; pikes: number }>;
  // BS-1a
  offerMinGold: number; // a bot attacker takes no ransom under this many gold
  cutterHit: number; // cutters one hit from the tops puts out (they stand in the open at the rail)
  coverHit: number; // ... other men per hit (they have cover): attackers' shots at line 1
  coverHitD: number; // ... defenders' shots at holders and boarders
  officerAim: number; // chance per hit that the officer falls when the tops aim at him
  botOfficerAim: number; // a bot in the tops aims at the officer with this chance
  nests: Record<string, number>; // places in the mast tops
  nestMin: number; // this many shooters always go up
  officers: Record<string, { count: number; loss: number }>; // officers aboard, and the share of the crew's power each one lost takes away
  pikesNone: number; // power of a defence without a single pike (with a pike for every man of line 1: 1)
  pikeBreak: number; // share of the pikes in use that break in a wave
  woundedShare: number; // of the men lost
  ropesSpare: number; // ropes a bot throws above what its boarders need
  ropesGuess: number; // ropes a defender expects before they are thrown
  cryTruth: Record<CrewKind, number>; // how often a bot captain's cry is true
  postAttack: Record<AttackPost, { holders: number }>; // holders per rope
  postDefence: Record<DefencePost, { line1: number; line2: number; cutters: number }>; // shares of the crew (cutters: at most 2 a rope)
}
