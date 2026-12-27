// LOG-1: the report of one fight for people: who knew what, who chose what and why, the dice, the end.
import type { AttackPlan, DefencePlan, WaveStyle } from './boarding';
import type { ArmsKind, AssaultKind, AssaultMeans, GunNews, ReliefNews, LandKind, Nature, SmokeWay, TrailEnd, VillageDeed } from './village';

/** Who gave the order. 'elder': a village of a living captain without him; 'village': a village with no captain at all. */
export type Commander = 'human' | 'bosun' | 'bot' | 'elder' | 'village';

/** Why a computer chose what it chose, one word each (view/battleReport.ts puts it in a sentence). */
export const MIND_WHYS = ['cry', 'whisper', 'counter', 'strength', 'habit', 'guess', 'small', 'split', 'weak', 'plain', 'sworn', 'few', 'odds', 'path', 'gate', 'even', 'sides', 'left', 'right', 'deed'] as const;
export type MindWhy = (typeof MIND_WHYS)[number];

/** What a computer says about its own order. It changes nothing in the fight. */
export interface Mind {
  by: 'bot' | 'bosun';
  why: MindWhy;
  score?: number; // what it weighed: a chance, or men against men
  nature?: Nature; // AI-1
  plans?: MindPlan[]; // AI-1: the plans it chose from, the best first
}

/** AI-1: a plan as it looked in the head of a computer. */
export interface MindPlan {
  why: MindWhy;
  men: number;
  win: number; // 0..1: the chance it saw
  loss: number; // 0..1: the part of its men it thought to lose
}

export interface ReportOrder {
  by: Commander;
  style: WaveStyle;
  why?: MindWhy;
  score?: number;
  cry?: WaveStyle; // what this side shouted before the round
  board?: AttackPlan | DefencePlan; // a boarding: the men and the things used
}

export interface ReportRound {
  n: number;
  phase: 'roads' | 'square' | 'citadel' | 'wave';
  a: ReportOrder;
  d: ReportOrder;
  menA: number[]; // before the round. A village: left, centre, right, square; a boarding: the crew
  menD: number[];
  lostA: number;
  lostD: number;
  spiritA: number; // 0..~110, before the round
  spiritD: number;
  whisper?: WaveStyle; // VB-2f: what the man inside told the attacker
  dice?: number[][]; // each fight of the round: [attacker's roll, defender's roll]; 1 is the middle
  trail?: TrailEnd; // VB-2b: the party in the forest after this round
  ambush?: { road: number; lost: number }; // VB-2c: it broke out of the bushes
  guns?: GunNews[]; // VB-2d
  relief?: ReliefNews; // VB-2e
  ropes?: number; // a boarding: ropes that hold after the wave
}

export type ReportEnd = 'won' | 'terms' | 'lost' | 'withdrew' | 'declined' | 'yielded' | 'ransom' | 'parted' | 'cut';

export interface BattleReport {
  kind: 'village' | 'boarding';
  from: number; // ticks
  to: number;
  night: boolean;
  attId: number;
  attBy: Commander;
  attMen: number;
  defId?: number; // a boarding: the ship; a village: its captain's ship
  defMen: number;
  rounds: ReportRound[];
  end: ReportEnd;
  endWhy?: MindWhy;
  endScore?: number;
  lostA: number;
  lostD: number;
  gold: number;
  village?: {
    id: number;
    name: string;
    kind: AssaultKind;
    owner: string;
    shown: string; // the owner as the attacker saw it
    guess: number; // the garrison as the attacker guessed it (defMen is the truth)
    guns: number;
    land: LandKind[]; // VB-2b: left, by the gate, right
    torches?: boolean; // VB-2c: at night
    fireAt?: number;
    burn?: { smoke: SmokeWay; by: 'a' | 'd' };
    salvo?: number; // VB-2d: 0..1
    grape?: boolean;
    siege?: { watches: number; worn: number; fled: number; sorties: number }; // VB-2e: before the storm
    relief?: { from: 'village' | 'ship'; men: number; rounds: number };
    ambush?: { road: number; men: number };
    deeds: { deed: VillageDeed; ok: boolean }[];
    spied: boolean; // the attacker saw the watch
    insider?: 'spy' | 'informer' | 'turned'; // VB-2f
    straw?: { road: number; men: number };
    revolt?: number;
    watch: number[]; // the truth: men on the three roads
    watchBy: 'human' | 'order' | 'elder saw' | 'habit';
    arms?: ArmsKind;
    men: number[]; // the attacker's plan
    means: AssaultMeans[];
    why?: MindWhy;
    score?: number;
    nature?: Nature; // AI-1
    plans?: MindPlan[];
  };
}

/** The report while the fight goes on. It stays on a LAN host: it holds what a person must not know yet. */
export interface OpenReport extends BattleReport {
  mind?: Mind; // of the attacker's order that comes now
  whyD?: MindWhy;
  whyA?: MindWhy;
  late?: boolean; // the captain on the walls gave no order in time
}
